// The three rooms you walk through, built from boxes in the print colours. One unit is a metre.
import * as T from './vendor/three.min.js';
export const C = { ink: 0x1b2440, red: 0xe5352b, yel: 0xffc935, teal: 0x1c8c84, cream: 0xfff3e4, pink: 0xf8b8ae, deep: 0xf0948a, wood: 0x7a4a2c };
const mats = {};
const mat = (c, glow = 0) => mats[c + '/' + glow] ||= new T.MeshStandardMaterial({ color: c, roughness: .82, emissive: c, emissiveIntensity: glow });
// Thick ink outlines: the same shape a little bigger, inside out.
const INKED = new T.MeshBasicMaterial({ color: C.ink, side: T.BackSide });
const line = (m, geo) => { const o = new T.Mesh(geo, INKED); o.raycast = () => {}; m.add(o); return m; };
export function box(g, w, h, d, x, y, z, c, glow, ink = .022) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c, glow) : c); m.position.set(x, y, z); m.castShadow = !glow; m.receiveShadow = true; g.add(m); const e = Math.min(ink, Math.min(w, h, d) * .35); return e > .003 ? line(m, new T.BoxGeometry(w + e, h + e, d + e)) : m; }
const tube = (g, r, h, x, y, z, c, r2 = r) => { const m = new T.Mesh(new T.CylinderGeometry(r2, r, h, 24), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); const e = Math.min(.011, r * .2); return line(m, new T.CylinderGeometry(r2 + e, r + e, h + e * 2, 24)); };
// Printed surfaces, drawn once: planks, striped wallpaper, stone tiles.
const css = n => '#' + n.toString(16).padStart(6, '0');
function print(kind, c, d, rx, ry) {
  const k = document.createElement('canvas'); k.width = k.height = 512; const p = k.getContext('2d'); p.fillStyle = css(c); p.fillRect(0, 0, 512, 512); p.fillStyle = p.strokeStyle = css(d);
  if (kind === 'planks') for (let i = 0; i < 4; i++) { p.globalAlpha = .12 + (i * 5 % 4) * .09; p.fillRect(0, i * 128, 512, 128); p.globalAlpha = .9; p.fillRect(0, i * 128, 512, 5); p.fillRect((i * 197) % 460, i * 128, 5, 128); p.globalAlpha = .25; for (let j = 0; j < 5; j++) p.fillRect((i * 90 + j * 113) % 470, i * 128 + 20 + j * 20, 120, 3); }
  if (kind === 'paper') { p.globalAlpha = .5; for (let i = 0; i < 4; i++) p.fillRect(i * 128, 0, 44, 512); p.globalAlpha = .32; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { p.beginPath(); p.arc(x * 32 + (y % 2) * 16, y * 32 + 8, 4.5, 0, 7); p.fill(); } }
  if (kind === 'tiles') for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { p.globalAlpha = (x + y) % 2 ? .55 : .08; p.fillRect(x * 256, y * 256, 256, 256); p.globalAlpha = .9; p.lineWidth = 5; p.strokeRect(x * 256, y * 256, 256, 256); }
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, roughness: .9 });
}
function shell(g, w, d, h, wall, wall2, floor, floor2, kind, ceil) {
  const f = print(kind, floor, floor2, w / 2, d / 2), a = print('paper', wall, wall2, w / 1.6, h / 1.6), b = print('paper', wall, wall2, d / 1.6, h / 1.6); box(g, w, .1, d, 0, -.05, 0, f, 0, 0); box(g, w, .1, d, 0, h + .05, 0, ceil, 0, 0);
  [-1, 1].forEach(s => { box(g, w, h, .1, 0, h / 2, s * (d / 2 + .05), a, 0, 0); box(g, .1, h, d, s * (w / 2 + .05), h / 2, 0, b, 0, 0); box(g, w, .16, .05, 0, .08, s * (d / 2 - .03), C.ink); box(g, .05, .16, d, s * (w / 2 - .03), .08, 0, C.ink); });
}
function spot(g, x, y, z, tx, tz, c, power, wide = .9) { const l = new T.SpotLight(c, power, 0, wide, .7, 1.4); l.position.set(x, y, z); l.target.position.set(tx, 0, tz); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .03; g.add(l, l.target); return l; }
function lamp(g, x, y, z, c, power, far = 9) { const l = new T.PointLight(c, power, far, 1.6); l.position.set(x, y, z); g.add(l); return l; }
export function sign(g, text, w, h, x, y, z, { bg = '#1b2440', fg = '#ffc935', font = 'Bowlby', ry = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const k = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const draw = s => { k.fillStyle = bg; k.fillRect(0, 0, c.width, c.height); k.fillStyle = fg; k.textAlign = 'center'; k.textBaseline = 'middle'; const L = s.split('\n'); let z = c.height * .8 / L.length; k.font = `${z}px ${font}`; const wide = Math.max(...L.map(l => k.measureText(l).width)); if (wide > 940) { z *= 940 / wide; k.font = `${z}px ${font}`; } L.forEach((l, i) => k.fillText(l, 512, c.height * (i + .5) / L.length)); t.needsUpdate = true; };
  draw(text); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); m.write = draw; m.canvas = c; m.tex = t; return m;
}
function phone(g, x, y, z) {
  const p = new T.Group(); box(p, .26, .07, .22, 0, .035, 0, C.red); const dial = tube(p, .07, .02, 0, .085, .03, C.cream); dial.rotation.x = .2; for (let i = 0; i < 9; i++) tube(p, .009, .012, Math.sin(i * .62) * .05, .1, .03 + Math.cos(i * .62) * .05, C.ink);
  const h = new T.Group(); box(h, .28, .035, .05, 0, .02, 0, C.red); box(h, .06, .05, .07, -.12, 0, 0, C.red); box(h, .06, .05, .07, .12, 0, 0, C.red); h.position.set(0, .12, -.06); p.add(h); p.position.set(x, y, z); g.add(p); p.handset = h; return p;
}
function desk(g, x, z, c = C.wood) { box(g, 1.8, .06, .85, x, .74, z, c); box(g, .5, .7, .75, x - .6, .36, z, C.ink); box(g, .06, .72, .75, x + .82, .36, z, C.ink); }

