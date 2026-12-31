// A stand-in for Cloudflare D1 on Node's built-in SQLite, so tests and dev.mjs run the real Worker code with no wrangler.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function openDb(file = ":memory:") {
  const sql = new DatabaseSync(file);
  sql.exec("PRAGMA foreign_keys = ON");
  sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const stmt = (text, args = []) => ({
    bind: (...a) => stmt(text, a),
    async first() { return sql.prepare(text).get(...args) ?? null; },
    async all() { return { results: sql.prepare(text).all(...args) }; },
    async run() { const r = sql.prepare(text).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; },
  });
  return {
    prepare: (text) => stmt(text),
    async batch(list) { sql.exec("BEGIN"); try { const out = []; for (const s of list) out.push(await s.run()); sql.exec("COMMIT"); return out; } catch (e) { sql.exec("ROLLBACK"); throw e; } },
  };
}
