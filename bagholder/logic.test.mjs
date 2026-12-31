import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from './web/logic.js'; import { scene } from './web/story.js'; import { VOICES } from './web/voices.js'; import { MARKS } from './web/cast.js';
function run(seed, { read, beats, sellAt, thrift, spot }) {
  const s = G.newGame(seed); let r = seed * 7 + 1; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (;;) {
    while (s.callNo < G.CALLS && s.heat < 100) {
      const v = G.ringing(s); if (v) { assert.ok(G.answer(s, v, thrift ? (s.cash > v.lost * 4 && G.answer.length && 'pay') || 'calm' : 'more') || G.answer(s, v, 'calm')); assert.equal(G.ringing(s), null); continue; }
      const c = G.startCall(s); let n = 0;
      while (!c.done && n++ < 40) {
        if (c.agent && c.beats > 0 && R() < spot) G.hangUp(s, c);
        else if (c.beats >= beats) G.close(s, c, R() * .3);
        else G.say(s, c, R() < read ? c.mood : G.MOODS[Math.floor(R() * 4)]);
      }
      assert.ok(c.done);
    }
    if (s.heat >= 100) break;
    const f = G.startFloor(s); let sell = false;
    while (!f.over) { if (f.p / f.base > sellAt || f.warn || f.crash) sell = true; G.stepFloor(s, f, .05, sell); assert.ok(f.p > 0 && f.shares >= 0); }
    G.settleFloor(s, f); if (s.heat >= 100) break;
    { const o = scene(s).say; G.met(s, o[thrift ? 0 : o.length - 1]); assert.equal(G.calling(s), false); if (s.heat >= 100) break; }
    if (thrift) { G.buy(s, 'hire'); if (s.heat > 40) G.buy(s, 'lawyer'); G.buy(s, 'shredder'); if (s.deal > 2) G.buy(s, 'offshore'); }
    assert.ok(s.cash >= 0); if (G.last(s)) break; G.nextDeal(s);
  }
  const v = G.verdict(s, 'sorry'); assert.ok(v.years >= 0 && v.kept >= 0 && Number.isFinite(v.kept)); return { ...v, heat: s.heat, deal: s.deal };
}
const mid = (o, k) => Array.from({ length: 300 }, (_, i) => run(i + 1, o)[k]).sort((a, b) => a - b)[150];
const good = { read: .85, beats: 3, sellAt: 3, thrift: 1, spot: .9 }, poor = { read: .15, beats: 2, sellAt: 99, thrift: 0, spot: 0 };
test('skill pays', () => { const a = mid(good, 'kept'), b = mid(poor, 'kept'); console.log({ a, b, years: mid(good, 'years'), heat: mid(good, 'heat'), poorHeat: mid(poor, 'heat') }); assert.ok(a > b * 3); });
test('greed gets you raided more often', () => { const raids = o => Array.from({ length: 300 }, (_, i) => run(i + 1, o).raided).filter(Boolean).length; const g = raids(good), x = raids({ ...good, beats: 4, spot: 0, thrift: 0 }); console.log({ g, x }); assert.ok(x >= g); });
test('robbing nobody is no crime', () => { const s = G.newGame(3); for (let d = 0; d < 5; d++) { while (s.callNo < 3) G.hangUp(s, G.startCall(s)); if (d < 4) G.nextDeal(s); } const v = G.verdict(s, 'fight'); assert.equal(v.years, 0); assert.equal(v.title[0], 'Wrong Number'); });
test('state survives a save', () => { const s = G.newGame(9), t = JSON.parse(JSON.stringify(s)); assert.deepEqual(G.startCall(s), G.startCall(t)); });
test('a refund clears a name', () => { const s = G.newGame(4); s.victims.push({ id: 0, lost: 100, all: true, paid: false }); assert.ok(G.buy(s, 'refund')); assert.equal(G.verdict(s, 'sorry').paid, 1); assert.equal(G.buy(s, 'refund'), false); });
test('every caller has a voice of their own', () => { const all = []; for (const m of MARKS) { const v = VOICES[m.name]; assert.ok(v, m.name); for (const k of G.MOODS) { assert.equal(v[k].length, 2); all.push(...v[k]); } for (const k of ['hit', 'miss', 'back', 'again']) { assert.ok(v[k], m.name + ' ' + k); all.push(v[k]); } } assert.equal(new Set(all).size, all.length); });
test('they phone back once a deal, and selling twice takes more', () => { const s = G.newGame(5); s.deal = 1; s.callNo = 1; s.victims.push({ id: 1, lost: 1300, all: false, paid: false }); const v = G.ringing(s); assert.equal(v.id, 1); assert.equal(G.answer(s, v, 'pay'), true); assert.equal(G.ringing(s), null); s.deal = 2; assert.equal(G.ringing(s), null); v.paid = false; const n = G.moreFrom(v), was = v.lost; assert.ok(G.answer(s, v, 'more')); assert.equal(v.lost, was + n); assert.equal(s.raised, n); });
test('the submarine comes back up once', () => { let up = 0; for (let i = 1; i < 60; i++) { const s = G.newGame(i); s.deal = 2; s.raised = 20000; const f = G.startFloor(s); let was = 0; while (!f.over) { G.stepFloor(s, f, .05, false); if (was && !f.crash) up++; was = f.crash; } assert.ok(f.dives <= 1); } assert.ok(up > 20); });
