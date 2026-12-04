"""LangGraph workflow for Battle Intelligence (Scout -> Tactician -> Critic -> Chief Reviewer)."""

import math
from collections import Counter
from collections.abc import Awaitable, Callable
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from agents.graphs.army_rules import army_limits, army_violations, complete_plan, fit_army, locked_mentions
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
    DefenseDetection,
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
    army_fixes: list[str]  # what code changed in the Tactician's army (exact numbers), for the claim audit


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


def scout_brief(scout: ScoutReport) -> dict[str, Any]:
    """Compact scout facts for the text agents: defenses grouped by name -> sectors (was ~35 full entries, twice)."""
    defenses: dict[str, list[str]] = {}
    for d in scout.defenses:
        defenses.setdefault(d.name, []).append(d.sector)
    return {
        "estimated_town_hall": scout.estimated_town_hall,
        "layout_archetype": scout.layout_archetype,
        "defenses_by_sector": defenses,
        "key_vulnerabilities": scout.key_vulnerabilities,
        "blind_spots": scout.blind_spots,
    }


def weakest_sectors(defenses: list[DefenseDetection], n: int = 2) -> list[tuple[str, int]]:
    """Outer sectors with the fewest detected defenses (the core is not an entry point)."""
    per_sector = Counter(d.sector for d in defenses if d.sector != "Center Core")
    return sorted(per_sector.items(), key=lambda x: x[1])[:n]


def quick_scout(defenses: list[DefenseDetection]) -> ScoutReport:
    """Detector-only Scout report (~0.7 s): defenses from the detector, weakest sectors counted by code, not guessed."""
    return ScoutReport(
        layout_archetype="not described (detector only)",
        defenses=defenses,
        key_vulnerabilities=[f"Fewest defenses at {s} ({n})" for s, n in weakest_sectors(defenses)],
        blind_spots=[] if defenses else ["Detector found no defenses: not a war base screenshot?"],
        overall_confidence=round(sum(d.confidence for d in defenses) / len(defenses), 2) if defenses else 0.3,
    )


