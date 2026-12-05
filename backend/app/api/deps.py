"""FastAPI dependency providers."""

from functools import lru_cache

from fastapi import Depends, Header

from app.ai.base import BaseAIService
from app.ai.factory import create_ai_service
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import decode_access_token, hash_token, resolve_jwt_secret
from app.db.database import WarRoomRepository
<<<<<<< HEAD
from app.db.supabase_repo import SupabaseRepository
=======
from app.schemas.auth import UserPublic
>>>>>>> 77d5d56 (Updated project)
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


def get_jwt_secret() -> bytes:
    """Resolve JWT signing secret from environment or persistent local secret file."""
    settings = get_settings()
    raw = settings.auth_secret_key.get_secret_value() if settings.auth_secret_key else None
    return resolve_jwt_secret(raw, settings.db_path.parent)


def _row_to_user_public(row: dict) -> UserPublic:
    return UserPublic(
        user_id=row["user_id"],
        full_name=row["full_name"],
        username=row["username"],
        email=row["email"],
        account_type=row["account_type"],
        is_demo=bool(row["is_demo"]),
        created_at=row["created_at"],
    )


def get_optional_user(
    authorization: str | None = Header(default=None),
    repo: WarRoomRepository = Depends(get_repository),
) -> UserPublic | None:
    """Return authenticated user if Bearer token is present and valid, else None."""
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization[7:].strip()
    if not token:
        return None
    if repo.is_token_revoked(hash_token(token)):
        raise AppError(401, "TOKEN_REVOKED", "Your session has ended. Please sign in again.")
    claims = decode_access_token(token, get_jwt_secret())
    if not claims or not claims.get("sub"):
        raise AppError(401, "INVALID_TOKEN", "Session expired or invalid. Please sign in again.")
    row = repo.get_user_by_id(str(claims["sub"]))
    if not row:
        raise AppError(401, "USER_NOT_FOUND", "Account no longer exists.")
    return _row_to_user_public(row)


def get_current_user(user: UserPublic | None = Depends(get_optional_user)) -> UserPublic:
    """Require an authenticated user session."""
    if user is None:
        raise AppError(401, "UNAUTHORIZED", "Authentication required. Please sign in.")
    return user


def enforce_non_demo(user: UserPublic | None = Depends(get_optional_user)) -> None:
    """Block mutations when an authenticated demo account attempts to alter real user data."""
    if user is not None and user.is_demo:
        raise AppError(
            403,
            "DEMO_READ_ONLY",
            "Demo Mode is read-only. Create a free account to save village settings or modify data.",
        )
