// tweets.json -> one self-contained page. usage: node src/build.mjs [tweets.json] [out.html]
import fs from 'node:fs';
import crypto from 'node:crypto';

const SRC = process.argv[2] || 'tweets.json', OUT = process.argv[3] || 'index.html';
const die = m => { console.error(`tweets: ${m}`); process.exit(1) };

let raw;
try { raw = JSON.parse(fs.readFileSync(SRC, 'utf8').replace(/^\uFEFF/, '')) } catch (e) { die(`cannot read ${SRC}: ${e.message.split('\n')[0]}`) }
if (!Array.isArray(raw)) die(`${SRC} must be a list of tweets`);

// Everything below is other people's text: keep only what the page expects, in the shape it expects.
const str = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '';
const fromId = id => new Date(Number(BigInt(id) >> 22n) + 1288834974657).toISOString().slice(0, 10);
const tidy = s => s.replace(/\n(?:\d+(?:\.\d+)?[KM]?\n){3,}/, '\n').replace(/\n*Rate this translation:?/g, '').trim();
const seen = new Set(), T = [];
let skipped = 0;
for (const r of raw) {
  const id = str(r?.id, 40);
  if (!/^\d{1,20}$/.test(id) || seen.has(id)) { skipped++; continue }
  seen.add(id);
  T.push({
    id, handle: str(r.handle, 60).replace(/[^A-Za-z0-9_]/g, '') || 'unknown', name: str(r.name, 80),
    date: day(r.date) || fromId(id), saved: day(r.saved), text: tidy(str(r.text, 40000)), partial: !!r.partial,
    notes: (Array.isArray(r.notes) ? r.notes : []).map(n => str(typeof n === 'string' ? n : n?.text, 4000)).filter(Boolean).slice(0, 20),
    topics: (Array.isArray(r.topics) ? r.topics : []).filter(x => typeof x === 'string').slice(0, 20),
  });
}
if (skipped) console.error(`tweets: skipped ${skipped} entries without a usable, unique id`);
T.sort((a, b) => BigInt(a.id) < BigInt(b.id) ? 1 : -1);

