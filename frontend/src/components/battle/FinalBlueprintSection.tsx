import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flame,
  ShieldCheck,
  Star,
  Swords,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { BattleAnalysisResponse } from '../../types/contracts';
import { ConfidenceBadge, DemoModeBanner } from '../shared/StatusIndicators';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Progress } from '../ui/progress';

export function FinalBlueprintSection({ analysis }: { analysis: BattleAnalysisResponse }) {
  const { scout_report, critique_report, final_blueprint } = analysis;
  const strategy = final_blueprint.approved_strategy;

  const observedDefenses = scout_report.defenses.filter(
    (d) => d.category !== 'trap_zone' && d.confidence >= 0.65,
  );
  const inferredDefenses = scout_report.defenses.filter(
    (d) => d.category === 'trap_zone' || d.confidence < 0.65,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      {analysis.is_mock && <DemoModeBanner message={analysis.demo_banner} />}

      {/* Executive Verdict Header */}
      <Card className="border-amber-400/60 bg-gradient-to-r from-[#322316] via-[#261d16] to-[#1e1812]">
        <CardContent className="grid gap-4 p-5 md:grid-cols-12 md:items-center">
          <div className="space-y-2 md:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="emerald">
                <ShieldCheck className="h-3 w-3" />
                FINAL ATTACK BLUEPRINT
              </Badge>
              <ConfidenceBadge
                level={final_blueprint.confidence.level}
                score={final_blueprint.confidence.score}
              />
              <Badge
                variant={
                  critique_report.overall_viability === 'strong'
                    ? 'emerald'
                    : critique_report.overall_viability === 'conditional'
                      ? 'amber'
                      : 'rose'
                }
              >
                CRITIC: {critique_report.overall_viability.toUpperCase()}
              </Badge>
            </div>
            <h2 className="font-display text-2xl font-bold text-amber-100 text-game-shadow">
              {strategy.strategy_name}
            </h2>
            <p className="text-xs leading-relaxed text-amber-50/85">
              {final_blueprint.war_room_verdict}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 md:col-span-4">
            <div className="fantasy-parchment rounded-xl p-3 text-center">
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-amber-200/75">
                Victory Projection
              </p>
              <div className="mt-1.5 flex items-center justify-center gap-1 text-amber-400">
                {Array.from({ length: strategy.expected_stars }).map((_, idx) => (
                  <Star key={idx} className="h-5 w-5 fill-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
                ))}
              </div>
              <p className="mt-1 font-mono text-xs font-bold text-amber-100">
                {strategy.expected_destruction_pct}% Destruction
              </p>
            </div>

            <div className="fantasy-parchment rounded-xl p-3 text-center">
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-amber-200/75">
                Evidence Coverage
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-300">
                {final_blueprint.confidence.evidence_coverage_pct}%
              </p>
              <Progress
                value={final_blueprint.confidence.evidence_coverage_pct}
                tone="emerald"
                className="mt-1.5"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Epistemic Separation */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sky-200">
              <Eye className="h-4 w-4 text-sky-400" />
              Observed Facts (Scout)
            </CardTitle>
            <Badge variant="info">{observedDefenses.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {observedDefenses.map((d, idx) => (
              <div key={idx} className="fantasy-parchment rounded-xl p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-50">{d.name}</span>
                  <span className="font-mono text-[10px] font-bold text-sky-300">
                    {Math.round(d.confidence * 100)}%
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-amber-200/65">{d.sector}</p>
                <p className="mt-1 text-amber-100/85">{d.evidence_note}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Inferred Threats &amp; Risks
            </CardTitle>
            <Badge variant="amber">
              {inferredDefenses.length + critique_report.risks.length}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {inferredDefenses.map((d, idx) => (
              <div
                key={`inf-${idx}`}
                className="rounded-xl border-2 border-amber-500/40 bg-amber-950/30 p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-200">{d.name}</span>
                  <span className="font-mono text-[10px] text-amber-300">
                    {Math.round(d.confidence * 100)}%
                  </span>
                </div>
                <p className="mt-1 text-amber-100/85">{d.evidence_note}</p>
              </div>
            ))}
            {critique_report.risks.map((risk, idx) => (
              <div key={`risk-${idx}`} className="fantasy-parchment rounded-xl p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-50">{risk.title}</span>
                  <Badge variant={risk.severity === 'high' ? 'rose' : 'amber'}>
                    {risk.severity.toUpperCase()}
                  </Badge>
                </div>
                <p className="mt-1 text-amber-100/75">
                  <span className="font-bold text-amber-300">Mitigation:</span> {risk.mitigation}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Uncertainty &amp; Safeguards
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <p className="mb-1 font-display text-[10px] font-bold uppercase tracking-wider text-amber-200/70">
                Uncertainty Factors
              </p>
              <ul className="space-y-1 text-amber-100/85">
                {final_blueprint.confidence.uncertainty_factors.map((u, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{u}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[#42362b] pt-2.5">
              <p className="mb-1 flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <Flame className="h-3 w-3" />
                Chief Reviewer Safeguards
              </p>
              <ul className="space-y-1 text-amber-100/85">
                {final_blueprint.key_adjustments_applied.map((adj, idx) => (
                  <li key={idx}>• {adj}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Army, Hero Timings & Execution Sequence */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-amber-400" />
            Verified Raid Blueprint · Army, Funnel, Spells &amp; Hero Roles
          </CardTitle>
          {strategy.siege_machine && (
            <Badge variant="info">Siege: {strategy.siege_machine}</Badge>
          )}
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <p className="mb-2 font-display text-[11px] font-bold uppercase tracking-wider text-amber-200/75">
                Recommended Army Composition
              </p>
              <div className="space-y-1.5">
                {strategy.army_composition.map((t, idx) => (
                  <div
                    key={idx}
                    className="fantasy-parchment flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-amber-50">{t.name}</span>
                      <p className="text-[11px] text-amber-100/70">{t.role}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-amber-300">×{t.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 font-display text-[11px] font-bold uppercase tracking-wider text-amber-200/75">
                Hero Ability &amp; Role Assignments
              </p>
              <ul className="fantasy-parchment space-y-1.5 rounded-xl p-3 text-xs text-amber-100/85">
                {strategy.hero_roles.map((hr, idx) => (
                  <li key={idx}>• {hr}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              <p className="mb-2 font-display text-[11px] font-bold uppercase tracking-wider text-amber-200/75">
                Attack Sequence &amp; Funnel Plan
              </p>
              <div className="space-y-2">
                {strategy.phases.map((phase) => (
                  <div key={phase.phase_number} className="fantasy-parchment rounded-xl p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-amber-400/60 bg-amber-500/20 font-mono text-[11px] font-bold text-amber-200">
                          {phase.phase_number}
                        </span>
                        <span className="font-display font-bold text-amber-50">{phase.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="info">{phase.entry_sector}</Badge>
                        {phase.timing_note && (
                          <Badge variant="neutral" className="font-mono">
                            {phase.timing_note}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-amber-100/85">{phase.objective}</p>
                    <p className="mt-1 font-mono text-[11px] text-amber-200/70">
                      Deploy: {phase.units_used.join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 font-display text-[11px] font-bold uppercase tracking-wider text-amber-200/75">
                Spell Deployment Sequence
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {strategy.spells.map((s, idx) => (
                  <div
                    key={idx}
                    className="fantasy-parchment flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-amber-50">{s.name}</span>
                      <p className="text-[11px] text-amber-100/70">{s.purpose}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-fuchsia-300">
                      ×{s.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
