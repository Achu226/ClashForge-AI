"""Application settings loaded from environment variables via pydantic-settings."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.schemas.ai_provider import AIConfig
from app.schemas.common import InferenceMode

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Runtime configuration for Clash of Clans AI War Room backend."""

    model_config = SettingsConfigDict(
        env_file=(str(PROJECT_ROOT / ".env"), str(PROJECT_ROOT / "backend" / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Clash of Clans AI War Room API"
    api_prefix: str = "/api/v1"

    # AI provider settings — never hardcode model names
    coc_ai_mode: InferenceMode = Field(default="mock", alias="COC_AI_MODE")
    ollama_base_url: str = Field(default="http://127.0.0.1:11434", alias="OLLAMA_BASE_URL")
    ollama_vision_model: str | None = Field(default=None, alias="OLLAMA_VISION_MODEL")
    ollama_reasoning_model: str | None = Field(default=None, alias="OLLAMA_REASONING_MODEL")
    ollama_timeout_seconds: float = Field(default=60.0, alias="OLLAMA_TIMEOUT_SECONDS")

    # Local storage paths
    db_path: Path = Field(default=PROJECT_ROOT / "data" / "war_room.db", alias="WAR_ROOM_DB_PATH")
    upload_dir: Path = Field(default=PROJECT_ROOT / "data" / "uploads", alias="WAR_ROOM_UPLOAD_DIR")
    samples_dir: Path = Field(default=PROJECT_ROOT / "data" / "samples", alias="WAR_ROOM_SAMPLES_DIR")

    # Local frontend dev origins
    cors_origins: list[str] = Field(
        default=["http://localhost:5173", "http://127.0.0.1:5173"],
        alias="CORS_ORIGINS",
    )

    def to_ai_config(self) -> AIConfig:
        """Build the immutable AIConfig contract for AI providers."""
        return AIConfig(
            mode=self.coc_ai_mode,
            ollama_base_url=self.ollama_base_url.rstrip("/"),
            vision_model=self.ollama_vision_model or None,
            reasoning_model=self.ollama_reasoning_model or None,
            timeout_seconds=self.ollama_timeout_seconds,
        )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
