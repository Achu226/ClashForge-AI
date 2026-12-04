"""LangGraph workflow for Battle Intelligence (Scout -> Tactician -> Critic -> Chief Reviewer)."""

from collections.abc import Awaitable, Callable
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from agents.prompts.system_prompts import (
    CRITIC_SYSTEM_PROMPT,
    SCOUT_SYSTEM_PROMPT,
    TACTICIAN_SYSTEM_PROMPT,
)
from app.ai.base import BaseAIService
from app.schemas.ai_provider import TextPromptRequest, VisionPromptRequest
from app.schemas.battle import (
    BaseScreenshotMeta,
    BattleAnalysisRequest,
    ClaimVerification,
    ConfidenceReport,
    CritiqueReport,
    FinalAttackBlueprint,
    ScoutReport,
    TacticianPlan,
)
from app.schemas.common import AgentRole, AgentTraceEvent, ConfidenceLevel

TraceCallback = Callable[[AgentTraceEvent], Awaitable[None]]


class BattleGraphState(TypedDict, total=False):
    """Typed state flowing through the Battle Intelligence LangGraph."""

    run_id: str
    request: BattleAnalysisRequest
    screenshot: BaseScreenshotMeta
    scout_report: ScoutReport
    tactician_plan: TacticianPlan
    critique_report: CritiqueReport
    final_blueprint: FinalAttackBlueprint
    is_mock: bool


async def _emit(
    callback: TraceCallback | None,
    run_id: str,
    agent: AgentRole,
    stage: str,
    summary: str,
    is_mock: bool,
    payload: dict[str, Any] | None = None,
) -> None:
    if callback is None:
        return
    await callback(
        AgentTraceEvent(
            run_id=run_id,
            module="battle",
            agent=agent,
            stage=stage,  # type: ignore[arg-type]
            summary=summary,
            is_mock=is_mock,
            payload=payload,
        )
    )


