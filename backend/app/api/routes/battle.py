"""Battle Intelligence REST endpoints."""

import json
from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.encoders import jsonable_encoder
from fastapi.responses import FileResponse, StreamingResponse

from app.api.deps import get_battle_service
from app.core.errors import AppError
from app.schemas.battle import (
    BaseScreenshotMeta,
    BattleAnalysisRequest,
    BattleAnalysisResponse,
    BattleHistoryItem,
)
from app.schemas.screen import AttackReviewRecord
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


@router.post("/analyze", response_model=None)
async def analyze_war_base(
    request: BattleAnalysisRequest,
    run_id: str | None = Query(default=None, description="Optional client-supplied run_id for WS tracing."),
    stream: bool = Query(default=False, description="NDJSON: the plan first, then the full result."),
    service: BattleService = Depends(get_battle_service),
) -> BattleAnalysisResponse | StreamingResponse:
    """Run Scout -> Tactician -> Critic -> Chief Reviewer analysis on an uploaded base.

    With ?stream=true (the phone bubble) the screen decides the job and the answer is NDJSON lines:
    enemy base: {"stage": "marks", "marks"} (entry arrow + threat rings, ~1 s), {"stage": "plan", "tactician_plan"} as soon as the Tactician is done, then {"stage": "done", "result"};
    home village: {"stage": "village", "hud"}; attack result: {"stage": "review", "review"};
    anything else: {"stage": "other", "message"}; failures: {"stage": "error", "code", "message"}.
    """
    if not stream:
        return await service.analyze_battle(request, run_id=run_id)

    async def lines() -> AsyncIterator[str]:
        try:
            async for step in service.bubble_steps(request, run_id=run_id):
                yield json.dumps(jsonable_encoder(step)) + "\n"
        except AppError as exc:  # headers are already sent: report the error in the stream
            yield json.dumps({"stage": "error", "code": exc.code, "message": exc.message}) + "\n"
        except Exception as exc:  # noqa: BLE001 - same reason; the phone shows the message
            yield json.dumps({"stage": "error", "code": "INTERNAL_ERROR", "message": f"War Room failed: {exc}"}) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")


@router.get("/reviews", response_model=list[AttackReviewRecord])
async def get_attack_reviews(
    limit: int = Query(default=20, ge=1, le=100),
    service: BattleService = Depends(get_battle_service),
) -> list[AttackReviewRecord]:
    """Reviews of finished attacks (tap the bubble on the result screen): good points, mistakes, next time."""
    return service.list_reviews(limit)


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