export function office() {
  const g = new T.Group(); shell(g, 9, 7, 3, 0xe08a7c, 0xc9685c, 0x8a5a3a, 0x3a2218, 'planks', 0xe8d8c0); g.size = [4.1, 3.1];
  for (let i = 0; i < 5; i++) box(g, 9, .16, .16, 0, 2.86, -2.8 + i * 1.4, C.wood);
  [[-3.6], [3.9]].forEach(([x]) => { const p = tube(g, .07, 7, x, 2.65, 0, C.teal); p.rotation.x = Math.PI / 2; });
  // The window is at pavement height, so all you see of the city is its shoes.
  box(g, 3.6, .9, .06, 0, 2.2, -3.44, C.pink, .45); box(g, 3.8, .08, .12, 0, 1.72, -3.4, C.ink); box(g, 3.8, .08, .12, 0, 2.68, -3.4, C.ink); [-1.85, -.62, .62, 1.85].forEach(x => box(g, .07, 1, .12, x, 2.2, -3.4, C.ink));
  g.feet = [-1.3, .2, 1.4].map((x, i) => { const f = new T.Group(), c = [C.teal, C.ink, C.red][i]; [-.1, .1].forEach(o => { box(f, .11, .7, .1, o, .4, 0, c); box(f, .13, .1, .26, o, .05, .06, C.ink); }); f.position.set(x, 1.78, -3.3); f.scale.setScalar(.9); g.add(f); return f; });
  desk(g, 0, -1.9); g.phone = phone(g, .35, .77, -1.85); g.card = sign(g, 'WHO?', .3, .4, -.32, .79, -1.75, { bg: '#fff3e4', fg: '#1b2440' }); g.card.rotation.set(-Math.PI / 2 + .35, 0, .08); g.card.position.y = .85;
  const shade = tube(g, .16, .16, -.72, 1.2, -2.05, C.teal, .07); shade.rotation.z = .3; tube(g, .015, .42, -.76, .98, -2.05, C.ink); g.lamp = lamp(g, -.6, 1.25, -1.8, 0xffd48a, 2.2, 4);
  box(g, .5, .08, .5, 0, .48, -1, C.red); box(g, .5, .6, .08, 0, .82, -.74, C.red); tube(g, .04, .45, 0, .24, -1, C.ink);
  box(g, .9, 1.4, .6, -3.9, .7, -2.6, C.teal); [.3, .75, 1.2].forEach(y => box(g, .3, .04, .03, -3.9, y, -2.28, C.yel));
  g.safe = box(g, .9, .9, .8, 3.7, .45, -2.6, C.ink); const dial = tube(g, .13, .06, 3.7, .5, -2.18, C.yel); dial.rotation.x = Math.PI / 2;
  sign(g, 'NAMES', 1.5, .4, -4.43, 2.1, .3, { ry: Math.PI / 2 }); g.board = sign(g, 'nobody yet', 1.9, 1.3, -4.43, 1.2, .3, { bg: '#fff3e4', fg: '#1b2440', font: 'Tape', ry: Math.PI / 2 });
  box(g, 1.1, 2.2, .1, 3, 1.1, 3.42, C.red); box(g, .08, .08, .1, 2.6, 1.05, 3.35, C.yel); sign(g, 'HOWE STREET\nup the stairs', 1.3, .42, 3, 2.5, 3.42, { ry: Math.PI });
  g.shredder = new T.Group(); box(g.shredder, .5, .7, .35, 0, .35, 0, C.cream); box(g.shredder, .52, .12, .37, 0, .76, 0, C.ink); g.shredder.position.set(-2.4, 0, 3); g.add(g.shredder);
  // Cash turns up in heaps as it outgrows every hiding place.
  g.cash = Array.from({ length: 130 }, (_, i) => { const a = i * 2.4, r = .25 + Math.sqrt(i) * .13, m = box(g, .34, .11, .17, 2.5 + Math.cos(a) * r, .06 + Math.max(0, 9 - Math.floor(i / 12)) * .11 * ((i * 7) % 10) / 10, 1 + Math.sin(a) * r * .8, C.teal); m.rotation.y = i * 1.7; box(m, .08, .112, .172, 0, 0, 0, C.yel); m.visible = false; return m; });
  const moose = new T.Group(); box(moose, .34, .42, .3, 0, 0, 0, C.wood); box(moose, .24, .26, .36, 0, -.12, .28, 0x8f5a38); [-1, 1].forEach(s => { const a = box(moose, .6, .07, .2, s * .42, .3, 0, C.yel); a.rotation.z = s * .4; [0, 1, 2].forEach(k => box(moose, .06, .24, .07, s * (.3 + k * .18), .46 + k * .06, 0, C.yel)); box(moose, .05, .05, .03, s * .1, .08, .16, C.ink); }); moose.position.set(4.25, 2.05, .4); moose.rotation.y = -Math.PI / 2; g.add(moose);
  const fax = new T.Group(); box(fax, .5, .16, .36, 0, .08, 0, C.yel, .12); box(fax, .3, .28, .02, 0, .28, -.1, C.cream); fax.position.set(-3.9, 1.4, -2.6); g.add(fax);
  const tank = new T.Group(); box(tank, 1.2, .6, .5, 0, .3, 0, C.wood); const w = box(tank, 1.2, .6, .5, 0, .92, 0, C.teal, .5); w.material = w.material.clone(); w.material.transparent = true; w.material.opacity = .5; tank.pets = [0, 1, 2].map(i => box(tank, .2, .07, .09, -.35 + i * .35, .75, 0, C.red, .3)); tank.position.set(0, 0, 3.1); g.add(tank);
  g.toys = { moose, fax, lobster: tank }; Object.values(g.toys).forEach(t => { t.visible = false; });
  
  tube(g, .012, .5, 0, 2.6, .3, C.ink); tube(g, .3, .2, 0, 2.3, .3, C.teal, .08); spot(g, 0, 2.28, .3, 0, -.2, 0xffe0b0, 42, 1.25); lamp(g, 0, 1.9, -2.4, 0xffb0a4, 1.6, 4); lamp(g, 0, 1.6, 2, 0xffc9a0, 3, 8);
  box(g, 3.4, .02, 2.2, .2, .01, .6, C.teal); box(g, 3, .022, 1.8, .2, .012, .6, C.yel); box(g, 2.7, .024, 1.5, .2, .014, .6, C.teal);
  sign(g, 'NOVEMBER\n1989', .5, .6, 2.6, 1.6, -3.44, { bg: '#fff3e4', fg: '#e5352b' }); sign(g, 'SMILE.\nTHEY CAN\nHEAR IT.', 1, .8, 4.44, 1.7, -1, { ry: -Math.PI / 2, bg: '#e5352b', fg: '#fff3e4' });
  for (let i = 0; i < 7; i++) box(g, .07, .7, .12, -2.9 + i * .13, .45, -3.38, C.cream); [[-1.9, -3], [2.6, -3], [2.75, -2.5]].forEach(([x, z], i) => { const b = box(g, .5, .36, .4, x, .18, z, 0xb98a5a); b.rotation.y = i * .4; box(b, .5, .05, .08, 0, .16, 0, C.yel); });
  tube(g, .16, .34, .95, .17, -2.6, C.ink, .2); [0, 1, 2, 3].forEach(i => { const p = box(g, .1, .08, .1, .9 + (i % 2) * .25, .04 + (i > 2 ? .34 : 0), -2.45 + i * .14, C.cream); p.rotation.set(i, i * 2, 0); }); tube(g, .05, .1, .72, .82, -2.1, C.cream); box(g, .4, .03, .3, -.35, .785, -2.05, C.cream); box(g, .38, .03, .3, -.33, .81, -2.03, C.pink);
  g.staff = [[-2.1, 1.35, 0], [-2.1, 2.8, 0], [-1.3, 2.05, 0], [1.1, 2.05, 0]].map(([x, z]) => { const s = new T.Group(); box(s, .9, .05, .5, 0, .74, 0, C.wood); [-.4, .4].forEach(k => box(s, .05, .72, .45, k, .36, 0, C.ink)); phone(s, 0, .765, 0); s.position.set(x, 0, z); g.add(s); return s; }); return g;
}
export function tradingFloor() {
  const g = new T.Group(); shell(g, 22, 18, 7, 0x1c8c84, 0x136a64, 0xd8b98a, 0x7a4a2c, 'tiles', C.ink); g.size = [10, 8];
  box(g, 12, 4.4, .2, 0, 4.2, -8.85, C.ink); g.board = sign(g, '', 11.4, 3.9, 0, 4.2, -8.72, { bg: '#fff3e4' });
  g.tape = sign(g, 'HOWE STREET', 14, .55, 0, 1.6, -8.8); for (let i = -2; i < 3; i++) { if (Math.abs(i) > 1) box(g, .6, 7, .6, i * 4.6, 3.5, -8.6, C.deep); box(g, .3, .12, 14, i * 4.4, 6.8, 0, C.cream, 1); }
  [[-6, -3], [6, -3], [-6, 3], [6, 3]].forEach(([x, z]) => { tube(g, 1.3, 1.05, x, .52, z, C.wood); tube(g, 1.4, .07, x, 1.08, z, C.yel); for (let i = 0; i < 4; i++) box(g, .4, .34, .34, x + Math.cos(i * 1.57) * .8, 1.28, z + Math.sin(i * 1.57) * .8, C.ink); });
  box(g, 2.2, 1, .5, 0, .5, 1.4, C.red); g.phone = phone(g, .6, 1, 1.4); sign(g, 'SELL', .9, .35, -.35, .62, 1.66);
  g.litter = Array.from({ length: 120 }, (_, i) => { const m = box(g, .16, .005, .11, ((i * 37) % 200) / 10 - 10, .01, ((i * 53) % 160) / 10 - 8, i % 4 ? C.cream : C.pink); m.rotation.y = i; return m; });
  spot(g, 0, 6.7, 1, 0, -2.5, 0xfff0d8, 190, 1.2); lamp(g, 0, 5.4, -5, 0xffe2b8, 26, 18); lamp(g, 0, 4.5, 6, 0xffd0b0, 16, 16); return g;
}
export function court() {
  const g = new T.Group(); shell(g, 13, 14, 5, 0x3a4888, 0x2a3568, 0x8a5a3a, 0x3a2218, 'planks', C.ink); g.size = [5.8, 6.2];
  for (let i = 0; i < 9; i++) box(g, 1.2, 2.2, .1, -5.6 + i * 1.4, 1.1, -6.9, C.wood);
  box(g, 5, .4, 2, 0, .2, -5.6, C.wood); box(g, 4.4, 1.2, .5, 0, 1, -4.9, 0x5a3420); sign(g, 'SECURITIES COMMISSION', 5, .5, 0, 3, -6.82); box(g, 1.4, 1, .1, 2.6, .5, -2.4, 0x5a3420); box(g, .1, 1, 1, 3.3, .5, -2.9, 0x5a3420);
  for (let r = 0; r < 3; r++) [-3.4, 3.4].forEach(x => { box(g, 4, .08, .5, x, .46, 2.4 + r * 1.3, 0x5a3420); box(g, 4, .6, .08, x, .8, 2.68 + r * 1.3, 0x5a3420); });
  box(g, 1.8, .95, .5, 0, .48, -.4, 0x5a3420); spot(g, 1.2, 4.8, .6, .2, -2.8, 0xffe2b8, 92, .6); lamp(g, 0, 4, -5, 0xffd0a0, 7, 9); lamp(g, 0, 3.4, 1.5, 0xffe6cc, 26, 14); return g;
}
// What you hold on a call. The axes are the hand's own: x to the fingertips, y out of the palm, z away from the thumb.
export function receiver() {
  const g = new T.Group(), pill = (r, l, x, y, z, rx) => { const m = new T.Mesh(new T.CapsuleGeometry(r, l, 6, 18), mat(C.red)); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return line(m, new T.CapsuleGeometry(r + .003, l, 6, 18)); };
  pill(.017, .17, .085, .034, 0, Math.PI / 2); [-1, 1].forEach(s => pill(.023, .024, .085, .052, s * .105, 0));
  const X = new T.Vector3(.35, .35, -.87).normalize(), Z = new T.Vector3(.3, -1, 0); Z.addScaledVector(X, -Z.dot(X)).normalize(); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, new T.Vector3().crossVectors(Z, X), Z));
  g.position.set(-.38, -.08, -.6); return g;
}
