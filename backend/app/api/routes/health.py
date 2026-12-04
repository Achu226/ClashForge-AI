"""Health and AI provider readiness endpoints."""

from fastapi import APIRouter, Depends, Request

from app.ai.base import BaseAIService
from app.api.deps import get_ai_service, get_repository
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.remote_guard import is_remote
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


AGENTS = [  # (graph node, name, job)
    ("scout", "Scout", "Finds every defense on the enemy base (YOLO detector)"),
    ("battle_tactician", "Tactician", "Writes the attack plan: army, spells, heroes, phases"),
    ("critic", "Critic", "Stress-tests the plan for traps and weak assumptions"),
    ("economy", "Economy", "Checks resources and what upgrades you can afford"),
    ("war_scheduler", "War Scheduler", "Orders upgrades around clan war and builder time"),
]


@router.get("/api/v1/ai/agents")
async def agent_times(repo: WarRoomRepository = Depends(get_repository)) -> list[dict]:
    """The 5 agents with how long each took: last run and average over the last 20 runs that recorded times."""
    runs = [r.agent_times for r in repo.recent_battle_runs(20)] + [r.agent_times for r in repo.list_village_runs(limit=20)]
    out = []
    for node, name, job in AGENTS:
        times = [t[node] for t in runs if node in t]  # runs come newest first
        out.append({"id": node, "name": name, "job": job, "runs": len(times),
                    "last_s": times[0] if times else None,
                    "avg_s": round(sum(times) / len(times), 2) if times else None})
    return out


@router.get("/api/v1/connect")
async def connect_info(request: Request) -> dict:
    """Pairing for the phone on USB: the tunnel address, the key and the relay topic. Never sent over the tunnel."""
    if is_remote(request.scope):
        raise AppError(403, "PAIR_OVER_USB", "Pair the phone over USB: the key is not sent over the internet.")
    s = get_settings()
    url = s.tunnel_url_file.read_text(encoding="utf-8").strip() if s.tunnel_url_file.exists() else None
    key = s.war_room_api_key.get_secret_value() if s.war_room_api_key else None
    return {"tunnel_url": url or None, "key": key, "relay_topic": s.relay_topic}


@router.get("/api/v1/ai/status", response_model=AIProviderStatus)
async def ai_provider_status(
    ai_service: BaseAIService = Depends(get_ai_service),
) -> AIProviderStatus:
    """Return active AI provider mode and configuration readiness."""
    return await ai_service.health_check()
