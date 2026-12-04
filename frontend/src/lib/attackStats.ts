import type { AttackReviewRecord } from '../types/contracts';

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Stats over reviewed attacks (call with at least one); "plan vs. actual" only counts attacks that had a plan. */
export function attackStats(reviews: Pick<AttackReviewRecord, 'stars' | 'destruction_pct' | 'plan_expected_stars' | 'plan_expected_pct'>[]) {
  const planned = reviews.filter((r) => r.plan_expected_stars != null && r.plan_expected_pct != null);
  return {
    attacks: reviews.length,
    wins: reviews.filter((r) => r.stars >= 1).length, // in Clash of Clans 1+ star is a win
    threeStars: reviews.filter((r) => r.stars === 3).length,
    avgStars: avg(reviews.map((r) => r.stars)),
    avgPct: avg(reviews.map((r) => r.destruction_pct)),
    planned: planned.length,
    starsVsPlan: planned.length ? avg(planned.map((r) => r.stars - r.plan_expected_stars!)) : null,
    pctVsPlan: planned.length ? avg(planned.map((r) => r.destruction_pct - r.plan_expected_pct!)) : null,
  };
}
