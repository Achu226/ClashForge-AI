import { AlertTriangle, CheckCircle2, Cpu, ShieldCheck, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import type { AgentRole, AgentTraceEvent, ConfidenceLevel } from '../../types/contracts';
import { Badge } from '../ui/badge';

const AGENT_LABELS: Record<AgentRole, string> = {
  scout: 'Scout Agent',
  battle_tactician: 'Battle Tactician',
  critic: 'Critic Agent',
  economy: 'Economy Agent',
  war_scheduler: 'War Scheduler',
  chief_reviewer: 'Chief Reviewer',
};

export function DemoModeBanner({ message }: { message?: string | null }) {
  return (
    <div className="flex items-center gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
      <span className="font-semibold uppercase tracking-wider text-amber-300">Demo Mode</span>
      <span className="text-amber-100/90">
        {message ??
          'Running simulated multi-agent inference. Configure COC_AI_MODE=ollama for local Ollama inference.'}
      </span>
    </div>
  );
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
      <span>{message}</span>
    </div>
  );
}

export function ConfidenceBadge({ level, score }: { level: ConfidenceLevel; score?: number }) {
  const variant = level === 'high' ? 'emerald' : level === 'medium' ? 'amber' : 'rose';
  const pct = score !== undefined ? ` · ${Math.round(score * 100)}%` : '';
  return (
    <Badge variant={variant}>
      <ShieldCheck className="h-3 w-3" />
      {level.toUpperCase()} CONFIDENCE{pct}
    </Badge>
  );
}

export function AgentTraceFeed({
  events,
  active,
}: {
  events: AgentTraceEvent[];
  active: boolean;
}) {
  if (events.length === 0 && !active) {
    return null;
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-[#070B12] p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-300">
          <Cpu className="h-3.5 w-3.5" />
          Live LangGraph Agent Trace
        </div>
        {active && (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-sky-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
            Executing
          </span>
        )}
      </div>

      <div className="space-y-1.5 font-mono text-xs">
        {events.map((ev, idx) => (
          <motion.div
            key={`${ev.agent}-${ev.stage}-${idx}`}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18 }}
            className="flex items-start gap-2 rounded border border-slate-800/70 bg-slate-900/50 px-2.5 py-1.5"
          >
            {ev.stage === 'completed' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <span className="mt-1.5 h-2 w-2 shrink-0 animate-pulse rounded-full bg-sky-400" />
            )}
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-sky-300">{AGENT_LABELS[ev.agent]}</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span className="text-slate-300">{ev.summary}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
