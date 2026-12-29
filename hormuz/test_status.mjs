// node test_status.mjs
import assert from "node:assert";
import { readStatus } from "./worker.js";
const day = (n) => ({ date: "2026-09-13", n_total: n, n_tanker: 1 });
assert.equal(readStatus(Array(7).fill(day(6))).open, false);
assert.equal(readStatus(Array(7).fill(day(80))).open, true);
assert.equal(readStatus(Array(7).fill(day(6))).transits_per_day, 6);
const mixed = [...Array(7).fill(day(2)), ...Array(50).fill(day(85))];
assert.equal(readStatus(mixed).open, false); // only the newest 7 days count
assert.equal(readStatus(mixed).history.length, 57);
console.log("ok");

// An unreachable upstream serves the stale copy, or a 502, and never throws.
const { default: worker } = await import("./worker.js");
globalThis.fetch = async () => { throw new Error("offline"); };
console.error = () => {};
for (const path of ["/api/status", "/api/oil"]) {
  const call = (cached) => worker.fetch(new Request("https://x" + path), { KV: { get: async () => cached, put: async () => {} } });
  assert.equal((await call({ fetchedAt: 0, body: { stale: true } })).status, 200);
  assert.equal((await call(null)).status, 502);
}
console.log("ok offline");
