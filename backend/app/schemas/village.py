"""Pydantic schemas for the Village Intelligence module and upgrade planning."""

from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import ClaimVerdict, ConfidenceLevel, InferenceMode, WarningSeverity


class HeroStatus(BaseModel):
    """Current upgrade and availability state of a player hero."""

    name: str
    current_level: int = Field(..., ge=1)
    max_level_for_th: int = Field(..., ge=1)
    is_upgrading: bool = False
    remaining_hours: float = Field(default=0.0, ge=0.0)


class TroopSpellLevel(BaseModel):
    """Current level of a troop, spell, or siege machine."""

    name: str
    category: Literal["troop", "dark_troop", "spell", "dark_spell", "siege"]
    current_level: int = Field(..., ge=1)
    max_level_for_th: int = Field(..., ge=1)
    war_relevance: Literal["core", "situational", "low"] = "core"


class BuilderSlot(BaseModel):
    """Status of an individual builder."""

    builder_id: int = Field(..., ge=1, le=6)
    status: Literal["idle", "busy"]
    current_task: str | None = None
    remaining_hours: float = Field(default=0.0, ge=0.0)


class LabStatus(BaseModel):
    """Status of the player's Laboratory."""

    is_busy: bool = False
    current_research: str | None = None
    remaining_hours: float = Field(default=0.0, ge=0.0)


class ResourceInventory(BaseModel):
    """Current and capacity resource balances."""

    gold: int = Field(..., ge=0)
    gold_capacity: int = Field(..., gt=0)
    elixir: int = Field(..., ge=0)
    elixir_capacity: int = Field(..., gt=0)
    dark_elixir: int = Field(..., ge=0)
    dark_elixir_capacity: int = Field(..., gt=0)


class WarScheduleEntry(BaseModel):
    """Upcoming Clan War or CWL window."""

    event_name: str
    starts_in_hours: float = Field(..., ge=0.0)
    duration_hours: float = Field(default=24.0, gt=0.0)
    priority: Literal["cwl", "regular_war", "friendly"] = "regular_war"


class UpgradeCandidate(BaseModel):
    """Potential building, hero, or lab upgrade available to the player."""

    item_name: str
    category: Literal["hero", "offense", "defense", "resource", "lab"]
    target_level: int = Field(..., ge=1)
    resource_type: Literal["gold", "elixir", "dark_elixir"]
    cost: int = Field(..., ge=0)
    duration_hours: float = Field(..., gt=0.0)
    uses_lab: bool = False


class VillageProfile(BaseModel):
    """Complete player village snapshot persisted in SQLite."""

    profile_id: str = "default"
    player_name: str = Field(..., min_length=1, max_length=64)
    town_hall_level: int = Field(..., ge=1, le=17)
    heroes: list[HeroStatus] = Field(default_factory=list)
    troops_and_spells: list[TroopSpellLevel] = Field(default_factory=list)
    builders: list[BuilderSlot] = Field(default_factory=list)
    lab: LabStatus
    resources: ResourceInventory
    war_schedule: list[WarScheduleEntry] = Field(default_factory=list)
    upgrade_candidates: list[UpgradeCandidate] = Field(default_factory=list)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class EconomyRecommendation(BaseModel):
    """Output produced by the Economy Agent."""

    affordable_now: list[str] = Field(default_factory=list)
    bottleneck_resource: Literal["gold", "elixir", "dark_elixir", "none"]
    farming_targets: list[str] = Field(default_factory=list)
    storage_overflow_risks: list[str] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class ScheduleConflict(BaseModel):
    """Conflict detected by the War Scheduler Agent."""

    item_name: str
    conflict_type: Literal["hero_down_for_war", "builder_unavailable", "lab_busy", "resource_shortfall"]
    severity: WarningSeverity
    message: str
    safe_start_after_hours: float | None = Field(default=None, ge=0.0)


class ScheduleRecommendation(BaseModel):
    """Output produced by the War Scheduler Agent."""

    war_readiness_score: int = Field(..., ge=0, le=100)
    next_safe_upgrade_window_hours: float = Field(..., ge=0.0)
    conflicts: list[ScheduleConflict] = Field(default_factory=list)
    hero_downtime_guidance: list[str] = Field(default_factory=list)


class UpgradePriorityItem(BaseModel):
    """Chief Reviewer-approved upgrade recommendation."""

    rank: int = Field(..., ge=1)
    item_name: str
    category: Literal["hero", "offense", "defense", "resource", "lab"]
    target_level: int
    resource_type: Literal["gold", "elixir", "dark_elixir"]
    cost: int
    duration_hours: float
    action_window: Literal["start_now", "wait_until_war_ends", "farm_first", "blocked"]
    rationale: str


class VillageClaimVerification(BaseModel):
    """Chief Reviewer audit entry for Economy / War Scheduler claims."""

    source_agent: Literal["economy", "war_scheduler"]
    claim: str
    verdict: ClaimVerdict
    reason: str


class VillagePlanResponse(BaseModel):
    """Complete Village Intelligence analysis response."""

    run_id: str
    profile_id: str
    mode: InferenceMode
    is_mock: bool
    demo_banner: str | None = None
    economy_report: EconomyRecommendation
    scheduler_report: ScheduleRecommendation
    prioritized_upgrades: list[UpgradePriorityItem] = Field(default_factory=list)
    warnings: list[ScheduleConflict] = Field(default_factory=list)
    claim_audit: list[VillageClaimVerification] = Field(default_factory=list)
    confidence_level: ConfidenceLevel
    summary: str
    agent_times: dict[str, float] = Field(default_factory=dict, description="Seconds each agent took, by agent.")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
