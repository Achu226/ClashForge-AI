import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  Scale,
  ShieldCheck,
  Swords,
  XCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { AgentRole, AgentTraceEvent, BattleAnalysisResponse } from '../../types/contracts';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface MultiAgentWarRoomRailProps {
  events: AgentTraceEvent[];
  analyzing: boolean;
  analysis: BattleAnalysisResponse | null;
}

const BATTLE_ORDER: Array<{
  role: AgentRole;
  title: string;
  icon: typeof Eye;
}> = [
  { role: 'scout', title: '1. Eagle Scout', icon: Eye },
  { role: 'battle_tactician', title: '2. Warlord Tactician', icon: Swords },
  { role: 'critic', title: '3. Iron Critic', icon: Scale },
  { role: 'chief_reviewer', title: '4. Grand Archmage', icon: ShieldCheck },
];

export function MultiAgentWarRoomRail({
  events,
  analyzing,
  analysis,
}: MultiAgentWarRoomRailProps) {
  const getRoleStatus = (role: AgentRole): 'standby' | 'running' | 'completed' | 'failed' => {
    const roleEvents = events.filter((e) => e.agent === role);
    if (roleEvents.length > 0) {
      const last = roleEvents[roleEvents.length - 1];
      if (last.stage === 'started') return 'running';
      if (last.stage === 'completed') return 'completed';
      return 'failed';
    }
    if (analysis) return 'completed';
    return 'standby';
  };

  const getRoleTrace = (role: AgentRole): string | null => {
    const completed = [...events].reverse().find((e) => e.agent === role && e.stage === 'completed');
    if (completed) return completed.summary;
    const started = [...events].reverse().find((e) => e.agent === role);
    return started?.summary ?? null;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-amber-400" />
          War Council Feed
        </CardTitle>
        {analyzing ? (
          <Badge variant="info">STREAMING WS</Badge>
        ) : analysis ? (
          <Badge variant={analysis.is_mock ? 'amber' : 'emerald'}>
            {analysis.is_mock ? 'DEMO TRACE' : 'LIVE TRACE'}
          </Badge>
        ) : (
          <Badge variant="neutral">STANDBY</Badge>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        {BATTLE_ORDER.map((step) => {
          const Icon = step.icon;
          const status = getRoleStatus(step.role);
          const traceMsg = getRoleTrace(step.role);

          return (
            <motion.div
              key={step.role}
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 1 }}
              className={`rounded-xl border-2 p-3 text-xs transition ${
                status === 'running'
                  ? 'border-amber-400/80 bg-amber-950/30 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                  : status === 'completed'
                    ? 'border-[#544435] bg-[#1b1510]'
                    : 'border-[#3d3228] bg-[#16110d]/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-display font-bold text-amber-100">
                  <Icon className="h-3.5 w-3.5 text-amber-400" />
                  {step.title}
                </span>
                <Badge
                  variant={
                    status === 'completed'
                      ? 'emerald'
                      : status === 'running'
                        ? 'info'
                        : status === 'failed'
                          ? 'rose'
                          : 'neutral'
                  }
                >
                  {status.toUpperCase()}
                </Badge>
              </div>

              {traceMsg && (
                <p className="mt-1.5 font-mono text-[11px] text-amber-100/85">{traceMsg}</p>
              )}

              {analysis && step.role === 'scout' && (
                <div className="mt-2 space-y-1 border-t border-[#42362b] pt-2 text-[11px] text-amber-100/75">
                  <p>
                    Archetype:{' '}
                    <span className="font-bold text-amber-50">
                      {analysis.scout_report.layout_archetype}
                    </span>
                  </p>
                  <p>
                    Confidence:{' '}
                    <span className="font-mono font-bold text-amber-300">
                      {Math.round(analysis.scout_report.overall_confidence * 100)}%
                    </span>{' '}
                    · Blind spots: {analysis.scout_report.blind_spots.length}
                  </p>
                </div>
              )}

              {analysis && step.role === 'battle_tactician' && (
                <div className="mt-2 space-y-1 border-t border-[#42362b] pt-2 text-[11px] text-amber-100/75">
                  <p>
                    Primary:{' '}
                    <span className="font-bold text-amber-50">
                      {analysis.tactician_plan.primary_strategy.strategy_name}
                    </span>
                  </p>
                  <p>
                    Siege:{' '}
                    <span className="font-bold text-amber-50">
                      {analysis.tactician_plan.primary_strategy.siege_machine ?? 'None'}
                    </span>{' '}
                    · Phases: {analysis.tactician_plan.primary_strategy.phases.length}
                  </p>
                </div>
              )}

              {analysis && step.role === 'critic' && (
                <div className="mt-2 space-y-1.5 border-t border-[#42362b] pt-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-amber-100/75">Viability Assessment:</span>
                    <Badge
                      variant={
                        analysis.critique_report.overall_viability === 'strong'
                          ? 'emerald'
                          : analysis.critique_report.overall_viability === 'conditional'
                            ? 'amber'
                            : 'rose'
                      }
                    >
                      {analysis.critique_report.overall_viability.toUpperCase()}
                    </Badge>
                  </div>
                  {analysis.critique_report.critiques.slice(0, 2).map((c, idx) => (
                    <p key={idx} className="text-amber-200/90">
                      • {c}
                    </p>
                  ))}
                </div>
              )}

              {analysis && step.role === 'chief_reviewer' && (
                <div className="mt-2 space-y-1.5 border-t border-[#42362b] pt-2 text-[11px]">
                  {analysis.final_blueprint.claim_audit.map((claim, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      {claim.verdict === 'verified' ? (
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                      ) : claim.verdict === 'rejected' ? (
                        <XCircle className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                      )}
                      <span className="text-amber-100/85">
                        <strong className="uppercase text-amber-200">{claim.verdict}:</strong>{' '}
                        {claim.reason}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          );
        })}
      </CardContent>
    </Card>
  );
}