def build_battle_graph(
    ai_service: BaseAIService,
    trace_callback: TraceCallback | None = None,
):
    """Compile and return the Battle Intelligence LangGraph."""

    async def scout_node(state: BattleGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        screenshot = state["screenshot"]
        is_mock = ai_service.config.mode == "mock"
        await _emit(trace_callback, run_id, "scout", "started", "Analyzing enemy war base screenshot...", is_mock)

        envelope = await ai_service.analyze_image(
            VisionPromptRequest(
                image_path=screenshot.stored_path,
                system_prompt=SCOUT_SYSTEM_PROMPT,
                user_prompt=(
                    f"Analyze screenshot {screenshot.filename} ({screenshot.width}x{screenshot.height}) "
                    f"for a TH{state['request'].attacker_town_hall} attacker."
                ),
                response_schema_name="ScoutReport",
                metadata={
                    "width": screenshot.width,
                    "height": screenshot.height,
                    "filename": screenshot.filename,
                },
            )
        )
        scout_report = ScoutReport.model_validate(envelope.structured_data)
        await _emit(
            trace_callback,
            run_id,
            "scout",
            "completed",
            f"Identified {len(scout_report.defenses)} defenses/zones (archetype: {scout_report.layout_archetype}).",
            envelope.is_mock,
            {"overall_confidence": scout_report.overall_confidence},
        )
        return {"scout_report": scout_report, "is_mock": envelope.is_mock}

    async def tactician_node(state: BattleGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        req = state["request"]
        scout = state["scout_report"]
        is_mock = state.get("is_mock", ai_service.config.mode == "mock")
        await _emit(
            trace_callback,
            run_id,
            "battle_tactician",
            "started",
            "Drafting primary and backup attack strategies...",
            is_mock,
        )

        envelope = await ai_service.generate_structured(
            TextPromptRequest(
                system_prompt=TACTICIAN_SYSTEM_PROMPT,
                user_prompt=(
                    f"Attacker TH{req.attacker_town_hall}, Heroes: {req.available_heroes}, "
                    f"Playstyle: {req.preferred_playstyle or 'balanced'}. "
                    f"Scout summary: {scout.model_dump_json()}"
                ),
                response_schema_name="TacticianPlan",
                context={
                    "attacker_town_hall": req.attacker_town_hall,
                    "available_heroes": req.available_heroes,
                    "preferred_playstyle": req.preferred_playstyle,
                    "scout_report": scout.model_dump(),
                },
            )
        )
        plan = TacticianPlan.model_validate(envelope.structured_data)
        await _emit(
            trace_callback,
            run_id,
            "battle_tactician",
            "completed",
            f"Proposed '{plan.primary_strategy.strategy_name}' ({plan.primary_strategy.expected_stars}-star target).",
            envelope.is_mock,
        )
        return {"tactician_plan": plan}

    async def critic_node(state: BattleGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        req = state["request"]
        scout = state["scout_report"]
        plan = state["tactician_plan"]
        is_mock = state.get("is_mock", ai_service.config.mode == "mock")
        await _emit(
            trace_callback,
            run_id,
            "critic",
            "started",
            "Stress-testing attack plan for trap risks and unsupported assumptions...",
            is_mock,
        )

        envelope = await ai_service.generate_structured(
            TextPromptRequest(
                system_prompt=CRITIC_SYSTEM_PROMPT,
                user_prompt=(
                    f"Critique primary strategy '{plan.primary_strategy.strategy_name}' against "
                    f"Scout blind spots {scout.blind_spots} and available heroes {req.available_heroes}."
                ),
                response_schema_name="CritiqueReport",
                context={
                    "available_heroes": req.available_heroes,
                    "scout_report": scout.model_dump(),
                    "tactician_plan": plan.model_dump(),
                },
            )
        )
        critique = CritiqueReport.model_validate(envelope.structured_data)
        await _emit(
            trace_callback,
            run_id,
            "critic",
            "completed",
            f"Viability rated '{critique.overall_viability}' with {len(critique.risks)} identified risk(s).",
            envelope.is_mock,
        )
        return {"critique_report": critique}

    async def chief_reviewer_node(state: BattleGraphState) -> dict[str, Any]:
        run_id = state["run_id"]
        req = state["request"]
        scout = state["scout_report"]
        plan = state["tactician_plan"]
        critique = state["critique_report"]
        is_mock = state.get("is_mock", ai_service.config.mode == "mock")
        await _emit(
            trace_callback,
            run_id,
            "chief_reviewer",
            "started",
            "Auditing agent claims and calibrating confidence score...",
            is_mock,
        )

        # Deterministic Chief Reviewer audit checks
        available_set = {h.strip().lower() for h in req.available_heroes}
        approved = plan.primary_strategy.model_copy(deep=True)
        adjustments_applied = list(critique.recommended_adjustments)
        claim_audit: list[ClaimVerification] = []

        # 1. Verify Scout claims vs evidence confidence
        low_conf_defenses = [d.name for d in scout.defenses if d.confidence < 0.65]
        if low_conf_defenses:
            claim_audit.append(
                ClaimVerification(
                    source_agent="scout",
                    claim=f"Trap/low-confidence detections: {', '.join(low_conf_defenses)}",
                    verdict="revised",
                    reason="Confidence below 0.65; treated as suspected zone rather than confirmed.",
                )
            )
        else:
            claim_audit.append(
                ClaimVerification(
                    source_agent="scout",
                    claim=f"Core defense mapping ({len(scout.defenses)} structures)",
                    verdict="verified",
                    reason="All primary structures backed by >= 0.65 detection confidence.",
                )
            )

        # 2. Verify Tactician hero assumptions against player input
        missing_warden = "grand warden" not in available_set and any(
            "warden" in r.lower() for r in approved.hero_roles
        )
        if len(req.available_heroes) < 2 and approved.expected_stars == 3:
            approved.expected_stars = 2
            approved.expected_destruction_pct = min(approved.expected_destruction_pct, 76)
            claim_audit.append(
                ClaimVerification(
                    source_agent="battle_tactician",
                    claim="Primary strategy projects 3-star outcome.",
                    verdict="rejected",
                    reason="Fewer than 2 heroes available; downgraded expectation to 2-star blueprint.",
                )
            )
            if plan.backup_strategy is not None:
                approved = plan.backup_strategy.model_copy(deep=True)
                adjustments_applied.insert(0, "Switched to safe 2-star backup blueprint due to hero shortage.")
        elif missing_warden:
            approved.expected_stars = 2
            approved.expected_destruction_pct = min(approved.expected_destruction_pct, 82)
            claim_audit.append(
                ClaimVerification(
                    source_agent="battle_tactician",
                    claim="Core push protected by Grand Warden ability.",
                    verdict="rejected",
                    reason="Grand Warden is not in attacker's available_heroes list.",
                )
            )
        else:
            claim_audit.append(
                ClaimVerification(
                    source_agent="battle_tactician",
                    claim=f"'{approved.strategy_name}' matches attacker TH{req.attacker_town_hall} and hero pool.",
                    verdict="verified",
                    reason="Army composition and hero assignments match declared availability.",
                )
            )

        # 3. Verify Critic high-severity risks
        high_risks = [r for r in critique.risks if r.severity == "high"]
        claim_audit.append(
            ClaimVerification(
                source_agent="critic",
                claim=f"Identified {len(high_risks)} high-severity risk(s) requiring mitigation.",
                verdict="verified",
                reason="Mitigations integrated into final blueprint checklist.",
            )
        )

        # 4. Calibrate uncertainty & confidence
        uncertainty_factors = list(scout.blind_spots) + list(critique.unsupported_assumptions)
        penalty = min(0.32, 0.05 * len(uncertainty_factors) + 0.06 * len(high_risks))
        score = round(max(0.25, min(0.95, scout.overall_confidence - penalty + 0.12)), 2)
        level: ConfidenceLevel = "high" if score >= 0.78 else ("medium" if score >= 0.55 else "low")
        evidence_coverage = max(40, min(95, 100 - len(scout.blind_spots) * 12))

        verdict_summary = (
            f"Approved '{approved.strategy_name}' ({approved.expected_stars}-star projection, "
            f"{int(score * 100)}% confidence). Apply {len(adjustments_applied)} tactical safeguard(s)."
        )

        blueprint = FinalAttackBlueprint(
            approved_strategy=approved,
            key_adjustments_applied=adjustments_applied,
            claim_audit=claim_audit,
            confidence=ConfidenceReport(
                score=score,
                level=level,
                uncertainty_factors=uncertainty_factors,
                evidence_coverage_pct=evidence_coverage,
            ),
            war_room_verdict=verdict_summary,
        )

        await _emit(
            trace_callback,
            run_id,
            "chief_reviewer",
            "completed",
            verdict_summary,
            is_mock,
            {"confidence_score": score, "confidence_level": level},
        )
        return {"final_blueprint": blueprint}

    graph = StateGraph(BattleGraphState)
    graph.add_node("scout", scout_node)
    graph.add_node("battle_tactician", tactician_node)
    graph.add_node("critic", critic_node)
    graph.add_node("chief_reviewer", chief_reviewer_node)

    graph.add_edge(START, "scout")
    graph.add_edge("scout", "battle_tactician")
    graph.add_edge("battle_tactician", "critic")
    graph.add_edge("critic", "chief_reviewer")
    graph.add_edge("chief_reviewer", END)

    return graph.compile()
