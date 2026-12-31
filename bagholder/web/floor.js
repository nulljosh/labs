// The trading floor.
import * as G from './logic.js';
import { DEALS, CREW } from './cast.js';
import { face } from './art.js';
import { crowd } from './scenes.js';
import { sfx, setTension, duck } from './audio.js';
import { $, app, still, dpr, R, money, short, wait, on, shake, stamp, hud, save, screen, walk, bills, bindHud, hudUp } from './ui.js';
import { evening, raid } from './after.js';
import { world, go, sit, stations, crowd as fillFloor } from './world.js';

// ---- The floor
export function floor() {
  if (!world.ok || R.S.heat >= 100) return post(); duck(0); world.mood = 'shout'; go('floor', [3.6, 7], .35); fillFloor(); board(null);
  walk('desk', `Find the red booth. That is yours. ${DEALS[R.S.deal].rule && R.S.deal !== 3 ? DEALS[R.S.deal].rule : ''}`, '<button class="skip" id="skip">Go straight to the booth</button>'); stations([{ name: 'Take your post', at: [0, 1, 1.4], reach: 3, fn: post }]); on('#skip', post);
}
// The big board shows the same chart the flat version draws.
function board(cv, d = DEALS[R.S.deal], f) {
  const b = world.room?.board, k = b?.canvas.getContext('2d'); if (!k) return; const w = b.canvas.width, h = b.canvas.height; k.fillStyle = f?.crash ? '#fbd0c9' : f?.warn ? '#d8d3cc' : '#fff3e4'; k.fillRect(0, 0, w, h); k.fillStyle = '#1b2440'; k.textAlign = 'left'; k.textBaseline = 'top'; k.font = '64px Bowlby'; k.fillText(cv ? `${d.tick}  $${f.p.toFixed(f.p < 1 ? 3 : 2)}` : d.name, 26, 20);
  if (cv) { k.textAlign = 'right'; k.fillText((f.p / f.base).toFixed(1) + 'x', w - 26, 20); k.drawImage(cv, 20, 96, w - 40, h - 106); } else { k.font = '34px Tape'; k.fillText('Opens when you take your post', 28, 120); } b.tex.needsUpdate = true;
}
function post() {
  if (R.S.heat >= 100) return raid(); duck(0); if (world.ok) sit([0, 1.72, innerWidth < innerHeight ? 7.6 : 2.5], [0, 3.1, -8.8], .17); const d = DEALS[R.S.deal], f = G.startFloor(R.S), crew = CREW.filter(c => R.S.crew.includes(c.id));
  if (R.S.heat >= 100) return raid();
  screen('floor', `${hud()}<div class="board"><div class="quote"><h2 tabindex="-1">${d.tick}</h2><b id="px"></b><span id="mult"></span></div><canvas id="chart" aria-label="Price chart"></canvas>${crowd()}<p class="news" id="news" aria-live="polite">${d.news[0]}</p><p id="alarm" role="status"></p></div>
<section class="ctl"><div class="stat"><div><small>Your shares</small><b id="sh"></b></div><div><small>Banked</small><b id="tk"></b></div><div><small>Closing bell</small><b id="bell"></b></div></div>
${crew.length ? `<div class="crew">${crew.map(c => `<div>${face(c.look, { mood: 1 })}<span>${c.name}</span></div>`).join('')}</div>` : ''}
<div class="row two"><button id="rum"><b>Start a rumour</b><small id="rl"></small></button><button id="dump" class="big dump"><b>Hold to sell</b><small>Or hold the space bar</small></button></div></section>`);
  bindHud(); sfx.bell(); let sell = false, acc = 0, crashed = false, warned = false, newsT = 0, ni = 0, cT = 0, done = false; const cv = $('#chart'), x = cv.getContext('2d');
  const dump = $('#dump'), down = e => { e.preventDefault(); sell = true; dump.classList.add('on'); }, up = () => { sell = false; dump.classList.remove('on'); };
  dump.onpointerdown = e => { dump.setPointerCapture(e.pointerId); down(e); }; dump.onpointerup = dump.onpointercancel = up; dump.oncontextmenu = e => e.preventDefault();
  const my = R.epoch, ku = e => { if (e.key === ' ') up(); if (my !== R.epoch) removeEventListener('keyup', ku); }; addEventListener('keyup', ku); addEventListener('blur', up, { once: true });
  const rum = () => { if (G.rumour(R.S, f)) { sfx.hit(); $('#news').textContent = d.news[++ni % 3]; bills(5, innerWidth * .3); hudUp(); $('#rl').textContent = f.rumours + ' left. Adds heat.'; if (!f.rumours) $('#rum').disabled = true; if (R.S.heat >= 100) raid(); } };
  R.keys = { ' ': () => { sell = true; dump.classList.add('on'); }, r: rum }; on('#rum', rum); $('#rl').textContent = '3 left. Adds heat.';
  R.loop = dt => {
    if (done) return; acc += dt; while (acc >= .05 && !f.over) { acc -= .05; G.stepFloor(R.S, f, .05, sell); f.hist.push(f.p); }
    if (f.warn && !warned) { warned = true; sfx.hush(); app.classList.add('quiet'); $('#alarm').textContent = 'The floor just went quiet.'; }
    if (f.crash && !crashed) { crashed = true; app.classList.remove('quiet'); app.classList.add('crash'); sfx.crash(); shake(); $('#alarm').textContent = 'Everybody is selling.'; $('#news').textContent = `${d.name} "surprised as anyone"`; $('#rum').disabled = true; }
    if (crashed && !f.crash) { crashed = warned = false; app.classList.remove('crash'); sfx.bell(); $('#alarm').textContent = 'It came back up.'; $('#news').textContent = `${d.name} "was always meant to do that"`; if (f.rumours) $('#rum').disabled = false; setTimeout(() => { if (my === R.epoch && !f.warn && !f.crash) $('#alarm').textContent = ''; }, 2200); }
    cT -= dt; if (sell && f.shares > 0 && cT < 0) { cT = .07; sfx.cash(); bills(1, dump.getBoundingClientRect().left + dump.offsetWidth * Math.random(), dump.getBoundingClientRect().top, .8); }
    $('#px').textContent = '$' + f.p.toFixed(f.p < 1 ? 3 : 2); const mu = f.p / f.base; $('#mult').textContent = mu.toFixed(1) + 'x'; $('#mult').className = mu < 1 ? 'dn' : '';
    $('#sh').textContent = Math.round(f.shares).toLocaleString('en-CA'); $('#tk').textContent = short(f.take); $('#bell').textContent = Math.max(0, Math.ceil(G.FLOOR - f.t)) + 's';
    chart(cv, x, f); if (world.ok) { board(cv, d, f); world.mood = f.crash ? 'crash' : f.warn ? 'quiet' : 'shout'; } setTension(Math.min(1, R.S.heat / 160 + mu / 12)); if (f.over) { done = true; endFloor(f); }
  };
}
function chart(cv, x, f) {
  const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); const top = Math.max(f.hi, f.base * 2) * 1.12, X = i => i / (G.FLOOR * 20) * (w - 24), Y = p => h - 14 - p / top * (h - 34), n = f.hist.length;
  x.strokeStyle = 'rgba(27,36,64,.16)'; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, h * i / 6); x.lineTo(w, h * i / 6); x.stroke(); }
  x.setLineDash([6, 6]); x.strokeStyle = '#1b2440'; x.beginPath(); x.moveTo(0, Y(f.base)); x.lineTo(w, Y(f.base)); x.stroke(); x.setLineDash([]); x.fillStyle = '#1b2440'; x.font = '600 13px Archivo'; x.textAlign = 'right'; x.fillText('What it cost you', w - 6, Y(f.base) - 7);
  const path = () => { x.beginPath(); f.hist.forEach((p, i) => x.lineTo(X(i), Y(p))); }, col = f.crash ? '#e5352b' : '#1c8c84';
  path(); x.lineTo(X(n - 1), h); x.lineTo(0, h); x.fillStyle = f.crash ? 'rgba(229,53,43,.25)' : 'rgba(255,201,53,.75)'; x.fill();
  path(); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#1b2440'; x.stroke(); x.lineWidth = 4; x.strokeStyle = col; x.stroke();
  x.beginPath(); x.arc(X(n - 1), Y(f.p), 11, 0, 7); x.fillStyle = '#1b2440'; x.fill(); x.beginPath(); x.arc(X(n - 1), Y(f.p), 6, 0, 7); x.fillStyle = col; x.fill();
}
async function endFloor(f) {
  const my = R.epoch, take = G.settleFloor(R.S, f); save(); sfx.bell(); hudUp(); const b = f.bag; if (take > f.total) bills(70);
  stamp(b > .25 ? 'Bagholder' : b === 0 ? 'Clean out' : 'Closed', b > .25 ? 'bad' : ''); await wait(1000); if (my !== R.epoch) return;
  $('.ctl', app).innerHTML = `<div class="after"><h2>${money(take)} banked.</h2><p>${b > .25 ? `You are still holding ${Math.round(b * 100)}% of a company you know is fake.` : b ? 'A few shares left over. Good for wallpaper.' : 'Not one share left. The people you phoned have them all.'} It peaked at ${(f.hi / f.base).toFixed(1)} times.</p><button id="next" class="big">Go home</button></div>`;
  const go = () => R.S.heat >= 100 ? raid() : evening(); R.keys = { enter: go }; on('#next', go);
}
