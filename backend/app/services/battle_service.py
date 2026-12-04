"""Battle Intelligence domain service."""

from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from PIL import Image, ImageDraw

from agents.graphs.battle_graph import build_battle_graph
from app.ai.base import BaseAIService
from app.core.errors import AppError
from app.db.database import WarRoomRepository
from app.schemas.battle import (
    BaseScreenshotMeta,
    BattleAnalysisRequest,
    BattleAnalysisResponse,
    BattleHistoryItem,
)
from app.services.ws_manager import TraceWebSocketManager
from app.utils.image_validator import validate_and_save_image_bytes, validate_and_save_upload


def ensure_sample_base_image(samples_dir: Path) -> Path:
    """Create a synthetic tactical war-base sample PNG if one does not exist yet."""
    samples_dir.mkdir(parents=True, exist_ok=True)
    sample_path = samples_dir / "sample_th15_war_base.png"
    if sample_path.exists():
        return sample_path

    img = Image.new("RGB", (960, 540), color=(11, 17, 27))
    draw = ImageDraw.Draw(img)

    # Tactical grid lines
    for x in range(0, 960, 48):
        draw.line([(x, 0), (x, 540)], fill=(22, 34, 52), width=1)
    for y in range(0, 540, 48):
        draw.line([(0, y), (960, y)], fill=(22, 34, 52), width=1)

    # Outer walls diamond-like tactical box
    draw.rectangle([160, 70, 800, 470], outline=(56, 189, 248), width=3)
    draw.rectangle([280, 140, 680, 400], outline=(37, 99, 235), width=2)

    # Key defense markers for visual clarity in demo preview
    markers = [
        (480, 270, 28, (244, 63, 94), "TH15 / CORE"),
        (330, 185, 20, (245, 158, 11), "EAGLE 11H"),
        (240, 270, 18, (245, 158, 11), "SCATTER 9H"),
        (710, 270, 18, (245, 158, 11), "SINGLE INF 3H"),
        (480, 345, 18, (56, 189, 248), "MONOLITH"),
        (600, 185, 16, (16, 185, 129), "1H MOAT"),
    ]
    for cx, cy, r, color, label in markers:
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=3)
        draw.text((cx - 32, cy + r + 6), label, fill=color)

    draw.text((24, 20), "COC AI WAR ROOM // SAMPLE TH15 ANTI-3 STAR WAR BASE", fill=(148, 163, 184))
    img.save(sample_path, format="PNG")
    return sample_path


class BattleService:
    """Coordinates screenshot uploads, LangGraph execution, and Battle history."""

    def __init__(
        self,
        repo: WarRoomRepository,
        ai_service: BaseAIService,
        ws: TraceWebSocketManager,
        upload_dir: Path,
        samples_dir: Path,
    ) -> None:
        self.repo = repo
        self.ai_service = ai_service
        self.ws = ws
        self.upload_dir = upload_dir
        self.samples_dir = samples_dir

    async def upload_screenshot(self, file: UploadFile) -> BaseScreenshotMeta:
        """Validate, store, and register an uploaded war base screenshot."""
        meta = await validate_and_save_upload(file, self.upload_dir)
        self.repo.save_upload(meta)
        return meta

    def load_sample_screenshot(self) -> BaseScreenshotMeta:
        """Register the built-in sample war base screenshot as a validated upload."""
        sample_path = ensure_sample_base_image(self.samples_dir)
        meta = validate_and_save_image_bytes(
            raw_bytes=sample_path.read_bytes(),
            original_filename=sample_path.name,
            declared_content_type="image/png",
            upload_dir=self.upload_dir,
        )
        self.repo.save_upload(meta)
        return meta

    def get_screenshot_meta(self, upload_id: str) -> BaseScreenshotMeta:
        """Look up uploaded screenshot metadata or raise 404."""
        meta = self.repo.get_upload(upload_id)
        if meta is None:
            raise AppError(404, "UPLOAD_NOT_FOUND", f"No uploaded base found with id '{upload_id}'.")
        return meta

    async def analyze_battle(
        self, request: BattleAnalysisRequest, run_id: str | None = None
    ) -> BattleAnalysisResponse:
        """Execute the 4-node Battle Intelligence LangGraph and persist the result."""
        screenshot = self.get_screenshot_meta(request.upload_id)
        active_run_id = run_id or f"bat_{uuid4().hex[:10]}"

        graph = build_battle_graph(self.ai_service, trace_callback=self.ws.emit)
        final_state = await graph.ainvoke(
            {
                "run_id": active_run_id,
                "request": request,
                "screenshot": screenshot,
            }
        )

        is_mock = bool(final_state.get("is_mock", self.ai_service.config.mode == "mock"))
        demo_banner = (
            "DEMO / MOCK MODE: Simulated multi-agent analysis. Switch COC_AI_MODE=ollama for local AI inference."
            if is_mock
            else None
        )

        response = BattleAnalysisResponse(
            run_id=active_run_id,
            upload_id=request.upload_id,
            mode=self.ai_service.config.mode,
            is_mock=is_mock,
            demo_banner=demo_banner,
            scout_report=final_state["scout_report"],
            tactician_plan=final_state["tactician_plan"],
            critique_report=final_state["critique_report"],
            final_blueprint=final_state["final_blueprint"],
        )
        self.repo.save_battle_run(response)
        return response

    def get_run(self, run_id: str) -> BattleAnalysisResponse:
        """Fetch saved Battle Intelligence run."""
        run = self.repo.get_battle_run(run_id)
        if run is None:
            raise AppError(404, "BATTLE_RUN_NOT_FOUND", f"Battle run '{run_id}' was not found.")
        return run

    def list_history(self, limit: int = 20) -> list[BattleHistoryItem]:
        """Return recent Battle Intelligence runs."""
        return self.repo.list_battle_history(limit=limit)
