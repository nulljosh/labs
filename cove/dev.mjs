// Local Cove: node dev.mjs, then open http://localhost:8788. Runs the real Worker on a SQLite file.
// Sign-in here is a made-up name (DEV_AUTH). That switch is never set on the live Worker.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import worker from "./src/worker.js";
import { openDb } from "./test/d1.mjs";
import { openBucket } from "./test/r2.mjs";

const root = new URL("./site/", import.meta.url).pathname;
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const dbFile = process.env.COVE_DB ?? new URL("./.dev.db", import.meta.url).pathname;
const env = {
  DB: openDb(dbFile),
  PHOTOS: openBucket(`${dbFile}.photos`),
  DEV_AUTH: "1",
  STAFF: process.env.COVE_STAFF ?? "u-mod", // come in locally as "mod" to read reports
  AUTH_URL: "https://api.jaybulb.com",
  ASSETS: { async fetch(req) {
    const path = normalize(new URL(req.url).pathname).replace(/^(\.\.[/\\])+/, "");
    const file = join(root, path === "/" ? "index.html" : path);
    try { return new Response(await readFile(file), { headers: { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" } }); }
    catch { return new Response("Not found", { status: 404 }); }
  } },
};
const port = Number(process.env.PORT ?? 8788);
createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const out = await worker.fetch(new Request(`http://localhost:${port}${req.url}`, {
    method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
  }), env);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
}).listen(port, "127.0.0.1", () => console.log(`Cove on http://localhost:${port}`));
