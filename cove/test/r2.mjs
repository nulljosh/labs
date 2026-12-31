// A stand-in for a Cloudflare R2 bucket: put, get and delete, kept in memory or in a folder.
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";

export function openBucket(dir) {
  const mem = new Map();
  if (dir) mkdirSync(dir, { recursive: true });
  const safe = (key) => join(dir, key.replace(/[^a-zA-Z0-9-]/g, "_"));
  return {
    keys: () => [...mem.keys()],
    async put(key, bytes) { dir ? writeFileSync(safe(key), bytes) : mem.set(key, new Uint8Array(bytes)); },
    async get(key) {
      const bytes = dir ? (existsSync(safe(key)) ? readFileSync(safe(key)) : null) : mem.get(key);
      return bytes ? { body: bytes, arrayBuffer: async () => bytes.buffer } : null;
    },
    async delete(keys) { for (const k of [keys].flat()) dir ? rmSync(safe(k), { force: true }) : mem.delete(k); },
  };
}
