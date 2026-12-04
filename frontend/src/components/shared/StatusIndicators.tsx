import { AlertTriangle, CheckCircle2, Sparkles, ShieldCheck, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import type { AgentRole, AgentTraceEvent, ConfidenceLevel } from '../../types/contracts';
import { Badge } from '../ui/badge';

const AGENT_LABELS: Record<AgentRole, string> = {
  scout: 'Eagle Scout',
  battle_tactician: 'Warlord Tactician',
  critic: 'Iron Critic',
  economy: 'Vault Treasurer',
  war_scheduler: 'Master Builder',
  chief_reviewer: 'Grand Archmage',
};

export function DemoModeBanner({ message }: { message?: string | null }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-amber-500/60 bg-gradient-to-r from-amber-950/90 via-[#382512]/90 to-amber-950/90 px-4 py-2.5 text-xs text-amber-100 shadow-lg">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-amber-500/20 text-amber-300">
        <AlertTriangle className="h-4 w-4" />
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
          Training Grounds (Demo Mode)
        </span>
        <span className="text-amber-100/90">
          {message ??
            'Running simulated multi-agent inference. Configure COC_AI_MODE=ollama for local Ollama inference.'}
        </span>
      </div>
    </div>
  );
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border-2 border-rose-500/60 bg-rose-950/80 px-4 py-3 text-xs text-rose-100 shadow-lg">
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
    <div className="fantasy-stone-panel rounded-2xl p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-amber-200">
          <Sparkles className="h-4 w-4 text-fuchsia-400" />
          Live Council Spell-Cast Trace
        </div>
        {active && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/50 bg-fuchsia-950/70 px-2.5 py-0.5 text-[11px] font-bold text-fuchsia-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-fuchsia-400" />
            Channeling
          </span>
        )}
      </div>

      <div className="space-y-2 font-mono text-xs">
        {events.map((ev, idx) => (
          <motion.div
            key={`${ev.agent}-${ev.stage}-${idx}`}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-start gap-2.5 rounded-xl border border-[#4a3e33] bg-[#1a1511]/90 px-3 py-2"
          >
            {ev.stage === 'completed' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <span className="mt-1.5 h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-400" />
            )}
            <div className="min-w-0 flex-1">
              <span className="font-bold text-amber-300">{AGENT_LABELS[ev.agent]}</span>
              <span className="mx-1.5 text-amber-700">·</span>
              <span className="text-amber-100/90">{ev.summary}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
