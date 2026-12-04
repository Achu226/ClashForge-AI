"""Configurable AI provider contracts separating Ollama integration from mock mode."""

from typing import Any, Literal

from pydantic import BaseModel, Field, SecretStr

from app.schemas.common import InferenceMode


class AIConfig(BaseModel):
    """Runtime AI configuration driven by environment variables (no hardcoded models)."""

    mode: InferenceMode = Field(
        default="ollama",
        description="Active inference backend: 'ollama' for live local inference, 'mock' only for tests/offline demo.",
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
    agent_models: dict[str, str] = Field(
        default_factory=dict,
        description="Per-agent model override keyed by response schema name (e.g. 'TacticianPlan').",
    )
    timeout_seconds: float = Field(default=60.0, gt=0.0, le=300.0)
    detector_path: str | None = Field(
        default=None, description="ONNX defense detector for the Scout (ollama mode); None disables it."
    )
    claude_api_key: SecretStr | None = Field(
        default=None, description="Anthropic API key; when set, Claude runs the planning agents (local = backup)."
    )
    claude_model: str = "claude-opus-5-5"
    claude_effort: Literal["low", "medium", "high", "xhigh", "max"] = "low"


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
