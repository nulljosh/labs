// The furniture and wall pieces room3d.js places. Feet; every model has its back toward -z.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TRIM = '#efe3c8', DARK = '#1f1a19', WOOD = '#c9995f';
const mats = {};
export const mat = (c, o = {}) => mats[c + JSON.stringify(o)] ??= new T.MeshStandardMaterial({ color:c, roughness:.8, ...o });
export const add = (g, geo, m, x, y, z) => { const o = new T.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
// y is the bottom of the box
export const box = (g, w, h, d, c, x, y, z, r = .03) => add(g, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w/2.01, h/2.01, d/2.01)), c, x, y + h/2, z);
export const tube = (g, r, h, c, x, y, z, top = r) => add(g, new T.CylinderGeometry(top, r, h, 28), c, x, y + h/2, z);
export const ball = (g, r, c, x, y, z) => add(g, new T.SphereGeometry(r, 24, 18), c, x, y, z);

// a cushion or drawer front: the same colour, a little lighter
const soft = c => '#' + new T.Color(c).offsetHSL(0, 0, .05).getHexString();

export function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const screen = () => new T.MeshBasicMaterial({ map:paint(320, 180, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#1b2f8a'); s.addColorStop(1, '#4f7be0');
  g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#0d1430'; g.fillRect(50, 25, 190, 125);
  for (let i = 0; i < 9; i++) { g.fillStyle = ['#8fd3ff','#e6e9f5','#9be29b'][i % 3]; g.fillRect(62, 38 + i * 12, 50 + i * 47 % 110, 4); }
}) });
const flowers = () => new T.MeshStandardMaterial({ map:paint(240, 320, (g, w, h) => {
  g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#8fb5c4'; g.fillRect(28, 36, 184, 170); g.fillStyle = '#d29a2c'; g.fillRect(28, 200, 184, 70);
  g.fillStyle = '#efe6cc'; g.fillRect(92, 165, 56, 75);
  for (let i = 0; i < 13; i++) { const x = 60 + i * 53 % 122, y = 62 + i * 37 % 100; g.fillStyle = '#e8a91d'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.fillStyle = '#6b3d12'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
}) });

// a cover that lies on a box of w x d and hangs down the sides, with creases
function cloth(g, w, d, drop, c, x, y, z, rough = .07) {
  const geo = new T.PlaneGeometry(w + drop * 2, d + drop, 90, 90).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let a = p.getX(i), b = p.getZ(i) - drop / 2, h = 0;
    const over = Math.max(0, Math.abs(a) - w/2), foot = Math.max(0, b + drop - d/2);
    const fold = Math.sin(a * 2.3 + Math.sin(b * 1.7) * 1.4) * .5 + Math.sin(b * 3.1 + a * 1.9) * .35 + Math.sin(a * 6.1 - b * 4.3) * .15;
    h = fold * rough - over - foot;
    if (over) a = Math.sign(a) * (w/2 + .05 + Math.abs(Math.sin(b * 5)) * .07 * Math.min(1, over * 3));
    if (foot) b = d/2 - drop + .05 + Math.abs(Math.sin(a * 5)) * .07;
    p.setXYZ(i, a, h, b);
  }
  geo.computeVertexNormals();
  return add(g, geo, mat(c, { side:T.DoubleSide, roughness:.95 }), x, y, z);
}
const fruit = () => new T.MeshStandardMaterial({ map:paint(320, 220, (g, w, h) => {
  g.fillStyle = '#4a2f22'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a5a34'; g.fillRect(0, 140, w, 80); g.fillStyle = '#efe5d2'; g.beginPath(); g.ellipse(165, 160, 115, 26, 0, 0, 7); g.fill();
  for (const [x, y, r] of [[95,130,30],[150,118,34],[210,128,31],[125,150,28],[180,150,30],[250,152,24]]) { const s = g.createRadialGradient(x - 9, y - 11, 3, x, y, r); s.addColorStop(0, '#ffc874'); s.addColorStop(.5, '#e07a24'); s.addColorStop(1, '#8c3a10'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
}) });

function monitor(g, x, y, z, w = 2) {
  box(g, .8, .05, .6, DARK, x, y, z); box(g, .12, .6, .1, DARK, x, y, z + .05);
  box(g, w, w * .58, .1, DARK, x, y + .5, z);
  const s = add(g, new T.PlaneGeometry(w - .1, w * .58 - .1), screen(), x, y + .5 + w * .29, z - .056); s.rotation.y = Math.PI; s.castShadow = false;
}
function speaker(g, x, y, z) {
  box(g, .5, .8, .55, '#f1f0ec', x, y, z);
  for (const [r, h, c] of [[.16, .27, '#b5673a'], [.08, .58, DARK]]) add(g, new T.CylinderGeometry(r, r, .03, 24), c, x, y + h, z - .28).rotation.x = Math.PI / 2;
}
function books(g, x, y, z, n = 4) {
  ['#2f6b4f','#e7e2d4','#b23a2e','#2e4f86','#e0a92c','#4b3b63'].slice(0, n).forEach((c, i) => { box(g, .62, .13, .85, c, x + (i % 2) * .04, y + i * .13, z, .015).rotation.y = (i % 3 - 1) * .08; });
}
function officeChair(g, x, z) {
  for (let i = 0; i < 5; i++) { const l = box(g, .16, .12, 1.05, '#6b4128', x + Math.sin(i * 1.257) * .5, .18, z + Math.cos(i * 1.257) * .5); l.rotation.y = i * 1.257; ball(g, .1, DARK, x + Math.sin(i * 1.257), .1, z + Math.cos(i * 1.257)); }
  tube(g, .09, 1.1, '#555', x, .25, z);
  box(g, 1.7, .4, 1.6, DARK, x, 1.35, z, .15); box(g, 1.6, 2.1, .35, DARK, x, 1.75, z - .75, .16).rotation.x = -.1; box(g, 1.25, .6, .35, DARK, x, 3.75, z - .92, .15);
  for (const s of [-1, 1]) { box(g, .2, .14, 1.2, '#6b4128', x + s * .95, 2.3, z, .06); box(g, .12, .8, .14, '#6b4128', x + s * .95, 1.5, z + .35); }
}
export function trim(g, w, z1, z2) {
  for (const s of [-1, 1]) box(g, .38, z2 - z1, .22, TRIM, s * (w/2 + .19), z1, .08);
  box(g, w + 1, .5, .26, TRIM, 0, z2, .1); box(g, w + 1.2, .12, .36, TRIM, 0, z2 + .5, .14);
}
export function pane(g, w, z1, z2) {
  trim(g, w, z1, z2); box(g, w + .9, .16, .4, TRIM, 0, z1 - .16, .14);
  add(g, new T.PlaneGeometry(w, z2 - z1), new T.MeshStandardMaterial({ color:'#a9cbe0', roughness:.15, emissive:'#5f8197', emissiveIntensity:.5 }), 0, (z1 + z2)/2, .03).castShadow = false;
  box(g, .08, z2 - z1, .08, TRIM, 0, z1, .06); box(g, w, .08, .08, TRIM, 0, (z1 + z2)/2, .06);
}
function doorway(g, w, c) {
  trim(g, w, 0, 6.7); box(g, w, 6.7, .12, c, 0, 0, .05);
  for (const x of [-w/4, w/4]) for (const [y, h] of [[.6, 2.3], [3.4, 2.7]]) box(g, w * .36, h, .05, '#f6ecd6', x, y, .12);
  box(g, .16, .3, .06, '#6e6861', -w/2 + .32, 3, .15); box(g, .5, .08, .08, '#6e6861', -w/2 + .5, 3.12, .24, .04);
}

// a hollow behind the wall, seen through the hole update() cuts for it
function recess(g, w, y1, y2, deep, wall, floor) {
  const h = y2 - y1;
  box(g, w, h, .1, wall, 0, y1, -deep - .05, .001); for (const s of [-1, 1]) box(g, .1, h, deep, wall, s * (w/2 + .05), y1, -deep/2, .001);
  box(g, w + .2, .1, deep, floor, 0, y1 - .1, -deep/2, .001); box(g, w + .2, .1, deep, '#e4e1da', 0, y2, -deep/2, .001);
}
// a panelled door swung back into the hollow
function ajar(g) {
  const d = new T.Group(); d.position.set(1.45, 0, -.2); d.rotation.y = 1.25; g.add(d);
  box(d, 2.9, 6.6, .13, '#e8dcc2', -1.45, .03, 0); for (const x of [-2.15, -.75]) for (const [y, h] of [[.6, 2.3], [3.4, 2.7]]) box(d, 1.05, h, .18, '#f3ead4', x, y, 0);
  ball(d, .1, '#77706a', -2.65, 3.1, .16);
}
// holes to cut: width, bottom, top
export const HOLES = { closet:[3, 0, 6.7], bath:[3, 0, 6.7], niche:[4.5, 2.9, 6.3] };

export const MAKE = {
  bed(g, c = '#27304d') {
    box(g, 5, .9, 6.6, DARK, 0, .35, .1); for (const x of [-2.4, 2.4]) for (const z of [-3.3, 3.3]) box(g, .24, z < 0 ? 3.9 : 2, .24, DARK, x, 0, z);
    box(g, 5, .3, .2, DARK, 0, 3.4, -3.35); box(g, 5, .25, .18, DARK, 0, 2.1, -3.35); for (let i = -7; i <= 7; i++) box(g, .13, 1.3, .1, DARK, i * .31, 2.2, -3.35); box(g, 5, .8, .2, DARK, 0, .9, 3.35);
    box(g, 4.7, .85, 6.3, '#ece8df', 0, 1.1, 0, .2);
    cloth(g, 4.72, 4.6, .55, '#7f9ccc', 0, 2.03, .72, .04); cloth(g, 4.8, 4.2, .75, c, .1, 2.12, .95).rotation.y = .035;
    for (const x of [-1.15, 1.15]) box(g, 1.95, .5, 1.25, '#f1ead8', x, 2, -2.45, .24).rotation.x = -.35;
  },
  desk(g) {
    box(g, 4, .12, 2, WOOD, 0, 2.38, .8); for (const x of [-1.8, 1.8]) for (const z of [0, 1.6]) box(g, .14, 2.38, .14, '#a8abb1', x, 0, z);
    monitor(g, 0, 2.5, 1.35); box(g, 1.4, .06, .45, '#dfe3ea', 0, 2.5, .3); speaker(g, -1.55, 2.5, 1.35); speaker(g, 1.55, 2.5, 1.35); officeChair(g, 0, -1);
  },
  ldesk(g) {
    // standing height, monitor turned out of the corner
    box(g, 5, .12, 2, WOOD, 0, 3, .8); box(g, 1.6, .12, 2.6, WOOD, -1.7, 3, -1.4);
    for (const [x, z] of [[2.2, .8], [-2, .8], [-1.7, -2.2]]) { box(g, .22, 3, .3, '#a8abb1', x, 0, z); box(g, x === -1.7 ? 1.5 : .25, .12, x === -1.7 ? .25 : 1.9, '#a8abb1', x, 0, z); }
    const m = new T.Group(); m.position.set(-1.3, 0, .95); m.rotation.y = .6; g.add(m); monitor(m, 0, 3.12, .2);
    box(g, 1.4, .06, .45, '#2b2d33', -.3, 3.12, .15).rotation.y = .4; speaker(g, .75, 3.12, 1.35); speaker(g, 1.35, 3.12, 1.35);
    tube(g, .45, .08, '#b3231c', 1.7, 3.12, .4, .6); books(g, -1.8, 3.12, -2.1, 6); books(g, -1.75, 3.12, -1.1, 4); tube(g, .14, .35, '#f1f0ec', .4, 3.12, .4);
    box(g, 1.1, .9, .8, DARK, .3, 0, 1, .3);
  },
  office(g) { officeChair(g, 0, 0); },
  chair(g, c = '#a08a62') {
    box(g, 3, .9, 2.8, c, 0, .25, .05, .2); box(g, 2, .5, 2.1, soft(c), 0, 1.1, .3, .2); box(g, 2.9, 2.3, .75, c, 0, .9, -1.1, .3).rotation.x = -.12;
    for (const s of [-1, 1]) box(g, .6, 1.3, 2.7, c, s * 1.2, .8, .1, .25); box(g, 1.1, .12, 1.4, '#e9dcd6', .8, 2.05, .35, .06).rotation.z = -.12;
  },
  couch(g, c = '#7f957b') {
    box(g, 6, .9, 3, c, 0, .25, 0, .2); box(g, 6, 2.2, .7, c, 0, .9, -1.15, .3);
    for (const s of [-1, 1]) { box(g, .6, 1.3, 3, c, s * 2.7, .8, 0, .25); box(g, 2.3, .5, 2.1, soft(c), s * 1.17, 1.1, .3, .2); }
  },
  dresser(g, c = '#8f6540') { box(g, 3.5, 3, 1.5, c, 0, 0, 0); for (let i = 0; i < 3; i++) { box(g, 3.2, .8, .06, soft(c), 0, .15 + i * .93, .76); for (const x of [-.8, .8]) ball(g, .07, '#d8c9a8', x, .55 + i * .93, .84); } },
  shelf(g) { for (const x of [-1.45, 1.45]) box(g, .1, 6, 1, '#a07c5e', x, 0, 0); box(g, 3, 6, .06, '#8a6a4f', 0, 0, -.47); for (let i = 0; i < 5; i++) { box(g, 2.9, .1, 1, '#a07c5e', 0, i * 1.47, 0); if (i < 4) for (let b = 0; b < 9; b++) box(g, .2, .8 + b * 7 % 4 * .1, .7, ['#b23a2e','#2e4f86','#e0a92c','#2f6b4f','#e7e2d4'][(b + i) % 5], -1.2 + b * .23, .1 + i * 1.47, 0, .01); } },
  stand(g) { box(g, 1.5, .12, 1.5, '#4a261b', 0, 1.95, 0); for (const x of [-.68, .68]) box(g, .1, 2, 1.4, '#5a3022', x, 0, 0); box(g, 1.3, .6, 1.35, '#5a3022', 0, 1.35, 0); box(g, 1.3, .1, 1.35, '#5a3022', 0, .2, 0); ball(g, .06, '#c9a25a', 0, 1.65, .72); books(g, 0, .3, 0, 3); },
  tv(g) { box(g, 4, 1.5, 1.4, '#eceae5', 0, 0, 0); box(g, 3.7, 2.1, .1, DARK, 0, 1.7, -.3); box(g, 1, .2, .6, DARK, 0, 1.5, -.3); const s = add(g, new T.PlaneGeometry(3.55, 1.95), screen(), 0, 2.75, -.24); s.castShadow = false; },
  plant(g) { tube(g, .32, .8, '#e9e4da', 0, 0, 0, .42); tube(g, .06, 1.6, '#7a5a3a', 0, .8, 0); for (let i = 0; i < 16; i++) { const l = add(g, new T.ConeGeometry(.09, 1.2, 6), '#4f8a48', Math.sin(i * 2.4) * .4, 2.2 + i % 4 * .14, Math.cos(i * 2.4) * .4); l.rotation.set(Math.cos(i * 2.4) * .9, 0, -Math.sin(i * 2.4) * .9); } },
  lamp(g) { tube(g, .45, .1, DARK, 0, 0, 0); tube(g, .05, 5.6, '#a8abb1', 0, .1, 0); add(g, new T.CylinderGeometry(.75, .25, .4, 32, 1, true), new T.MeshStandardMaterial({ color:'#fff3d6', emissive:'#ffdf9e', emissiveIntensity:1.3, side:T.DoubleSide }), 0, 5.8, 0); const p = new T.PointLight('#ffd9a0', 14, 0, 2); p.position.y = 6.3; g.add(p); },
  box(g, c = '#b0a89c') { box(g, 2, 2, 2, c, 0, 0, 0); },
  door(g) { doorway(g, 3, '#e8dcc2'); },
  closet(g) {
    recess(g, 3.6, 0, 7.4, 3.2, '#8d97ab', '#626268'); trim(g, 3, 0, 6.7); ajar(g);
    for (const y of [3.2, 6]) box(g, 3.4, .1, 1.1, TRIM, 0, y, -2.8); tube(g, .04, 3.3, '#a8abb1', -1.65, 5.6, -2.3).rotation.z = -Math.PI / 2;
    ['#31486f','#7a2f35','#3e4a3f','#d8d2c4','#22262f','#5b6f94'].forEach((c, i) => box(g, .16, 2, 1, c, -1.2 + i * .33, 3.6, -2.3, .07));
    ['#31486f','#d8d2c4','#7a2f35'].forEach((c, i) => box(g, .9, .22, .8, c, .9, 3.3 + i * .22, -2.75, .08));
  },
  bath(g) {
    recess(g, 3.6, 0, 7.4, 4, '#cfc4b0', '#3b3430'); trim(g, 3, 0, 6.7); ajar(g);
    box(g, 1.1, 2.6, 3, '#e6dac0', -1.2, 0, -2.2); box(g, 1.2, .12, 3.1, '#b79f7e', -1.2, 2.6, -2.2); tube(g, .3, .06, '#fff', -1.2, 2.72, -2.2);
    box(g, .08, 2.6, 2.6, '#b9cbd2', -1.72, 3.6, -2.2); box(g, 1.3, .08, 2.6, '#efeae0', .5, 0, -2, .04);
  },
  window(g) { pane(g, 4, 3, 6); },
  smallwin(g) { pane(g, 1.3, 5.2, 6.5); },
  niche(g) {
    recess(g, 4.5, 2.9, 6.3, 2.4, '#f0e3c4', '#e9e1d0'); trim(g, 4.5, 2.9, 6.3); box(g, 5.6, .16, .5, TRIM, 0, 2.76, .16);
    box(g, 2.3, 2.5, .06, '#faf5e8', .6, 3.6, -2.34); box(g, .7, 1.4, 1.3, DARK, -1.75, 2.9, -1);
    box(g, .8, .6, .7, '#24402f', -.7, 2.9, -1.6); box(g, .8, .3, .6, '#f3efe4', .3, 2.9, -1.5); box(g, .8, .12, .6, '#2e4f86', .2, 2.9, -.7); box(g, .7, .2, .5, '#e0a92c', 1.3, 2.9, -.9);
    const p = new T.PointLight('#ffe2ae', 5, 7, 2); p.position.set(0, 5.6, -1); g.add(p);
  },
  still(g) { box(g, 2.3, 1.7, .12, '#6b3d22', 0, 4.3, .08); add(g, new T.PlaneGeometry(2, 1.4), fruit(), 0, 5.15, .15).castShadow = false; },
  fan(g) { tube(g, .45, .12, DARK, 0, 0, 0); box(g, .55, 2.6, .55, '#23252a', 0, .12, 0, .2); for (let i = 0; i < 9; i++) box(g, .4, .03, .04, '#4a4d55', 0, .7 + i * .2, .27); },
  picture(g) { box(g, 1.9, 2.5, .12, '#c9a45c', 0, 4, .08); add(g, new T.PlaneGeometry(1.7, 2.3), flowers(), 0, 5.25, .15).castShadow = false; },
  guitar(g) {
    const c = '#b4511f'; for (const [r, y] of [[.62, 3.5], [.47, 4.25]]) { const b = add(g, new T.CylinderGeometry(r, r, .32, 36), mat(c, { roughness:.35 }), 0, y, .25); b.rotation.x = Math.PI / 2; }
    add(g, new T.CylinderGeometry(.18, .18, .02, 24), DARK, 0, 4.05, .42).rotation.x = Math.PI / 2; box(g, .2, 2, .1, '#2a1710', 0, 4.3, .42); box(g, .34, .5, .1, '#2a1710', 0, 6.3, .42);
  },
  mirror(g) { box(g, 2, 5, .12, '#b8b0a2', 0, 1, .06); add(g, new T.PlaneGeometry(1.8, 4.8), new T.MeshStandardMaterial({ color:'#dfe9ee', metalness:.9, roughness:.12 }), 0, 3.5, .13); },
};
