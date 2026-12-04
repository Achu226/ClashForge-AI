import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Castle,
  Compass,
  Crosshair,
  Database,
  History,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  ArcaneCouncilTowerSvg,
  BuildersForgeBuildingSvg,
  TownHallBuildingSvg,
  WarCampBuildingSvg,
  WatchtowerBuildingSvg,
} from '../components/environment/VillageArtwork';
import { DemoModeBanner } from '../components/shared/StatusIndicators';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useWarRoomContext } from '../context/warRoomStore';
import { formatHours } from '../lib/utils';
import type { AgentRole } from '../types/contracts';

gsap.registerPlugin(ScrollTrigger);

const AGENT_ROSTER: Array<{
  role: AgentRole;
  name: string;
  title: string;
  domain: string;
  crestBg: string;
}> = [
  {
    role: 'scout',
    name: 'Scout Agent',
    title: 'Eagle Ranger',
    domain: 'Defense recon & blind-spot detection',
    crestBg: 'from-sky-500/25 to-cyan-900/30 border-sky-400/50',
  },
  {
    role: 'battle_tactician',
    name: 'Battle Tactician',
    title: 'Warlord',
    domain: 'Army & phased attack drafting',
    crestBg: 'from-orange-500/25 to-red-900/30 border-orange-400/50',
  },
  {
    role: 'critic',
    name: 'Critic Agent',
    title: 'Iron Arbiter',
    domain: 'Trap risks & assumption challenge',
    crestBg: 'from-rose-500/25 to-amber-900/30 border-rose-400/50',
  },
  {
    role: 'economy',
    name: 'Economy Agent',
    title: 'Vault Treasurer',
    domain: 'Resource & farming bottleneck audit',
    crestBg: 'from-amber-500/25 to-yellow-900/30 border-amber-400/50',
  },
  {
    role: 'war_scheduler',
    name: 'War Scheduler',
    title: 'Master Builder',
    domain: 'Hero/lab/builder war conflict checks',
    crestBg: 'from-emerald-500/25 to-teal-900/30 border-emerald-400/50',
  },
  {
    role: 'chief_reviewer',
    name: 'Chief Reviewer',
    title: 'Grand Archmage',
    domain: 'Claim audit & final verdict',
    crestBg: 'from-fuchsia-500/25 to-purple-900/30 border-fuchsia-400/50',
  },
];

const VILLAGE_DISTRICTS = [
  {
    to: '/battle',
    name: 'War Camp',
    role: 'Battle Intelligence',
    Building: WarCampBuildingSvg,
    pos: 'left-[8%] top-[24%] sm:left-[12%]',
    glow: 'hover:shadow-[0_0_28px_rgba(251,146,60,0.5)]',
  },
  {
    to: '/village',
    name: "Builder's Forge",
    role: 'Upgrades & Lab',
    Building: BuildersForgeBuildingSvg,
    pos: 'right-[8%] top-[22%] sm:right-[14%]',
    glow: 'hover:shadow-[0_0_28px_rgba(34,197,94,0.5)]',
  },
  {
    to: '/war-room',
    name: 'Arcane Council',
    role: '6-Agent Graph',
    Building: ArcaneCouncilTowerSvg,
    pos: 'left-[18%] bottom-[10%] sm:left-[24%]',
    glow: 'hover:shadow-[0_0_28px_rgba(217,70,239,0.5)]',
  },
  {
    to: '/monitor',
    name: 'Watchtower',
    role: 'System Telemetry',
    Building: WatchtowerBuildingSvg,
    pos: 'right-[16%] bottom-[12%] sm:right-[22%]',
    glow: 'hover:shadow-[0_0_28px_rgba(56,189,248,0.5)]',
  },
];

