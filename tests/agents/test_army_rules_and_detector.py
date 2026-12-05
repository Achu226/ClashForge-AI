"""Army rules (housing / spell space from game data), Tactician retry loop, and detector -> Scout mapping."""

import asyncio

from agents.graphs.army_rules import army_violations, complete_plan, locked_mentions, spell_capacity, troop_capacity
from agents.graphs.battle_graph import build_battle_graph
from app.ai.detector import to_defenses
from app.ai.mock_service import MockAIService
from app.schemas.ai_provider import AIConfig, AIResponseEnvelope, TextPromptRequest
from app.schemas.battle import AttackStrategy, BaseScreenshotMeta, BattleAnalysisRequest

# The army a live qwen3.5 Tactician produced for TH12: 12 Dragon + 8 Balloon + 4 Ice Golem + 6 "Knight", 12 spells.
LIVE_BAD_ARMY = {
    "strategy_name": "Dragon Spam",
    "army_composition": [
        {"name": "Dragon", "count": 12, "role": "main"},
        {"name": "Balloons", "count": 8, "role": "defense"},
        {"name": "Ice Golem", "count": 4, "role": "tank"},
        {"name": "Knight", "count": 6, "role": "cleanup"},
    ],
    "spells": [{"name": "Rage Spell", "count": 4, "purpose": "x"}, {"name": "Freeze", "count": 4, "purpose": "x"}],
    "hero_roles": ["Grand Warden: aura over dragons"],
    "expected_stars": 3,
    "expected_destruction_pct": 100,
    "rationale": "x",
}


def test_capacities_match_wiki_tables() -> None:
    assert [troop_capacity(t) for t in (1, 3, 5, 7, 9, 12, 13, 15, 17, 18)] == [
        20, 70, 135, 200, 220, 280, 300, 320, 340, 352]
    assert [spell_capacity(t) for t in (4, 5, 7, 8, 9, 10, 17)] == [0, 2, 6, 7, 9, 11, 11]


def test_live_bad_army_is_caught_with_exact_numbers() -> None:
    problems = army_violations(AttackStrategy.model_validate(LIVE_BAD_ARMY), 12, ["Barbarian King", "Archer Queen"])
    # 12*20 + 8*5 + 4*15 = 340 (Knight is not a troop); spells 4*2 + 4*1 = 12
    assert "'Knight' is not a Clash of Clans troop." in problems
    assert "Troops use 340 housing space; TH12 army camps hold 280." in problems
    assert "Spells use 12 spell space; TH12 spell factories hold 11." in problems
    assert "Hero 'Grand Warden' is used in hero_roles but is not available." in problems
    assert len(problems) == 4


def test_hero_in_army_and_valid_army() -> None:
    bad = AttackStrategy.model_validate(
        LIVE_BAD_ARMY | {"army_composition": [{"name": "Archer Queen", "count": 1, "role": "walk"}],
                         "spells": [], "hero_roles": []})
    assert army_violations(bad, 12, ["Archer Queen"]) == [
        "Hero 'Archer Queen' is in army_composition; heroes belong in hero_roles.",
        "Troops use only 0 of 280 housing space; fill the army camps (at least 224)."]
    good = AttackStrategy.model_validate(
        LIVE_BAD_ARMY | {"army_composition": [{"name": "Dragons", "count": 14, "role": "main"}],
                         "spells": [{"name": "Lightning Spell", "count": 11, "purpose": "x"}], "hero_roles": []})
    assert army_violations(good, 12, []) == []  # 280/280 housing, 11/11 spells
    empty = AttackStrategy.model_validate(LIVE_BAD_ARMY | {"army_composition": [], "spells": [], "hero_roles": []})
    assert army_violations(empty, 12, []) == ["The army has no troops."]  # seen live from qwen3.5


class _BadTactician(MockAIService):
    """Tactician returns `army` (a live failure) as its only plan."""

    def __init__(self, army: dict) -> None:
        super().__init__(AIConfig(mode="mock"))
        self.army, self.calls = army, 0

    async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
        envelope = await super().generate_structured(request)
        if request.response_schema_name == "TacticianPlan":
            self.calls += 1
            assert request.context["army_limits"]["troop_capacity"] == 280
            envelope.structured_data["primary_strategy"] = self.army
            envelope.structured_data["backup_strategy"] = None  # the live LLM no longer writes one
        return envelope


def _run(service: MockAIService):
    shot = BaseScreenshotMeta(upload_id="u", filename="b.png", content_type="image/png", size_bytes=1,
                              width=10, height=10, stored_path="unused.png")
    req = BattleAnalysisRequest(upload_id="u", attacker_town_hall=12,
                                available_heroes=["Barbarian King", "Archer Queen"], preferred_playstyle="ground")
    return asyncio.run(build_battle_graph(service).ainvoke({"run_id": "r", "request": req, "screenshot": shot}))


