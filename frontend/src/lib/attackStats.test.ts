/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attackStats } from './attackStats.ts';

test('win rate, averages and plan vs. actual', () => {
  const s = attackStats([
    { stars: 3, destruction_pct: 100, plan_expected_stars: 2, plan_expected_pct: 90 },
    { stars: 1, destruction_pct: 60, plan_expected_stars: 3, plan_expected_pct: 100 },
    { stars: 0, destruction_pct: 40, plan_expected_stars: null, plan_expected_pct: null }, // no plan: not compared
  ]);
  assert.deepEqual(
    { ...s, avgStars: s.avgStars.toFixed(2), avgPct: s.avgPct.toFixed(2) },
    { attacks: 3, wins: 2, threeStars: 1, avgStars: '1.33', avgPct: '66.67', planned: 2, starsVsPlan: -0.5, pctVsPlan: -15 },
  );
  assert.equal(attackStats([{ stars: 2, destruction_pct: 80 }]).starsVsPlan, null);
});
