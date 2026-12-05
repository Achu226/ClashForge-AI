import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Coins,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { formatCompactNumber, formatHours } from '../../lib/utils';
import type { VillagePlanResponse, VillageProfile } from '../../types/contracts';
import { ConfidenceBadge, DemoModeBanner } from '../shared/StatusIndicators';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Progress } from '../ui/progress';

const WINDOW_BADGE: Record<
  string,
  { label: string; variant: 'emerald' | 'amber' | 'info' | 'rose' }
> = {
  start_now: { label: 'START NOW', variant: 'emerald' },
  wait_until_war_ends: { label: 'WAIT FOR WAR', variant: 'amber' },
  farm_first: { label: 'FARM FIRST', variant: 'info' },
  blocked: { label: 'SLOT BLOCKED', variant: 'rose' },
};

export function VillagePlanView({
  profile,
  plan,
}: {
  profile: VillageProfile;
  plan: VillagePlanResponse;
}) {
  const idleBuilders = profile.builders.filter((b) => b.status === 'idle').length;
  const criticalConflicts = plan.warnings.filter((w) => w.severity === 'critical');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {plan.is_mock && <DemoModeBanner message={plan.demo_banner} />}

      {/* Prominent Critical Conflicts Callout */}
      {criticalConflicts.length > 0 && (
        <div className="rounded-2xl border border-rose-500/60 bg-rose-500/12 p-4 shadow-lg">
          <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-rose-800">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            Critical War &amp; Hero Downtime Conflicts ({criticalConflicts.length})
          </div>
          <div className="mt-2.5 grid gap-2 md:grid-cols-2">
            {criticalConflicts.map((c, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-rose-500/40 bg-white/55 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{c.item_name}</span>
                  {c.safe_start_after_hours !== null && c.safe_start_after_hours !== undefined && (
                    <Badge variant="amber" className="font-mono">
                      Safe after {formatHours(c.safe_start_after_hours)}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-rose-800">{c.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Three-Agent Ownership Strip */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-slate-600">
              <Coins className="h-4 w-4 text-amber-400" />
              Vault Treasurer (Economy)
            </CardTitle>
            <Badge variant="info">
              Bottleneck: {plan.economy_report.bottleneck_resource.replace('_', ' ')}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Affordable Immediately
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {plan.economy_report.affordable_now.length > 0
                  ? plan.economy_report.affordable_now.join(', ')
                  : 'None at current balances'}
              </p>
            </div>
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Farming Targets
              </p>
              <ul className="mt-0.5 space-y-1 text-slate-800">
                {plan.economy_report.farming_targets.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>
            {plan.economy_report.storage_overflow_risks.length > 0 && (
              <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 p-2 text-slate-600">
                {plan.economy_report.storage_overflow_risks.join(' ')}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-800">
              <CalendarClock className="h-4 w-4 text-emerald-400" />
              Master Builder (Scheduler)
            </CardTitle>
            <Badge
              variant={
                plan.scheduler_report.war_readiness_score >= 70 ? 'emerald' : 'amber'
              }
            >
              Readiness {plan.scheduler_report.war_readiness_score}/100
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <Progress
              value={plan.scheduler_report.war_readiness_score}
              tone={plan.scheduler_report.war_readiness_score >= 70 ? 'emerald' : 'amber'}
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-800">
              <span>Next Safe Hero Window:</span>
              <span className="font-bold text-amber-800">
                {formatHours(plan.scheduler_report.next_safe_upgrade_window_hours)}
              </span>
            </div>
            <div className="space-y-1 text-slate-800">
              {plan.scheduler_report.hero_downtime_guidance.map((g, i) => (
                <p key={i}>• {g}</p>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-800">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Grand Archmage Audit
            </CardTitle>
            <ConfidenceBadge level={plan.confidence_level} />
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <p className="leading-relaxed text-slate-900">{plan.summary}</p>
            <div className="space-y-1.5 border-t border-slate-900/12 pt-2">
              {plan.claim_audit.map((c, idx) => (
                <div key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase text-amber-800">
                      {c.source_agent.replace('_', ' ')} · {c.verdict}
                    </span>
                    <p className="text-slate-800">{c.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upgrade Scheduling Table */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            Validated Upgrade Priority &amp; Slot Schedule
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={idleBuilders > 0 ? 'emerald' : 'amber'}>
              {idleBuilders}/{profile.builders.length} Builders Free
            </Badge>
            <Badge variant={profile.lab.is_busy ? 'amber' : 'emerald'}>
              Lab {profile.lab.is_busy ? `Busy (${formatHours(profile.lab.remaining_hours)})` : 'Idle'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Upgrade plan table">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-900/12 font-display text-[11px] uppercase tracking-wider text-slate-600">
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Upgrade Target</th>
                  <th className="py-2 pr-3">Slot Allocation</th>
                  <th className="py-2 pr-3">Cost</th>
                  <th className="py-2 pr-3">Completion</th>
                  <th className="py-2 pr-3">Schedule Window</th>
                  <th className="py-2">Archmage Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3a2f25]">
                {plan.prioritized_upgrades.map((item) => {
                  const badge = WINDOW_BADGE[item.action_window] ?? WINDOW_BADGE.blocked;
                  const slotLabel = item.category === 'lab' ? 'Laboratory' : 'Builder';
                  return (
                    <tr key={item.item_name} className="hover:bg-amber-500/5">
                      <td className="py-2.5 pr-3 font-mono font-bold text-amber-800">
                        #{item.rank}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-bold text-slate-900">{item.item_name}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-600">
                          Lv.{item.target_level}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-800">
                        {slotLabel}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-800">
                        {formatCompactNumber(item.cost)}{' '}
                        <span className="text-[10px] uppercase text-slate-600">
                          {item.resource_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-800">
                        {formatHours(item.duration_hours)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td className="py-2.5 text-slate-800">{item.rationale}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* All Conflict Warnings */}
          <div className="space-y-2 border-t-2 border-slate-900/12 pt-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Full Schedule Conflict Log ({plan.warnings.length})
            </p>
            <div className="grid gap-2 md:grid-cols-2">
              {plan.warnings.map((w, idx) => (
                <div
                  key={idx}
                  className="fantasy-parchment flex items-start justify-between gap-2 rounded-xl p-2.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 ${
                          w.severity === 'critical'
                            ? 'text-rose-400'
                            : w.severity === 'warning'
                              ? 'text-amber-400'
                              : 'text-sky-400'
                        }`}
                      />
                      <span className="font-bold text-slate-900">{w.item_name}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-600">
                        {w.conflict_type.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-800">{w.message}</p>
                  </div>
                  {w.safe_start_after_hours !== null && w.safe_start_after_hours !== undefined && (
                    <Badge variant="neutral" className="shrink-0 font-mono">
                      +{formatHours(w.safe_start_after_hours)}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
