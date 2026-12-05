import { ArrowRight, Bot, CalendarClock, Coins, Eye, Scale, ShieldCheck, Swords } from 'lucide-react';
import { DemoModeBanner } from '../components/shared/StatusIndicators';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useWarRoomContext } from '../context/warRoomStore';
import type { AgentRole } from '../types/contracts';

interface AgentMeta {
  role: AgentRole;
  title: string;
  pipeline: 'Battle' | 'Village' | 'Both';
  icon: typeof Eye;
  responsibility: string;
  ioContract: string;
}

const AGENTS: AgentMeta[] = [
  {
    role: 'scout',
    title: 'Eagle Scout',
    pipeline: 'Battle',
    icon: Eye,
    responsibility:
      'Parses uploaded base screenshots, detects core/splash/point defenses, estimates TH level, and lists blind spots.',
    ioContract: 'In: VisionPromptRequest → Out: ScoutReport',
  },
  {
    role: 'battle_tactician',
    title: 'Warlord Tactician',
    pipeline: 'Battle',
    icon: Swords,
    responsibility:
      'Drafts primary 3-star and fallback 2-star army compositions, siege machines, spell timings, and deployment phases.',
    ioContract: 'In: ScoutReport + Attacker Context → Out: TacticianPlan',
  },
  {
    role: 'critic',
    title: 'Iron Critic',
    pipeline: 'Battle',
    icon: Scale,
    responsibility:
      'Stress-tests Tactician strategy against Scout blind spots, trap moats, pathing failures, and missing heroes.',
    ioContract: 'In: TacticianPlan + ScoutReport → Out: CritiqueReport',
  },
  {
    role: 'economy',
    title: 'Vault Treasurer',
    pipeline: 'Village',
    icon: Coins,
    responsibility:
      'Evaluates Gold, Elixir, Dark Elixir balances against upgrade costs, storage caps, and farming shortfalls.',
    ioContract: 'In: VillageProfile → Out: EconomyRecommendation',
  },
  {
    role: 'war_scheduler',
    title: 'Master Builder',
    pipeline: 'Village',
    icon: CalendarClock,
    responsibility:
      'Checks builder slots, Laboratory queue, and hero upgrade timers against upcoming CWL / Clan War windows.',
    ioContract: 'In: VillageProfile → Out: ScheduleRecommendation',
  },
  {
    role: 'chief_reviewer',
    title: 'Grand Archmage',
    pipeline: 'Both',
    icon: ShieldCheck,
    responsibility:
      'Audits claims across all agents, rejects unsupported assumptions, enforces factual constraints, and calibrates confidence.',
    ioContract: 'In: All Agent Reports → Out: FinalAttackBlueprint / VillagePlanResponse',
  },
];

