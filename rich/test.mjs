import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tipOn, topics } from './web/tips.js';
const tips = JSON.parse(readFileSync(new URL('web/tips.json', import.meta.url)));

test('eight finished tips in every topic', () => {
  assert.equal(new Set(tips.map(t => t.id)).size, 64);
  for (const topic of Object.keys(topics)) assert.equal(tips.filter(t => t.topic === topic).length, 8, topic);
  for (const t of tips) {
    assert.ok(t.title.length <= 32 && t.line.length <= 65 && t.symbol, t.id);
    assert.doesNotMatch(JSON.stringify(t), /\u2014/, t.id);
  }
});
test('every icon is in the sprite', () => {
  const sprite = readFileSync(new URL('web/icons.svg', import.meta.url), 'utf8');
  for (const icon of [...tips.map(t => t.icon), ...Object.values(topics).map(t => t[1]), 'arrow-down', 'undo-2', 'circle-check']) assert.ok(sprite.includes(`id="${icon}"`), icon);
});
test('same page as the app', () => {   // the dates in ios/Tests/TipTests.swift
  assert.equal(tipOn(tips, new Date(2027, 0, 1)).id, 'free-pile');
  assert.equal(tipOn(tips, new Date(2027, 0, 2)), tips[27]);
  assert.equal(tipOn(tips, new Date(2027, 2, 14)), tips[24]);
  assert.equal(tipOn(tips, new Date(2026, 11, 31)), tips[37]);
});
