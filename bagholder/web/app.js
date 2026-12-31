// Title, deal cards, and where the game starts.
import * as G from './logic.js';
import { DEALS } from './cast.js';
import { skyline, deal } from './scenes.js';
import { setTension, duck } from './audio.js';
import { $, R, store, opt, money, on, hud, save, screen, walk, bindHud } from './ui.js';
import { world, start, go, sit, stations } from './world.js';
import { dress } from './after.js';
import { call } from './call.js';
import { floor } from './floor.js';
import { evening, raid, hearing, plea, finale } from './after.js';

// ---- Title
const HOW = matchMedia('(pointer: coarse)').matches ? 'Left thumb walks. Right thumb looks. Tap what you want to use.' : 'W A S D to walk. Drag to look. E to use.';
export function toDesk() { // cross the room and pick it up yourself
  if (!world.ok) return call(); go('office', [1.6, 2.4], .5); dress(); walk('desk', HOW, '<button class="skip" id="skip">Go straight to the phone</button>');
  stations([{ name: 'Pick up the phone', at: [.35, .9, -1.85], fn: call }, { name: 'Read the names', at: [-4.4, 1.2, .3], reach: 3, fn: () => { $('.tip').textContent = R.S.victims.length ? `${R.S.victims.length} so far. There is room for more.` : 'Nobody yet. Give it an hour.'; } }]); on('#skip', call); R.keys = {};
}
export function title() {
  const run = store.get('run'), best = store.get('best'); R.S = null; setTension(.1); if (world.ok) { go('office', [0, 0]); dress(); sit([2.9, 1.7, 2.5], [-2.3, 1.15, -2.4]); }
  screen('title', `${skyline()}<div class="tape" aria-hidden="true"><p>${(DEALS.map(d => `${d.tick} ${(Math.random() * 4).toFixed(2)} <em>+${Math.floor(Math.random() * 900)}%</em>`).join(' &nbsp; ') + ' &nbsp; ').repeat(4)}</p></div>
<section><p class="kick">Howe Street, Vancouver, 1989</p><h1 tabindex="-1">Bag<br>holder</h1><p class="lead">You have a phone, a list of names, and a gold mine with no gold in it.</p>
<div class="go">${run ? '<button id="cont" class="big">Continue</button><button id="new">New game</button>' : '<button id="new" class="big">Pick up the phone</button>'}</div>
<p class="fine">${best ? `Best haul ${money(best)}. ` : ''}<label><input type="checkbox" id="slow" ${opt.slow ? 'checked' : ''}> No timers on calls</label></p></section>`, { enter: () => run ? resume(run) : fresh() });
  on('#cont', () => resume(run)); on('#new', fresh); $('#slow').onchange = e => { opt.slow = e.target.checked; store.set('opt', opt); };
}
const fresh = () => { R.S = G.newGame((Date.now() ^ (Math.random() * 1e9)) | 0); save(); dealCard(); };
const resume = r => { R.S = r; R.S.heat >= 100 ? raid() : R.S.phase === 'evening' ? evening() : R.S.phase === 'hearing' ? hearing() : R.S.callNo >= G.CALLS ? floor() : R.S.callNo ? call() : dealCard(); };

// ---- The certificate that opens each deal
export function dealCard() {
  const d = DEALS[R.S.deal]; duck(0);
  screen('deal', `${skyline()}${hud()}<article class="cert">${deal(R.S.deal)}<p class="kick">Deal ${R.S.deal + 1} of 5</p><h2 tabindex="-1">${d.name}</h2><p class="tick">${d.tick}</p><p class="blurb">${d.blurb}</p>
${R.S.deal === 0 ? `<ol class="how"><li><b>Listen.</b> Every line tells you what they want: money, time, respect, or company.</li><li><b>Answer it.</b> Each match raises trust and the size of the cheque.</li><li><b>Close.</b> Or keep going, and risk the lot.</li></ol>` : `<p class="blurb">${['', 'You moved upstairs. There is a window now.', 'The noodle place knows your order. One caller this week might not be a caller.', 'Top floor. You can see the water. The water can see you.', 'After this one, you stop. Everybody says that.'][R.S.deal]}</p><p class="rule"><b>The catch</b> ${d.rule}</p>`}
<button id="go" class="big">Start dialling</button></article>`, { enter: toDesk });
  bindHud(); on('#go', toDesk);
}

if (await start($('#stage'))) document.body.classList.add('world');
title();
if (location.hash === '#qa') window.qa = { G, get S() { return R.S; }, set S(v) { R.S = v; }, call, floor, evening, hearing, raid, plea, finale, dealCard, title };