export function WarRoomOverviewPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {
    health,
    aiStatus,
    healthError,
    battleHistory,
    latestBattle,
    villageProfile,
    latestVillagePlan,
    agentStates,
  } = useWarRoomContext();

  const criticalWarnings =
    latestVillagePlan?.warnings.filter((w) => w.severity === 'critical' || w.severity === 'warning') ??
    [];

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.village-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 85%',
          once: true,
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="space-y-6">
      {health?.ai_mode === 'mock' && <DemoModeBanner message={health.ai_provider_detail} />}

      {/* Interactive Fantasy Village Hero Diorama */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-[#6e4f31] bg-gradient-to-b from-[#17364e] via-[#1b4a33] to-[#132e1e] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.55)] lg:p-7">
        {/* Layered Meadow & Stone Pathway SVG Backdrop */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 360"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        >
          <path d="M0 240 Q300 175 600 220 T1200 205 L1200 360 L0 360 Z" fill="#184729" />
          <path d="M0 285 Q420 230 820 280 T1200 265 L1200 360 L0 360 Z" fill="#12361f" />
          {/* Cobblestone Village Path */}
          <path
            d="M460 360 C500 290 545 250 600 235 C655 250 700 290 740 360 Z"
            fill="#6b5e52"
            opacity="0.55"
          />
          <path
            d="M200 270 Q420 245 600 235 Q780 245 1000 270"
            stroke="#8c7a6b"
            strokeWidth="14"
            strokeDasharray="16 10"
            strokeLinecap="round"
            fill="none"
            opacity="0.35"
          />
        </svg>

        <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-center">
          {/* Left: Hero Lore & Primary Actions */}
          <div className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={health?.ai_mode === 'mock' ? 'amber' : 'info'}>
                <Sparkles className="h-3 w-3" />
                ORACLE: {health ? health.ai_mode.toUpperCase() : 'UNAVAILABLE'}
              </Badge>
              <Badge variant={health?.status === 'ok' && !healthError ? 'emerald' : 'rose'}>
                <Activity className="h-3 w-3" />
                API {health?.status === 'ok' && !healthError ? 'ONLINE' : 'DEGRADED'}
              </Badge>
              <Badge variant={health?.db_ready ? 'emerald' : 'amber'}>
                <Database className="h-3 w-3" />
                VAULT {health?.db_ready ? 'READY' : 'WAIT'}
              </Badge>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-amber-100 text-game-shadow sm:text-4xl">
              Command Your Village &amp; War Strategy
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-amber-50/90">
              Explore your tactical realm: scout enemy war bases from the{' '}
              <span className="font-bold text-amber-300">War Camp</span>, schedule war-safe
              upgrades at the{' '}
              <span className="font-bold text-emerald-300">Builder&apos;s Forge</span>, and inspect
              six autonomous agents inside the{' '}
              <span className="font-bold text-fuchsia-300">Arcane Council</span>.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/battle">
                <Button size="lg">
                  <Crosshair className="h-4 w-4" />
                  Launch Battle Recon
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/village">
                <Button variant="emerald" size="lg">
                  <Castle className="h-4 w-4" />
                  Open Builder&apos;s Forge
                </Button>
              </Link>
            </div>
          </div>

          {/* Right: Interactive Village Clearing Map */}
          <div className="relative h-72 rounded-2xl border-2 border-[#755a3b]/75 bg-[#122d20]/65 p-4 shadow-inner backdrop-blur-[2px] sm:h-80 lg:col-span-6">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-[#251b12]/90 px-2.5 py-0.5 font-display font-bold text-amber-200">
                <Compass className="h-3.5 w-3.5 text-amber-400" />
                Interactive Village Map
              </span>
              <span className="font-mono text-[10px] text-emerald-200/80">
                Click a building to enter
              </span>
            </div>

            {/* Central Town Hall */}
            <motion.div
              whileHover={{ scale: 1.08, y: -4 }}
              transition={{ type: 'spring', stiffness: 280, damping: 16 }}
              className="animate-gentle-bob absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 text-center"
            >
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-amber-400/85 bg-gradient-to-b from-amber-500/25 to-amber-950/60 shadow-[0_10px_28px_rgba(245,158,11,0.38)]">
                <TownHallBuildingSvg className="h-16 w-16" />
              </div>
              <span className="mt-1 inline-block rounded-full border border-amber-500/60 bg-[#24190e]/95 px-2.5 py-0.5 font-display text-[11px] font-bold text-amber-200 shadow">
                Town Hall {villageProfile ? `Lv.${villageProfile.town_hall_level}` : ''}
              </span>
            </motion.div>

            {/* Surrounding Interactive District Buildings */}
            {VILLAGE_DISTRICTS.map((d) => {
              const Building = d.Building;
              return (
                <Link key={d.to} to={d.to} className={`group absolute z-10 ${d.pos}`}>
                  <motion.div
                    whileHover={{ scale: 1.12, rotate: -2, y: -4 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                    className="flex flex-col items-center text-center"
                  >
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-xl border-2 border-[#785c3d] bg-[#211912]/90 shadow-lg transition-shadow ${d.glow}`}
                    >
                      <Building className="h-11 w-11" />
                    </div>
                    <span className="mt-1 rounded-full border border-[#614a32] bg-[#1c1510]/95 px-2 py-0.5 font-display text-[10px] font-bold text-amber-100 group-hover:border-amber-400 group-hover:text-amber-300">
                      {d.name}
                    </span>
                  </motion.div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Achievement & Status Plaques */}
      <div className="village-reveal grid gap-4 md:grid-cols-3">
        <Card className="border-amber-500/40">
          <CardContent className="flex items-start gap-3 p-4 text-xs">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-orange-400/60 bg-orange-500/15 text-orange-300">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
                War Camp Status
              </p>
              <p className="mt-1 font-display text-sm font-bold text-amber-50">
                {latestBattle
                  ? latestBattle.final_blueprint.approved_strategy.strategy_name
                  : battleHistory.length > 0
                    ? `${battleHistory.length} Archived Raid Plan(s)`
                    : 'Awaiting Base Recon'}
              </p>
              <p className="mt-1 text-amber-100/75">
                {latestBattle
                  ? `${latestBattle.final_blueprint.approved_strategy.expected_stars}-Star Blueprint · ${Math.round(
                      latestBattle.final_blueprint.confidence.score * 100,
                    )}% Confidence`
                  : 'Upload an enemy war base or load the TH15 sample.'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/40">
          <CardContent className="flex items-start gap-3 p-4 text-xs">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-emerald-400/60 bg-emerald-500/15 text-emerald-300">
              <Castle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-[11px] font-bold uppercase tracking-wider text-emerald-300/80">
                Village Forge Status
              </p>
              <p className="mt-1 font-display text-sm font-bold text-amber-50">
                {villageProfile
                  ? `${villageProfile.player_name} · TH${villageProfile.town_hall_level}`
                  : 'Profile Unavailable'}
              </p>
              <p className="mt-1 text-amber-100/75">
                {latestVillagePlan
                  ? `War Readiness ${latestVillagePlan.scheduler_report.war_readiness_score}/100 · ${latestVillagePlan.warnings.length} Conflict(s)`
                  : villageProfile
                    ? `${villageProfile.builders.filter((b) => b.status === 'idle').length}/${
                        villageProfile.builders.length
                      } Builders Idle · Run analysis for schedule`
                    : 'Connect backend to load village profile.'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-fuchsia-500/40">
          <CardContent className="flex items-start gap-3 p-4 text-xs">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-fuchsia-400/60 bg-fuchsia-500/15 text-fuchsia-300">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-[11px] font-bold uppercase tracking-wider text-fuchsia-300/80">
                Oracle Telemetry
              </p>
              <p className="mt-1 font-display text-sm font-bold text-amber-50">
                {aiStatus?.mode === 'ollama'
                  ? aiStatus.configured_reasoning_model ?? 'Ollama (Model Unset)'
                  : 'Training Grounds Mock Oracle'}
              </p>
              <p className="mt-1 text-amber-100/75">
                {aiStatus?.message ?? 'Checking AI provider readiness...'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Six-Agent Guild Roster + Raid Briefings & War Schedule */}
      <div className="village-reveal grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-400" />
              Six-Agent Guild Roster
            </CardTitle>
            <Link
              to="/war-room"
              className="font-mono text-[11px] font-bold text-amber-300 hover:underline"
            >
              Inspect Council →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {AGENT_ROSTER.map((agent) => {
              const state = agentStates[agent.role];
              return (
                <motion.div
                  key={agent.role}
                  whileHover={{ x: 3 }}
                  className="fantasy-parchment flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-gradient-to-b ${agent.crestBg}`}
                    >
                      <ShieldCheck className="h-4 w-4 text-amber-200" />
                    </div>
                    <div>
                      <p className="font-display text-xs font-bold text-amber-50">
                        {agent.name}{' '}
                        <span className="font-sans text-[10px] font-semibold text-amber-300/80">
                          · {agent.title}
                        </span>
                      </p>
                      <p className="text-[11px] text-amber-100/70">{agent.domain}</p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      state === 'completed'
                        ? 'emerald'
                        : state === 'running'
                          ? 'info'
                          : state === 'failed'
                            ? 'rose'
                            : 'neutral'
                    }
                  >
                    {state.toUpperCase()}
                  </Badge>
                </motion.div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-amber-400" />
                Recent Raid Briefings
              </CardTitle>
              <Link
                to="/battle"
                className="font-mono text-[11px] font-bold text-amber-300 hover:underline"
              >
                Open War Camp →
              </Link>
            </CardHeader>
            <CardContent>
              {battleHistory.length === 0 ? (
                <p className="text-xs text-amber-100/60">
                  No battle analyses recorded in the vault yet. Run an analysis in War Camp.
                </p>
              ) : (
                <div className="space-y-2">
                  {battleHistory.slice(0, 4).map((b) => (
                    <div
                      key={b.run_id}
                      className="fantasy-parchment flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-display text-xs font-bold text-amber-50">
                          {b.strategy_name}
                        </p>
                        <p className="font-mono text-[10px] text-amber-200/70">
                          {b.filename} · TH{b.estimated_town_hall ?? '?'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {b.is_mock && <Badge variant="amber">DEMO</Badge>}
                        <Badge variant="info">{b.confidence_level.toUpperCase()}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-amber-400" />
                  Upcoming War Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {villageProfile?.war_schedule.length ? (
                  villageProfile.war_schedule.map((w, idx) => (
                    <div key={idx} className="fantasy-parchment rounded-xl p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-50">{w.event_name}</span>
                        <Badge variant={w.priority === 'cwl' ? 'rose' : 'info'}>
                          {w.priority.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-amber-200/75">
                        Starts in {formatHours(w.starts_in_hours)} · {formatHours(w.duration_hours)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-amber-100/60">No war schedule entries available.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                  Critical War Warnings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {criticalWarnings.length > 0 ? (
                  criticalWarnings.slice(0, 3).map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border-2 border-amber-500/45 bg-amber-950/35 p-2.5"
                    >
                      <p className="font-bold text-amber-200">{w.item_name}</p>
                      <p className="mt-0.5 text-amber-100/85">{w.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-amber-100/60">
                    {latestVillagePlan
                      ? 'No critical upgrade warnings detected.'
                      : 'Unavailable until Builder’s Forge analysis runs.'}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
