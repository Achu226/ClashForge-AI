import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Flame,
  ShieldAlert,
  Star,
  Swords,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { motion } from 'framer-motion';
import type { BattleAnalysisResponse } from '../../types/contracts';
import { ConfidenceBadge, DemoModeBanner } from '../shared/StatusIndicators';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Progress } from '../ui/progress';

export function BattleResultsView({ analysis }: { analysis: BattleAnalysisResponse }) {
  const { scout_report, critique_report, final_blueprint } = analysis;
  const strategy = final_blueprint.approved_strategy;

  const chartData = scout_report.defenses.map((d) => ({
    name: d.name.length > 16 ? `${d.name.slice(0, 15)}…` : d.name,
    confidencePct: Math.round(d.confidence * 100),
    threat: d.threat_level,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {analysis.is_mock && <DemoModeBanner message={analysis.demo_banner} />}

      {/* Executive Command Summary */}
      <Card className="border-sky-500/35">
        <CardContent className="grid gap-4 p-5 md:grid-cols-12 md:items-center">
          <div className="space-y-1.5 md:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">CHIEF REVIEWER APPROVED</Badge>
              <ConfidenceBadge
                level={final_blueprint.confidence.level}
                score={final_blueprint.confidence.score}
              />
              {scout_report.estimated_town_hall && (
                <Badge variant="neutral">Target TH{scout_report.estimated_town_hall}</Badge>
              )}
            </div>
            <h2 className="text-lg font-bold text-white">{strategy.strategy_name}</h2>
            <p className="text-xs leading-relaxed text-slate-800">
              {final_blueprint.war_room_verdict}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 md:col-span-5">
            <div className="rounded-md border border-slate-900/12 bg-white/60 p-3 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Projection</p>
              <div className="mt-1 flex items-center justify-center gap-1 text-amber-400">
                {Array.from({ length: strategy.expected_stars }).map((_, idx) => (
                  <Star key={idx} className="h-4 w-4 fill-amber-400" />
                ))}
              </div>
              <p className="mt-1 font-mono text-xs text-slate-800">
                {strategy.expected_destruction_pct}% Destr.
              </p>
            </div>

            <div className="rounded-md border border-slate-900/12 bg-white/60 p-3 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Evidence</p>
              <p className="mt-1 font-mono text-lg font-bold text-sky-400">
                {final_blueprint.confidence.evidence_coverage_pct}%
              </p>
              <Progress
                value={final_blueprint.confidence.evidence_coverage_pct}
                tone="sky"
                className="mt-1.5"
              />
            </div>

            <div className="rounded-md border border-slate-900/12 bg-white/60 p-3 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Viability</p>
              <p className="mt-2 font-mono text-sm font-bold uppercase text-emerald-400">
                {critique_report.overall_viability}
              </p>
              <p className="mt-1 text-[10px] text-slate-500">
                {critique_report.risks.length} risk(s)
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scout Telemetry + Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-sky-400" />
              Scout Defense Detection Confidence
            </CardTitle>
            <Badge variant="neutral">{scout_report.layout_archetype}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} stroke="#64748B" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    stroke="#94A3B8"
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B111B',
                      borderColor: '#1E293B',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="confidencePct" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.threat === 'high'
                            ? '#38BDF8'
                            : entry.threat === 'medium'
                              ? '#F59E0B'
                              : '#10B981'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 border-t border-slate-900/12 pt-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                <EyeOff className="h-3.5 w-3.5" />
                Scout Blind Spots & Uncertainty
              </p>
              <ul className="space-y-1 text-xs text-slate-800">
                {final_blueprint.confidence.uncertainty_factors.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Agent Debate & Chief Reviewer Audit */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Critic Review & Chief Reviewer Audit
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Claim Verification Log
              </p>
              {final_blueprint.claim_audit.map((claim, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-slate-900/12 bg-white/60 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase text-sky-800">
                      {claim.source_agent.replace('_', ' ')}
                    </span>
                    <Badge
                      variant={
                        claim.verdict === 'verified'
                          ? 'emerald'
                          : claim.verdict === 'revised'
                            ? 'amber'
                            : 'rose'
                      }
                    >
                      {claim.verdict === 'verified' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : claim.verdict === 'rejected' ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {claim.verdict.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 font-medium text-slate-800">{claim.claim}</p>
                  <p className="mt-0.5 text-slate-400">{claim.reason}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-slate-900/12 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Critic Risks & Mitigations
              </p>
              {critique_report.risks.map((risk, idx) => (
                <div
                  key={idx}
                  className="rounded border border-slate-900/12 bg-white/60 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">{risk.title}</span>
                    <Badge variant={risk.severity === 'high' ? 'rose' : 'amber'}>
                      {risk.severity.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-slate-400">
                    <span className="text-sky-800">Mitigation:</span> {risk.mitigation}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Final Attack Blueprint */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-sky-400" />
            Final Attack Blueprint
          </CardTitle>
          {strategy.siege_machine && (
            <Badge variant="info">Siege: {strategy.siege_machine}</Badge>
          )}
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Army Composition
              </p>
              <div className="space-y-1.5">
                {strategy.army_composition.map((troop, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded border border-slate-900/12 bg-white/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{troop.name}</span>
                      <p className="text-[11px] text-slate-400">{troop.role}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-sky-400">
                      ×{troop.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Spell Loadout
              </p>
              <div className="space-y-1.5">
                {strategy.spells.map((spell, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded border border-slate-900/12 bg-white/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{spell.name}</span>
                      <p className="text-[11px] text-slate-400">{spell.purpose}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-emerald-400">
                      ×{spell.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Phased Deployment Sequence
            </p>
            <div className="space-y-2.5">
              {strategy.phases.map((phase) => (
                <div
                  key={phase.phase_number}
                  className="rounded-md border border-slate-900/12 bg-white/60 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-sky-500/20 font-mono text-[11px] font-bold text-sky-800">
                        {phase.phase_number}
                      </span>
                      <span className="font-semibold text-white">{phase.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{phase.entry_sector}</Badge>
                      {phase.timing_note && (
                        <Badge variant="neutral" className="font-mono">
                          {phase.timing_note}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-slate-800">{phase.objective}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Deploy: {phase.units_used.join(' · ')}
                  </p>
                </div>
              ))}
            </div>

            {final_blueprint.key_adjustments_applied.length > 0 && (
              <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-800">
                  <Flame className="h-3.5 w-3.5" />
                  Safeguards Applied by Chief Reviewer
                </p>
                <ul className="space-y-1 text-slate-800">
                  {final_blueprint.key_adjustments_applied.map((adj, idx) => (
                    <li key={idx}>• {adj}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
