"""Village Intelligence domain service."""

import time
from uuid import uuid4

from agents.graphs.village_graph import build_village_graph
from app.ai.base import BaseAIService
from app.db.database import WarRoomRepository, example_village_profile
from app.schemas.screen import VillageHudRecord
from app.schemas.village import VillagePlanResponse, VillageProfile
from app.services.ws_manager import TraceWebSocketManager


class VillageService:
    """Coordinates village profile persistence and Village Intelligence LangGraph."""

    def __init__(
        self,
        repo: WarRoomRepository,
        ai_service: BaseAIService,
        ws: TraceWebSocketManager,
    ) -> None:
        self.repo = repo
        self.ai_service = ai_service
        self.ws = ws

    def get_profile(self, profile_id: str = "default") -> VillageProfile:
        """Fetch or seed the player's village profile."""
        return self.repo.get_or_seed_village_profile(profile_id=profile_id)

    def latest_hud(self) -> VillageHudRecord | None:
        """Builders and resources the phone bubble last read from the home village (None before the first tap)."""
        return self.repo.latest_hud()

    def load_example_profile(self, profile_id: str = "default") -> VillageProfile:
        """Replace the profile with the labelled made-up example village (demo only)."""
        return self.repo.save_village_profile(example_village_profile(profile_id))

    def update_profile(self, profile: VillageProfile) -> VillageProfile:
        """Persist updated player village profile."""
        return self.repo.save_village_profile(profile)

    async def analyze_village(
        self, profile_id: str = "default", run_id: str | None = None
    ) -> VillagePlanResponse:
        """Execute Economy -> War Scheduler -> Chief Reviewer LangGraph."""
        profile = self.get_profile(profile_id=profile_id)
        active_run_id = run_id or f"vil_{uuid4().hex[:10]}"

        graph = build_village_graph(self.ai_service, trace_callback=self.ws.emit)
        final_state: dict = {"run_id": active_run_id, "profile": profile}
        agent_times: dict[str, float] = {}
        last = time.perf_counter()
        async for update in graph.astream(dict(final_state), stream_mode="updates"):
            now = time.perf_counter()  # nodes run one after another: the gap since the last update is this node's time
            for node, values in update.items():
                agent_times[node] = round(now - last, 2)
                final_state.update(values or {})
            last = now

        is_mock = bool(final_state.get("is_mock", self.ai_service.config.mode == "mock"))
        demo_banner = (
            "DEMO / MOCK MODE: Simulated upgrade intelligence. Switch COC_AI_MODE=ollama for local AI inference."
            if is_mock
            else None
        )

        plan = VillagePlanResponse(
            run_id=active_run_id,
            profile_id=profile.profile_id,
            mode=self.ai_service.config.mode,
            is_mock=is_mock,
            demo_banner=demo_banner,
            economy_report=final_state["economy_report"],
            scheduler_report=final_state["scheduler_report"],
            prioritized_upgrades=final_state["prioritized_upgrades"],
            warnings=final_state["warnings"],
            claim_audit=final_state["claim_audit"],
            confidence_level=final_state["confidence_level"],
            summary=final_state["summary"],
            agent_times=agent_times,
        )
        self.repo.save_village_run(plan)
        return plan

    def list_history(self, profile_id: str = "default", limit: int = 10) -> list[VillagePlanResponse]:
        """Return recent Village Intelligence upgrade plans."""
        return self.repo.list_village_runs(profile_id=profile_id, limit=limit)
