// A phone call, from the ring to the cheque.
import * as G from './logic.js';
import { DEALS, MOVES, HINTS, wanted } from './cast.js';
import { face } from './art.js';
import { room, desk } from './scenes.js';
import { sfx, duck } from './audio.js';
import { $, app, still, R, opt, money, short, wait, speak, on, shake, stamp, hud, save, screen, bills, bindHud, hudUp, talk } from './ui.js';
import { world, go, sit, hold } from './world.js';
import { dress } from './after.js';
import { floor } from './floor.js';
import { raid } from './after.js';
import { back } from './knock.js';

// ---- A call
const tier = () => [0, 1, 1, 2, 2][R.S.deal];
export async function call() {
  if (R.S.heat >= 100) return raid(); if (R.S.callNo >= G.CALLS) return floor(); const old = G.ringing(R.S); if (old) return back(old);
  if (world.ok) { if (world.room.phone === undefined || !world.room.shredder) go('office', [0, -.9]); dress(); sit([0, 1.5, -.72], [.06, .82, -2.1], .2); hold(true); }
  duck(1); const c = G.startCall(R.S), m = c.mark, pitch = [150, 210, 125, 180][(c.id + 4) % 4] * (m.age > 65 ? .9 : 1);
  const me = screen('call ringing', `${hud()}<div class="split"><div class="pane you">${desk(tier(), R.S.toys)}<p class="mine" aria-hidden="true"></p></div><div class="pane them">${room(m.room)}<div class="who">${face(m.look)}</div>
<div class="tag"><b>${m.name}, ${m.age}</b><span>${m.job}, ${m.town}</span></div><p class="bubble" id="line"></p></div></div>
<section class="ctl"><div class="stat"><div><small>Cheque</small><b id="ask"></b></div><div class="trust"><small>Trust</small><i>${'<u></u>'.repeat(5)}</i></div><div><small>Patience</small><span id="nerve"></span></div></div>
<div class="timer"><i id="time"></i></div><p class="hint" id="hint" hidden></p><div class="moves" id="moves"></div><div class="row"><button id="hang">Hang up</button><button id="lie" class="lie">Lie<small>Always works. Adds heat.</small></button><button id="close" class="big">Close</button></div></section>`);
  bindHud(); if (world.ok) world.room.card.write(`${m.name.replace(' ', '\n')}`); R.cord = world.ok ? null : { trust: c.trust, talk: 0 };
  let left = 0, live = false, dial = null; const teach = R.S.deal === 0 && R.S.callNo === 0;
  const them = $('.who', app), mine = $('.mine', app);
  sfx.ring(); $('#line').textContent = '...'; await wait(still ? 300 : 1300); if (me !== R.epoch) return;
  sfx.pickup(); app.classList.remove('ringing');
  const mood = v => { them.innerHTML = face(m.look, { mood: v }); };
  const say = t => talk(m.name, t, pitch);
  function show() {
    $('#ask').textContent = money(G.ask(c)); $('#nerve').innerHTML = [0, 1, 2].map(i => `<s class="${i < c.nerve ? 'on' : ''}"></s>`).join(''); $('#nerve').setAttribute('aria-label', c.nerve + ' of 3');
    app.querySelectorAll('.trust u').forEach((u, i) => u.className = i <= c.beats ? 'on' : ''); if (R.cord) R.cord.trust = c.trust; hudUp();
    $('#moves').innerHTML = G.MOODS.map((k, i) => `<button data-k="${k}"><b><kbd>${i + 1}</kbd>${MOVES[k].name}</b><span>${c.offer[k]}</span></button>`).join('');
    app.querySelectorAll('#moves button').forEach(b => b.onclick = () => act(b.dataset.k));
  }
  const arm = v => { live = v; $('.ctl', app).classList.toggle('busy', !v); };
  async function turn() { show(); arm(false); if (c.reply) { await say(c.reply); await wait(still ? 200 : 420); if (me !== R.epoch) return; } await say(c.line); if (me !== R.epoch) return; left = 1; const h = $('#hint'); h.hidden = !teach; if (teach) h.textContent = c.beats < 2 ? HINTS[c.mood] : 'Trust is up. Close now, or keep going for a bigger cheque.'; arm(true); }
  async function act(k) {
    if (!live || dial) return; arm(false); const before = R.S.heat; G.say(R.S, c, k);
    if (c.said) { mine.textContent = c.said; mine.classList.add('up'); speak('You: ' + c.said); await wait(opt.slow ? 1300 : 750); if (me !== R.epoch) return; }
    if (c.last.hit) { sfx.hit(); mood(1); } else { sfx.miss(); mood(-1); shake(); }
    if (R.S.heat > before) hudUp(); await wait(260); if (me !== R.epoch) return; mine.classList.remove('up');
    if (R.S.heat >= 100) return raid(); c.done ? end() : turn();
  }
  function openDial() {
    if (!live || dial) return; const w = G.zone(c), mid = w / 2 + Math.random() * (1 - w), d = document.createElement('div'); d.className = 'dial'; d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-label', 'Stop the marker in the green');
    d.innerHTML = `<div><h2>${c.beats === 4 ? 'All of it' : 'Ask for the money'}</h2><p class="amt">${money(G.ask(c))}</p><div class="bar"><i style="left:${(mid - w / 2) * 100}%;width:${w * 100}%"><u></u></i><b></b></div><p>Tap to stop it in the green. Dead centre pays a quarter more.</p></div>`;
    app.append(d); d.focus(); dial = { x: 0, dir: 1, mid, el: $('b', d), v: (.62 + c.beats * .13) * (opt.slow ? .5 : 1) };
    const stop = async () => { if (!dial || dial.hit) return; dial.hit = 1; const off = Math.abs(dial.x - mid); arm(false); G.close(R.S, c, off); d.classList.add(c.done === 'sold' || c.done === 'sting' ? 'yes' : 'no'); if (!c.done || c.done === 'lost') { sfx.miss(); shake(); } await wait(620); if (me !== R.epoch) return; d.remove(); dial = null; R.keys = callKeys; if (R.S.heat >= 100 && c.done !== 'sting') return raid(); if (c.done) end(); else { mood(-1); turn(); } };
    d.onpointerdown = e => { e.preventDefault(); stop(); }; R.keys = { ' ': stop, enter: stop };
  }
  async function end() {
    arm(false); save(); R.cord = null; const h = $('.ctl', app); hudUp(); let txt, sub;
    if (c.done === 'sold') { sfx.sold(); mood(1); bills(18 + c.beats * 16); stamp(c.perfect ? 'Sold clean' : 'Sold'); txt = `${money(c.amount)} from ${m.name}.`; sub = c.beats === 4 ? `That was everything. ${wanted(m)}` : wanted(m); sub += ` ${short(R.S.raised)} raised for ${DEALS[R.S.deal].name}.`; }
    else if (c.done === 'sting') { sfx.siren(); shake(); stamp('Wired', 'bad'); txt = `"${m.name}" works for the commission.`; sub = 'They wrote down every word. Listen for people who want things repeated.'; }
    else if (c.done === 'lost') { sfx.drop(); stamp('Click', 'bad'); txt = `${m.name} hung up.`; sub = 'Good for them.'; }
    else { sfx.drop(); txt = c.agent ? 'You hung up on the commission.' : `You let ${m.name} go.`; sub = c.agent ? 'Smart. That voice was taking notes.' : `They still have ${m.why.startsWith('nothing') ? 'their savings' : 'the money ' + (m.why.startsWith('to ') ? '' : 'for ') + m.why}.`; }
    speak(txt + ' ' + sub); h.innerHTML = `<div class="after"><h2 tabindex="-1">${txt}</h2><p>${sub}</p><button id="next" class="big">${R.S.callNo < G.CALLS ? `Next call, ${R.S.callNo + 1} of 3` : 'To the trading floor'}</button></div>`; h.classList.remove('busy');
    const go = () => R.S.heat >= 100 ? raid() : R.S.callNo < G.CALLS ? call() : floor(); R.keys = { enter: go }; on('#next', go);
  }
  const callKeys = { 1: () => act('greed'), 2: () => act('fear'), 3: () => act('pride'), 4: () => act('warmth'), l: () => act('lie'), h: () => bye(), ' ': openDial, enter: openDial };
  const bye = () => { if (!live || dial) return; G.hangUp(R.S, c); end(); };
  R.keys = callKeys; on('#hang', bye); on('#lie', () => act('lie')); on('#close', openDial);
  R.loop = dt => {
    if (dial && !dial.hit) { dial.x += dial.dir * dial.v * dt; if (dial.x > 1) { dial.x = 1; dial.dir = -1; } if (dial.x < 0) { dial.x = 0; dial.dir = 1; } dial.el.style.left = dial.x * 100 + '%'; }
    else if (live && !opt.slow && !teach && !c.done) { left -= dt / 11; if (left <= 0) { left = 1; act('silence'); } }
    const b = $('#time'); if (b) { b.style.transform = `scaleX(${opt.slow || teach ? 0 : Math.max(0, left)})`; b.className = left < .3 ? 'low' : ''; }
  };
  turn();
}
