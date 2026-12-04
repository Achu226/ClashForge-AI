"""Build the few-shot training examples (ollama/data/*.jsonl) for the War Room agent models.

Every example is constructed from the backend's own Pydantic schemas, so an example that does not
match what the LangGraph nodes validate fails here instead of teaching the model a wrong shape.
User messages are built exactly like OllamaAIService builds them (same prompt text + INPUT DATA).
Run: backend\\.venv\\Scripts\\python.exe ollama\\make_dataset.py   then   .\\ollama\\build.ps1
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT))

from agents.graphs.army_rules import army_limits, army_violations  # noqa: E402
from agents.graphs.battle_graph import scout_brief  # noqa: E402
from app.ai.ollama_service import build_user_content  # noqa: E402
from app.schemas.battle import CritiqueReport, ScoutReport, TacticianPlan  # noqa: E402
from app.schemas.village import (  # noqa: E402
    EconomyRecommendation,
    ScheduleRecommendation,
    VillageProfile,
)

OUT = Path(__file__).parent / "data"

# ---------- Battle example (TH12 air attack; numbers checked: 274/280 housing, 11/11 spell slots) ----------
scout = ScoutReport(
    estimated_town_hall=12,
    layout_archetype="Ring Base",
    defenses=[
        {"name": "Air Defense (South)", "category": "air", "sector": "6 o'clock / South", "threat_level": "high",
         "confidence": 0.9, "evidence_note": "Red air defense tower in the south compartment."},
        {"name": "Air Defense (East)", "category": "air", "sector": "3 o'clock / East", "threat_level": "high",
         "confidence": 0.88, "evidence_note": "Air defense next to the east wall corner."},
        {"name": "Inferno Tower", "category": "point", "sector": "Center Core", "threat_level": "high",
         "confidence": 0.86, "evidence_note": "Orange flame tower beside the Eagle Artillery."},
        {"name": "Eagle Artillery", "category": "core", "sector": "Center Core", "threat_level": "high",
         "confidence": 0.92, "evidence_note": "Large artillery platform in the middle of the base."},
        {"name": "Clan Castle", "category": "clan_castle", "sector": "12 o'clock / North", "threat_level": "medium",
         "confidence": 0.7, "evidence_note": "Castle building near the north wall."},
    ],
    key_vulnerabilities=["West side has no air defense, good for a Queen Charge funnel."],
    blind_spots=["Clan Castle troops unknown", "Seeking air mine positions not visible"],
    overall_confidence=0.78,
)
heroes = ["Barbarian King", "Archer Queen"]
tac_prompt = (
    f"Attacker TH12, Heroes: {heroes}, Playstyle: air. "
    "Scout summary is in INPUT DATA. Be brief: at most 3 phases, short sentences."
)
tac_ctx = {"attacker_town_hall": 12, "available_heroes": heroes, "preferred_playstyle": "air",
           "army_limits": army_limits(12), "scout_report": scout_brief(scout)}
plan = TacticianPlan(
    primary_strategy={
        "strategy_name": "Queen Charge into Dragons and Balloons",
        "army_composition": [
            {"name": "Dragon", "count": 10, "role": "main air push through the funnel"},
            {"name": "Balloon", "count": 12, "role": "take out the south and east Air Defenses"},
            {"name": "Healer", "count": 1, "role": "keep the Archer Queen alive during the charge"},
        ],
        "spells": [
            {"name": "Lightning Spell", "count": 5, "purpose": "finish the south Air Defense"},
            {"name": "Rage Spell", "count": 2, "purpose": "boost dragons entering the core"},
            {"name": "Freeze Spell", "count": 2, "purpose": "freeze Inferno Tower and Eagle Artillery"},
        ],
        "siege_machine": "Stone Slammer",
        "hero_roles": ["Archer Queen: Queen Charge with the Healer on the west side",
                       "Barbarian King: clear the north-west edge to complete the funnel"],
        "phases": [
            {"phase_number": 1, "title": "West funnel", "entry_sector": "9 o'clock / West",
             "units_used": ["Archer Queen", "Healer", "Barbarian King"],
             "objective": "Clear the west edge and lure the Clan Castle troops.",
             "timing_note": "Start immediately; kill Clan Castle troops before phase 3."},
            {"phase_number": 2, "title": "Air Defense snipe", "entry_sector": "6 o'clock / South",
             "units_used": ["Balloon", "Lightning Spell"],
             "objective": "Destroy the south and east Air Defenses.",
             "timing_note": "When the Queen reaches the first compartment."},
            {"phase_number": 3, "title": "Main dragon push", "entry_sector": "9 o'clock / West",
             "units_used": ["Dragon", "Stone Slammer", "Rage Spell", "Freeze Spell"],
             "objective": "Dragons follow the funnel into the core.",
             "timing_note": "Rage at the core; freeze the Inferno Tower when it targets the dragons."},
        ],
        "expected_stars": 2,
        "expected_destruction_pct": 85,
        "rationale": "Two Air Defenses are reachable from the south, and the west side has no air defense to "
                     "stop the funnel. Clan Castle troops are unknown, so 2 stars is the honest target.",
    },
    backup_strategy=None,
    target_priorities=["Air Defense (South)", "Air Defense (East)", "Inferno Tower", "Eagle Artillery"],
)

critic_prompt = (
    f"Critique primary strategy '{plan.primary_strategy.strategy_name}' against "
    f"Scout blind spots {scout.blind_spots} and available heroes {heroes}."
)
assert not army_violations(plan.primary_strategy, 12, heroes), "few-shot army must obey the game rules"
critic_ctx = {"available_heroes": heroes, "scout_report": scout_brief(scout), "tactician_plan": plan.model_dump(),
              "army_check": "passed"}
critique = CritiqueReport(
    overall_viability="conditional",
    critiques=["The plan depends on killing the Clan Castle troops before the dragons enter.",
               "Seeking air mines are a blind spot and can kill the Healer early."],
    risks=[
        {"title": "Healer killed by a seeking air mine", "severity": "high", "affected_phase": "Phase 1",
         "mitigation": "Send one Balloon ahead of the Healer to trigger air traps."},
        {"title": "Clan Castle troops reach the dragons", "severity": "medium", "affected_phase": "Phase 3",
         "mitigation": "Use the Barbarian King to pull the Clan Castle to the west corner first."},
    ],
    unsupported_assumptions=["Assumes the Clan Castle holds ground troops; it may hold air defenders."],
    recommended_adjustments=["Trigger air traps with one Balloon before the Queen Charge.",
                             "Keep one Freeze for the Eagle Artillery."],
)

# ---------- Village example (TH12, war in 20 h) ----------
profile = VillageProfile(
    profile_id="example",
    player_name="Example Chief",
    town_hall_level=12,
    heroes=[
        {"name": "Barbarian King", "current_level": 60, "max_level_for_th": 65},
        {"name": "Archer Queen", "current_level": 58, "max_level_for_th": 65},
        {"name": "Grand Warden", "current_level": 30, "max_level_for_th": 40},
    ],
    troops_and_spells=[
        {"name": "Dragon", "category": "troop", "current_level": 6, "max_level_for_th": 7},
        {"name": "Balloon", "category": "troop", "current_level": 7, "max_level_for_th": 7},
    ],
    builders=[
        {"builder_id": 1, "status": "idle"},
        {"builder_id": 2, "status": "idle"},
        {"builder_id": 3, "status": "busy", "current_task": "Wizard Tower Lv.11", "remaining_hours": 30.0},
    ],
    lab={"is_busy": False},
    resources={"gold": 7_600_000, "gold_capacity": 8_000_000, "elixir": 2_100_000, "elixir_capacity": 8_000_000,
               "dark_elixir": 160_000, "dark_elixir_capacity": 200_000},
    war_schedule=[{"event_name": "Clan War Battle Day", "starts_in_hours": 20.0, "duration_hours": 24.0,
                   "priority": "regular_war"}],
    upgrade_candidates=[
        {"item_name": "Archer Queen", "category": "hero", "target_level": 59, "resource_type": "dark_elixir",
         "cost": 140_000, "duration_hours": 120.0},
        {"item_name": "Inferno Tower", "category": "defense", "target_level": 6, "resource_type": "gold",
         "cost": 7_000_000, "duration_hours": 96.0},
        {"item_name": "Dragon", "category": "lab", "target_level": 7, "resource_type": "elixir",
         "cost": 6_000_000, "duration_hours": 144.0, "uses_lab": True},
    ],
)
village_ctx = profile.model_dump(mode="json")
economy = EconomyRecommendation(
    affordable_now=["Archer Queen", "Inferno Tower"],
    bottleneck_resource="elixir",
    farming_targets=["Farm about 3,900,000 Elixir for the Dragon level 7 research."],
    storage_overflow_risks=["Gold is 7,600,000 of 8,000,000: spend it on the Inferno Tower now.",
                            "Dark Elixir is 160,000 of 200,000."],
    notes=["Dragon level 7 costs 6,000,000 Elixir but only 2,100,000 is stored."],
)
schedule = ScheduleRecommendation(
    war_readiness_score=75,
    next_safe_upgrade_window_hours=44.0,
    conflicts=[
        {"item_name": "Archer Queen", "conflict_type": "hero_down_for_war", "severity": "critical",
         "message": "The Archer Queen upgrade takes 120 hours but war starts in 20 hours, so she could not "
                    "attack in war.", "safe_start_after_hours": 44.0},
        {"item_name": "Dragon", "conflict_type": "resource_shortfall", "severity": "warning",
         "message": "Needs 6,000,000 Elixir; only 2,100,000 stored.", "safe_start_after_hours": None},
    ],
    hero_downtime_guidance=["Start the Archer Queen upgrade after the war ends (44 hours from now).",
                            "Builders 1 and 2 are idle: use one for the Inferno Tower now."],
)

EXAMPLES = {
    "tactician": [(build_user_content(tac_prompt, tac_ctx), plan)],
    "critic": [(build_user_content(critic_prompt, critic_ctx), critique)],
    "economy": [(build_user_content("Evaluate resources and upgrade candidates for TH12.", village_ctx), economy)],
    "war-scheduler": [(build_user_content(
        f"Evaluate war schedule and builder/lab conflicts for {profile.player_name}.", village_ctx), schedule)],
}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for agent, pairs in EXAMPLES.items():
        lines = [json.dumps({"messages": [{"role": "user", "content": u},
                                          {"role": "assistant", "content": a.model_dump_json()}]})
                 for u, a in pairs]
        for line in lines:
            assert '"""' not in line, "triple quotes break Modelfile MESSAGE blocks"
        (OUT / f"{agent}.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"{agent}: {len(lines)} example(s), schema-valid")
