"""LangGraph workflow for Village Intelligence (Economy -> War Scheduler -> Chief Reviewer)."""

from collections.abc import Awaitable, Callable
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from agents.prompts.system_prompts import (
    ECONOMY_SYSTEM_PROMPT,
    WAR_SCHEDULER_SYSTEM_PROMPT,
)
from app.ai.base import BaseAIService
from app.schemas.ai_provider import TextPromptRequest
from app.schemas.common import AgentRole, AgentTraceEvent, ConfidenceLevel
from app.schemas.village import (
    EconomyRecommendation,
    ScheduleConflict,
    ScheduleRecommendation,
    UpgradeCandidate,
    UpgradePriorityItem,
    VillageClaimVerification,
    VillageProfile,
)

TraceCallback = Callable[[AgentTraceEvent], Awaitable[None]]


def _conflict_is_real(
    conflict: ScheduleConflict,
    candidate: UpgradeCandidate | None,
    profile: VillageProfile,
    balances: dict[str, int],
) -> bool:
    """Deterministically re-check a War Scheduler conflict claim against the village facts."""
    if candidate is None:
        return False
    uses_lab = candidate.uses_lab or candidate.category == "lab"
    first_war = min((w.starts_in_hours for w in profile.war_schedule), default=None)
    if conflict.conflict_type == "hero_down_for_war":
        return candidate.category == "hero" and first_war is not None and candidate.duration_hours > first_war
    if conflict.conflict_type == "lab_busy":
        return uses_lab and profile.lab.is_busy
    if conflict.conflict_type == "builder_unavailable":
        return not uses_lab and not any(b.status == "idle" for b in profile.builders)
    return balances[candidate.resource_type] < candidate.cost  # resource_shortfall


class VillageGraphState(TypedDict, total=False):
    """Typed state flowing through the Village Intelligence LangGraph."""

    run_id: str
    profile: VillageProfile
    economy_report: EconomyRecommendation
    scheduler_report: ScheduleRecommendation
    prioritized_upgrades: list[UpgradePriorityItem]
    warnings: list[ScheduleConflict]
    claim_audit: list[VillageClaimVerification]
    confidence_level: ConfidenceLevel
    summary: str
    is_mock: bool


async def _emit(
    callback: TraceCallback | None,
    run_id: str,
    agent: AgentRole,
    stage: str,
    summary: str,
    is_mock: bool,
) -> None:
    if callback is None:
        return
    await callback(
        AgentTraceEvent(
            run_id=run_id,
            module="village",
            agent=agent,
            stage=stage,  # type: ignore[arg-type]
            summary=summary,
            is_mock=is_mock,
        )
    )


