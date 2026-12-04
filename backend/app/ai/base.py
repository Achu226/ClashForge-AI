"""Abstract AI service interface shared by MockAIService and teammate OllamaAIService."""

from abc import ABC, abstractmethod

from app.schemas.ai_provider import (
    AIConfig,
    AIProviderStatus,
    AIResponseEnvelope,
    TextPromptRequest,
    VisionPromptRequest,
)
from app.core.errors import AppError
from app.schemas.battle import DefenseDetection
from app.schemas.screen import AttackReview, VillageHud


class BaseAIService(ABC):
    """Protocol implemented by all inference providers."""

    def __init__(self, config: AIConfig) -> None:
        self.config = config

    @abstractmethod
    async def health_check(self) -> AIProviderStatus:
        """Check whether the configured AI backend is reachable and configured."""

    @abstractmethod
    async def analyze_image(
        self, request: VisionPromptRequest, defenses: list[DefenseDetection] | None = None
    ) -> AIResponseEnvelope:
        """Run vision analysis on an enemy war base screenshot (`defenses`: already found by detect_defenses)."""

    async def read_village_hud(self, image_path: str) -> VillageHud:
        """Builders and resources from a home-village screenshot."""
        raise AppError(503, "NOT_AVAILABLE", "Reading the village screen needs COC_AI_MODE=ollama.")

    async def review_attack(self, image_path: str, plan: dict | None) -> AttackReview:
        """Read an attack-result screen and compare it with the War Room's plan (None if no plan was given)."""
        raise AppError(503, "NOT_AVAILABLE", "Attack review needs COC_AI_MODE=ollama.")

    async def detect_defenses(self, image_path: str) -> list[DefenseDetection] | None:
        """Defenses from a trained detector, or None when this provider has none (the Scout LLM lists them)."""
        return None

    @abstractmethod
    async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
        """Generate structured JSON output for agent reasoning steps."""

    async def warm_up(self, schema_name: str) -> None:
        """Optionally preload the model for an agent so its first call is faster (no-op by default)."""
