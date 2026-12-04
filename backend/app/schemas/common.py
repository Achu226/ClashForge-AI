"""Shared Pydantic schemas for API responses, health checks, and agent streaming."""

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field

InferenceMode = Literal["ollama", "mock"]
ConfidenceLevel = Literal["high", "medium", "low"]
AgentRole = Literal[
    "scout",
    "battle_tactician",
    "critic",
    "economy",
    "war_scheduler",
    "chief_reviewer",
]
ClaimVerdict = Literal["verified", "revised", "rejected"]
WarningSeverity = Literal["info", "warning", "critical"]


class ApiError(BaseModel):
    """Standardized error envelope returned by all backend endpoints."""

    code: str = Field(..., description="Machine-readable error code.")
    message: str = Field(..., description="Human-readable error explanation.")
    details: dict[str, Any] | None = Field(
        default=None, description="Optional structured validation or context details."
    )


class HealthResponse(BaseModel):
    """Service readiness and dependency status."""

    status: Literal["ok", "degraded"]
    service: str = "coc-ai-war-room-api"
    ai_mode: InferenceMode
    ai_provider_ready: bool
    ai_provider_detail: str
    db_ready: bool
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AgentTraceEvent(BaseModel):
    """Real-time WebSocket and audit-log event emitted by LangGraph nodes."""

    run_id: str
    module: Literal["battle", "village"]
    agent: AgentRole
    stage: Literal["started", "completed", "failed"]
    summary: str
    is_mock: bool
    payload: dict[str, Any] | None = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
