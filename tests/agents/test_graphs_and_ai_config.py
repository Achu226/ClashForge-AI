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
