"""Tests for LangGraph Chief Reviewer guardrails and Ollama/Mock AI separation."""

import asyncio

import pytest

from agents.graphs.battle_graph import build_battle_graph
from app.ai.factory import create_ai_service
from app.ai.mock_service import MockAIService
from app.ai.ollama_service import OllamaAIService
from app.core.errors import AppError
from app.schemas.ai_provider import AIConfig, TextPromptRequest
from app.schemas.battle import BaseScreenshotMeta, BattleAnalysisRequest


def test_ollama_rejects_public_hosts_and_missing_models() -> None:
    with pytest.raises(AppError) as exc_info:
        OllamaAIService(AIConfig(mode="ollama", ollama_base_url="https://public-ollama.example.com"))
    assert exc_info.value.code == "OLLAMA_NON_LOCAL_HOST"

    service = create_ai_service(AIConfig(mode="ollama", ollama_base_url="http://127.0.0.1:11434"))
    assert isinstance(service, OllamaAIService)

    status = asyncio.run(service.health_check())
    assert status.mode == "ollama"
    assert status.available is False
    assert "not configured" in status.message.lower()

    with pytest.raises(AppError) as model_exc:
        asyncio.run(
            service.generate_structured(
                TextPromptRequest(
                    system_prompt="sys",
                    user_prompt="usr",
                    response_schema_name="TacticianPlan",
                )
            )
        )
    assert model_exc.value.code == "OLLAMA_MODEL_NOT_CONFIGURED"


def test_village_chief_rejects_hallucinated_conflicts_and_fixes_affordability() -> None:
    """Real-model failure seen live: lab_busy on builder upgrades blocked everything; nothing 'affordable'."""
    from agents.graphs.village_graph import build_village_graph
    from app.db.database import example_village_profile
    from app.schemas.ai_provider import AIResponseEnvelope

    class WrongModels(MockAIService):
        async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
            if request.response_schema_name == "EconomyRecommendation":
                data = {"affordable_now": [], "bottleneck_resource": "dark_elixir"}
            else:
                data = {
                    "war_readiness_score": 90,
                    "next_safe_upgrade_window_hours": 36,
                    # Fake claim (X-Bow is a builder upgrade) and a missed one (Royal Champion vs war).
                    "conflicts": [
                        {"item_name": "X-Bow", "conflict_type": "lab_busy", "severity": "warning", "message": "x"},
                    ],
                }
            return AIResponseEnvelope(mode="mock", is_mock=True, structured_data=data, latency_ms=0)

    profile = example_village_profile()  # 3 idle builders, lab busy, war in 14 h, 14.5M gold
    result = asyncio.run(
        build_village_graph(WrongModels(AIConfig(mode="mock"))).ainvoke({"run_id": "v_guard", "profile": profile})
    )
    windows = {u.item_name: u.action_window for u in result["prioritized_upgrades"]}
    assert windows["X-Bow"] == "start_now"  # fake lab_busy on a builder upgrade is rejected
    assert windows["Royal Champion"] == "wait_until_war_ends"  # missed: 132 h upgrade, war in 14 h
    assert windows["Heal Spell"] == "blocked"  # lab upgrade while the lab is busy
    warnings = {(w.item_name, w.conflict_type) for w in result["warnings"]}
    assert ("Royal Champion", "hero_down_for_war") in warnings
    assert not any(name == "X-Bow" for name, _ in warnings)
    audit = result["claim_audit"]
    assert any(c.source_agent == "war_scheduler" and c.verdict == "rejected" and "X-Bow" in c.claim for c in audit)
    assert any(c.source_agent == "war_scheduler" and c.verdict == "revised" and "Royal Champion" in c.claim
               for c in audit)
    assert any(c.source_agent == "economy" and c.verdict == "revised" and "X-Bow" in c.reason for c in audit)


def test_chief_reviewer_rejects_3_star_claim_when_heroes_unavailable() -> None:
    ai_service = MockAIService(AIConfig(mode="mock"))
    graph = build_battle_graph(ai_service)

    screenshot = BaseScreenshotMeta(
        upload_id="u_test",
        filename="sample.png",
        content_type="image/png",
        size_bytes=1024,
        width=960,
        height=540,
        stored_path="unused.png",
    )
    request = BattleAnalysisRequest(
        upload_id="u_test",
        attacker_town_hall=15,
        available_heroes=["Barbarian King"],
        preferred_playstyle="ground",
    )

    result = asyncio.run(
        graph.ainvoke(
            {
                "run_id": "bat_hero_guard",
                "request": request,
                "screenshot": screenshot,
            }
        )
    )
    blueprint = result["final_blueprint"]
    assert blueprint.approved_strategy.expected_stars == 2
    assert any(c.verdict == "rejected" for c in blueprint.claim_audit)


def test_scout_uses_detector_only_when_available() -> None:
    from app.schemas.battle import DefenseDetection

    seen = {}
    found = [DefenseDetection(name="Inferno Tower", category="core", sector="3 o'clock / East", threat_level="high",
                              confidence=0.9, evidence_note="detector")] * 2 + [
             DefenseDetection(name="Cannon", category="point", sector="9 o'clock / West", threat_level="low",
                              confidence=0.8, evidence_note="detector")]

    class WithDetector(MockAIService):
        async def detect_defenses(self, image_path):
            return found

        async def analyze_image(self, request, defenses=None):
            raise AssertionError("vision LLM must not run when the detector works (it slowed the plan)")

        async def generate_structured(self, request):
            seen.setdefault("contexts", []).append(request.context)
            return await super().generate_structured(request)

    screenshot = BaseScreenshotMeta(upload_id="u", filename="b.png", content_type="image/png", size_bytes=1,
                                    width=960, height=540, stored_path="unused.png")
    request = BattleAnalysisRequest(upload_id="u", attacker_town_hall=15, available_heroes=["Archer Queen"])
    result = asyncio.run(build_battle_graph(WithDetector(AIConfig(mode="mock"))).ainvoke(
        {"run_id": "bat_parallel", "request": request, "screenshot": screenshot}))
    tactician_scout = seen["contexts"][0]["scout_report"]
    assert tactician_scout["defenses_by_sector"] == {"Inferno Tower": ["3 o'clock / East"] * 2, "Cannon": ["9 o'clock / West"]}
    assert tactician_scout["key_vulnerabilities"][0] == "Fewest defenses at 9 o'clock / West (1)"  # code, not LLM
    assert result["scout_report"].estimated_town_hall is None  # no TH guess shown (vision read TH17 as TH13)
