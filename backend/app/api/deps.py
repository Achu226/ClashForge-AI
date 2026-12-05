"""FastAPI dependency providers."""

from functools import lru_cache

from app.ai.base import BaseAIService
from app.ai.factory import create_ai_service
from app.core.config import Settings, get_settings
from app.db.database import WarRoomRepository
from app.db.supabase_repo import SupabaseRepository
from app.services.battle_service import BattleService
from app.services.village_service import VillageService
from app.services.ws_manager import ws_manager


@lru_cache
def get_repository() -> WarRoomRepository:
    """Supabase (each user's data) when SUPABASE_URL and SUPABASE_SECRET_KEY are set, else the local SQLite file."""
    settings = get_settings()
    if settings.supabase_url and settings.supabase_secret_key:
        return SupabaseRepository(settings.db_path, settings.supabase_url, settings.supabase_secret_key.get_secret_value())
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
