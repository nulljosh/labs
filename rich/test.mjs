import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast, apply, moves, span } from './web/plan.js';
const plan = o => ({ income: 0, spending: 0, savings: 0, debt: 0, debtRate: 20, growth: 5, ...o });

test('same answers as the app', () => {   // the figures in ios/Tests/PlanTests.swift
  assert.equal(forecast(plan({ income: 2000, spending: 1000, growth: 0 })).months, 300);
  assert.equal(forecast(plan({ income: 2000, spending: 1000 })).months, 197);
  assert.equal(forecast(plan({ income: 1, spending: 1000, savings: 300000 })).months, 0);
  assert.equal(forecast(plan({ income: 1000, spending: 1200, savings: 5000 })).months, null);
});
test('no move sets you back', () => {
  const p = plan({ income: 4800, spending: 3600, savings: 15000, debt: 4000 }), now = forecast(p).months;
  for (const m of moves(p)) assert.ok(forecast(apply(p, m)).months <= now, m.title);
});
test('spans read like English', () => {
  assert.equal(span(13), '1 year, 1 month');
  assert.equal(span(24), '2 years');
});
