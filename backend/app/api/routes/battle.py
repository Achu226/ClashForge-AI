"""Battle Intelligence REST endpoints."""

from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import FileResponse

from app.api.deps import get_battle_service
from app.core.errors import AppError
from app.schemas.battle import (
    BaseScreenshotMeta,
    BattleAnalysisRequest,
    BattleAnalysisResponse,
    BattleHistoryItem,
)
from app.services.battle_service import BattleService

router = APIRouter(prefix="/api/v1/battle", tags=["battle"])


@router.post("/upload", response_model=BaseScreenshotMeta)
async def upload_base_screenshot(
    file: UploadFile = File(...),
    service: BattleService = Depends(get_battle_service),
) -> BaseScreenshotMeta:
    """Validate and store an enemy war base screenshot."""
    return await service.upload_screenshot(file)


@router.post("/sample", response_model=BaseScreenshotMeta)
async def load_sample_base(
    service: BattleService = Depends(get_battle_service),
) -> BaseScreenshotMeta:
    """Load the built-in sample TH15 war base screenshot for quick demo testing."""
    return service.load_sample_screenshot()


@router.get("/uploads/{upload_id}/image")
async def get_uploaded_image(
    upload_id: str,
    service: BattleService = Depends(get_battle_service),
) -> FileResponse:
    """Serve a validated uploaded screenshot for frontend preview."""
    meta = service.get_screenshot_meta(upload_id)
    path = Path(meta.stored_path)
    if not path.exists():
        raise AppError(404, "IMAGE_FILE_MISSING", "Uploaded image file is no longer present on disk.")
    return FileResponse(path=path, media_type=meta.content_type, filename=meta.filename)


@router.post("/analyze", response_model=BattleAnalysisResponse)
async def analyze_war_base(
    request: BattleAnalysisRequest,
    run_id: str | None = Query(default=None, description="Optional client-supplied run_id for WS tracing."),
    service: BattleService = Depends(get_battle_service),
) -> BattleAnalysisResponse:
    """Run Scout -> Tactician -> Critic -> Chief Reviewer analysis on an uploaded base."""
    return await service.analyze_battle(request, run_id=run_id)


@router.get("/history", response_model=list[BattleHistoryItem])
async def get_battle_history(
    limit: int = Query(default=20, ge=1, le=100),
    service: BattleService = Depends(get_battle_service),
) -> list[BattleHistoryItem]:
    """List recent Battle Intelligence runs."""
    return service.list_history(limit=limit)


@router.get("/runs/{run_id}", response_model=BattleAnalysisResponse)
async def get_battle_run(
    run_id: str,
    service: BattleService = Depends(get_battle_service),
) -> BattleAnalysisResponse:
    """Retrieve a saved Battle Intelligence analysis by run_id."""
    return service.get_run(run_id)
