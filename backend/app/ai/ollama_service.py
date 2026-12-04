"""Local Ollama AI service adapter (configured strictly via environment variables)."""

import base64
import json
import time
from pathlib import Path
from urllib.parse import urlparse

import httpx

from app.ai.base import BaseAIService
from app.core.errors import AppError
from app.schemas.ai_provider import (
    AIConfig,
    AIProviderStatus,
    AIResponseEnvelope,
    TextPromptRequest,
    VisionPromptRequest,
)


def _ensure_local_ollama_url(base_url: str) -> None:
    """Enforce that Ollama remains local-only and is not exposed to public hosts."""
    parsed = urlparse(base_url)
    if parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
        raise AppError(
            400,
            "OLLAMA_NON_LOCAL_HOST",
            "Ollama base URL must target localhost/127.0.0.1 only.",
            {"configured_host": parsed.hostname},
        )


class OllamaAIService(BaseAIService):
    """
    Teammate-extensible adapter for local Ollama inference.
    Never hardcodes model names; relies strictly on AIConfig.
    """

    def __init__(self, config: AIConfig) -> None:
        super().__init__(config)
        _ensure_local_ollama_url(self.config.ollama_base_url)

    async def health_check(self) -> AIProviderStatus:
        """Verify local Ollama reachability and model configuration."""
        if not self.config.vision_model or not self.config.reasoning_model:
            return AIProviderStatus(
                mode="ollama",
                available=False,
                configured_vision_model=self.config.vision_model,
                configured_reasoning_model=self.config.reasoning_model,
                message="Ollama mode active, but OLLAMA_VISION_MODEL or OLLAMA_REASONING_MODEL is not configured.",
            )

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(f"{self.config.ollama_base_url}/api/tags")
                resp.raise_for_status()
                models = [m.get("name", "") for m in resp.json().get("models", [])]
            return AIProviderStatus(
                mode="ollama",
                available=True,
                configured_vision_model=self.config.vision_model,
                configured_reasoning_model=self.config.reasoning_model,
                message=f"Connected to local Ollama ({len(models)} installed model(s) detected).",
            )
        except httpx.HTTPError as exc:
            return AIProviderStatus(
                mode="ollama",
                available=False,
                configured_vision_model=self.config.vision_model,
                configured_reasoning_model=self.config.reasoning_model,
                message=f"Local Ollama server unreachable at {self.config.ollama_base_url}: {exc}",
            )

    async def analyze_image(self, request: VisionPromptRequest) -> AIResponseEnvelope:
        """Invoke configured Ollama vision model on the screenshot."""
        if not self.config.vision_model:
            raise AppError(
                503,
                "OLLAMA_MODEL_NOT_CONFIGURED",
                "OLLAMA_VISION_MODEL must be set in environment when COC_AI_MODE=ollama.",
            )

        image_bytes = Path(request.image_path).read_bytes()
        encoded = base64.b64encode(image_bytes).decode("ascii")
        started = time.perf_counter()

        payload = {
            "model": self.config.vision_model,
            "stream": False,
            "format": "json",
            "messages": [
                {"role": "system", "content": request.system_prompt},
                {"role": "user", "content": request.user_prompt, "images": [encoded]},
            ],
        }
        return await self._post_chat(payload, self.config.vision_model, started)

    async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
        """Invoke configured Ollama reasoning model for JSON output."""
        if not self.config.reasoning_model:
            raise AppError(
                503,
                "OLLAMA_MODEL_NOT_CONFIGURED",
                "OLLAMA_REASONING_MODEL must be set in environment when COC_AI_MODE=ollama.",
            )

        started = time.perf_counter()
        payload = {
            "model": self.config.reasoning_model,
            "stream": False,
            "format": "json",
            "messages": [
                {"role": "system", "content": request.system_prompt},
                {"role": "user", "content": request.user_prompt},
            ],
        }
        return await self._post_chat(payload, self.config.reasoning_model, started)

    async def _post_chat(
        self, payload: dict, model_name: str, started: float
    ) -> AIResponseEnvelope:
        """Execute Ollama /api/chat request and parse structured JSON."""
        try:
            async with httpx.AsyncClient(timeout=self.config.timeout_seconds) as client:
                resp = await client.post(f"{self.config.ollama_base_url}/api/chat", json=payload)
                resp.raise_for_status()
                body = resp.json()
        except httpx.HTTPError as exc:
            raise AppError(
                503,
                "OLLAMA_INFERENCE_FAILED",
                f"Ollama request failed: {exc}",
                {"model": model_name},
            ) from exc

        content = body.get("message", {}).get("content", "{}")
        try:
            structured = json.loads(content)
        except json.JSONDecodeError as exc:
            raise AppError(
                502,
                "OLLAMA_INVALID_JSON",
                "Ollama returned non-JSON content for structured schema request.",
                {"model": model_name, "error": str(exc)},
            ) from exc

        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return AIResponseEnvelope(
            mode="ollama",
            is_mock=False,
            model_used=model_name,
            raw_text=content,
            structured_data=structured,
            latency_ms=elapsed_ms,
        )
