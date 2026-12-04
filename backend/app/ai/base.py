"""Abstract AI service interface shared by MockAIService and teammate OllamaAIService."""

from abc import ABC, abstractmethod

from app.schemas.ai_provider import (
    AIConfig,
    AIProviderStatus,
    AIResponseEnvelope,
    TextPromptRequest,
    VisionPromptRequest,
)


class BaseAIService(ABC):
    """Protocol implemented by all inference providers."""

    def __init__(self, config: AIConfig) -> None:
        self.config = config

    @abstractmethod
    async def health_check(self) -> AIProviderStatus:
        """Check whether the configured AI backend is reachable and configured."""

    @abstractmethod
    async def analyze_image(self, request: VisionPromptRequest) -> AIResponseEnvelope:
        """Run vision analysis on an enemy war base screenshot."""

    @abstractmethod
    async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
        """Generate structured JSON output for agent reasoning steps."""
