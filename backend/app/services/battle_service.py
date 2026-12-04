"""Battle Intelligence domain service."""

import asyncio
import time
from collections.abc import AsyncIterator
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from PIL import Image, ImageDraw

from agents.graphs.battle_graph import attack_marks, build_battle_graph
from app.ai.base import BaseAIService
from app.ai.screen import is_home_village
from app.core.errors import AppError
from app.db.database import WarRoomRepository
from app.schemas.battle import (
    BaseScreenshotMeta,
    BattleAnalysisRequest,
    BattleAnalysisResponse,
    BattleHistoryItem,
    TacticianPlan,
)
from app.schemas.screen import AttackReviewRecord, VillageHudRecord
from app.services.ws_manager import TraceWebSocketManager
from app.utils.image_validator import validate_and_save_image_bytes, validate_and_save_upload

MIN_BASE_DEFENSES = 5  # fewer detector boxes: not an enemy base (result screen, menu, loading screen)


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


_background: set[asyncio.Task] = set()  # keeps fire-and-forget tasks alive until done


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
        # Speed: load the Scout model while the player picks heroes, so Analyze starts without the 6 s load.
        task = asyncio.create_task(self.ai_service.warm_up("ScoutReport"))
        _background.add(task)
        task.add_done_callback(_background.discard)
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
        async for step in self.analyze_battle_steps(request, run_id):
            result = step
        return result  # type: ignore[return-value]  # the last step is always the response

    async def bubble_steps(self, request: BattleAnalysisRequest, run_id: str | None = None) -> AsyncIterator[dict]:
        """One bubble tap: what is on the screen decides the job (stage = village, review, other, or plan + done)."""
        shot = self.get_screenshot_meta(request.upload_id)
        if await asyncio.to_thread(is_home_village, shot.stored_path):
            hud = await self.ai_service.read_village_hud(shot.stored_path)
            self.repo.save_hud(VillageHudRecord(**hud.model_dump(), upload_id=shot.upload_id))
            await self.ws.notify("hud")
            yield {"stage": "village", "hud": hud}
            return
        defenses = await self.ai_service.detect_defenses(shot.stored_path)  # cached: the Scout reuses it
        if defenses is not None and len(defenses) < MIN_BASE_DEFENSES:  # not a base: maybe an attack result
            last = self.repo.latest_battle_run()
            if last and datetime.now(timezone.utc) - last.created_at > timedelta(hours=1):
                last = None  # an old plan is not the plan for this attack
            plan = None
            if last:
                s = last.final_blueprint.approved_strategy
                plan = {"strategy": s.strategy_name,
                        "army": [f"{t.count} {t.name}" for t in s.army_composition],
                        "spells": [f"{t.count} {t.name}" for t in s.spells], "heroes": s.hero_roles,
                        "phases": [f"{p.title}: {p.entry_sector}, {p.objective}" for p in s.phases]}
            review = await self.ai_service.review_attack(shot.stored_path, plan)
            if not review.is_attack_result:
                yield {"stage": "other", "message": "Open an enemy base, your village or an attack result, then tap."}
                return
            record = AttackReviewRecord(**review.model_dump(), review_id=f"rev_{uuid4().hex[:10]}",
                                        upload_id=shot.upload_id, plan_run_id=last.run_id if last else None,
                                        plan_name=plan["strategy"] if plan else None,
                                        plan_expected_stars=s.expected_stars if last else None,
                                        plan_expected_pct=s.expected_destruction_pct if last else None)
            self.repo.save_review(record)
            await self.ws.notify("review")
            yield {"stage": "review", "review": record}
            return
        if defenses:  # ~1 s after the tap: the phone draws the entry arrow and threat rings before the plan
            yield {"stage": "marks", "marks": attack_marks(defenses, shot.width, shot.height)}
        async for step in self.analyze_battle_steps(request, run_id):
            if isinstance(step, BattleAnalysisResponse):
                yield {"stage": "done", "result": step}
            else:
                yield {"stage": "plan", "tactician_plan": step}

    def list_reviews(self, limit: int = 20) -> list[AttackReviewRecord]:
        return self.repo.list_reviews(limit)

    async def analyze_battle_steps(
        self, request: BattleAnalysisRequest, run_id: str | None = None
    ) -> AsyncIterator[TacticianPlan | BattleAnalysisResponse]:
        """Same run, step by step: the Tactician's plan (army already fixed by code) first, the full response last.

        The phone shows the plan ~4 s before the Critic and Chief finish (a 2:30 attack clock).
        """
        screenshot = self.get_screenshot_meta(request.upload_id)
        active_run_id = run_id or f"bat_{uuid4().hex[:10]}"

        graph = build_battle_graph(self.ai_service, trace_callback=self.ws.emit)
        final_state: dict = {"run_id": active_run_id, "request": request, "screenshot": screenshot}
        agent_times: dict[str, float] = {}
        last = time.perf_counter()
        async for update in graph.astream(final_state, stream_mode="updates"):
            now = time.perf_counter()  # nodes run one after another: the gap since the last update is this node's time
            for node, values in update.items():
                agent_times[node] = round(now - last, 2)
                final_state.update(values or {})
                if node == "battle_tactician":
                    yield values["tactician_plan"]
            last = time.perf_counter()  # the phone's draft send is not agent time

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
            agent_times=agent_times,
        )
        self.repo.save_battle_run(response)
        await self.ws.notify("battle")
        yield response

    def get_run(self, run_id: str) -> BattleAnalysisResponse:
        """Fetch saved Battle Intelligence run."""
        run = self.repo.get_battle_run(run_id)
        if run is None:
            raise AppError(404, "BATTLE_RUN_NOT_FOUND", f"Battle run '{run_id}' was not found.")
        return run

    def list_history(self, limit: int = 20) -> list[BattleHistoryItem]:
        """Return recent Battle Intelligence runs."""
        return self.repo.list_battle_history(limit=limit)
