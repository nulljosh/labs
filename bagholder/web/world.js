// First person: the camera, the walking, the people, and what you are close enough to touch.
import * as T from './vendor/three.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { clone } from './vendor/SkeletonUtils.js';
import { dressUp, pose, grip } from './people.js';
import { office, tradingFloor, court, receiver } from './places.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches, held = new Set(), touch = { on: false, x: 0, y: 0 };
let gl, scene, cam, rooms, here, seat = null, yaw = 0, pitch = 0, bob = 0, lookX = 0, lookY = 0, people = [], cast = {}, spots = [], near = null, clockT = 0, hand, lift = 0, liftTo = 0;
export const world = { ok: false, film: null, onNear: () => {}, mood: 'shout', get room() { return rooms[here]; } };
const EYE = 1.62, STAFF = ['suit_m1', 'suit_m3', 'suit_m5', 'suit_f3', 'suit_m7'];

export async function start(canvas) {
  try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return false; }
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2)); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene(); scene.background = new T.Color(0x1b2440); scene.fog = new T.Fog(0x1b2440, 12, 34); scene.add(new T.HemisphereLight(0xfff0e0, 0x6a4a5a, 1.0)); cam = new T.PerspectiveCamera(66, 1, .05, 60); cam.rotation.order = 'YXZ'; scene.add(cam);
  await document.fonts.ready; await Promise.all(['Bowlby', 'Tape'].map(f => document.fonts.load(`40px ${f}`)));
  rooms = { office: office(), floor: tradingFloor(), court: court() }; Object.values(rooms).forEach(r => { r.visible = false; scene.add(r); });
  const fit = () => { gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 80 : 66; cam.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();
  hand = receiver(); hand.visible = false; cam.add(hand); model('suit_m1').then(m => hand.add(grip(m))).catch(() => {}); controls(canvas); world.ok = true; go('office', [0, .6], 0); return true;
}
function controls(el) {
  const code = { w: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
  addEventListener('keydown', e => { const k = code[e.key.toLowerCase()]; if (k && !seat) { held.add(k); if (e.key.startsWith('Arrow')) e.preventDefault(); } if (e.key.toLowerCase() === 'e' && !e.repeat) use(); });
  addEventListener('keyup', e => held.delete(code[e.key.toLowerCase()])); addEventListener('blur', () => { held.clear(); touch.on = false; });
  let drag = null; el.addEventListener('pointerdown', e => { const stick = e.pointerType === 'touch' && e.clientX < innerWidth / 2 && !seat; el.setPointerCapture(e.pointerId); if (stick) Object.assign(touch, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); else drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; });
  addEventListener('pointermove', e => { lookX = e.clientX / innerWidth - .5; lookY = e.clientY / innerHeight - .5; if (touch.on && e.pointerId === touch.id) { touch.x = T.MathUtils.clamp((e.clientX - touch.ox) / 60, -1, 1); touch.y = T.MathUtils.clamp((e.clientY - touch.oy) / 60, -1, 1); } else if (drag && e.pointerId === drag.id && !seat) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); yaw -= dx * .0042; pitch = T.MathUtils.clamp(pitch - dy * .0036, -1.1, 1.1); drag.x = e.clientX; drag.y = e.clientY; } });
  const end = e => { if (touch.on && e.pointerId === touch.id) { touch.on = false; touch.x = touch.y = 0; } else if (drag && e.pointerId === drag.id) { if (drag.far < 6) use(); drag = null; } }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
