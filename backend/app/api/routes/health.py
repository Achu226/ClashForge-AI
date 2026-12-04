"""Health and AI provider readiness endpoints."""

from fastapi import APIRouter, Depends

from app.ai.base import BaseAIService
from app.api.deps import get_ai_service, get_repository
from app.db.database import WarRoomRepository
from app.schemas.ai_provider import AIProviderStatus
from app.schemas.common import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(
    repo: WarRoomRepository = Depends(get_repository),
    ai_service: BaseAIService = Depends(get_ai_service),
) -> HealthResponse:
    """Return service, database, and AI provider readiness."""
    db_ready = repo.check_ready()
    ai_status = await ai_service.health_check()
    overall = "ok" if db_ready and ai_status.available else "degraded"
    return HealthResponse(
        status=overall,
        ai_mode=ai_status.mode,
        ai_provider_ready=ai_status.available,
        ai_provider_detail=ai_status.message,
        db_ready=db_ready,
    )


@router.get("/api/v1/ai/status", response_model=AIProviderStatus)
async def ai_provider_status(
    ai_service: BaseAIService = Depends(get_ai_service),
) -> AIProviderStatus:
    """Return active AI provider mode and configuration readiness."""
    return await ai_service.health_check()
