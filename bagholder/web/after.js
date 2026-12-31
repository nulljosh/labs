// Everything after the money: evenings, the raid, the hearing.
import * as G from './logic.js';
import { DEALS, MARKS, wanted } from './cast.js';
import { face, inspector } from './art.js';
import { skyline, bag, deal } from './scenes.js';
import { sfx, setTension, duck } from './audio.js';
import { $, app, R, store, money, short, wait, speak, on, shake, hud, save, screen, walk, bills, bindHud } from './ui.js';
import { world, go, sit, stations, witness, bench, staff } from './world.js';
import { title, dealCard } from './app.js';
import { visit } from './knock.js';
import { VOICES, PAID } from './voices.js';

// ---- The evening. When the money comes too fast, where it sleeps becomes the problem.
const STASH = [[0, 'The money fits in your wallet.'], [15000, 'The money is in a shoebox. The shoes are on the floor.'], [60000, 'The money is in the freezer. The peas had to go.'], [200000, 'The money is in the bathtub. You shower at the gym.'], [600000, 'You rented a flat for the money. It has a better view than yours.'], [1500000, 'You have stopped counting it. You weigh it.']];
const words = { toy: i => [i.toy.name, i.toy.bio + ' You sound richer: callers start with more trust.'], hire: i => [`Hire ${i.crew.name}`, i.crew.bio + ' Brings in more buyers every deal, and more heat.'], shredder: () => ['Buy a shredder', 'Everything you do from now on draws a third less heat.'], lawyer: i => ['Call the lawyer', i.off && R.S.lawyered === R.S.deal ? 'He has gone home for the night.' : 'He plays golf with someone. Heat drops by 22.'], offshore: () => ['Send half to the islands', 'They keep a quarter. The court can never touch the rest.'], refund: i => [`Pay back ${MARKS[i.victim.id].name}`, `${wanted(MARKS[i.victim.id])} Their name comes off the list.`] };
// Put your things where they belong: the cash, the toys, the shredder, the names.
export function dress() {
  const r = world.room, s = R.S; if (!r?.cash) return; const n = !s ? 26 : s.cash < 15000 ? 0 : Math.min(130, Math.round(Math.sqrt(s.cash / 90))); r.cash.forEach((c, i) => { c.visible = i < n; }); r.shredder.visible = !!s?.shredder; Object.entries(r.toys).forEach(([k, t]) => { t.visible = !!s?.toys?.includes(k); });
  r.staff.forEach((d, i) => { d.visible = (s?.crew.length || 0) > i; }); staff(s?.crew.length || 0);
  r.board.write(s?.victims.length ? s.victims.slice(-7).map(v => (v.paid ? 'paid  ' : '') + MARKS[v.id].name).join('\n') : 'nobody yet');
}
export function evening() {
  if (G.calling(R.S)) return visit(evening);
  if (!world.ok) return ledger(); duck(0); go('office', [2.6, 2.3], .55); dress(); const items = G.shop(R.S), end = G.last(R.S), stash = STASH.filter(x => R.S.cash >= x[0]).pop();
  walk('desk', stash[1], '<button class="skip" id="skip">Show it all as a list</button>'); on('#skip', ledger);
  const where = { lawyer: [.35, .9, -1.85], shredder: [-2.4, .8, 3], offshore: [3.7, .6, -2.4], refund: [-4.4, 1.2, .3], hire: [-3.9, 1.2, -2.4], toy: [4.2, 1.7, .4] };
  stations([...items.map(i => ({ name: words[i.id](i)[0], at: where[i.id], reach: 2.7, fn: () => offer(i) })), { name: end ? 'Answer the door' : 'Leave for the night', at: [3, 1.2, 3.4], reach: 2.2, fn: door }]);
  function door() { if (end) return hearing(); const c = card('Leave for the night?', 'There is always another deal. There is also a woman with a folder.', 'One more deal', 'Stop now and face it'); c.yes(onward); c.no(hearing); }
  function offer(i) { const [a, b] = words[i.id](i), can = !i.off && i.cost <= R.S.cash && i.cost > 0, c = card(a, b, can ? `Pay ${short(i.cost)}` : `Needs ${short(i.cost)}`, 'Leave it'); if (!can) $('#yes').disabled = true; c.yes(() => { G.buy(R.S, i.id); i.id === 'refund' ? sfx.hit() : sfx.sold(); save(); evening(); }); c.no(() => $('.ask').remove()); }
}
function card(t, b, yes, no) { $('.ask')?.remove(); document.body.querySelector('#app').insertAdjacentHTML('beforeend', `<div class="ask" role="dialog" aria-label="${t}"><h2>${t}</h2><p>${b}</p><div class="row two"><button id="no">${no}</button><button id="yes" class="big">${yes}</button></div></div>`); $('#yes').focus(); return { yes: f => on('#yes', f), no: f => on('#no', f) }; }
const onward = () => { G.nextDeal(R.S); save(); dealCard(); };
export function ledger() {
  duck(0); const lines = words;
  const stash = STASH.filter(x => R.S.cash >= x[0]).pop(), n = Math.min(60, Math.round(Math.sqrt(R.S.cash / 400))), end = G.last(R.S);
  screen('evening', `${skyline()}${hud()}<div class="home"><div class="pile" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--i:${i};--x:${(i * 37) % 100};--y:${Math.floor(i / 9)};--r:${(i * 53) % 13 - 6}deg"></i>`).join('')}</div>