const use = () => { if (near && !seat) { const n = near; near = null; world.onNear(null); n.fn(); } };
export function go(name, at = [0, 0], turn = 0) { if (!world.ok) return; if (here) rooms[here].visible = false; here = name; rooms[name].visible = true; clearPeople(); seat = null; liftTo = 0; hold(false); spots = []; cam.position.set(at[0], EYE, at[1]); yaw = turn; pitch = 0; held.clear(); }
export const stations = list => { spots = list; near = null; world.onNear(null); };
export const hold = v => { if (hand) hand.visible = v; if (rooms.office.phone) rooms.office.phone.handset.visible = !v; };
// lift slides the picture up so the controls never cover what you are looking at.
export function sit(pos, look, up = 0) { if (!world.ok) return; liftTo = up; hold(false); held.clear(); near = null; world.onNear(null); const m = new T.Matrix4().lookAt(new T.Vector3(...pos), new T.Vector3(...look), cam.up); seat = { p: new T.Vector3(...pos), q: new T.Quaternion().setFromRotationMatrix(m) }; }
export const stand = () => { if (seat) { const e = new T.Euler().setFromQuaternion(cam.quaternion, 'YXZ'); yaw = e.y; pitch = e.x; seat = null; } };

const loader = new GLTFLoader();
const model = n => cast[n] ||= loader.loadAsync(`people/${n}.glb`);
export function clearPeople() { people.forEach(p => p.o.removeFromParent()); people = []; }
export async function person(name, x, z, face = 0, walkTo = null) {
  const room = rooms[here], src = await model(name).catch(() => null); if (!src || rooms[here] !== room) return null;
  const o = clone(src.scene), mix = new T.AnimationMixer(o), clip = n => src.animations.find(a => a.name === n); o.position.set(x, 0, z); o.rotation.y = face; dressUp(o); room.add(o);
  const p = { o, mix, idle: clip('idle') && mix.clipAction(clip('idle')), walk: clip('walk') && mix.clipAction(clip('walk')), to: walkTo, seed: Math.random() * 6 }; (walkTo ? p.walk : p.idle)?.play(); mix.setTime(p.seed); p.arms = pose(o); people.push(p); return p;
}
let crewIn = 0; export async function staff(n) { const run = ++crewIn; if (here !== 'office') return; people.filter(p => p.staff).forEach(p => p.o.removeFromParent()); people = people.filter(p => !p.staff); for (let i = 0; i < n; i++) { const p = await person(['female_adult_09', 'suit_m3', 'suit_f3', 'suit_m1'][i], [-2.9, -2.9, -1.3, 1.1][i], [1.05, 2.5, 2.75, 2.75][i], [1.9, 1.9, 3.1, 3.1][i]); if (!p) return; p.staff = true; if (run !== crewIn) { p.o.removeFromParent(); people = people.filter(q => q !== p); return; } } }
export const crowd = () => { for (let i = 0; i < 34; i++) { const a = i * 2.39, r = 2.4 + (i % 7) * 1.15, x = Math.cos(a) * r * 1.15, z = -3 + Math.sin(a) * r * .75, table = [[-6, -3], [6, -3], [-6, 3], [6, 3]].some(q => Math.hypot(x - q[0], z - q[1]) < 1.7); if (!table && Math.abs(x) < 10 && z > -8 && z < 6 && (z < -1.2 || Math.abs(x) > 2.6)) person(STAFF[(i * 3 + (i >> 2)) % STAFF.length], x + Math.sin(i * 7.7) * .45, z + Math.cos(i * 5.1) * .35, Math.sin(i * 7.7) * .5 + Math.atan2(-x, -8 - z)); } };
// Maud Pell keeps her place behind the bench while the others come and go.
export const bench = async () => { const p = await person('suit_f1', 1.35, -5.55, 0); if (p) { p.bench = true; p.o.position.y = .4; } };
export const witness = body => { people.filter(p => !p.bench).forEach(p => p.o.removeFromParent()); people = people.filter(p => p.bench); return body && person(body, -4.6, -2.2, Math.PI / 2, [.3, -2.6]); };

