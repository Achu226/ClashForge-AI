"""FastAPI dependency providers."""

from functools import lru_cache

from app.ai.base import BaseAIService
from app.ai.factory import create_ai_service
from app.core.config import Settings, get_settings
from app.db.database import WarRoomRepository
from app.services.battle_service import BattleService
from app.services.village_service import VillageService
from app.services.ws_manager import ws_manager


@lru_cache
def get_repository() -> WarRoomRepository:
    """Return singleton SQLite repository initialized from Settings."""
    settings = get_settings()
    return WarRoomRepository(settings.db_path)


def get_ai_service() -> BaseAIService:
    """Return active AI service configured from environment."""
    settings: Settings = get_settings()
    return create_ai_service(settings.to_ai_config())


def get_battle_service() -> BattleService:
    """Construct BattleService with configured repository, AI service, and WS manager."""
    settings = get_settings()
    return BattleService(
        repo=get_repository(),
        ai_service=get_ai_service(),
        ws=ws_manager,
        upload_dir=settings.upload_dir,
        samples_dir=settings.samples_dir,
    )


def get_village_service() -> VillageService:
    """Construct VillageService with configured repository, AI service, and WS manager."""
    return VillageService(
        repo=get_repository(),
        ai_service=get_ai_service(),
        ws=ws_manager,
    )
