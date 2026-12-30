// The rest of the house: kitchen, dining, family room and stairs. Same rules as room-models.js.
import * as T from 'three';
import { TRIM, MAKE as ROOM, HOLES as CUT, mat, add, box, tube, ball, paint, trim } from './room-models.js';

const CREAM = '#ece4d2', STONE = '#b9a184', WOOD = '#8a5a34', DARK = '#1f1a19', STEEL = '#b9bcc2';
const shiny = (c, r = .35, m = .6) => mat(c, { roughness:r, metalness:m });
const glow = (c, k = 1.4) => mat(c, { emissive:c, emissiveIntensity:k });
export const HOLES = { ...CUT, arch:[5, 0, 7] };

function sideChair(g, x, z, turn, c) {
  const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = turn; g.add(o);
  box(o, 1.5, .14, 1.5, c, 0, 1.45, 0); for (const a of [-.65, .65]) { box(o, .12, 1.45, .12, c, a, 0, .65); box(o, .12, 3.3, .12, c, a, 0, -.68); }
  for (const y of [2, 2.5, 3]) box(o, 1.3, .2, .07, c, 0, y, -.68);
}
// a run of cupboards, with drawers, a stone top and a tiled wall behind
function cupboards(g, w, c, upper = true) {
  box(g, w, 2.7, 1.9, c, 0, .15, 0); box(g, w, .15, 1.7, DARK, 0, 0, -.05); box(g, w + .08, .15, 2.1, STONE, 0, 2.85, .03);
  const n = Math.max(1, Math.round(w / 1.5)), s = w / n;
  for (let i = 0; i < n; i++) { const x = -w/2 + s * (i + .5); box(g, s - .1, .55, .06, '#f5eedf', x, 2.2, .95); box(g, s - .1, 1.85, .06, '#f5eedf', x, .25, .95); box(g, .5, .06, .08, '#7d7a75', x, 2.45, 1.02); box(g, .06, .5, .08, '#7d7a75', x + s/2 - .22, 1.4, 1.02); }
  if (!upper) return;
  add(g, new T.PlaneGeometry(w, 1.7), tiles(), 0, 3.85, -.97).castShadow = false;
  box(g, w, 2.5, 1.1, c, 0, 4.7, -.4); box(g, w + .15, .2, 1.25, TRIM, 0, 7.2, -.38);
  for (let i = 0; i < n; i++) { const x = -w/2 + s * (i + .5); box(g, s - .1, 2.3, .06, '#f5eedf', x, 4.8, .17); box(g, .06, .5, .08, '#7d7a75', x + s/2 - .22, 5, .24); }
}
let brick;
const tiles = () => brick ??= new T.MeshStandardMaterial({ roughness:.5, map:paint(256, 96, (g, w, h) => { g.fillStyle = '#cdb9a5'; g.fillRect(0, 0, w, h); for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) { g.fillStyle = ['#8e6654','#a98672','#75564a','#b79a85','#94796a'][(x * 7 + y * 5) % 5]; g.fillRect(x * 32 - (y % 2) * 16 + 1, y * 8 + 1, 30, 6); } }) });
const rug = c => new T.MeshStandardMaterial({ roughness:1, map:paint(320, 220, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = '#e6dcc4'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24);
  for (let i = 0; i < 70; i++) { g.fillStyle = ['#d8c7a0','#b8683f','#8fa6ad','#e6dcc4'][i % 4]; g.beginPath(); g.ellipse(28 + i * 71 % (w - 56), 28 + i * 43 % (h - 56), 9, 5, i, 0, 7); g.fill(); }
}) });

