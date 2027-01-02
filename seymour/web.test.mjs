// node --test web.test.mjs. Same NASA numbers as ios/Tests/SkyTests.swift.
import test from 'node:test';
import assert from 'node:assert/strict';
import { longitude, gap, instant, ascendant, phase, spread, PLANETS } from './web/sky.js';
const days = [2415020.5, 2433282.5, 2445000.5, 2451545, 2461406.5, 2469000.5];
const want = [[280.1533, 280.0048, 310.7826, 280.3689, 280.3203, 203.5478], [272.4163, 61.4154, 20.2410, 223.3238, 204.6139, 173.5895], [258.9977, 299.4473, 313.3689, 271.8893, 279.9020, 199.8166], [306.3744, 316.9795, 295.7698, 241.5658, 233.4902, 157.2187], [283.8677, 182.2112, 196.7721, 327.9633, 159.8710, 166.7011], [241.1359, 306.5053, 219.4216, 25.2531, 146.4422, 53.9772], [267.7167, 169.4374, 202.2475, 40.3956, 8.3321, 269.6047], [250.1392, 92.6827, 243.9893, 314.8092, 62.3022, 159.5568], [85.2187, 197.2660, 266.1541, 303.1930, 1.7181, 50.9208], [75.2514, 137.7984, 206.9306, 251.4548, 304.3516, 334.7362]];
const ms = jd => (jd - 2440587.5) * 864e5;
PLANETS.forEach((p, i) => test(`${p} matches NASA`, () => days.forEach((d, k) => assert.ok(Math.abs(gap(longitude(p, ms(d)), want[i][k])) < 0.25))));
test('birth time is read in the birthplace zone', () => {
  assert.equal(instant('1990-07-01', '12:00', 'America/Vancouver'), Date.UTC(1990, 6, 1, 19));
  assert.equal(instant('1990-01-01', '12:00', 'Asia/Kolkata'), Date.UTC(1990, 0, 1, 6, 30));
});
test('rising sign agrees with the app', () => assert.ok(Math.abs(ascendant(Date.UTC(1990, 0, 1, 20), 49.2827, -123.1207) - 17.48) < 0.3)); // app shows 17° 29′ Aries
test('moon phases', () => { assert.equal(phase(ms(2460409.26)).name, 'New Moon'); assert.equal(phase(ms(2460394.8)).name, 'Full Moon'); });
test('crowded planets get room', () => { const s = spread({ a: 100, b: 100, c: 100, d: 101 }); s.slice(1).forEach((x, i) => assert.ok(x[1] - s[i][1] > 15)); });