<h2 tabindex="-1">${R.S.deal < 4 ? 'After hours' : 'The last night'}</h2><p class="lead">${stash[1]}</p>
<div class="shop">${G.shop(R.S).map(i => { const [a, b] = lines[i.id](i); return `<button data-id="${i.id}" ${i.off || i.cost > R.S.cash || i.cost < 1 ? 'disabled' : ''}>${i.crew ? face(i.crew.look, { phone: false, mood: 1 }) : i.victim ? face(MARKS[i.victim.id].look, { phone: false }) : ''}<span><b>${a}</b><small>${b}</small></span><em>${short(i.cost)}</em></button>`; }).join('')}</div>
<p class="ledger">${R.S.offshore ? `Offshore ${money(R.S.offshore)}. ` : ''}${R.S.victims.filter(v => !v.paid).length} people on your list.</p>
<div class="row two">${end ? '' : '<button id="quit">Stop now and face it</button>'}<button id="next" class="big">${end ? 'Answer the door' : 'One more deal'}</button></div></div>`);
  bindHud(); const go = () => { if (end) return hearing(); G.nextDeal(R.S); save(); dealCard(); }; R.keys = { enter: go }; on('#next', go); on('#quit', hearing);
  app.querySelectorAll('.shop button').forEach(b => b.onclick = () => { if (G.buy(R.S, b.dataset.id)) { b.dataset.id === 'refund' ? sfx.hit() : sfx.sold(); save(); const y = scrollY; ledger(); scrollTo(0, y); } });
}

export async function raid() { R.S.phase = 'hearing'; save(); sfx.siren(); duck(1); const my = screen('raid', `${skyline()}<div class="lights" aria-hidden="true"></div><h2 tabindex="-1">Hands off<br>the phones</h2>`); shake(); speak('Raided.'); await wait(2600); if (my === R.epoch) hearing(); }

// ---- The hearing: they come in one at a time.
export async function hearing() {
  R.S.phase = 'hearing'; save(); duck(1); setTension(0); if (world.ok) { go('court', [0, .6]); sit([0, 1.62, .55], [.2, 1.35, -3], .08); bench(); } const list = [...R.S.victims].sort((a, b) => a.lost - b.lost); let i = -1, busy = false;
  screen('court', `<div class="bench">${face(inspector, { phone: false })}<p><b>Maud Pell</b> reads the names.</p></div><div class="stand" id="stand" aria-live="polite"></div><div class="gallery" id="gal" aria-hidden="true"></div><div class="row"><button id="next" class="big">Call the first name</button></div>`);
  $('#stand').innerHTML = `<h2 tabindex="-1">The hearing</h2><p class="quote">${list.length ? `${list.length} ${list.length === 1 ? 'person is' : 'people are'} here who know your voice.` : 'Nobody came. You never took a cent over the phone.'}</p>`;
  const call = async () => {
    if (busy) return; i++; if (i >= list.length) return plea(); busy = true; const v = list[i], m = MARKS[v.id]; sfx.pickup(); if (world.ok) witness(m.body);
    $('#stand').innerHTML = `<div class="who in">${face(m.look, { phone: false, mood: v.paid ? 1 : 0 })}</div><h2>${m.name}</h2><p class="loss">${v.paid ? 'Paid back in full' : 'Lost ' + money(v.lost)}</p><p class="quote">${v.paid ? PAID[v.id % PAID.length] : v.twice ? VOICES[m.name].again : m.court + (v.ignored ? ' I did phone you.' : '')}</p>`;
    $('#gal').insertAdjacentHTML('beforeend', `<div>${face(m.look, { phone: false })}</div>`); $('#next').textContent = i === list.length - 1 ? 'Stand up' : 'Next name'; await wait(350); busy = false;
  };
  if (!list.length) $('#next').textContent = 'Stand up'; R.keys = { enter: call }; on('#next', call);
}
export function plea() {
  if (world.ok) witness(null);
  const T = { fight: ['Fight it', 'You did nothing wrong. A coin toss, weighted by your heat.'], sorry: ['Say sorry', 'Worth more for everyone you paid back.'], talk: ['Give up your crew', R.S.crew.length ? 'Half the time. They trusted you too.' : 'You worked alone. There is not much to give.'] };
  screen('court', `<div class="bench">${face(inspector, { phone: false })}<p>${R.S.others ? `And ${R.S.others.toLocaleString('en-CA')} more your crew phoned, who lost ${money(R.S.othersLost)}.` : 'That is everyone.'}</p></div><div class="plea"><h2 tabindex="-1">How do you plead?</h2><div class="shop">${G.PLEAS.map(p => `<button data-p="${p}"><span><b>${T[p][0]}</b><small>${T[p][1]}</small></span></button>`).join('')}</div></div>`);
  app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => finale(G.verdict(R.S, b.dataset.p)));
}
export function finale(v) {
  sfx.gavel(); const best = store.get('best') || 0, rec = v.kept > best; if (rec) store.set('best', v.kept); store.set('run', null); setTension(.1); duck(0);
  screen('end', `${skyline()}<article class="cert"><div class="bagart">${bag}</div><p class="kick">${v.raided ? 'Raided' : 'Verdict'}, December 1989</p><h2 tabindex="-1">${v.title[0]}</h2><p class="blurb">${v.title[1]}</p>${R.S.cert ? '<p class="held">You are still holding Maud Pell\'s certificate. One thousand shares of a hole.</p>' : ''}
<dl><div><dt>You kept</dt><dd>${money(v.kept)}${rec && v.kept ? ' <em>Best yet</em>' : ''}</dd></div><div><dt>Sentence</dt><dd>${v.years ? v.years + (v.years === 1 ? ' year' : ' years') : 'None'}</dd></div><div><dt>They lost</dt><dd>${money(v.lost + R.S.othersLost)}</dd></div><div><dt>People you let go</dt><dd>${R.S.spared}</dd></div></dl>
<div class="row two"><button id="copy">Copy result</button><button id="again" class="big">New phone, new name</button></div></article>`, { enter: title });
  if (v.kept > 1e5) bills(60); on('#again', title);
  on('#copy', async b => { try { await navigator.clipboard.writeText(`Bagholder: ${v.title[0]}. Kept ${money(v.kept)}, ${v.years || 'no'} years.`); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; } });
}