const TOPICS = [
  ['Agents & Claude', '#2563eb', /\b(claude|codex|agents?|mcp|subagents?|prompts?|cursor|openclaw|harness|skydive)\b/gi, ['claude-code-workflow-and-skills', 'agents-and-harnesses']],
  ['Social & marketing', '#e11d48', /\b(tiktok|instagram|reddit|viral|marketing|seo|aeo|geo|creators?|followers?|influencers?|ugc|distribution|audience|views|social|ads?|hooks?)\b/gi, ['launch-marketing-money']],
  ['App Store & money', '#16a34a', /\b(app store|paywalls?|mrr|revenue|subscriptions?|pricing|keywords?|downloads|trial|asc|aso|apple developer|revenuecat|\$\d+k)\b/gi, ['app-store-and-apple-account']],
  ['Design & UI', '#f97316', /\b(design|designer|ui|ux|icons?|fonts?|typography|animations?|swiftui|liquid glass|shaders?|figma|landing pages?|logo|colou?rs?|interface)\b/gi, ['swiftui-and-native-design']],
  ['Games & 3D', '#0891b2', /\b(games?|godot|blender|unreal|unity|steam|3d|skyrim|gta|voxel|nintendo|metal)\b/gi, ['systems-games-and-making']],
  ['Models & training', '#ca8a04', /\b(models?|llms?|gemma|qwen|deepseek|llama|train(ed|ing)?|fine-?tun\w+|weights|gpus?|inference|benchmarks?|opus|fable|gpt|quantiz\w+|tokens?)\b/gi, ['local-models']],
  ['Video & voice', '#db2777', /\b(video|videos|higgsfield|voice|speech|music|audio|elevenlabs|edit(ing|or)|film|footage|clips?|dictation)\b/gi, ['on-device-voice']],
  ['Code & infra', '#475569', /\b(cloudflare|workers?|github|ci|xcode|simulators?|server|database|sqlite|postgres|kernel|rust|typescript|security|hack\w*|webhooks?|macos|terminal|repo)\b/gi, ['cloudflare-and-infra', 'ci-and-simulators']],
  ['Everything else', '#64748b', /$^/g, []],
];
const body = t => [t.text, ...t.notes].join(' ');
for (const t of T) {
  const s = body(t).slice(0, 2500);
  const sc = TOPICS.map(([, , re, wiki], i) => [i, new Set((s.match(re) || []).map(x => x.toLowerCase())).size + (t.topics.some(x => wiki.includes(x)) ? 3 : 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  t.k = sc.length ? sc.filter((x, i) => i < 3 && x[1] >= Math.max(1, sc[0][1] * .5)).map(x => x[0]) : [TOPICS.length - 1];
}

// related tweets: shared unusual words, or the same author
const stop = new Set('this that with from have your they what when just like will about them then than into more most over some been were also here https http www com status their there would could these those because which every still make made want need using used can the and for you are not but all get has was how one out who its new free quote show translated original'.split(' '));
const toks = T.map(t => [...new Set((body(t).toLowerCase().match(/[a-z][a-z0-9+.’'-]{2,}/g) || []).map(w => w.replace(/[.'’-]+$/, '')).filter(w => w.length > 2 && !stop.has(w)))].slice(0, 400));
const df = new Map(), inv = new Map(), byHandle = new Map();
const push = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
toks.forEach(a => a.forEach(w => df.set(w, (df.get(w) || 0) + 1)));
const idf = w => df.get(w) > 1 && df.get(w) < 45 ? Math.log(T.length / df.get(w)) : 0;
const norm = toks.map(a => Math.sqrt(a.reduce((s, w) => s + idf(w) ** 2, 0)) || 1);
toks.forEach((a, i) => a.forEach(w => idf(w) && push(inv, w, i)));
T.forEach((t, i) => t.handle !== 'unknown' && push(byHandle, t.handle.toLowerCase(), i));
const links = new Map();
T.forEach((t, i) => {
  const s = new Map(), add = (j, v) => j !== i && s.set(j, (s.get(j) || 0) + v);
  toks[i].forEach(w => { const v = idf(w) ** 2; if (v) for (const j of inv.get(w)) add(j, v) });
  for (const j of (byHandle.get(t.handle.toLowerCase()) || []).slice(0, 40)) add(j, 40);
  t.rel = [...s].map(([j, v]) => [j, v / (norm[i] * norm[j])]).filter(x => x[1] > .11).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]);
  t.rel.slice(0, 3).forEach(j => links.set(`${Math.min(i, j)}-${Math.max(i, j)}`, [Math.min(i, j), Math.max(i, j)]));
});

// layout: topic hubs on a ring, tweets pulled to their topics. A grid keeps it fast for thousands.
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const K = TOPICS.length, S = Math.max(1, Math.sqrt(T.length / 361)), CELL = 162;
const hub = TOPICS.map((_, i) => i === K - 1 ? { x: 0, y: 0 } : { x: Math.cos(i / (K - 1) * 6.283) * 560 * S, y: Math.sin(i / (K - 1) * 6.283) * 430 * S });
const P = T.map(t => { const h = hub[t.k[0]]; return { x: h.x + rnd() * 160 - 80, y: h.y + rnd() * 160 - 80, vx: 0, vy: 0, r: 4.5 + Math.min(7, Math.sqrt(body(t).length) / 9) } });
const STEPS = T.length > 1500 ? 260 : 420;
for (let it = 0; it < STEPS; it++) {
  const a = 1 - it / STEPS, grid = new Map(), key = (x, y) => x * 100003 + y;
  P.forEach((p, i) => push(grid, key(Math.floor(p.x / CELL), Math.floor(p.y / CELL)), i));
  P.forEach((p, i) => {
    const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) for (const j of grid.get(key(gx, gy)) || []) {
      if (j <= i) continue;
      const q = P[j];
      let dx = p.x - q.x, dy = p.y - q.y;
      const d2 = dx * dx + dy * dy + .1;
      if (d2 > 26000) continue;
      const d = Math.sqrt(d2), m = p.r + q.r + 5, f = 60 * a / d2 + (d < m ? (m - d) / d * .4 : 0);
      dx *= f; dy *= f; p.vx += dx; p.vy += dy; q.vx -= dx; q.vy -= dy;
    }
  });
  for (const [i, j] of links.values()) { const p = P[i], q = P[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, f = (d - 40) / d * .012 * a; p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f }
  P.forEach((p, i) => { T[i].k.forEach((k, n) => { const w = (n ? .006 : .022) * a; p.vx += (hub[k].x - p.x) * w; p.vy += (hub[k].y - p.y) * w }); p.x += p.vx *= .72; p.y += p.vy *= .72 });
}

const mid = a => Math.round(a.sort((x, y) => x - y)[a.length >> 1] || 0), one = n => Math.round(n * 10) / 10;
const data = {
  topics: TOPICS.map((t, i) => { const m = P.filter((_, j) => T[j].k[0] === i); return { n: t[0], c: t[1], count: m.length, x: mid(m.map(p => p.x)), y: mid(m.map(p => p.y)) } }),
  links: [...links.values()],
  tweets: T.map((t, i) => ({ i: t.id, h: t.handle, n: t.name, d: t.date, s: t.saved, t: t.text, o: t.notes, k: t.k, l: t.rel, p: t.partial || undefined, x: one(P[i].x), y: one(P[i].y), r: one(P[i].r) })),
};

// The page may run exactly one script, this one, and may not talk to anything.
let html = fs.readFileSync(new URL('template.html', import.meta.url), 'utf8').replace('/*DATA*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
html = html.replace('__HASH__', crypto.createHash('sha256').update(script).digest('base64'));
fs.writeFileSync(`${OUT}.tmp`, html);
fs.renameSync(`${OUT}.tmp`, OUT);   // never leave half a page behind
console.log(`${T.length} tweets, ${links.size} links`);