export const MAKE = { ...ROOM,
  dining(g, c = '#efe9dc') { box(g, 7, .16, 3.2, c, 0, 2.35, 0); for (const x of [-3, 3]) for (const z of [-1.2, 1.2]) box(g, .28, 2.35, .28, c, x, 0, z); box(g, 1.9, .1, .9, '#3a241d', 0, 2.52, 0); ball(g, .22, '#b3231c', -.4, 2.85, 0); ball(g, .24, '#7da35c', .35, 2.85, 0); for (const x of [-2, 0, 2]) for (const s of [-1, 1]) sideChair(g, x, s * 2, s > 0 ? Math.PI : 0, c); },
  round(g, c = WOOD) { tube(g, 2, .16, c, 0, 2.35, 0); tube(g, .35, 2.3, DARK, 0, .05, 0, .2); tube(g, 1, .1, DARK, 0, 0, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; sideChair(g, Math.sin(a) * 2.2, Math.cos(a) * 2.2, a + Math.PI, '#c9a77c'); } },
  coffee(g, c = '#6b4128') { box(g, 3.6, .16, 2, c, 0, 1.2, 0); box(g, 3.2, .1, 1.7, c, 0, .45, 0); for (const x of [-1.6, 1.6]) for (const z of [-.8, .8]) box(g, .18, 1.2, .18, c, x, 0, z); box(g, .9, .12, .6, '#e7e2d4', -.6, 1.37, 0); },
  seat(g, c = '#a06a3a') { sideChair(g, 0, 0, 0, c); },
  counter(g, c = CREAM) { cupboards(g, 6, c); box(g, .7, .9, .6, DARK, 1.8, 3, -.3); tube(g, .22, .6, '#b3231c', -1.6, 3, -.2); },
  sink(g, c = CREAM) { cupboards(g, 3, c, false); box(g, 2, .06, 1.2, '#6d7076', 0, 2.97, .05); tube(g, .05, 1.1, STEEL, 0, 3, -.7); box(g, .09, .09, .7, STEEL, 0, 4.05, -.4); },
  island(g, c = CREAM) { box(g, 6.4, 2.7, 2.4, c, 0, .15, 0); box(g, 7, .18, 3.2, STONE, 0, 2.85, .1); for (let i = 0; i < 4; i++) box(g, 1.45, 2.3, .06, '#f5eedf', -2.35 + i * 1.57, .3, -1.22); for (const x of [-2, 0, 2]) { tube(g, .6, .22, DARK, x, 1.9, 2.1); for (const a of [-.4, .4]) for (const b of [-.4, .4]) box(g, .08, 1.9, .08, DARK, x + a, 0, 2.1 + b); } tube(g, .5, .3, '#b3231c', -1, 3.03, 0, .7); },
  stove(g, c = CREAM) { cupboards(g, 3, c, false); box(g, 2.7, .06, 1.5, '#2a2c30', 0, 3, 0); for (const x of [-.8, 0, .8]) for (const z of [-.35, .4]) tube(g, .24, .06, '#0e0f11', x, 3.06, z); add(g, new T.PlaneGeometry(3, 2.4), tiles(), 0, 4.2, -.97).castShadow = false; box(g, 3.4, 1.9, 1.7, c, 0, 5.3, -.15); box(g, 3.6, .2, 1.9, TRIM, 0, 7.2, -.1); box(g, 2.4, .08, 1, glow('#ffd48a'), 0, 5.24, -.1); },
  fridge(g, c = STEEL) { const m = shiny(c); box(g, 3, 5.9, 2.4, m, 0, .1, 0); for (const s of [-1, 1]) { box(g, 1.44, 3.7, .1, m, s * .74, 2.2, 1.24); box(g, .08, 2.6, .12, '#e6e8eb', s * .14, 2.7, 1.36); } box(g, 2.92, 1.9, .1, m, 0, .2, 1.24); },
  fire(g, c = '#7d7268') { box(g, 5, 4.5, 1.3, c, 0, 0, 0); box(g, 3, 2.6, .1, '#0b0a0a', 0, .5, .65); box(g, 5.8, .3, 1.8, '#33221b', 0, 4.4, .1); box(g, 5.6, .35, 2, '#8d8278', 0, 0, .2); for (let i = 0; i < 26; i++) box(g, .7, .32, .06, ['#8a7d71','#6a6058','#9a8d80'][i % 3], (i % 2 ? 1 : -1) * (1.9 + i % 4 * .06), .45 + Math.floor(i / 2) * .3, .65); for (let i = 0; i < 6; i++) { const f = add(g, new T.ConeGeometry(.2, .9 + i % 3 * .3, 8), glow('#ff9a3c', 1.6), -1 + i * .4, 1.2, .74); f.castShadow = false; } box(g, 3, 1.9, .1, '#8d8f93', 0, 5.2, -.5); },
  media(g, c = '#3a241d') { box(g, 7, 6.8, .1, c, 0, 0, -.7); for (const x of [-3.4, -1.9, 1.9, 3.4]) box(g, .16, 6.8, 1.5, c, x, 0, 0); box(g, 7.2, .3, 1.7, c, 0, 6.7, 0); for (const y of [0, 1.9]) box(g, 7, .14, 1.5, c, 0, y, 0); for (const x of [-2.65, 2.65]) for (const y of [3.3, 4.7]) { box(g, 1.4, .1, 1.4, c, x, y, 0); ball(g, .24, ['#d8c9a8','#7f957b'][y > 4 ? 1 : 0], x, y + .34, 0); } box(g, 3.5, 2.1, .12, '#0b0c0f', 0, 2.6, .3); add(g, new T.PlaneGeometry(3.3, 1.9), shiny('#1b2230', .15, .3), 0, 3.65, .37); box(g, 3.6, 1.6, .06, '#55372b', 0, .16, .72); },
  tree(g) { tube(g, .2, 1, WOOD, 0, 0, 0); for (let i = 0; i < 5; i++) add(g, new T.ConeGeometry(1.75 - i * .3, 1.9, 14), ['#2f5b36','#376a3f'][i % 2], 0, 1.7 + i * 1.05, 0); for (let i = 0; i < 70; i++) { const y = .95 + i * .078, r = 1.62 * (1 - (y - .9) / 6.4), a = i * 2.4; ball(g, .06, glow(i % 7 ? '#ffd98a' : '#ff5a4a', 2.4), Math.sin(a) * r, y, Math.cos(a) * r).castShadow = false; } ball(g, .24, glow('#ffe9a8', 2), 0, 7.1, 0); for (const [x, z, c] of [[-.9, .9, '#b3231c'], [.8, 1.1, '#f3efe4'], [.1, 1.4, '#2f6b4f']]) box(g, .8, .6, .7, c, x, 0, z); },
  foos(g, c = '#d8a84e') { for (const x of [-1.9, 1.9]) for (const z of [-.95, .95]) box(g, .35, 2, .35, c, x, 0, z); for (const z of [-1.1, 1.1]) box(g, 4.4, .95, .16, c, 0, 2, z); for (const x of [-2.15, 2.15]) box(g, .16, .95, 2.3, c, x, 2, 0); box(g, 4.2, .1, 2.1, '#3f7d4d', 0, 2.2, 0); for (let i = 0; i < 8; i++) { const x = -1.8 + i * .515, r = tube(g, .035, 3.4, '#d8dade', x, 2.75 - 1.7, 0); r.rotation.x = Math.PI / 2; r.position.y = 2.75; for (const z of [-.5, 0, .5]) box(g, .14, .5, .16, i % 2 ? '#e0b62c' : '#7a2320', x, 2.42, z); } },
  pinball(g, c = '#1f2f6b') { for (const x of [-.95, .95]) for (const z of [-1.8, 1.9]) box(g, .16, 2.2, .16, STEEL, x, 0, z); box(g, 2.2, .9, 4.2, c, 0, 1.9, 0); const t = box(g, 2, .06, 3.3, shiny('#6fa9d8', .1, .2), 0, 2.86, .4); t.rotation.x = .05; for (let i = 0; i < 12; i++) ball(g, .12, glow(['#ff5a4a','#ffd23f','#5ad1ff'][i % 3]), -.7 + i * 53 % 14 / 10, 2.95, -.9 + i * 37 % 22 / 10).castShadow = false; box(g, 2.2, 2.6, .7, c, 0, 2.9, -1.7); box(g, 1.9, 1.7, .06, glow('#e8713a', .7), 0, 3.4, -1.33); },
  tank(g) { box(g, 3.4, 2.4, 1.6, DARK, 0, 0, 0); add(g, new T.BoxGeometry(3.2, 1.8, 1.4), mat('#4fb3c9', { emissive:'#2c8ba3', emissiveIntensity:.6, transparent:true, opacity:.75, roughness:.1 }), 0, 3.35, 0); box(g, 3.4, .25, 1.6, DARK, 0, 4.25, 0); for (let i = 0; i < 6; i++) ball(g, .1, ['#ff8a3c','#ffd23f'][i % 2], -1.2 + i * .48, 2.9 + i * 37 % 10 / 10, .72); },
  rug(g, c = '#4f6f7c') { const m = add(g, new T.BoxGeometry(8, .05, 5.5), rug(c), 0, .03, 0); m.castShadow = false; },
  toilet(g, c = '#f4f4f2') { box(g, 1.3, 1.4, .6, c, 0, 1.3, -.75, .1); tube(g, .5, 1.3, c, 0, 0, .1, .68); tube(g, .7, .12, c, 0, 1.3, .2); },
  tub(g, c = '#f4f4f2') { box(g, 5, 1.8, 2.6, c, 0, 0, 0, .3); box(g, 4.3, .06, 1.9, '#a9d3df', 0, 1.77, 0); tube(g, .06, .8, STEEL, -2.1, 1.8, 0); },
  stairs(g, c = '#ddd2ba') { for (let i = 0; i < 12; i++) { box(g, 3.3, (i + 1) * .75, 1, c, 0, 0, 5.5 - i, .02); for (const s of [-1, 1]) box(g, .09, 2.6, .09, '#2b2320', s * 1.68, (i + 1) * .75, 5.5 - i); } for (const s of [-1, 1]) { const h = box(g, .2, .16, 14, '#2b2320', s * 1.68, 7.2, .1); h.position.y = 7.45; h.rotation.x = Math.atan2(.75, 1); } },
  // a plain hole with trim: the way through between two rooms
  arch(g) { trim(g, 5, 0, 7); },
  frame(g) { trim(g, 3, 0, 6.7); },
  glass(g) { trim(g, 5, 0, 6.8); for (const s of [-1, 1]) { box(g, 2.45, 6.75, .1, '#f3ead4', s * 1.24, 0, .04); add(g, new T.PlaneGeometry(1.6, 5.4), mat('#b9d6e4', { emissive:'#6f93a6', emissiveIntensity:.55, roughness:.2 }), s * 1.24, 3.6, .11).castShadow = false; box(g, .1, .4, .1, '#6e6861', s * .2, 3, .16); } },
  rail(g, c = '#2b2320') { box(g, 8, .2, .24, c, 0, 3, 0); box(g, 8, .12, .16, c, 0, .15, 0); for (let i = 0; i <= 16; i++) box(g, i % 16 ? .07 : .25, 3.1, i % 16 ? .07 : .25, c, -4 + i * .5, 0, 0); },
};