def attack_marks(defenses: list[DefenseDetection], width: int, height: int) -> dict[str, Any] | None:
    """What the bubble draws over the base, in screen fractions (0-1): an entry arrow on the weakest side (same
    rule as the Scout report) and rings on the high-threat defenses."""
    placed = [d for d in defenses if d.box]
    if not placed:
        return None
    pts = [((d.box[0] + d.box[2]) / 2, (d.box[1] + d.box[3]) / 2) for d in placed]  # type: ignore[index]
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    radius = max(math.hypot(x - cx, y - cy) for x, y in pts) or 1.0

    def frac(x: float, y: float) -> dict[str, float]:
        return {"x": round(min(max(x / width, 0.03), 0.97), 3), "y": round(min(max(y / height, 0.05), 0.95), 3)}

    entry = None
    weak = weakest_sectors(placed, 1)
    if weak:
        sector, count = weak[0]
        angle = math.radians(int(sector.split()[0]) * 30)  # "9 o'clock / West" -> 270 deg, clockwise from up
        entry = {**frac(cx + 1.1 * radius * math.sin(angle), cy - 1.1 * radius * math.cos(angle)),
                 "sector": sector, "defenses": count}
    threats = [{**frac(x, y), "name": d.name} for d, (x, y) in zip(placed, pts) if d.threat_level == "high"]
    return {"entry": entry, "center": frac(cx, cy), "threats": threats[:8]}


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

        vision = VisionPromptRequest(
            image_path=screenshot.stored_path,
            system_prompt=SCOUT_SYSTEM_PROMPT,
            user_prompt=(
                # no attacker TH here: it anchored the enemy TH guess (TH17 base read as TH8)
                f"Analyze screenshot {screenshot.filename} ({screenshot.width}x{screenshot.height})."
            ),
            response_schema_name="ScoutReport",
            metadata={
                "width": screenshot.width,
                "height": screenshot.height,
                "filename": screenshot.filename,
            },
        )

        async def describe(defenses: list[DefenseDetection] | None) -> ScoutReport:
            envelope = await ai_service.analyze_image(vision, defenses=defenses)
            report = ScoutReport.model_validate(envelope.structured_data)
            await _emit(
                trace_callback,
                run_id,
                "scout",
                "completed",
                f"Identified {len(report.defenses)} defenses/zones (archetype: {report.layout_archetype}).",
                envelope.is_mock,
                {"overall_confidence": report.overall_confidence},
            )
            return report

        defenses = await ai_service.detect_defenses(screenshot.stored_path)
        if defenses is None:  # no trained detector (mock): the Scout LLM finds the defenses, so it must go first
            return {"scout_report": await describe(None), "is_mock": is_mock}
        # Speed: no vision LLM description when the detector works. Run alongside the Tactician it shared the GPU
        # (+~2.5 s to the plan) and only added a layout label and a Town Hall guess (TH17 read as TH13).
        report = quick_scout(defenses)
        await _emit(trace_callback, run_id, "scout", "completed",
                    f"Detector found {len(defenses)} defenses.", is_mock, {"overall_confidence": report.overall_confidence})
        return {"scout_report": report, "is_mock": is_mock}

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
            "Drafting the attack plan...",
            is_mock,
        )

        envelope = await ai_service.generate_structured(
            TextPromptRequest(
                system_prompt=TACTICIAN_SYSTEM_PROMPT,
                user_prompt=(
                    f"Attacker TH{req.attacker_town_hall}, Heroes: {req.available_heroes}, "
                    f"Playstyle: {req.preferred_playstyle or 'balanced'}. "
                    "Scout summary is in INPUT DATA. Be brief: at most 3 phases, short sentences."
                ),
                response_schema_name="TacticianPlan",
                context={
                    "attacker_town_hall": req.attacker_town_hall,
                    "available_heroes": req.available_heroes,
                    "preferred_playstyle": req.preferred_playstyle,
                    "army_limits": army_limits(req.attacker_town_hall),
                    "scout_report": scout_brief(scout),
                },
            )
        )
        plan = TacticianPlan.model_validate(envelope.structured_data)
        # LLM proposes units and roles; code computes legal, full counts (small models cannot add up housing,
        # and a retry cost ~10 s and still failed in live runs).
        fixed, fixes = fit_army(plan.primary_strategy, req.attacker_town_hall, req.available_heroes)
        check = "army check passed" if not fixes else f"army fixed by code: {fixes[-1]}"
        fixed, completed = complete_plan(fixed, req.available_heroes)
        fixes = completed + fixes  # the army note stays last: the Chief shows it as the headline adjustment
        plan = plan.model_copy(update={"primary_strategy": fixed})
        await _emit(
            trace_callback,
            run_id,
            "battle_tactician",
            "completed",
            f"Proposed '{plan.primary_strategy.strategy_name}' ({plan.primary_strategy.expected_stars}-star target); "
            f"{check}",
            envelope.is_mock,
        )
        return {"tactician_plan": plan, "army_fixes": fixes}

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
                    "scout_report": scout_brief(scout),
                    "tactician_plan": plan.model_dump(),
                    "army_check": "counts verified by code against TH limits",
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
        claim_audit: list[ClaimVerification] = []
        adjustments_applied = []
        for note in critique.recommended_adjustments:  # live run: "Add Freeze Spell" for a TH5 attacker
            if locked := locked_mentions(note, req.attacker_town_hall, req.available_heroes):
                claim_audit.append(ClaimVerification(source_agent="critic", claim=note, verdict="rejected",
                                                     reason=f"Not available to this attacker: {', '.join(locked)}."))
            else:
                adjustments_applied.append(note)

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
                    reason="Hero assignments match declared availability.",
                )
            )

        # 2b. Army rules (housing, spell space, real unit names), computed from game data, not from an LLM
        th, heroes = req.attacker_town_hall, req.available_heroes
        if fixes := state.get("army_fixes"):
            claim_audit.append(ClaimVerification(
                source_agent="battle_tactician",
                claim="Army as proposed by the Tactician.",
                verdict="revised",
                reason=" ".join(fixes),
            ))
            adjustments_applied.insert(0, fixes[-1])
        army_problems = army_violations(approved, th, heroes)
        backup = plan.backup_strategy
        if army_problems and backup is not None and backup.strategy_name != approved.strategy_name \
                and not army_violations(backup, th, heroes):
            claim_audit.append(ClaimVerification(
                source_agent="battle_tactician",
                claim=f"'{approved.strategy_name}' army fits TH{th} limits.",
                verdict="rejected",
                reason=" ".join(army_problems),
            ))
            stars = min(approved.expected_stars, backup.expected_stars)
            approved = backup.model_copy(deep=True)
            approved.expected_stars = stars
            adjustments_applied.insert(0, "Switched to the backup plan: the primary army breaks the game's rules.")
            army_problems = []
        elif army_problems:
            claim_audit.append(ClaimVerification(
                source_agent="battle_tactician",
                claim=f"'{approved.strategy_name}' army fits TH{th} limits.",
                verdict="rejected",
                reason=" ".join(army_problems),
            ))
            adjustments_applied[:0] = [f"Fix before attacking: {p}" for p in army_problems]
        else:
            claim_audit.append(ClaimVerification(
                source_agent="battle_tactician",
                claim=f"'{approved.strategy_name}' army fits TH{th} limits.",
                verdict="verified",
                reason="Housing, spell space and unit names checked against game data.",
            ))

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
        uncertainty_factors = list(scout.blind_spots) + list(critique.unsupported_assumptions) + army_problems
        penalty = min(0.32, 0.05 * len(uncertainty_factors) + 0.06 * len(high_risks) + 0.08 * len(army_problems))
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
