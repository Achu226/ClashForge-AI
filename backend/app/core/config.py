"""Application settings loaded from environment variables via pydantic-settings."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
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
    coc_ai_mode: InferenceMode = Field(default="ollama", alias="COC_AI_MODE")  # mock only when set explicitly
    ollama_base_url: str = Field(default="http://127.0.0.1:11434", alias="OLLAMA_BASE_URL")
    ollama_vision_model: str | None = Field(default=None, alias="OLLAMA_VISION_MODEL")
    ollama_reasoning_model: str | None = Field(default=None, alias="OLLAMA_REASONING_MODEL")
    # Optional per-agent models; each falls back to the vision/reasoning model when unset.
    ollama_scout_model: str | None = Field(default=None, alias="OLLAMA_SCOUT_MODEL")
    ollama_tactician_model: str | None = Field(default=None, alias="OLLAMA_TACTICIAN_MODEL")
    ollama_critic_model: str | None = Field(default=None, alias="OLLAMA_CRITIC_MODEL")
    ollama_economy_model: str | None = Field(default=None, alias="OLLAMA_ECONOMY_MODEL")
    ollama_war_scheduler_model: str | None = Field(default=None, alias="OLLAMA_WAR_SCHEDULER_MODEL")
    ollama_timeout_seconds: float = Field(default=60.0, alias="OLLAMA_TIMEOUT_SECONDS")
    # Trained YOLO defense detector (ONNX) used by the Scout in ollama mode; ignored if the file is missing.
    scout_detector_path: Path = Field(default=PROJECT_ROOT / "models" / "coc_defenses.onnx", alias="SCOUT_DETECTOR_PATH")
    # Claude for the planning agents (Tactician, Critic, Economy, War Scheduler); unset = local models only.
    anthropic_api_key: SecretStr | None = Field(default=None, alias="ANTHROPIC_API_KEY")
    claude_model: str = Field(default="claude-opus-5-5", alias="CLAUDE_MODEL")
    claude_effort: str = Field(default="low", alias="CLAUDE_EFFORT")

    # Official Clash of Clans API key (developer.clashofclans.com, locked to this laptop's public IP); unset = no account link.
    coc_api_token: SecretStr | None = Field(default=None, alias="COC_API_TOKEN")
    coc_api_url: str = Field(default="https://api.clashofclans.com/v1", alias="COC_API_URL")

    # Local storage paths
    # Phone away from USB: the internet tunnel (backend/scripts/tunnel.py) and its key
    war_room_api_key: SecretStr | None = Field(default=None, alias="WAR_ROOM_API_KEY")
    relay_topic: str | None = Field(default=None, alias="WAR_ROOM_RELAY_TOPIC")
    tunnel_url_file: Path = Field(default=PROJECT_ROOT / "data" / "tunnel_url.txt", alias="WAR_ROOM_TUNNEL_FILE")

    # Login and user data: Firebase checks who signs in (Google), Supabase keeps each user's data. Unset = local only.
    firebase_project_id: str | None = Field(default=None, alias="FIREBASE_PROJECT_ID")
    supabase_url: str | None = Field(default=None, alias="SUPABASE_URL")
    supabase_secret_key: SecretStr | None = Field(default=None, alias="SUPABASE_SECRET_KEY")

    db_path: Path = Field(default=PROJECT_ROOT / "data" / "war_room.db", alias="WAR_ROOM_DB_PATH")
    upload_dir: Path = Field(default=PROJECT_ROOT / "data" / "uploads", alias="WAR_ROOM_UPLOAD_DIR")
    samples_dir: Path = Field(default=PROJECT_ROOT / "data" / "samples", alias="WAR_ROOM_SAMPLES_DIR")

    # Local frontend dev origins
    cors_origins: list[str] = Field(
        default=["http://localhost:5173", "http://127.0.0.1:5173"],
        alias="CORS_ORIGINS",
    )

    # Authentication, Google OAuth & SMTP Password Recovery
    auth_secret_key: SecretStr | None = Field(default=None, alias="AUTH_SECRET_KEY")
    google_client_id: str | None = Field(default=None, alias="GOOGLE_CLIENT_ID")
    google_client_secret: SecretStr | None = Field(default=None, alias="GOOGLE_CLIENT_SECRET")
    smtp_host: str | None = Field(default=None, alias="SMTP_HOST")
    smtp_port: int = Field(default=587, alias="SMTP_PORT")
    smtp_user: str | None = Field(default=None, alias="SMTP_USER")
    smtp_password: SecretStr | None = Field(default=None, alias="SMTP_PASSWORD")
    smtp_from: str | None = Field(default=None, alias="SMTP_FROM")
    frontend_base_url: str = Field(default="http://localhost:5173", alias="FRONTEND_BASE_URL")

    def to_ai_config(self) -> AIConfig:
        """Build the immutable AIConfig contract for AI providers."""
        return AIConfig(
            mode=self.coc_ai_mode,
            ollama_base_url=self.ollama_base_url.rstrip("/"),
            vision_model=self.ollama_vision_model or None,
            reasoning_model=self.ollama_reasoning_model or None,
            agent_models={
                schema: model
                for schema, model in {
                    "ScoutReport": self.ollama_scout_model,
                    "TacticianPlan": self.ollama_tactician_model,
                    "CritiqueReport": self.ollama_critic_model,
                    "EconomyRecommendation": self.ollama_economy_model,
                    "ScheduleRecommendation": self.ollama_war_scheduler_model,
                }.items()
                if model
            },
            timeout_seconds=self.ollama_timeout_seconds,
            detector_path=str(self.scout_detector_path) if self.scout_detector_path.is_file() else None,
            claude_api_key=self.anthropic_api_key if self.anthropic_api_key and self.anthropic_api_key.get_secret_value() else None,
            claude_model=self.claude_model,
            claude_effort=self.claude_effort,
        )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