export function AgentWarRoomPage() {
  const { health, agentStates, latestBattle, latestVillagePlan, traceEvents } =
    useWarRoomContext();

  const getLatestOutputSummary = (role: AgentRole): { text: string; confidence?: string } => {
    const trace = [...traceEvents].reverse().find((e) => e.agent === role);
    if (trace) {
      return { text: trace.summary };
    }
    if (latestBattle) {
      if (role === 'scout') {
        return {
          text: `${latestBattle.scout_report.layout_archetype} · ${latestBattle.scout_report.defenses.length} detections`,
          confidence: `${Math.round(latestBattle.scout_report.overall_confidence * 100)}%`,
        };
      }
      if (role === 'battle_tactician') {
        return {
          text: `${latestBattle.tactician_plan.primary_strategy.strategy_name} (${latestBattle.tactician_plan.primary_strategy.expected_stars}★)`,
        };
      }
      if (role === 'critic') {
        return {
          text: `Viability ${latestBattle.critique_report.overall_viability.toUpperCase()} · ${latestBattle.critique_report.risks.length} risk(s)`,
        };
      }
      if (role === 'chief_reviewer') {
        return {
          text: latestBattle.final_blueprint.war_room_verdict,
          confidence: `${Math.round(latestBattle.final_blueprint.confidence.score * 100)}%`,
        };
      }
    }
    if (latestVillagePlan) {
      if (role === 'economy') {
        return {
          text: `Affordable: ${
            latestVillagePlan.economy_report.affordable_now.join(', ') || 'None'
          } · Bottleneck: ${latestVillagePlan.economy_report.bottleneck_resource}`,
        };
      }
      if (role === 'war_scheduler') {
        return {
          text: `War Readiness ${latestVillagePlan.scheduler_report.war_readiness_score}/100 · ${latestVillagePlan.warnings.length} conflict(s)`,
        };
      }
      if (role === 'chief_reviewer') {
        return {
          text: latestVillagePlan.summary,
          confidence: latestVillagePlan.confidence_level.toUpperCase(),
        };
      }
    }
    return { text: 'Unavailable — run Battle or Village Intelligence to populate output.' };
  };

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Agent War Room</h1>
      {health?.ai_mode === 'mock' && <DemoModeBanner message={health.ai_provider_detail} />}

      {/* LangGraph Arcane Leyline Pipelines */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-amber-400" />
              Battle Intelligence LangGraph Conduit
            </CardTitle>
            <Badge variant="info">4 NODES</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-xs">
            {(['scout', 'battle_tactician', 'critic', 'chief_reviewer'] as AgentRole[]).map(
              (role, idx) => (
                <div key={role} className="flex items-center gap-2">
                  <div className="fantasy-parchment rounded-xl px-3 py-2">
                    <p className="font-display font-bold text-slate-900">
                      {AGENTS.find((a) => a.role === role)?.title}
                    </p>
                    <p className="font-mono text-[10px] font-bold text-amber-800">
                      {agentStates[role].toUpperCase()}
                    </p>
                  </div>
                  {idx < 3 && <ArrowRight className="h-4 w-4 text-amber-400/60" />}
                </div>
              ),
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-emerald-400" />
              Village Intelligence LangGraph Conduit
            </CardTitle>
            <Badge variant="emerald">3 NODES</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-xs">
            {(['economy', 'war_scheduler', 'chief_reviewer'] as AgentRole[]).map((role, idx) => (
              <div key={role} className="flex items-center gap-2">
                <div className="fantasy-parchment rounded-xl px-3 py-2">
                  <p className="font-display font-bold text-slate-900">
                    {AGENTS.find((a) => a.role === role)?.title}
                  </p>
                  <p className="font-mono text-[10px] font-bold text-emerald-800">
                    {agentStates[role].toUpperCase()}
                  </p>
                </div>
                {idx < 2 && <ArrowRight className="h-4 w-4 text-emerald-400/60" />}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Six Agent Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AGENTS.map((agent) => {
          const Icon = agent.icon;
          const state = agentStates[agent.role];
          const output = getLatestOutputSummary(agent.role);

          return (
            <Card key={agent.role}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-amber-400" />
                  {agent.title}
                </CardTitle>
                <div className="flex items-center gap-1.5">
                  <Badge variant="neutral">{agent.pipeline}</Badge>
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
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-slate-800">{agent.responsibility}</p>
                <p className="fantasy-parchment rounded-xl px-2.5 py-1.5 font-mono text-[10px] text-amber-800">
                  {agent.ioContract}
                </p>
                <div className="border-t border-slate-900/12 pt-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    <span>Latest Output</span>
                    {output.confidence && (
                      <span className="font-mono text-emerald-800">
                        Conf: {output.confidence}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-slate-900">{output.text}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Live WebSocket Event Log */}
      <Card>
        <CardHeader>
          <CardTitle>Leyline WebSocket Execution Log ({traceEvents.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {traceEvents.length === 0 ? (
            <p className="text-xs text-slate-800">
              No live WebSocket trace events recorded in this session yet. Execute a Battle or
              Village analysis to inspect real-time LangGraph state transitions.
            </p>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto font-mono text-xs">
              {traceEvents.map((ev, idx) => (
                <div
                  key={`${ev.run_id}-${ev.agent}-${idx}`}
                  className="fantasy-parchment flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2"
                >
                  <div>
                    <span className="font-bold text-amber-800">{ev.agent}</span>
                    <span className="mx-1.5 text-amber-500/60">[{ev.stage}]</span>
                    <span className="text-slate-900">{ev.summary}</span>
                  </div>
                  <Badge variant={ev.is_mock ? 'amber' : 'emerald'}>
                    {ev.is_mock ? 'MOCK' : 'OLLAMA'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
