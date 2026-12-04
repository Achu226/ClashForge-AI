"""Pydantic schemas for the Battle Intelligence module and multi-agent debate."""

from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import ClaimVerdict, ConfidenceLevel, InferenceMode

ALLOWED_IMAGE_TYPES = ("image/png", "image/jpeg", "image/webp")
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB


class BaseScreenshotMeta(BaseModel):
    """Validated metadata for an uploaded enemy war base screenshot."""

    upload_id: str
    filename: str
    content_type: Literal["image/png", "image/jpeg", "image/webp"]
    size_bytes: int = Field(..., gt=0, le=MAX_IMAGE_BYTES)
    width: int = Field(..., gt=0)
    height: int = Field(..., gt=0)
    stored_path: str
    uploaded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class DefenseDetection(BaseModel):
    """A defensive structure or trap zone identified by the Scout Agent."""

    name: str = Field(..., min_length=1)
    category: Literal["core", "splash", "point", "air", "trap_zone", "hero", "clan_castle"]
    estimated_level: int | None = Field(default=None, ge=1)
    sector: str = Field(..., description="Quadrant or clock position, e.g. '12 o'clock / North'.")
    threat_level: Literal["high", "medium", "low"]
    confidence: float = Field(..., ge=0.0, le=1.0)
    evidence_note: str
    box: list[int] | None = Field(default=None, description="Detector box x1, y1, x2, y2 in screenshot pixels.")


class ScoutReport(BaseModel):
    """Output produced by the Scout Agent."""

    estimated_town_hall: int | None = Field(default=None, ge=1, le=17)
    layout_archetype: str = Field(..., description="e.g. 'Anti-3 Star Box', 'Ring Base', 'Teaser'.")
    defenses: list[DefenseDetection] = Field(default_factory=list)
    key_vulnerabilities: list[str] = Field(default_factory=list)
    blind_spots: list[str] = Field(
        default_factory=list,
        description="Occluded structures, hidden teslas/traps, or unclear levels.",
    )
    overall_confidence: float = Field(..., ge=0.0, le=1.0)


class TroopSlot(BaseModel):
    """Unit allocation in a recommended army composition."""

    name: str
    count: int = Field(..., ge=1)
    role: str


class SpellSlot(BaseModel):
    """Spell allocation in a recommended army composition."""

    name: str
    count: int = Field(..., ge=1)
    purpose: str


class DeploymentPhase(BaseModel):
    """Ordered tactical step in executing an attack plan."""

    phase_number: int = Field(..., ge=1)
    title: str
    entry_sector: str
    units_used: list[str] = Field(default_factory=list)
    objective: str
    timing_note: str | None = None


class AttackStrategy(BaseModel):
    """A candidate attack plan drafted by the Battle Tactician Agent."""

    strategy_name: str
    army_composition: list[TroopSlot] = Field(default_factory=list)
    spells: list[SpellSlot] = Field(default_factory=list)
    siege_machine: str | None = None
    hero_roles: list[str] = Field(default_factory=list)
    phases: list[DeploymentPhase] = Field(default_factory=list)
    expected_stars: Literal[1, 2, 3]
    expected_destruction_pct: int = Field(..., ge=0, le=100)
    rationale: str


class TacticianPlan(BaseModel):
    """Output produced by the Battle Tactician Agent."""

    primary_strategy: AttackStrategy
    backup_strategy: AttackStrategy | None = None
    target_priorities: list[str] = Field(default_factory=list)


class RiskItem(BaseModel):
    """Failure mode or counter-threat surfaced by the Critic Agent."""

    title: str
    severity: Literal["high", "medium", "low"]
    affected_phase: str
    mitigation: str


class CritiqueReport(BaseModel):
    """Output produced by the Critic Agent challenging the Tactician's plan."""

    overall_viability: Literal["strong", "conditional", "risky"]
    critiques: list[str] = Field(default_factory=list)
    risks: list[RiskItem] = Field(default_factory=list)
    unsupported_assumptions: list[str] = Field(default_factory=list)
    recommended_adjustments: list[str] = Field(default_factory=list)


class ClaimVerification(BaseModel):
    """Audit decision by the Chief Reviewer on an agent claim."""

    source_agent: Literal["scout", "battle_tactician", "critic"]
    claim: str
    verdict: ClaimVerdict
    reason: str


class ConfidenceReport(BaseModel):
    """Explicit uncertainty and reliability breakdown for the final blueprint."""

    score: float = Field(..., ge=0.0, le=1.0)
    level: ConfidenceLevel
    uncertainty_factors: list[str] = Field(default_factory=list)
    evidence_coverage_pct: int = Field(..., ge=0, le=100)


class FinalAttackBlueprint(BaseModel):
    """Chief Reviewer-approved battle plan presented to the player."""

    approved_strategy: AttackStrategy
    key_adjustments_applied: list[str] = Field(default_factory=list)
    claim_audit: list[ClaimVerification] = Field(default_factory=list)
    confidence: ConfidenceReport
    war_room_verdict: str


class BattleAnalysisRequest(BaseModel):
    """Input payload to trigger Battle Intelligence analysis."""

    upload_id: str
    attacker_town_hall: int = Field(..., ge=1, le=17)
    available_heroes: list[str] = Field(default_factory=list)
    preferred_playstyle: str | None = Field(
        default=None, description="Optional preference e.g. 'air', 'ground', 'hybrid'."
    )
    notes: str | None = Field(default=None, max_length=500)


class BattleAnalysisResponse(BaseModel):
    """Complete Battle Intelligence result returned by the backend."""

    run_id: str
    upload_id: str
    mode: InferenceMode
    is_mock: bool
    demo_banner: str | None = Field(
        default=None,
        description="Explicit label shown in UI when running in mock/demo mode.",
    )
    scout_report: ScoutReport
    tactician_plan: TacticianPlan
    critique_report: CritiqueReport
    final_blueprint: FinalAttackBlueprint
    agent_times: dict[str, float] = Field(default_factory=dict, description="Seconds each agent took, by agent.")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class BattleHistoryItem(BaseModel):
    """Compact summary item for listing past Battle Intelligence runs."""

    run_id: str
    upload_id: str
    filename: str
    estimated_town_hall: int | None
    strategy_name: str
    confidence_level: ConfidenceLevel
    is_mock: bool
    created_at: datetime
