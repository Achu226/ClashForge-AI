"""Claude runs the planning agents first; any Claude failure falls back to the local Ollama model."""

import asyncio

import app.ai.ollama_service as svc
from app.ai.claude_service import ClaudeUnusable
from app.schemas.ai_provider import AIConfig, AIResponseEnvelope, TextPromptRequest

REQ = TextPromptRequest(system_prompt="s", user_prompt="u", response_schema_name="CritiqueReport", context={"a": 1})


def _env(model: str) -> AIResponseEnvelope:
    return AIResponseEnvelope(mode="ollama", is_mock=False, model_used=model, structured_data={}, latency_ms=0)


def _service(monkeypatch, claude):
    monkeypatch.setattr(svc, "claude_structured", claude)
    monkeypatch.setattr(svc, "_claude_off_until", 0.0)
    service = svc.OllamaAIService(AIConfig(reasoning_model="coc-critic", claude_api_key="test-key"))

    async def local(payload, model, started):
        return _env(model)

    monkeypatch.setattr(service, "_post_chat", local)
    return service


def test_claude_answers_first(monkeypatch) -> None:
    async def claude(client, model, effort, schema, system, user):
        assert (model, effort, schema.__name__) == ("claude-opus-5-5", "low", "CritiqueReport")
        assert "INPUT DATA" in user  # same context the local model gets
        return _env(model)

    env = asyncio.run(_service(monkeypatch, claude).generate_structured(REQ))
    assert env.model_used == "claude-opus-5-5" and not env.warnings


def test_claude_failure_falls_back_to_local(monkeypatch) -> None:
    async def claude(*args):
        raise ClaudeUnusable("stop_reason=refusal")

    env = asyncio.run(_service(monkeypatch, claude).generate_structured(REQ))
    assert env.model_used == "coc-critic"
    assert env.warnings == ["Claude unavailable (ClaudeUnusable); answered by local model coc-critic."]


def test_no_key_means_local_only() -> None:
    assert svc.OllamaAIService(AIConfig(reasoning_model="coc-critic"))._claude is None


def test_account_error_pauses_claude(monkeypatch) -> None:
    import anthropic
    import httpx2

    calls = []

    async def claude(*args):
        calls.append(1)
        req = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
        raise anthropic.BadRequestError("credit balance is too low", response=httpx2.Response(400, request=req), body=None)

    service = _service(monkeypatch, claude)
    for _ in range(3):  # a fresh service each time, like one per request in the app
        assert asyncio.run(service.generate_structured(REQ)).model_used == "coc-critic"
        service = svc.OllamaAIService(service.config)
        monkeypatch.setattr(service, "_post_chat", lambda p, m, s: asyncio.sleep(0, result=_env(m)))
    assert len(calls) == 1  # no credits: asked once, then local only for 5 minutes
