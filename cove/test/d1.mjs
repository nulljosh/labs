// A stand-in for Cloudflare D1 on Node's built-in SQLite, so tests and dev.mjs run the real Worker code with no wrangler.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

// Cloudflare D1 refuses some things plain SQLite allows, so the stand-in refuses them too.
function d1Limits(text, args) {
  if (args.length > 100) throw new Error("D1: too many bound parameters");
  if (/\b(LIKE|GLOB)\b/i.test(text) && args.some((a) => typeof a === "string" && Buffer.byteLength(a) > 50)) throw new Error("D1: LIKE pattern too complex");
}

export function openDb(file = ":memory:") {
  const sql = new DatabaseSync(file);
  sql.exec("PRAGMA foreign_keys = ON");
  sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const stmt = (text, args = []) => ({
    bind: (...a) => { d1Limits(text, a); return stmt(text, a); },
    async first() { return sql.prepare(text).get(...args) ?? null; },
    async all() { return { results: sql.prepare(text).all(...args) }; },
    async run() { const r = sql.prepare(text).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; },
  });
  return {
    prepare: (text) => stmt(text),
    async batch(list) { sql.exec("BEGIN"); try { const out = []; for (const s of list) out.push(await s.run()); sql.exec("COMMIT"); return out; } catch (e) { sql.exec("ROLLBACK"); throw e; } },
  };
}
