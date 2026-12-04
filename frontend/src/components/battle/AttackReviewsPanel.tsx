import { useCallback, useEffect, useState } from 'react';
import { useLiveChange } from '../../hooks/useLiveChange';
import { fetchAttackReviews } from '../../services/battleApi';
import { attackStats } from '../../lib/attackStats';
import type { AttackReviewRecord } from '../../types/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const LISTS = [
  ['good_points', 'Good', 'text-emerald-300'],
  ['mistakes', 'Mistakes', 'text-rose-300'],
  ['next_time', 'Next time', 'text-amber-300'],
] as const;

const signed = (n: number, digits: number) => `${n > 0 ? '+' : ''}${n.toFixed(digits)}`;

/** The Critic's reviews of finished attacks, sent from the phone bubble's result-screen capture. */
export function AttackReviewsPanel() {
  const [reviews, setReviews] = useState<AttackReviewRecord[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    fetchAttackReviews(100)
      .then((r) => {
        setReviews(r);
        setError('');
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useLiveChange('review', load);

  const s = reviews?.length ? attackStats(reviews) : null;
  const tiles = s && [
    { label: 'Win rate', value: `${Math.round((100 * s.wins) / s.attacks)}%`, note: `${s.wins} of ${s.attacks} attacks` },
    { label: '3-star rate', value: `${Math.round((100 * s.threeStars) / s.attacks)}%`, note: `${s.threeStars} three-stars` },
    { label: 'Average', value: `${s.avgStars.toFixed(1)}★ · ${Math.round(s.avgPct)}%`, note: 'stars · destruction' },
    {
      label: 'Plan vs. actual',
      value: s.starsVsPlan == null ? '—' : `${signed(s.starsVsPlan, 1)}★ · ${signed(s.pctVsPlan!, 0)}%`,
      note: s.planned ? `over ${s.planned} attack(s) with a plan` : 'no attack had a War Room plan yet',
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attack Reviews</CardTitle>
        {reviews && <span className="text-[11px] text-amber-200/60">{reviews.length} reviewed</span>}
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className="text-xs text-rose-300">Could not load reviews: {error}</p>}
        {!error && !reviews && <p className="text-xs text-amber-200/60">Loading…</p>}
        {reviews?.length === 0 && (
          <p className="text-xs text-amber-200/60">
            No reviews yet. After an attack, tap the ⚔ bubble on the result screen in the phone app.
          </p>
        )}
        {tiles && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl border border-[#5a4c3e] bg-[#1b1510]/80 p-3">
                <p className="text-[11px] text-amber-200/70">{t.label}</p>
                <p className="font-display text-lg font-bold text-amber-100">{t.value}</p>
                <p className="text-[10px] text-amber-200/50">{t.note}</p>
              </div>
            ))}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {reviews?.map((r) => (
            <div key={r.review_id} className="rounded-xl border border-[#5a4c3e] bg-[#1b1510]/80 p-3 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-lg text-amber-300" aria-label={`${r.stars} stars`}>
                  {'★'.repeat(r.stars) + '☆'.repeat(3 - r.stars)}
                </span>
                <span className="font-display text-base font-bold text-amber-100">{r.destruction_pct}%</span>
              </div>
              <p className="text-[11px] text-amber-200/50">{new Date(r.created_at).toLocaleString()}</p>
              {r.plan_name && (
                <p className="mt-1 text-amber-100/70">
                  Plan: {r.plan_name}
                  {r.plan_expected_stars != null && ` (predicted ${r.plan_expected_stars}★ · ${r.plan_expected_pct}%)`}
                </p>
              )}
              {LISTS.map(([key, label, color]) =>
                r[key].length ? (
                  <div key={key} className="mt-2">
                    <p className={`font-bold uppercase tracking-wide ${color}`}>{label}</p>
                    <ul className="list-disc pl-4 text-amber-50/85">
                      {r[key].map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null,
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
