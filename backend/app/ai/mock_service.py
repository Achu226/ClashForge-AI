"""Deterministic demo/mock AI provider clearly separated from real Ollama inference."""

from typing import Any

from app.ai.base import BaseAIService
from app.schemas.screen import AttackReview, VillageHud
from app.schemas.ai_provider import (
    AIProviderStatus,
    AIResponseEnvelope,
    TextPromptRequest,
    VisionPromptRequest,
)


class MockAIService(BaseAIService):
    """
    Deterministic mock AI service for hackathon development & demo mode.
    Every response explicitly flags is_mock=True so mock data is never misrepresented.
    """

    async def health_check(self) -> AIProviderStatus:
        """Report demo mock readiness."""
        return AIProviderStatus(
            mode="mock",
            available=True,
            configured_vision_model=self.config.vision_model,
            configured_reasoning_model=self.config.reasoning_model,
            message="Running in clearly labeled Demo/Mock inference mode (no Ollama server required).",
        )

    async def read_village_hud(self, image_path: str) -> VillageHud:
        """Demo values (mock mode cannot read the screen)."""
        return VillageHud(gold=1_000_000, elixir=1_000_000, dark_elixir=50_000, gems=500, builders_free=1, builders_total=6)

    async def review_attack(self, image_path: str, plan: dict | None) -> AttackReview:
        """Demo review (mock mode cannot read the screen)."""
        return AttackReview(is_attack_result=True, stars=2, destruction_pct=88,
                            good_points=["[DEMO] Funnel cleared before the main push."],
                            mistakes=["[DEMO] Rage spells dropped before the troops arrived."],
                            next_time=["[DEMO] Wait for the tank to reach the core, then rage."])

    async def analyze_image(self, request: VisionPromptRequest, defenses=None) -> AIResponseEnvelope:
        """Produce structured ScoutReport JSON calibrated to screenshot metadata."""
        width = int(request.metadata.get("width", 1280))
        height = int(request.metadata.get("height", 720))
        aspect_note = f"{width}x{height}px war base capture"
        low_res = width < 600 or height < 400

        scout_payload = {
            "estimated_town_hall": 15,
            "layout_archetype": "Anti-3 Star Offset Core Box",
            "defenses": [
                {
                    "name": "Monolith",
                    "category": "core",
                    "estimated_level": 2,
                    "sector": "Center-South Core",
                    "threat_level": "high",
                    "confidence": 0.91 if not low_res else 0.72,
                    "evidence_note": f"Distinct dark spire silhouette identified in {aspect_note}.",
                },
                {
                    "name": "Eagle Artillery",
                    "category": "core",
                    "estimated_level": 5,
                    "sector": "11 o'clock / Northwest",
                    "threat_level": "high",
                    "confidence": 0.89 if not low_res else 0.69,
                    "evidence_note": "High-profile artillery platform isolated behind outer ring.",
                },
                {
                    "name": "Scattershot (West)",
                    "category": "splash",
                    "estimated_level": 4,
                    "sector": "9 o'clock / West",
                    "threat_level": "high",
                    "confidence": 0.86,
                    "evidence_note": "Heavy splash compartment guarding Queen Charge channel.",
                },
                {
                    "name": "Single-Target Inferno",
                    "category": "point",
                    "estimated_level": 9,
                    "sector": "3 o'clock / East",
                    "threat_level": "high",
                    "confidence": 0.84,
                    "evidence_note": "Positioned to melt heroes or Root Riders entering east flank.",
                },
                {
                    "name": "Multi-Target Inferno",
                    "category": "splash",
                    "estimated_level": 9,
                    "sector": "7 o'clock / Southwest",
                    "threat_level": "medium",
                    "confidence": 0.82,
                    "evidence_note": "Covers swarm troop approach toward Town Hall compartment.",
                },
                {
                    "name": "Clan Castle",
                    "category": "clan_castle",
                    "estimated_level": 11,
                    "sector": "Center Core",
                    "threat_level": "high",
                    "confidence": 0.93,
                    "evidence_note": "Centralized trigger radius; requires poison timing on engagement.",
                },
                {
                    "name": "Suspected Tornado & Giant Bomb Channel",
                    "category": "trap_zone",
                    "estimated_level": None,
                    "sector": "1 o'clock -> Town Hall gap",
                    "threat_level": "medium",
                    "confidence": 0.54,
                    "evidence_note": "2x2 dead-space gap near Town Hall likely conceals Tornado/bombs.",
                },
            ],
            "key_vulnerabilities": [
                "Eagle Artillery at 11 o'clock sits within 4 tiles of outer wall, reachable by early funnel.",
                "Single Inferno at 3 o'clock lacks overlapping Air Sweeper coverage from the southeast.",
                "Town Hall compartment is offset toward 1-2 o'clock, enabling a decisive Blimp or Root Rider push.",
            ],
            "blind_spots": [
                "Hidden Tesla and Giant Bomb placements inside 1 o'clock Town Hall moat are unconfirmed.",
                "Clan Castle troop composition cannot be determined from a static screenshot.",
                *(["Lower screenshot resolution reduces confidence on exact defense upgrade levels."] if low_res else []),
            ],
            "overall_confidence": 0.78 if not low_res else 0.62,
        }

        return AIResponseEnvelope(
            mode="mock",
            is_mock=True,
            model_used="demo-mock-vision-v1",
            structured_data=scout_payload,
            latency_ms=45,
            warnings=["Demo/Mock inference active: detections are simulated from baseline layout heuristics."],
        )

    async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
        """Produce deterministic structured JSON per agent schema."""
        schema_name = request.response_schema_name
        ctx = request.context

        if schema_name == "TacticianPlan":
            data = self._build_tactician_plan(ctx)
        elif schema_name == "CritiqueReport":
            data = self._build_critique_report(ctx)
        elif schema_name == "EconomyRecommendation":
            data = self._build_economy_recommendation(ctx)
        elif schema_name == "ScheduleRecommendation":
            data = self._build_schedule_recommendation(ctx)
        else:
            data = {}

        return AIResponseEnvelope(
            mode="mock",
            is_mock=True,
            model_used="demo-mock-reasoner-v1",
            structured_data=data,
            latency_ms=35,
            warnings=["Demo/Mock inference active: agent output is simulated for preview."],
        )

    def _build_tactician_plan(self, ctx: dict[str, Any]) -> dict[str, Any]:
        th = int(ctx.get("attacker_town_hall", 15))
        raw_heroes = ctx.get("available_heroes")
        heroes: list[str] = (
            list(raw_heroes)
            if raw_heroes is not None
            else ["Barbarian King", "Archer Queen", "Grand Warden", "Royal Champion"]
        )
        playstyle = (ctx.get("preferred_playstyle") or "hybrid").lower()

        if playstyle == "air":
            strategy_name = f"TH{th} Hydra Super Archer Blimp"
            troops = [
                {"name": "Dragon", "count": 8, "role": "Main air sweep line"},
                {"name": "Dragon Rider", "count": 4, "role": "Core defense snipers"},
                {"name": "Balloon", "count": 8, "role": "Black mine & outer defense tanks"},
                {"name": "Super Wall Breaker", "count": 1, "role": "King funnel breach"},
            ]
            spells = [
                {"name": "Invisibility Spell", "count": 5, "purpose": "Protect Super Archers in core"},
                {"name": "Clone Spell", "count": 1, "purpose": "Multiply Super Archers over Eagle/Monolith"},
                {"name": "Rage Spell", "count": 1, "purpose": "Maximize blimp drop burst"},
                {"name": "Poison Spell", "count": 1, "purpose": "Slow enemy Clan Castle troops"},
            ]
            siege = "Battle Blimp"
        else:
            strategy_name = f"TH{th} Root Rider Valkyrie Smash"
            troops = [
                {"name": "Root Rider", "count": 7, "role": "Primary wall-breaking core frontline"},
                {"name": "Valkyrie", "count": 8, "role": "High-DPS core & trash cleanup"},
                {"name": "Apprentice Warden", "count": 1, "role": "HP aura support for core pack"},
                {"name": "Headhunter", "count": 2, "role": "Neutralize defending King/Queen"},
                {"name": "Balloon", "count": 4, "role": "Seeking Air Mine check for Warden/Healers"},
            ]
            spells = [
                {"name": "Overgrowth Spell", "count": 1, "purpose": "Pause 3 o'clock Single Inferno & Monolith"},
                {"name": "Rage Spell", "count": 2, "purpose": "Drive smash pack through Town Hall"},
                {"name": "Freeze Spell", "count": 3, "purpose": "Lock Monolith and Scattershot bursts"},
                {"name": "Poison Spell", "count": 1, "purpose": "Handle defending Clan Castle troops"},
            ]
            siege = "Siege Barracks"

        hero_roles = [
            f"{h}: Assigned to primary core push and funnel control."
            for h in heroes
        ] or ["No heroes marked available — rely on Siege and Spell timing."]

        return {
            "primary_strategy": {
                "strategy_name": strategy_name,
                "army_composition": troops,
                "spells": spells,
                "siege_machine": siege,
                "hero_roles": hero_roles,
                "phases": [
                    {
                        "phase_number": 1,
                        "title": "Northwest Funnel & Eagle Pressure",
                        "entry_sector": "10–11 o'clock",
                        "units_used": ["Siege Barracks / Funnel Troops", heroes[0] if heroes else "Support Troops"],
                        "objective": "Establish clean edge funnel and threaten Eagle Artillery.",
                        "timing_note": "0:00 - 0:35",
                    },
                    {
                        "phase_number": 2,
                        "title": "Main Core Breach",
                        "entry_sector": "12–1 o'clock",
                        "units_used": ["Main Army Pack", "Rage Spell", "Overgrowth Spell"],
                        "objective": "Drive straight into Town Hall and neutralize Clan Castle troops.",
                        "timing_note": "0:35 - 1:30",
                    },
                    {
                        "phase_number": 3,
                        "title": "Back-End Flank & Cleanup",
                        "entry_sector": "3–5 o'clock",
                        "units_used": [heroes[-1] if len(heroes) > 1 else "Cleanup Troops", "Freeze Spell"],
                        "objective": "Clear Single-Target Inferno flank and secure 3-star cleanup.",
                        "timing_note": "1:30 - 2:45",
                    },
                ],
                "expected_stars": 3,
                "expected_destruction_pct": 94 if len(heroes) >= 3 else 84,
                "rationale": (
                    "Exploits exposed 11 o'clock Eagle Artillery and offset Town Hall moat while freezing "
                    "high-DPS Monolith/Single-Inferno compartments."
                ),
            },
            "backup_strategy": {
                "strategy_name": f"TH{th} Safe 2-Star Queen Walk Baby Dragon",
                "army_composition": [
                    {"name": "Healer", "count": 5, "role": "Sustain Archer Queen"},
                    {"name": "Baby Dragon", "count": 10, "role": "Consistent perimeter percentage"},
                    {"name": "Balloon", "count": 8, "role": "Trap soak & edge defenses"},
                ],
                "spells": [
                    {"name": "Rage Spell", "count": 3, "purpose": "Keep Queen healthy under Scattershot fire"},
                    {"name": "Freeze Spell", "count": 3, "purpose": "Reset Single Inferno lock-on"},
                ],
                "siege_machine": "Battle Blimp",
                "hero_roles": ["Archer Queen walk for 40% perimeter + Blimp Town Hall snipe."],
                "phases": [
                    {
                        "phase_number": 1,
                        "title": "Edge Walk & Percentage",
                        "entry_sector": "9 o'clock",
                        "units_used": ["Archer Queen", "Healers", "Baby Dragons"],
                        "objective": "Clear perimeter safely to guarantee >50% destruction.",
                        "timing_note": "0:00 - 1:30",
                    },
                    {
                        "phase_number": 2,
                        "title": "Town Hall Blimp Snipe",
                        "entry_sector": "1 o'clock",
                        "units_used": ["Battle Blimp", "Freeze Spell"],
                        "objective": "Secure Town Hall star under Warden ability or Freeze.",
                        "timing_note": "1:30 - 2:20",
                    },
                ],
                "expected_stars": 2,
                "expected_destruction_pct": 74,
                "rationale": "Reliable fallback if Clan Castle contains Super Minions or heroes are unavailable.",
            },
            "target_priorities": [
                "Town Hall & Monolith core",
                "11 o'clock Eagle Artillery",
                "3 o'clock Single-Target Inferno",
                "Defending Clan Castle troops",
            ],
        }

    def _build_critique_report(self, ctx: dict[str, Any]) -> dict[str, Any]:
        heroes: list[str] = ctx.get("available_heroes") or []
        missing_warden = "Grand Warden" not in heroes
        risks = [
            {
                "title": "Suspected Tornado Trap at 1 o'clock Town Hall gap",
                "severity": "high",
                "affected_phase": "Phase 2: Main Core Breach",
                "mitigation": "Hold one Freeze Spell and trigger Siege/test Balloons ahead of main pack.",
            },
            {
                "title": "Monolith + Town Hall Poison overlap",
                "severity": "medium",
                "affected_phase": "Phase 2: Main Core Breach",
                "mitigation": "Use Overgrowth or early Grand Warden Eternal Tome across the Town Hall burst.",
            },
        ]
        unsupported = [
            "Assumes Clan Castle does not hold triple Ice Golems that stall Phase 2 timing.",
        ]
        adjustments = [
            "Delay Freeze #2 until Town Hall Giga Inferno activates.",
            "Send 2 test Balloons before Siege entry to clear Seeking Air Mines.",
        ]

        if missing_warden:
            risks.insert(
                0,
                {
                    "title": "Grand Warden unavailable for core Tome protection",
                    "severity": "high",
                    "affected_phase": "Phase 2: Main Core Breach",
                    "mitigation": "Downgrade 3-star expectation or shift to Town Hall Blimp + 2-star safe path.",
                },
            )
            unsupported.append("Primary smash assumes Warden Eternal Tome survival through Town Hall Giga Bomb.")
            adjustments.insert(0, "Avoid heavy core smash without Grand Warden; prefer backup 2-star safety line.")

        return {
            "overall_viability": "risky" if missing_warden else "conditional",
            "critiques": [
                "Phase 2 entry at 12-1 o'clock crosses an unverified 2x2 trap moat.",
                *(
                    ["Grand Warden is missing from available heroes, making Giga Bomb survival fragile."]
                    if missing_warden
                    else []
                ),
            ],
            "risks": risks,
            "unsupported_assumptions": unsupported,
            "recommended_adjustments": adjustments,
        }

    def _build_economy_recommendation(self, ctx: dict[str, Any]) -> dict[str, Any]:
        resources = ctx.get("resources", {})
        candidates = ctx.get("upgrade_candidates", [])
        gold = int(resources.get("gold", 0))
        elixir = int(resources.get("elixir", 0))
        de = int(resources.get("dark_elixir", 0))
        gold_cap = int(resources.get("gold_capacity", 1))
        elixir_cap = int(resources.get("elixir_capacity", 1))
        de_cap = int(resources.get("dark_elixir_capacity", 1))

        affordable: list[str] = []
        shortfalls: dict[str, int] = {"gold": 0, "elixir": 0, "dark_elixir": 0}
        for c in candidates:
            rtype = c["resource_type"]
            cost = int(c["cost"])
            bal = {"gold": gold, "elixir": elixir, "dark_elixir": de}[rtype]
            if bal >= cost:
                affordable.append(c["item_name"])
            else:
                shortfalls[rtype] += cost - bal

        bottleneck = max(shortfalls, key=lambda k: shortfalls[k]) if any(shortfalls.values()) else "none"
        overflow_risks: list[str] = []
        if gold / gold_cap >= 0.85:
            overflow_risks.append("Gold storage >= 85% full; assign a Gold upgrade or dump excess into Walls.")
        if elixir / elixir_cap >= 0.85:
            overflow_risks.append("Elixir storage >= 85% full; prioritize Lab or Army Camp spend.")
        if de / de_cap >= 0.85:
            overflow_risks.append("Dark Elixir storage >= 85% full; avoid wasting DE raid loot.")

        farming_targets = []
        if shortfalls["dark_elixir"] > 0:
            farming_targets.append(f"Farm {shortfalls['dark_elixir']:,} Dark Elixir for queued hero upgrades.")
        if shortfalls["gold"] > 0:
            farming_targets.append(f"Farm {shortfalls['gold']:,} Gold for defensive upgrades.")
        if shortfalls["elixir"] > 0:
            farming_targets.append(f"Farm {shortfalls['elixir']:,} Elixir for offense/lab upgrades.")

        return {
            "affordable_now": affordable,
            "bottleneck_resource": bottleneck,
            "farming_targets": farming_targets or ["Current stockpiles cover top upgrade candidates."],
            "storage_overflow_risks": overflow_risks,
            "notes": [
                f"Detected {len(affordable)} immediately affordable upgrade candidate(s).",
                f"Primary resource bottleneck: {bottleneck}.",
            ],
        }

    def _build_schedule_recommendation(self, ctx: dict[str, Any]) -> dict[str, Any]:
        war_schedule = ctx.get("war_schedule", [])
        builders = ctx.get("builders", [])
        lab = ctx.get("lab", {})
        candidates = ctx.get("upgrade_candidates", [])
        resources = ctx.get("resources", {})

        idle_builders = sum(1 for b in builders if b.get("status") == "idle")
        soonest_war_hours = min((float(w["starts_in_hours"]) for w in war_schedule), default=999.0)
        soonest_war_end = min(
            (float(w["starts_in_hours"]) + float(w["duration_hours"]) for w in war_schedule),
            default=0.0,
        )
        cwl_imminent = any(w.get("priority") == "cwl" and float(w["starts_in_hours"]) <= 48.0 for w in war_schedule)

        conflicts: list[dict[str, Any]] = []
        for c in candidates:
            item_name = c["item_name"]
            if c["category"] == "hero" and soonest_war_hours <= 48.0:
                conflicts.append(
                    {
                        "item_name": item_name,
                        "conflict_type": "hero_down_for_war",
                        "severity": "critical" if cwl_imminent else "warning",
                        "message": f"Upgrading {item_name} ({c['duration_hours']}h) overlaps upcoming war in {soonest_war_hours:.1f}h.",
                        "safe_start_after_hours": round(soonest_war_end, 1),
                    }
                )
            if c.get("uses_lab") and lab.get("is_busy"):
                rem = float(lab.get("remaining_hours", 0.0))
                conflicts.append(
                    {
                        "item_name": item_name,
                        "conflict_type": "lab_busy",
                        "severity": "warning",
                        "message": f"Laboratory is busy with {lab.get('current_research')} ({rem:.1f}h remaining).",
                        "safe_start_after_hours": rem,
                    }
                )
            if not c.get("uses_lab") and idle_builders == 0:
                min_builder = min((float(b.get("remaining_hours", 0.0)) for b in builders), default=0.0)
                conflicts.append(
                    {
                        "item_name": item_name,
                        "conflict_type": "builder_unavailable",
                        "severity": "warning",
                        "message": f"All builders are busy; next builder frees in {min_builder:.1f}h.",
                        "safe_start_after_hours": min_builder,
                    }
                )
            bal = int(resources.get(c["resource_type"], 0))
            if bal < int(c["cost"]):
                shortfall = int(c["cost"]) - bal
                conflicts.append(
                    {
                        "item_name": item_name,
                        "conflict_type": "resource_shortfall",
                        "severity": "info",
                        "message": f"Needs {shortfall:,} more {c['resource_type'].replace('_', ' ')} before starting.",
                        "safe_start_after_hours": None,
                    }
                )

        upgrading_heroes = [h for h in ctx.get("heroes", []) if h.get("is_upgrading")]
        readiness = 100 - len(upgrading_heroes) * 22 - (15 if idle_builders == 0 else 0)
        readiness = max(10, min(100, readiness))

        guidance = []
        if upgrading_heroes:
            for h in upgrading_heroes:
                if float(h.get("remaining_hours", 0)) > soonest_war_hours:
                    guidance.append(
                        f"{h['name']} finishes in {h['remaining_hours']}h — will still be down when war starts in {soonest_war_hours:.1f}h unless Book/Hammer used."
                    )
        else:
            guidance.append("All active heroes are awake for upcoming war attacks.")

        return {
            "war_readiness_score": readiness,
            "next_safe_upgrade_window_hours": round(soonest_war_end, 1) if soonest_war_hours <= 48.0 else 0.0,
            "conflicts": conflicts,
            "hero_downtime_guidance": guidance,
        }