def test_code_fixes_the_tactician_army_without_a_second_llm_call() -> None:
    service = _BadTactician(LIVE_BAD_ARMY)
    blueprint = _run(service)["final_blueprint"]
    assert service.calls == 1  # no retry: code computes the counts
    army = {s.name: s.count for s in blueprint.approved_strategy.army_composition}
    assert army == {"Dragon": 10, "Balloon": 7, "Ice Golem": 3}  # 200 + 35 + 45 = 280/280, Knight dropped
    assert {s.name: s.count for s in blueprint.approved_strategy.spells} == {"Rage": 4, "Freeze": 3}  # 11/11
    assert not any("Grand Warden" in r for r in blueprint.approved_strategy.hero_roles)  # not available
    revised = [c for c in blueprint.claim_audit if c.verdict == "revised" and c.claim.startswith("Army as proposed")]
    assert revised and "Troops use 340 housing space" in revised[0].reason and "340 -> 280/280" in revised[0].reason
    assert any(c.verdict == "verified" and "fits TH12 limits" in c.claim for c in blueprint.claim_audit)


def test_chief_rejects_army_with_no_real_troops() -> None:
    fake = LIVE_BAD_ARMY | {"army_composition": [{"name": "Knight", "count": 6, "role": "x"}]}
    blueprint = _run(_BadTactician(fake))["final_blueprint"]
    rejected = [c for c in blueprint.claim_audit if c.verdict == "rejected" and "fits TH12 limits" in c.claim]
    assert rejected and "The army has no troops." in rejected[0].reason
    assert "Fix before attacking: The army has no troops." in blueprint.key_adjustments_applied


def test_detector_boxes_map_to_scout_schema() -> None:
    boxes = [  # base centre is (500, 500): one box per side plus the Town Hall in the middle
        {"label": "th13", "score": 0.9, "box": (490, 490, 510, 510)},
        {"label": "inferno", "score": 0.8, "box": (490, 90, 510, 110)},    # up -> 12 o'clock
        {"label": "xbow", "score": 0.7, "box": (890, 490, 910, 510)},      # right -> 3 o'clock
        {"label": "ad", "score": 0.6, "box": (490, 890, 510, 910)},        # down -> 6 o'clock
        {"label": "kingpad", "score": 0.5, "box": (90, 490, 110, 510)},    # left -> 9 o'clock
    ]
    d = {x.name: x for x in to_defenses(boxes)}
    assert d["Town Hall"].sector == "Center Core" and d["Town Hall"].category == "core"
    assert d["Inferno Tower"].sector == "12 o'clock / North"
    assert d["X-Bow"].sector == "3 o'clock / East"
    assert d["Air Defense"].sector == "6 o'clock / South" and d["Air Defense"].category == "air"
    assert d["Barbarian King"].sector == "9 o'clock / West" and d["Barbarian King"].category == "hero"
    assert to_defenses([]) == []


def test_units_locked_at_attacker_town_hall_are_dropped() -> None:
    from agents.graphs.army_rules import army_limits, fit_army

    plan = AttackStrategy.model_validate(LIVE_BAD_ARMY | {
        "army_composition": [{"name": "Electro Titan", "count": 2, "role": "x"},  # TH14 troop
                             {"name": "Dragon", "count": 10, "role": "x"}],
        "spells": [{"name": "Recall Spell", "count": 2, "purpose": "x"},  # TH13 spell
                   {"name": "Rage Spell", "count": 3, "purpose": "x"}],
        "hero_roles": []})
    problems = army_violations(plan, 12, [])
    assert "'Electro Titan' unlocks at TH14; the attacker is TH12." in problems
    assert "'Recall Spell' unlocks at TH13; the attacker is TH12." in problems
    fixed, _ = fit_army(plan, 12, [])
    assert {s.name: s.count for s in fixed.army_composition} == {"Dragon": 14}  # 280/280
    assert {s.name: s.count for s in fixed.spells} == {"Rage": 5}  # 10/11: Rage takes 2, one slot left over
    assert army_violations(fixed, 12, []) == []
    limits = army_limits(12)
    assert "Electro Titan" not in limits["troop_housing"] and "Yeti" in limits["troop_housing"]
    assert "Recall" not in limits["spell_housing"] and "Overgrowth" in limits["spell_housing"]


def test_llm_text_fields_are_length_capped() -> None:
    from app.ai.ollama_service import OllamaAIService

    def strings(node):
        if isinstance(node, dict):
            if node.get("type") == "string" and "enum" not in node:
                yield node
            for v in node.values():
                yield from strings(v)
        elif isinstance(node, list):
            for v in node:
                yield from strings(v)

    for name in ("TacticianPlan", "CritiqueReport"):
        found = list(strings(OllamaAIService._format_for(name)))
        assert found and all(s["maxLength"] <= 500 for s in found)  # a live Critic looped in a string for 3 min
    phase = OllamaAIService._format_for("TacticianPlan")["$defs"]["DeploymentPhase"]["properties"]
    assert phase["objective"]["maxLength"] == 100 and phase["units_used"]["items"]["maxLength"] == 20  # speed caps
    assert any(b.get("maxLength") == 60 for b in phase["timing_note"]["anyOf"])  # optional string capped too


