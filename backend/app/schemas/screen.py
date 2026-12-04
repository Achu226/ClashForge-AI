"""What the bubble reads from screens other than an enemy base: the home village HUD and attack results."""

from datetime import datetime, timezone

from pydantic import BaseModel, Field


class VillageHud(BaseModel):
    """Read from the home-village screen (the official API does not expose resources or builders)."""

    gold: int = Field(..., ge=0)
    elixir: int = Field(..., ge=0)
    dark_elixir: int = Field(..., ge=0)
    gems: int = Field(..., ge=0)
    builders_free: int = Field(..., ge=0, le=10)
    builders_total: int = Field(..., ge=0, le=10)


class AttackReview(BaseModel):
    """The Critic's look at a finished attack (result screen) against the plan the War Room gave."""

    is_attack_result: bool
    stars: int = Field(..., ge=0, le=3)
    destruction_pct: int = Field(..., ge=0, le=100)
    good_points: list[str] = Field(default_factory=list, max_length=3)
    mistakes: list[str] = Field(default_factory=list, max_length=3)
    next_time: list[str] = Field(default_factory=list, max_length=3)


class VillageHudRecord(VillageHud):
    """The latest bubble reading of the home village, kept so the web dashboard can show it too."""

    upload_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AttackReviewRecord(AttackReview):
    review_id: str
    upload_id: str
    plan_run_id: str | None = None
    plan_name: str | None = None
    plan_expected_stars: int | None = None  # what the War Room's plan predicted, for plan vs. actual
    plan_expected_pct: int | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