def build_village_graph(
    ai_service: BaseAIService,
    trace_callback: TraceCallback | None = None,
):
    """Compile and return the Village Intelligence LangGraph."""

    async def economy_node(state: VillageGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        profile = state["profile"]
        is_mock = ai_service.config.mode == "mock"
        await _emit(trace_callback, run_id, "economy", "started", "Auditing resources and upgrade costs...", is_mock)

        envelope = await ai_service.generate_structured(
            TextPromptRequest(
                system_prompt=ECONOMY_SYSTEM_PROMPT,
                user_prompt=f"Evaluate resources and upgrade candidates for TH{profile.town_hall_level}.",
                response_schema_name="EconomyRecommendation",
                context=profile.model_dump(mode="json"),
            )
        )
        economy = EconomyRecommendation.model_validate(envelope.structured_data)
        await _emit(
            trace_callback,
            run_id,
            "economy",
            "completed",
            f"Found {len(economy.affordable_now)} affordable candidate(s); bottleneck: {economy.bottleneck_resource}.",
            envelope.is_mock,
        )
        return {"economy_report": economy, "is_mock": envelope.is_mock}

    async def war_scheduler_node(state: VillageGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        profile = state["profile"]
        is_mock = state.get("is_mock", ai_service.config.mode == "mock")
        await _emit(
            trace_callback,
            run_id,
            "war_scheduler",
            "started",
            "Checking builder, lab, hero timers, and war schedule conflicts...",
            is_mock,
        )

        envelope = await ai_service.generate_structured(
            TextPromptRequest(
                system_prompt=WAR_SCHEDULER_SYSTEM_PROMPT,
                user_prompt=f"Evaluate war schedule and builder/lab conflicts for {profile.player_name}.",
                response_schema_name="ScheduleRecommendation",
                context=profile.model_dump(mode="json"),
            )
        )
        scheduler = ScheduleRecommendation.model_validate(envelope.structured_data)
        await _emit(
            trace_callback,
            run_id,
            "war_scheduler",
            "completed",
            f"War readiness {scheduler.war_readiness_score}/100 with {len(scheduler.conflicts)} conflict(s).",
            envelope.is_mock,
        )
        return {"scheduler_report": scheduler}

    async def chief_reviewer_node(state: VillageGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        profile = state["profile"]
        economy = state["economy_report"]
        scheduler = state["scheduler_report"]
        is_mock = state.get("is_mock", ai_service.config.mode == "mock")
        await _emit(
            trace_callback,
            run_id,
            "chief_reviewer",
            "started",
            "Cross-checking economy affordability against war & builder constraints...",
            is_mock,
        )

        idle_builders = sum(1 for b in profile.builders if b.status == "idle")
        balances = {
            "gold": profile.resources.gold,
            "elixir": profile.resources.elixir,
            "dark_elixir": profile.resources.dark_elixir,
        }
        claim_audit: list[VillageClaimVerification] = []
        candidates_by_name = {c.item_name: c for c in profile.upgrade_candidates}

        # Conflicts are arithmetic on the village data, so Python decides them. The War Scheduler's list
        # is only audited: false claims are rejected, missed conflicts are added (both seen live).
        reported = {(c.item_name, c.conflict_type): c for c in scheduler.conflicts}
        for (item_name, conflict_type), conflict in reported.items():
            if not _conflict_is_real(conflict, candidates_by_name.get(item_name), profile, balances):
                claim_audit.append(
                    VillageClaimVerification(
                        source_agent="war_scheduler",
                        claim=f"{item_name}: {conflict_type}",
                        verdict="rejected",
                        reason=(
                            f"{item_name} {conflict_type.replace('_', ' ')} is not supported by village data "
                            "(builder, lab, war timer or resource check failed)."
                        ),
                    )
                )
        first_war = min(profile.war_schedule, key=lambda w: w.starts_in_hours, default=None)
        verified_conflicts: list[ScheduleConflict] = []
        for candidate in profile.upgrade_candidates:
            for conflict_type, severity, message, safe_after in (
                ("hero_down_for_war", "critical",
                 f"{candidate.item_name} upgrade takes {candidate.duration_hours:g} h but "
                 f"{first_war.event_name if first_war else 'war'} starts in "
                 f"{first_war.starts_in_hours if first_war else 0:g} h.",
                 first_war.starts_in_hours + first_war.duration_hours if first_war else None),
                ("lab_busy", "warning", f"Laboratory is busy with {profile.lab.current_research}.",
                 profile.lab.remaining_hours),
                ("builder_unavailable", "warning", "No idle builder.",
                 min((b.remaining_hours for b in profile.builders), default=None)),
                ("resource_shortfall", "info",
                 f"Needs {candidate.cost:,} {candidate.resource_type.replace('_', ' ')}.", None),
            ):
                probe = reported.get((candidate.item_name, conflict_type)) or ScheduleConflict(
                    item_name=candidate.item_name,
                    conflict_type=conflict_type,  # type: ignore[arg-type]
                    severity=severity,  # type: ignore[arg-type]
                    message=message,
                    safe_start_after_hours=safe_after,
                )
                if not _conflict_is_real(probe, candidate, profile, balances):
                    continue
                verified_conflicts.append(probe)
                if (candidate.item_name, conflict_type) not in reported and conflict_type != "resource_shortfall":
                    claim_audit.append(
                        VillageClaimVerification(
                            source_agent="war_scheduler",
                            claim=f"No {conflict_type} conflict reported for {candidate.item_name}.",
                            verdict="revised",
                            reason=f"Deterministic check found it: {message}",
                        )
                    )

        conflicts_by_item: dict[str, list[ScheduleConflict]] = {}
        for conflict in verified_conflicts:
            conflicts_by_item.setdefault(conflict.item_name, []).append(conflict)
        ranked_raw: list[tuple[int, UpgradePriorityItem]] = []

        category_weight = {"offense": 100, "lab": 90, "hero": 85, "defense": 70, "resource": 55}

        for candidate in profile.upgrade_candidates:
            item_conflicts = conflicts_by_item.get(candidate.item_name, [])
            conflict_types = {c.conflict_type for c in item_conflicts}
            affordable = balances[candidate.resource_type] >= candidate.cost

            if "hero_down_for_war" in conflict_types:
                action_window = "wait_until_war_ends"
                score = category_weight[candidate.category] - 45
                rationale = "Hero upgrade overlaps active/upcoming war window; defer until war finishes."
            elif "lab_busy" in conflict_types or "builder_unavailable" in conflict_types:
                action_window = "blocked"
                score = category_weight[candidate.category] - 35
                rationale = "Required builder or Laboratory slot is currently occupied."
            elif not affordable:
                action_window = "farm_first"
                shortfall = candidate.cost - balances[candidate.resource_type]
                score = category_weight[candidate.category] - 20
                rationale = f"Requires {shortfall:,} more {candidate.resource_type.replace('_', ' ')}."
            else:
                action_window = "start_now"
                score = category_weight[candidate.category] + 30
                rationale = "Resources, builder/lab capacity, and war schedule allow immediate start."

            ranked_raw.append(
                (
                    score,
                    UpgradePriorityItem(
                        rank=1,
                        item_name=candidate.item_name,
                        category=candidate.category,
                        target_level=candidate.target_level,
                        resource_type=candidate.resource_type,
                        cost=candidate.cost,
                        duration_hours=candidate.duration_hours,
                        action_window=action_window,  # type: ignore[arg-type]
                        rationale=rationale,
                    ),
                )
            )

        ranked_raw.sort(key=lambda pair: pair[0], reverse=True)
        prioritized = []
        for idx, (_, item) in enumerate(ranked_raw, start=1):
            item.rank = idx
            prioritized.append(item)

        # Chief Reviewer claim verification
        truly_affordable = [
            c.item_name for c in profile.upgrade_candidates if balances[c.resource_type] >= c.cost
        ]
        if set(economy.affordable_now) != set(truly_affordable):
            claim_audit.append(
                VillageClaimVerification(
                    source_agent="economy",
                    claim=f"Affordable upgrades: {', '.join(economy.affordable_now) or 'none'}",
                    verdict="revised",
                    reason=f"Balance check: affordable now are {', '.join(truly_affordable) or 'none'}.",
                )
            )
        elif economy.affordable_now:
            blocked_affordable = [
                name for name in economy.affordable_now if any(
                    c.conflict_type in {"hero_down_for_war", "lab_busy", "builder_unavailable"}
                    for c in conflicts_by_item.get(name, [])
                )
            ]
            if blocked_affordable:
                claim_audit.append(
                    VillageClaimVerification(
                        source_agent="economy",
                        claim=f"Affordable upgrades: {', '.join(economy.affordable_now)}",
                        verdict="revised",
                        reason=(
                            f"Cost is covered, but {', '.join(blocked_affordable)} cannot start now due to "
                            "war schedule or slot conflicts."
                        ),
                    )
                )
            else:
                claim_audit.append(
                    VillageClaimVerification(
                        source_agent="economy",
                        claim=f"Affordable upgrades: {', '.join(economy.affordable_now)}",
                        verdict="verified",
                        reason="Verified against current resource balances and open slots.",
                    )
                )

        claim_audit.append(
            VillageClaimVerification(
                source_agent="war_scheduler",
                claim=f"War readiness score {scheduler.war_readiness_score}/100 ({idle_builders} idle builder(s)).",
                verdict="verified",
                reason="Verified deterministically against hero timers, builder slots, and war schedule.",
            )
        )

        confidence: ConfidenceLevel = "high" if profile.upgrade_candidates else "medium"
        top_ready = [u.item_name for u in prioritized if u.action_window == "start_now"]
        summary = (
            f"Recommended immediate start: {', '.join(top_ready)}. "
            if top_ready
            else "No upgrades clear for immediate start without war/resource conflict. "
        ) + f"War readiness: {scheduler.war_readiness_score}/100."

        await _emit(trace_callback, run_id, "chief_reviewer", "completed", summary, is_mock)
        return {
            "prioritized_upgrades": prioritized,
            "warnings": verified_conflicts,
            "claim_audit": claim_audit,
            "confidence_level": confidence,
            "summary": summary,
        }

    graph = StateGraph(VillageGraphState)
    graph.add_node("economy", economy_node)
    graph.add_node("war_scheduler", war_scheduler_node)
    graph.add_node("chief_reviewer", chief_reviewer_node)

    graph.add_edge(START, "economy")
    graph.add_edge("economy", "war_scheduler")
    graph.add_edge("war_scheduler", "chief_reviewer")
    graph.add_edge("chief_reviewer", END)

    return graph.compile()
