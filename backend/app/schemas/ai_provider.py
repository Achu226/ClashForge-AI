"""Configurable AI provider contracts separating Ollama integration from mock mode."""

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.common import InferenceMode


class AIConfig(BaseModel):
    """Runtime AI configuration driven by environment variables (no hardcoded models)."""

    mode: InferenceMode = Field(
        default="mock",
        description="Active inference backend: 'ollama' for live local inference or 'mock' for demo mode.",
    )
    ollama_base_url: str = Field(
        default="http://localhost:11434",
        description="Base URL for the local Ollama server.",
    )
    vision_model: str | None = Field(
        default=None,
        description="Configured Ollama vision model name for base screenshot analysis.",
    )
    reasoning_model: str | None = Field(
        default=None,
        description="Configured Ollama text/reasoning model name for agent synthesis.",
    )
    timeout_seconds: float = Field(default=60.0, gt=0.0, le=300.0)


class AIProviderStatus(BaseModel):
    """Live diagnostic status of the configured AI provider."""

    mode: InferenceMode
    available: bool
    configured_vision_model: str | None = None
    configured_reasoning_model: str | None = None
    message: str


class VisionPromptRequest(BaseModel):
    """Normalized request passed into the AI service interface for image analysis."""

    image_path: str
    system_prompt: str
    user_prompt: str
    response_schema_name: str
    metadata: dict[str, Any] = Field(default_factory=dict)


class TextPromptRequest(BaseModel):
    """Normalized request passed into the AI service interface for structured reasoning."""

    system_prompt: str
    user_prompt: str
    response_schema_name: str
    context: dict[str, Any] = Field(default_factory=dict)


class AIResponseEnvelope(BaseModel):
    """Normalized response returned by either OllamaAIService or MockAIService."""

    mode: InferenceMode
    is_mock: bool
    model_used: str | None = None
    raw_text: str | None = None
    structured_data: dict[str, Any]
    latency_ms: int = Field(ge=0)
    warnings: list[str] = Field(default_factory=list)
    status: Literal["ok", "fallback", "error"] = "ok"
