// The two people who come to you: somebody you sold to, and Maud Pell.
import * as G from './logic.js';
import { MARKS, DEALS } from './cast.js';
import { VOICES } from './voices.js';
import { scene } from './story.js';
import { face, inspector } from './art.js';
import { room, desk } from './scenes.js';
import { sfx, duck } from './audio.js';
import { $, app, still, R, money, short, wait, speak, on, shake, hud, save, screen, bindHud, hudUp, talk } from './ui.js';
import { world, go, sit, hold, person } from './world.js';
import { dress } from './after.js';
import { call } from './call.js';
import { raid } from './after.js';

// ---- They have your number too.
const SAID = {
  pay: n => ['"Oh," says ' + n + '. Then nothing for a while. Then, "Thank you."', 'Their name comes off the list.'],
  more: n => [`${n} went to get a pen.`, 'You could hear the drawer.'],
  calm: n => [`"All right," says ${n}. "If you say so."`, 'They believe you. That is the worst part.'],
  ring: n => ['It rang eleven times.', `${n} is going to phone somebody else now.`],
};
export async function back(v) {
  const m = MARKS[v.id], first = m.name.replace(/^(Father|Dr\.) /, '').split(' ')[0], voice = VOICES[m.name], more = G.moreFrom(v);
  if (world.ok) { go('office', [0, -.9]); dress(); sit([0, 1.5, -.72], [.06, .82, -2.1], .2); world.room.card.write('IT IS\nRINGING'); } duck(1);
  const me = screen('call ringing back', `${hud()}<div class="split"><div class="pane you">${desk(1, R.S.toys)}</div><div class="pane them">${room(m.room)}<div class="who">${face(m.look, { mood: 0 })}</div><div class="tag"><b>Somebody is calling you</b><span>Nobody ever calls this number.</span></div><p class="bubble" id="line"></p></div></div>
<section class="ctl"><div class="after"><h2 tabindex="-1">Your phone is ringing.</h2><div class="row two"><button id="no">Let it ring</button><button id="yes" class="big">Pick it up</button></div></div></section>`);
  bindHud(); sfx.ring(); const again = setInterval(() => me === R.epoch && app.classList.contains('ringing') ? sfx.ring() : clearInterval(again), 2600); $('#line').textContent = '...';
  const done = how => {
    if (!G.answer(R.S, v, how)) return; app.classList.remove('ringing'); save(); hudUp(); how === 'pay' ? sfx.hit() : how === 'more' ? sfx.sold() : sfx.drop(); if (how === 'ring') shake(); hold(false);
    const [a, b] = SAID[how](first); speak(a + ' ' + b); $('.ctl', app).innerHTML = `<div class="after"><h2 tabindex="-1">${a}</h2><p>${b}</p><button id="next" class="big">Back to the list</button></div>`;
    const on2 = () => R.S.heat >= 100 ? raid() : call(); R.keys = { enter: on2 }; on('#next', on2);
  };
  const pick = async () => {
    app.classList.remove('ringing'); sfx.pickup(); if (world.ok) { hold(true); world.room.card.write(m.name.replace(' ', '\n')); } $('.tag', app).innerHTML = `<b>${m.name}</b><span>${money(v.lost)}, ${v.rang ? 'again' : 'from before'}</span>`; $('.ctl', app).innerHTML = ''; R.keys = {};
    await talk(m.name, voice.back, m.age > 65 ? 135 : 165); await wait(still ? 100 : 500); if (me !== R.epoch) return;
    const poor = R.S.cash < v.lost;
    $('.ctl', app).innerHTML = `<div class="moves answers"><button data-h="pay" ${poor ? 'disabled' : ''}><b>Pay them back</b><span>${poor ? `You don't have ${money(v.lost)}.` : `Costs you ${money(v.lost)}. Heat drops.`}</span></button><button data-h="calm"><b>"Any day now"</b><span>Costs nothing. ${v.rang ? 'They have heard it before. Adds heat.' : 'They will believe you, once.'}</span></button><button data-h="more" ${more ? '' : 'disabled'}><b>Sell them more</b><span>${more ? `Another ${money(more)} for ${DEALS[R.S.deal].name}. Adds heat.` : 'They have nothing left to sell.'}</span></button></div>`;
    app.querySelectorAll('[data-h]').forEach(b => b.onclick = () => done(b.dataset.h)); R.keys = { 1: () => done('pay'), 2: () => done('calm'), 3: () => done('more') };
  };
  on('#yes', pick); on('#no', () => done('ring')); R.keys = { enter: pick };
}

// ---- Maud Pell, once an evening.
export function visit(then) {
  const sc = scene(R.S); let i = 0; duck(1); sfx.hush?.();
  if (world.ok) { go('office', [-.3, 1.7]); dress(); sit([-.35, 1.62, 1.25], [-1.5, 1.38, -.35], .1); person('suit_f1', -1.5, -.35, .62); }
  const paint = (txt, btns) => { $('#maud').innerHTML = `${world.ok ? '' : face(inspector, { phone: false })}<div><b>Maud Pell</b><p tabindex="-1">${txt}</p><div class="row">${btns}</div></div>`; speak(txt); };
  const next = () => { if (i < sc.lines.length - 1) { paint(sc.lines[i++], '<button id="next">Go on</button>'); R.keys = { enter: next }; return on('#next', next); }
    paint(sc.lines[i], sc.say.map((o, k) => `<button data-k="${k}">${o.t}</button>`).join('')); R.keys = Object.fromEntries(sc.say.map((o, k) => [k + 1, () => answer(o)])); app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { sfx.tap(); answer(sc.say[b.dataset.k]); }); };
  const answer = o => { G.met(R.S, o); save(); hudUp(); paint(o.back, '<button id="next" class="big">She lets herself out</button>'); R.keys = { enter: then }; on('#next', then); };
  screen('maud', `${hud()}<section id="maud" aria-live="polite"></section>`); bindHud(); next();
}