def test_attack_marks_point_at_the_weakest_side_and_ring_threats() -> None:
    from agents.graphs.battle_graph import attack_marks, quick_scout
    from app.schemas.battle import DefenseDetection

    def d(name, sector, box, threat="low"):
        return DefenseDetection(name=name, category="point", sector=sector, threat_level=threat, confidence=0.9,
                                evidence_note="t", box=box)
    defs = [d("Inferno Tower", "3 o'clock / East", [700, 280, 740, 320], "high"),
            d("Cannon", "3 o'clock / East", [700, 200, 740, 240]),
            d("X-Bow", "12 o'clock / North", [480, 60, 520, 100], "high"),
            d("Cannon", "12 o'clock / North", [540, 60, 580, 100]),
            d("Archer", "9 o'clock / West", [200, 280, 240, 320]),
            d("Eagle Artillery", "Center Core", [460, 260, 500, 300], "high"),
            d("Eagle Artillery", "Center Core", [470, 270, 510, 310], "high")]
    marks = attack_marks(defs, 960, 540)
    assert marks["entry"]["sector"] == "9 o'clock / West" and marks["entry"]["defenses"] == 1  # core is not an entry
    assert marks["entry"]["x"] < 0.3  # left of the base on screen
    assert {t["name"] for t in marks["threats"]} == {"Inferno Tower", "X-Bow", "Eagle Artillery"}
    assert all(0 <= t["x"] <= 1 and 0 <= t["y"] <= 1 for t in marks["threats"])
    assert quick_scout(defs).key_vulnerabilities[0] == "Fewest defenses at 9 o'clock / West (1)"  # same side
    assert attack_marks([d("Cannon", "3 o'clock / East", None)], 960, 540) is None  # no boxes, nothing to draw


def test_every_hero_gets_a_role_and_stars_match_destruction() -> None:
    # Live TH17 run: 5 heroes available, 1 hero role, "1 star at 95%".
    live = AttackStrategy.model_validate({**LIVE_BAD_ARMY, "hero_roles": ["Grand Warden: split push"],
                                          "expected_stars": 1, "expected_destruction_pct": 95})
    heroes = ["Barbarian King", "Archer Queen", "grand warden", "Royal Champion", "Minion Prince"]
    fixed, notes = complete_plan(live, heroes)
    assert [r.split(":")[0] for r in fixed.hero_roles] == [
        "Grand Warden", "Barbarian King", "Archer Queen", "Royal Champion", "Minion Prince"]
    assert (fixed.expected_stars, fixed.expected_destruction_pct) == (2, 95) and len(notes) == 2
    for (stars, pct), want in {(3, 80): (3, 100), (1, 100): (3, 100), (2, 40): (1, 40), (2, 70): (2, 70)}.items():
        s = AttackStrategy.model_validate({**LIVE_BAD_ARMY, "expected_stars": stars, "expected_destruction_pct": pct})
        out, _ = complete_plan(s, [])
        assert (out.expected_stars, out.expected_destruction_pct) == want
    assert complete_plan(fixed, heroes)[1] == []  # nothing left to fix


def test_critic_notes_naming_locked_units_are_caught() -> None:
    # Live TH5 run: the Critic suggested a Freeze Spell (TH9) and the Royal Champion.
    assert locked_mentions("Add Freeze Spell to protect Queen", 5, ["Barbarian King"]) == ["Freeze Spell", "Archer Queen"]
    assert locked_mentions("Assign Royal Champion to activate walls", 13, ["Royal Champion"]) == []
    assert locked_mentions("Drop Apprentice Warden behind the Golems", 13, []) == []
    assert locked_mentions("Baby Dragons on the left", 8, []) == ["Baby Dragon"]
    assert locked_mentions("Funnel with Giants, then Rage the Wizards", 7, []) == []


def test_only_one_town_hall_and_eagle_kept() -> None:
    boxes = [{"label": "townhall", "score": 0.9, "box": [0, 0, 10, 10]}, {"label": "th13", "score": 0.5, "box": [90, 90, 99, 99]},
             {"label": "eagle", "score": 0.4, "box": [50, 0, 60, 10]}, {"label": "eagle", "score": 0.7, "box": [0, 50, 10, 60]}]
    names = [(d.name, d.confidence) for d in to_defenses(boxes)]
    assert names == [("Town Hall", 0.9), ("Eagle Artillery", 0.7)]
