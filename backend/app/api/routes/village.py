"""Village Intelligence REST endpoints."""

from fastapi import APIRouter, Depends, Query

from app.api.deps import enforce_non_demo, get_village_service
from app.schemas.screen import VillageHudRecord
from app.schemas.village import VillagePlanResponse, VillageProfile
from app.services.village_service import VillageService

router = APIRouter(prefix="/api/v1/village", tags=["village"])


@router.get("/profile", response_model=VillageProfile)
async def get_village_profile(
    profile_id: str = Query(default="default"),
    service: VillageService = Depends(get_village_service),
) -> VillageProfile:
    """Fetch the player's village profile (an empty one on first call)."""
    return service.get_profile(profile_id=profile_id)


@router.put("/profile", response_model=VillageProfile)
async def update_village_profile(
    profile: VillageProfile,
    _: None = Depends(enforce_non_demo),
    service: VillageService = Depends(get_village_service),
) -> VillageProfile:
    """Persist an updated player village profile."""
    return service.update_profile(profile)


@router.post("/profile/example", response_model=VillageProfile)
async def load_example_village_profile(
    profile_id: str = Query(default="default"),
    service: VillageService = Depends(get_village_service),
) -> VillageProfile:
    """Overwrite the profile with an EXAMPLE TH15 village (made-up data, for demos)."""
    return service.load_example_profile(profile_id=profile_id)


@router.get("/hud", response_model=VillageHudRecord | None)
async def get_village_hud(service: VillageService = Depends(get_village_service)) -> VillageHudRecord | None:
    """Builders and resources from the phone bubble's last home-village tap (null if it never read one)."""
    return service.latest_hud()


@router.get("/hud/history", response_model=list[VillageHudRecord])
async def get_village_hud_history(
    limit: int = Query(default=100, ge=1, le=500),
    service: VillageService = Depends(get_village_service),
) -> list[VillageHudRecord]:
    """Every saved reading, oldest first: the resource history chart."""
    return service.repo.list_huds(limit)


@router.post("/analyze", response_model=VillagePlanResponse)
async def analyze_village(
    profile_id: str = Query(default="default"),
    run_id: str | None = Query(default=None, description="Optional client-supplied run_id for WS tracing."),
    service: VillageService = Depends(get_village_service),
) -> VillagePlanResponse:
    """Run Economy -> War Scheduler -> Chief Reviewer upgrade planning."""
    return await service.analyze_village(profile_id=profile_id, run_id=run_id)


@router.get("/history", response_model=list[VillagePlanResponse])
async def get_village_history(
    profile_id: str = Query(default="default"),
    limit: int = Query(default=10, ge=1, le=50),
    service: VillageService = Depends(get_village_service),
) -> list[VillagePlanResponse]:
    """List past Village Intelligence plans."""
    return service.list_history(profile_id=profile_id, limit=limit)
