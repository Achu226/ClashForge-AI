import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarClock,
  Castle,
  Crosshair,
  Database,
  History,
  ShieldCheck,
} from 'lucide-react';
import { DemoModeBanner } from '../components/shared/StatusIndicators';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useWarRoomContext } from '../context/warRoomStore';
import { formatHours } from '../lib/utils';
import type { AgentRole } from '../types/contracts';

const AGENT_ROSTER: Array<{ role: AgentRole; name: string; domain: string }> = [
  { role: 'scout', name: 'Scout Agent', domain: 'Defense recon & blind-spot detection' },
  { role: 'battle_tactician', name: 'Battle Tactician', domain: 'Army & phased attack drafting' },
  { role: 'critic', name: 'Critic Agent', domain: 'Trap risks & assumption challenge' },
  { role: 'economy', name: 'Economy Agent', domain: 'Resource & farming bottleneck audit' },
  { role: 'war_scheduler', name: 'War Scheduler', domain: 'Hero/lab/builder war conflict checks' },
  { role: 'chief_reviewer', name: 'Chief Reviewer', domain: 'Claim audit & final verdict' },
];

export function WarRoomOverviewPage() {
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

  return (
    <div className="space-y-5">
      {health?.ai_mode === 'mock' && <DemoModeBanner message={health.ai_provider_detail} />}

      {/* Top Operations Banner */}
      <div className="grid gap-4 rounded-lg border border-cyan-500/30 bg-gradient-to-br from-[#0A1525] via-[#080E18] to-[#06090F] p-5 lg:grid-cols-12 lg:items-center">
        <div className="space-y-2 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={health?.ai_mode === 'mock' ? 'amber' : 'info'}>
              AI MODE: {health ? health.ai_mode.toUpperCase() : 'UNAVAILABLE'}
            </Badge>
            <Badge variant={health?.status === 'ok' && !healthError ? 'emerald' : 'rose'}>
              <Activity className="h-3 w-3" />
              API {health?.status === 'ok' && !healthError ? 'ONLINE' : 'DEGRADED'}
            </Badge>
            <Badge variant={health?.db_ready ? 'emerald' : 'amber'}>
              <Database className="h-3 w-3" />
              SQLite {health?.db_ready ? 'CONNECTED' : 'UNAVAILABLE'}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Clash of Clans AI War Room
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-300">
            Autonomous multi-agent command center coordinating enemy base reconnaissance, adversarial
            strategy verification, and war-safe village upgrade scheduling.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 lg:col-span-5 lg:justify-end">
          <Link to="/battle">
            <Button className="bg-cyan-400 text-slate-950 hover:bg-cyan-300">
              <Crosshair className="h-4 w-4" />
              Start Battle Analysis
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link to="/village">
            <Button variant="secondary">
              <Castle className="h-4 w-4 text-emerald-400" />
              Start Village Analysis
            </Button>
          </Link>
        </div>
      </div>

      {/* Live Module Status Strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Battle Intelligence Status
            </p>
            <p className="mt-1.5 text-sm font-bold text-white">
              {latestBattle
                ? latestBattle.final_blueprint.approved_strategy.strategy_name
                : battleHistory.length > 0
                  ? `${battleHistory.length} Archived Briefing(s)`
                  : 'Awaiting Base Upload'}
            </p>
            <p className="mt-1 text-slate-400">
              {latestBattle
                ? `${latestBattle.final_blueprint.approved_strategy.expected_stars}-Star Blueprint · ${Math.round(
                    latestBattle.final_blueprint.confidence.score * 100,
                  )}% Confidence`
                : 'Upload an enemy screenshot or load the TH15 sample.'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Village Intelligence Status
            </p>
            <p className="mt-1.5 text-sm font-bold text-white">
              {villageProfile
                ? `${villageProfile.player_name} · TH${villageProfile.town_hall_level}`
                : 'Profile Unavailable'}
            </p>
            <p className="mt-1 text-slate-400">
              {latestVillagePlan
                ? `War Readiness ${latestVillagePlan.scheduler_report.war_readiness_score}/100 · ${latestVillagePlan.warnings.length} Conflict(s)`
                : villageProfile
                  ? `${villageProfile.builders.filter((b) => b.status === 'idle').length}/${
                      villageProfile.builders.length
                    } Builders Idle · Run analysis for schedule`
                  : 'Connect backend to load village profile.'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              AI Provider Telemetry
            </p>
            <p className="mt-1.5 text-sm font-bold text-white">
              {aiStatus?.mode === 'ollama'
                ? aiStatus.configured_reasoning_model ?? 'Ollama (Model Unset)'
                : 'Demo Mock Provider'}
            </p>
            <p className="mt-1 text-slate-400">
              {aiStatus?.message ?? 'Checking AI provider readiness...'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Agent Roster + Recent Battles + War Schedule & Warnings */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-cyan-400" />
              Six-Agent Command Roster
            </CardTitle>
            <Link to="/war-room" className="font-mono text-[11px] text-cyan-400 hover:underline">
              Inspect Graph →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {AGENT_ROSTER.map((agent) => {
              const state = agentStates[agent.role];
              return (
                <div
                  key={agent.role}
                  className="flex items-center justify-between gap-3 rounded border border-slate-800 bg-[#06090F] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-100">
                      <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                      {agent.name}
                    </p>
                    <p className="text-[11px] text-slate-400">{agent.domain}</p>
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
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-cyan-400" />
                Recent Battle Briefings
              </CardTitle>
              <Link to="/battle" className="font-mono text-[11px] text-cyan-400 hover:underline">
                Open Battle Room →
              </Link>
            </CardHeader>
            <CardContent>
              {battleHistory.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No battle analyses recorded in SQLite yet. Run an analysis in Battle Intelligence.
                </p>
              ) : (
                <div className="space-y-2">
                  {battleHistory.slice(0, 4).map((b) => (
                    <div
                      key={b.run_id}
                      className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-[#06090F] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-100">{b.strategy_name}</p>
                        <p className="font-mono text-[10px] text-slate-400">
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
                    <div
                      key={idx}
                      className="rounded border border-slate-800 bg-[#06090F] p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">{w.event_name}</span>
                        <Badge variant={w.priority === 'cwl' ? 'rose' : 'info'}>
                          {w.priority.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-slate-400">
                        Starts in {formatHours(w.starts_in_hours)} · {formatHours(w.duration_hours)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">No war schedule entries available.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                  Critical Warnings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {criticalWarnings.length > 0 ? (
                  criticalWarnings.slice(0, 3).map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-amber-500/30 bg-amber-950/15 p-2.5"
                    >
                      <p className="font-semibold text-amber-200">{w.item_name}</p>
                      <p className="mt-0.5 text-slate-300">{w.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">
                    {latestVillagePlan
                      ? 'No critical upgrade warnings detected.'
                      : 'Unavailable until Village Intelligence analysis runs.'}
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