export function step(dt) {
  if (!world.ok || !here) return; clockT += dt; const room = rooms[here];
  lift += (liftTo - lift) * (still ? 1 : Math.min(1, dt * 5)); if (lift > .002) cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * lift, innerWidth, innerHeight); else cam.clearViewOffset();
  hand.position.y = -.095 - lift * .12 + (still ? 0 : Math.sin(clockT * 1.6) * .004);
  if (seat) { const k = still ? 1 : 1 - Math.exp(-dt * 5); cam.position.lerp(seat.p, k); const q = seat.q.clone(); if (!still) q.multiply(new T.Quaternion().setFromEuler(new T.Euler(-lookY * .09, -lookX * .16, 0))); cam.quaternion.slerp(q, k); }
  else {
    const f = (held.has('f') ? 1 : 0) - (held.has('b') ? 1 : 0) - touch.y, s = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0) + touch.x, n = Math.max(1, Math.hypot(f, s)), v = 3.1 * dt / n;
    const [mx, mz] = room.size; cam.position.x = T.MathUtils.clamp(cam.position.x + (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v, -mx, mx); cam.position.z = T.MathUtils.clamp(cam.position.z + (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v, -mz, mz);
    if (here === 'office' && Math.abs(cam.position.x) < 1.2 && cam.position.z < -1.05) cam.position.z = -1.05; if (f || s) bob += dt * 9; cam.position.y = EYE + (still ? 0 : Math.sin(bob) * .028); cam.rotation.set(pitch, yaw, 0);
    const dir = new T.Vector3(); cam.getWorldDirection(dir); let best = null, score = .55; for (const q of spots) { const d = new T.Vector3(...q.at).sub(cam.position), l = d.length(); if (l > (q.reach || 2.4)) continue; const a = d.normalize().dot(dir); if (a > score) { score = a; best = q; } } if (best !== near) { near = best; world.onNear(best); }
  }
  if (world.film) { cam.position.set(...world.film.at); cam.lookAt(...world.film.look); cam.clearViewOffset(); }
  for (const p of people) {
    if (p.to) { const dx = p.to[0] - p.o.position.x, dz = p.to[1] - p.o.position.z, l = Math.hypot(dx, dz); if (l < .06) { p.to = null; p.walk?.fadeOut(.3); p.idle?.reset().fadeIn(.3).play(); } else { p.o.position.x += dx / l * Math.min(l, 1.35 * dt); p.o.position.z += dz / l * Math.min(l, 1.35 * dt); p.o.rotation.y = Math.atan2(dx, dz); } }
    else if (here === 'court') { const t = Math.atan2(cam.position.x - p.o.position.x, cam.position.z - p.o.position.z); p.o.rotation.y += (t - p.o.rotation.y) * Math.min(1, dt * 4); }
    const wild = here === 'floor' ? ({ shout: 1.9, quiet: 0, crash: .8 }[world.mood] ?? 1) : 1; p.mix.update(dt * wild); if (here === 'floor' && !still) p.o.position.y = Math.abs(Math.sin(clockT * 5 + p.seed)) * .07 * wild / 2;
    if (!p.to) p.arms?.(p.staff ? 'phone' : here === 'floor' && world.mood === 'crash' ? (p.seed > 1.6 ? 'panic' : 'rest') : here === 'floor' && world.mood !== 'quiet' ? 'shout' : 'rest', clockT * (world.mood === 'crash' ? 2 : 1) + p.seed);
  }
  if (here === 'floor') room.litter.forEach((m, i) => { // every order slip in the air comes down at once
    const y = world.mood === 'crash' && !still ? m.position.y > .02 ? m.position.y - dt * (1.1 + i % 5 * .22) : m.fell ? .01 : (m.fell = 1, 2.5 + i % 23 * .3) : .01; if (world.mood !== 'crash') m.fell = 0;
    m.position.y = Math.max(.01, y); m.rotation.x = y > .02 ? Math.sin(clockT * 5 + i) : 0; m.rotation.z = y > .02 ? Math.cos(clockT * 4 + i) * .8 : 0; });
  if (here === 'office') room.feet.forEach((f, i) => { f.position.x += dt * [.5, -.35, .7][i]; if (Math.abs(f.position.x) > 1.9) f.position.x = -Math.sign(f.position.x) * 1.85; f.children.forEach((c, j) => { f.visible = Math.abs(f.position.x) < 1.58; c.position.z = Math.sin(clockT * 6 + (j > 1 ? 3.14 : 0)) * .04; }); }), room.toys.lobster.pets.forEach((l, i) => { l.position.x = Math.sin(clockT * .5 + i * 2) * .42; });
  gl.render(scene, cam);
}
