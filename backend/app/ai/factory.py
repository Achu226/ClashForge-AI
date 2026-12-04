"""Factory resolving the active BaseAIService from configuration."""

from app.ai.base import BaseAIService
from app.ai.mock_service import MockAIService
from app.ai.ollama_service import OllamaAIService
from app.schemas.ai_provider import AIConfig


def create_ai_service(config: AIConfig) -> BaseAIService:
    """Instantiate MockAIService or OllamaAIService based strictly on config.mode."""
    if config.mode == "ollama":
        return OllamaAIService(config)
    return MockAIService(config)
