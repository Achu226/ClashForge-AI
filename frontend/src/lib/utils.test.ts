/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cn, formatCompactNumber, formatHours } from './utils.ts';

test('compact numbers for resource tiles', () => {
  assert.equal(formatCompactNumber(2_450_000), '2.5M');
  assert.equal(formatCompactNumber(18_400), '18K');
  assert.equal(formatCompactNumber(950), '950');
});

test('upgrade times', () => {
  assert.equal(formatHours(0), 'Ready');
  assert.equal(formatHours(-2), 'Ready');
  assert.equal(formatHours(5.25), '5.3h');
  assert.equal(formatHours(48), '2d');
  assert.equal(formatHours(50), '2d 2h');
});

test('class names: later Tailwind class wins', () => {
  assert.equal(cn('p-2', null, 'p-4'), 'p-4');
});
