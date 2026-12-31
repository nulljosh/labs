// What every screen shares: state, the top bar, falling paper and the phone cord.
import { defs } from './art.js';
import { sfx, wake, setMute, setTension } from './audio.js';
import { call } from './call.js';

import { step, world } from './world.js';

export const $ = (q, el = document) => el.querySelector(q), app = $('#app'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, fx = $('#fx'), g = fx.getContext('2d');
export const store = { get: k => { try { return JSON.parse(localStorage.getItem('bagholder.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('bagholder.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
export const opt = Object.assign({ mute: false, slow: false }, store.get('opt'));
export const money = n => '$' + Math.round(n).toLocaleString('en-CA');
export const short = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n >= 1e5 ? '$' + Math.round(n / 1e3) + 'K' : money(n);
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const speak = t => { $('#say').textContent = t; };
export const R = { S: null, loop: null, keys: {}, epoch: 0, cord: null };
$('#print').innerHTML = defs; setMute(opt.mute);
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = R.keys[e.key.toLowerCase()]; if (k) { e.preventDefault(); k(); } });

// Swap the screen. Everything from the last one stops here.
export function screen(cls, html, k = {}) { R.epoch++; R.loop = null; R.keys = k; parts.length = 0; R.cord = null; app.className = cls; app.innerHTML = html; scrollTo(0, 0); $('h1,h2', app)?.focus?.(); return R.epoch; }
export const on = (q, fn) => { const b = $(q, app); if (b) b.onclick = () => { sfx.tap(); fn(b); }; };

// ---- Loose paper: falling cash, and the phone cord that joins the two halves of a call.
const parts = []; export let dpr = 1;
function size() { dpr = Math.min(2, devicePixelRatio || 1); fx.width = innerWidth * dpr; fx.height = innerHeight * dpr; }
addEventListener('resize', size); size();
export function bills(n, x = innerWidth / 2, y = innerHeight * .6, up = 1) { if (still) return; for (let i = 0; i < n && parts.length < 260; i++) parts.push({ x, y, vx: (Math.random() - .5) * 760, vy: -up * (300 + Math.random() * 620), r: Math.random() * 6, s: (Math.random() - .5) * 9, w: 26 + Math.random() * 14, life: 3.4, c: Math.random() < .8 ? '#1c8c84' : '#ffc935' }); }
let then = performance.now();
function frame(t) {
  const dt = Math.min(.05, (t - then) / 1000); then = t;
  step(dt); if (R.loop) R.loop(dt);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  if (R.cord) drawCord(t / 1000);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life < 0 || p.y > innerHeight + 60) { parts.splice(i, 1); continue; }
    p.vy += 760 * dt; p.vx *= .985; if (p.vy > 190) p.vy = 190; p.x += (p.vx + Math.sin(p.life * 5 + p.r) * 60) * dt; p.y += p.vy * dt; p.r += p.s * dt;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 1.7) * .7 + .3); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); g.fillStyle = '#fff3e4'; g.beginPath(); g.arc(0, 0, p.w / 7, 0, 7); g.fill(); g.restore();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function drawCord(t) {
  if ($('.dial', app)) return; const hs = app.querySelectorAll('.split .handset path:first-child'), box = $('.split', app)?.getBoundingClientRect(), b = hs[hs.length - 1]?.getBoundingClientRect(); if (!b || !box) return;
  const a0 = hs[0].getBoundingClientRect(), a = innerWidth > 760 && a0.width ? a0 : { left: -20, bottom: box.bottom - 30, width: 0 };
  g.save(); g.beginPath(); g.rect(0, box.top, innerWidth, box.height - 2); g.clip();
  const x0 = a.left + a.width * .7, y0 = a.bottom - 8, x1 = b.left + b.width * .6, y1 = innerWidth > 760 ? b.bottom - 8 : box.bottom - 34, tr = R.cord.trust;
  const sag = Math.max(8, Math.min(230 * (1.15 - tr), box.bottom - Math.max(y0, y1) - 26)) * (innerWidth < 760 ? .5 : 1), turns = innerWidth < 760 ? 22 : 46, amp = 9 + R.cord.talk * 9 * Math.sin(t * 40);
  R.cord.talk *= .93; g.beginPath();
  for (let i = 0; i <= 500; i++) { const u = i / 500, w = Math.min(1, u * 14, (1 - u) * 14), an = u * turns * 6.283 - (still ? 0 : t * 1.5); g.lineTo(x0 + (x1 - x0) * u + Math.cos(an) * amp * w, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag + Math.sin(an) * amp * 1.3 * w); }
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#1b2440'; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#e5352b'; g.stroke(); g.restore();
}
// Somebody talks, a couple of letters at a time.
export async function talk(name, t, pitch) {
  const me = R.epoch, el = $('#line'), them = $('.them .who', app); speak(`${name}: ${t}`); them.classList.add('talk'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  for (let i = 0; i <= t.length && me === R.epoch; i += still ? t.length : 2) { el.textContent = t.slice(0, i || 1); if (i % 4 === 0) { sfx.blip(pitch); if (R.cord) R.cord.talk = 1; } await wait(26); }
  if (me === R.epoch) { el.textContent = t; them.classList.remove('talk'); }
}
// Walking about: a dot in the middle, and the name of whatever is in reach.
export function walk(cls, tip, html = '') {
  const e = screen('walk ' + cls, `${hud()}<i class="dot" aria-hidden="true"></i><button class="reach" id="reach" hidden></button><p class="tip">${tip}</p>${html}`); bindHud();
  world.onNear = n => { const b = $('#reach'); if (!b) return; b.hidden = !n; if (n) { b.innerHTML = `<kbd>E</kbd>${n.name}`; b.onclick = () => { world.onNear(null); n.fn(); }; } }; return e;
}
export const shake = () => { if (still) return; app.classList.remove('shake'); void app.offsetWidth; app.classList.add('shake'); };
export const stamp = (t, c = '') => { const d = document.createElement('div'); d.className = 'stamp ' + c; d.textContent = t; app.append(d); return d; };

const heatWord = h => h < 25 ? 'Nobody is looking' : h < 50 ? 'They have a folder' : h < 75 ? 'They have a van' : 'They are on the stairs';
export const hud = () => `<header class="hud"><div class="cash"><small>Cash</small><b id="cash">${short(R.S.cash)}</b></div>
<div class="heat" role="meter" aria-label="Heat" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(R.S.heat)}"><small id="hw">${heatWord(R.S.heat)}</small><i><u id="heat" style="width:${R.S.heat}%"></u></i></div><button class="mute" aria-label="Sound" aria-pressed="${!opt.mute}">${opt.mute ? 'Sound off' : 'Sound on'}</button></header>`;
export function bindHud() { const b = $('.mute', app); if (b) b.onclick = () => { opt.mute = !opt.mute; setMute(opt.mute); store.set('opt', opt); b.textContent = opt.mute ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', !opt.mute); }; hudUp(); }
export function hudUp() { const h = $('#heat'); if (!h) return; h.style.width = R.S.heat + '%'; h.className = R.S.heat > 74 ? 'hot' : ''; $('#hw').textContent = heatWord(R.S.heat); $('#cash').textContent = short(R.S.cash); h.closest('.heat').setAttribute('aria-valuenow', Math.round(R.S.heat)); setTension(R.S.heat / 100); }
export const save = () => store.set('run', R.S);
