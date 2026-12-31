// The rules, no DOM. State is plain JSON so it can be saved between evenings.
import { MARKS, AGENTS, DEALS, CREW, TOYS, TELLS, AGENT_TELLS, MOVES, HITS, MISSES, LIES } from './cast.js';
import { VOICES } from './voices.js';
export const MOODS = ['greed', 'fear', 'pride', 'warmth'];
export const CALLS = 3, STAKE = [.1, .25, .45, .7, 1];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function rnd(s) { // mulberry32, state lives in s.rng
  s.rng = (s.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];

export function newGame(seed) {
  const s = { v: 1, rng: seed | 0, deal: 0, callNo: 0, cash: 2000, offshore: 0, heat: 0, crew: [], victims: [], others: 0, othersLost: 0, spared: 0, stings: 0, shredder: 0, raised: 0, queue: [], phase: 'calls', soldAll: 0, bags: 0, earned: 0 };
  dealQueue(s);
  return s;
}
export function dealQueue(s) {
  const tier = [0, 0, 1, 1, 2][s.deal], used = s.used || (s.used = []);
  const pool = MARKS.map((_, i) => i).filter(i => Math.floor(i / 6) === tier && !used.includes(i));
  s.queue = [];
  while (s.queue.length < CALLS) { const i = pool.splice(Math.floor(rnd(s) * pool.length), 1)[0]; used.push(i); s.queue.push(i); }
  if (s.deal > 0 && rnd(s) < .6) s.queue[Math.floor(rnd(s) * CALLS)] = -1 - (s.deal % AGENTS.length);
  s.callNo = 0; s.raised = 0;
}
export const addHeat = (s, n) => { s.heat = clamp(s.heat + (n > 0 && s.shredder ? n * .7 : n), 0, 100); return s.heat >= 100; };

export function startCall(s) {
  const id = s.queue[s.callNo], agent = id < 0, mark = agent ? AGENTS[-1 - id] : MARKS[id];
  const c = { id, agent, mark, mood: mark.want, beats: 0, trust: .2 + .07 * (s.toys || []).length, nerve: s.deal === 3 ? 2 : 3, rate: s.deal === 3 ? 1.5 : 1, done: null, last: null, lies: 0, seen: [] };
  c.offer = offer(s); c.line = tell(s, c);
  return c;
}
function tell(s, c) {
  // An agent slips on the first line half the time, and always from the second on.
  const src = c.agent && (c.beats > 0 || rnd(s) < .5) ? AGENT_TELLS : TELLS;
  const own = !c.agent && VOICES[c.mark.name][c.mood].filter(l => !c.seen.includes(l)); // their own words first
  if (own?.length) { const l = pick(s, own); c.seen.push(l); return l; }
  const fresh = src[c.mood].filter(l => !c.seen.includes(l)), l = pick(s, fresh.length ? fresh : src[c.mood]);
  c.seen.push(l); return l;
}
const offer = s => Object.fromEntries(MOODS.map(k => [k, pick(s, MOVES[k].lines)]));
export const ask = c => Math.round(c.mark.savings * Math.min(1, STAKE[c.beats] * c.rate) / 100) * 100;

function next(s, c, hit) {
  c.mood = pick(s, MOODS.filter(k => k !== c.mood)); c.offer = offer(s);
  const mine = !c.agent && VOICES[c.mark.name][hit ? 'hit' : 'miss'];
  c.reply = mine && !c.seen.includes(mine) ? mine : pick(s, hit ? HITS : MISSES); c.seen.push(c.reply); c.line = tell(s, c);
}
export function say(s, c, move) { // move: a mood, 'lie', or 'silence'
  if (c.done) return c;
  const hit = move === 'lie' || move === c.mood;
  c.last = { move, hit, mood: c.mood };
  if (move === 'lie') { c.lies++; addHeat(s, 3 + c.lies * 2); c.said = pick(s, LIES); } else c.said = move === 'silence' ? '' : c.offer[move];
  if (hit) { c.beats = Math.min(4, c.beats + 1); c.trust = clamp(c.trust + .2, 0, 1); }
  else { c.nerve--; c.trust = clamp(c.trust - .08, .05, 1); }
  if (c.nerve <= 0) return finish(s, c, 'lost');
  next(s, c, hit); return c;
}
export const zone = c => .12 + c.trust * .3; // width of the green, of a 0..1 dial
export function close(s, c, off) { // off = distance from the middle of the green
  if (c.done) return c;
  const half = zone(c) / 2;
  if (off > half) { c.nerve--; c.trust = clamp(c.trust - .1, .05, 1); c.last = { move: 'close', hit: false }; if (c.nerve <= 0) return finish(s, c, 'lost'); next(s, c, false); return c; }
  c.perfect = off < half * .3; c.amount = ask(c);
  return finish(s, c, 'sold');
}
export function hangUp(s, c) { return c.done ? c : finish(s, c, 'spared'); }
function finish(s, c, how) {
  c.done = how; s.callNo++;
  if (how === 'sold' && c.agent) { s.stings++; c.done = 'sting'; addHeat(s, 24); }
  else if (how === 'sold') {
    s.raised += c.amount * (c.perfect ? 1.25 : 1); addHeat(s, 2 + c.beats);
    s.victims.push({ id: c.id, lost: c.amount, all: c.beats === 4, paid: false });
  } else if (how === 'spared') { if (c.agent) addHeat(s, -6); else { s.spared++; addHeat(s, -3); } }
  return c;
}

// ---- The ones you already sold. After the first deal, one of them phones you between calls.
export function ringing(s) {
  if (s.callNo !== 1 || !s.deal || s.rang === s.deal) return null;
  const owed = s.victims.filter(v => !v.paid), quiet = owed.filter(v => !v.rang), l = quiet.length ? quiet : owed;
  return l.length ? l[(s.deal * 7 + s.victims.length) % l.length] : null;
}
export const moreFrom = v => Math.max(0, Math.round((MARKS[v.id].savings - v.lost) * .6 / 100) * 100);
export function answer(s, v, how) { // pay, calm, more, or ring for letting it
  if (s.rang === s.deal || (how === 'pay' && s.cash < v.lost) || (how === 'more' && !moreFrom(v))) return false;
  if (how === 'pay') { s.cash -= v.lost; v.paid = true; addHeat(s, -7); }
  if (how === 'calm') addHeat(s, v.rang ? 8 : 1);
  if (how === 'more') { const n = moreFrom(v); v.lost += n; v.twice = true; s.raised += n; addHeat(s, 6); }
  if (how === 'ring') { v.ignored = true; addHeat(s, 6); }
  s.rang = s.deal; v.rang = (v.rang || 0) + 1; return true;
}
// Maud Pell comes once an evening. What you say to her counts.
export const calling = s => s.maud !== s.deal;
export function met(s, o) { s.maud = s.deal; addHeat(s, o.heat); if (o.gave) { s.crew = s.crew.filter(c => c !== o.gave); (s.gave ||= []).push(o.gave); } if (o.cert) s.cert = 1; }

// ---- The floor: forty seconds of tape. You own the shares. Get out before it turns.
export const FLOOR = 40, SHARES = 100000;
export function startFloor(s) {
  const crew = CREW.filter(c => s.crew.includes(c.id)), pull = crew.reduce((a, c) => a + c.pull, 0);
  const tier = [6000, 7000, 26000, 28000, 100000][s.deal];
  const crewTake = Math.round(pull * (tier + s.raised * .5));
  s.others += Math.round(crewTake / 900); s.othersLost += crewTake;
  crew.forEach(c => addHeat(s, c.heat));
  const total = s.raised + crewTake + tier * .15, base = total * .6 / SHARES;
  return { t: 0, p: base, base, hi: base, shares: SHARES, take: 0, hype: clamp(.35 + s.raised / tier * .12 + pull * .06, .35, .95), rumours: 3, kind: DEALS[s.deal].tick, dives: 0, crash: 0, warn: 0, dumped: 0, total, over: false, hist: [base] };
}
export function stepFloor(s, f, dt, selling) {
  if (f.over) return f;
  f.t += dt;
  const x = f.p / f.base;
  if (!f.crash && !f.warn && f.t > 7) { // the hotter it runs, the sooner it breaks
    if (rnd(s) < dt * (.012 + .011 * (x - 1) + .0016 * (f.t - 7))) f.warn = f.kind === 'MOON' ? .8 : 1.6;
  } else if (f.warn > 0) { f.warn -= dt; if (f.warn <= 0) { f.crash = 1; f.warn = 0; f.under = 0; } }
  // The submarine surfaces, the first time.
  if (f.crash && f.kind === 'SUBM' && !f.dives && (f.under += dt) > 2.6) { f.crash = 0; f.dives = 1; f.hype = clamp(f.hype + .45, 0, 1.2); }
  const drift = f.crash ? -.42 : f.warn ? 0 : (.02 + .15 * f.hype) * (f.kind === 'MOON' ? 1.45 : 1) + (f.dives && f.t < FLOOR ? .03 : 0);
  f.hype = Math.max(.1, f.hype - dt * .012);
  f.p *= Math.exp(drift * dt + (rnd(s) - .5) * (f.kind === 'FIZZ' ? .85 : .34) * Math.sqrt(dt));
  if (selling && f.shares > 0) {
    const n = Math.min(f.shares, SHARES * .16 * dt); f.shares -= n; f.take += n * f.p; f.dumped += n; f.p *= Math.exp(-.07 * dt);
  }
  f.hi = Math.max(f.hi, f.p);
  if (f.t >= FLOOR || f.shares <= 0) f.over = true;
  return f;
}
export function rumour(s, f) { if (f.rumours < 1 || f.over || f.crash) return false; f.rumours--; f.hype = clamp(f.hype + .3, 0, 1.2); f.p *= 1.06; addHeat(s, 4); return true; }
export function settleFloor(s, f) {
  const take = Math.round(f.take); s.cash += take; s.earned += take;
  f.bag = f.shares / SHARES; if (f.bag > .25) s.bags++; else if (f.bag === 0) s.soldAll++;
  addHeat(s, 3 + Math.min(6, f.hi / f.base)); s.phase = 'evening'; return take;
}

// ---- The evening: spend it, hide it, or give it back.
export const lawyerCost = s => Math.max(3000, Math.round(s.cash * .15 / 500) * 500);
export function shop(s) {
  const hire = CREW.find(c => !s.crew.includes(c.id) && !s.gave?.includes(c.id)), v = refundable(s), out = [];
  if (hire) out.push({ id: 'hire', cost: hire.cost, crew: hire });
  if (!s.shredder) out.push({ id: 'shredder', cost: 9000 });
  out.push({ id: 'lawyer', cost: lawyerCost(s), off: s.heat < 1 || s.lawyered === s.deal });
  out.push({ id: 'offshore', cost: Math.floor(s.cash / 2), off: s.cash < 2000 });
  const toy = TOYS.find(t => !(s.toys || []).includes(t.id));
  if (toy && s.cash >= 60000) out.push({ id: 'toy', cost: Math.round(s.cash * .12 / 100) * 100, toy });
  if (v) out.push({ id: 'refund', cost: v.lost, victim: v });
  return out;
}
const refundable = s => s.victims.filter(v => !v.paid).sort((a, b) => b.all - a.all || a.lost - b.lost)[0];
export function buy(s, id) {
  const it = shop(s).find(i => i.id === id); if (!it || it.off || it.cost > s.cash || it.cost < 1) return false;
  s.cash -= it.cost;
  if (id === 'hire') s.crew.push(it.crew.id);
  if (id === 'toy') { (s.toys ||= []).push(it.toy.id); addHeat(s, 2); }
  if (id === 'shredder') s.shredder = 1;
  if (id === 'lawyer') { s.lawyered = s.deal; addHeat(s, -22); }
  if (id === 'offshore') { s.offshore += Math.round(it.cost * .75); addHeat(s, 2); }
  if (id === 'refund') { it.victim.paid = true; addHeat(s, -7); }
  return true;
}
export const last = s => s.deal >= DEALS.length - 1;
export function nextDeal(s) { s.deal++; addHeat(s, -5); dealQueue(s); s.phase = 'calls'; }

// ---- The hearing. plea: fight, sorry, or talk. Raided means you never got to choose the day.
export const PLEAS = ['fight', 'sorry', 'talk'];
export function verdict(s, plea) {
  const raided = s.heat >= 100, unpaid = s.victims.filter(v => !v.paid), lost = unpaid.reduce((a, v) => a + v.lost, 0);
  const paid = s.victims.length ? 1 - unpaid.length / s.victims.length : 1;
  let years = s.heat / 11 + s.stings * 1.5 + unpaid.filter(v => v.all).length * .7 + (raided ? 3 : 0);
  let seize = clamp(.25 + s.heat / 130, 0, .95);
  if (plea === 'fight') { const win = rnd(s) > s.heat / 100 + s.stings * .12; years *= win ? .3 : 1.35; seize = win ? seize * .4 : Math.min(1, seize * 1.2); }
  if (plea === 'sorry') { years *= .9 - .55 * paid; seize = Math.min(1, seize + .1); }
  if (plea === 'talk') { years *= s.crew.length ? .5 : .85; }
  years = s.victims.length || s.crew.length ? Math.round(years * 2) / 2 : 0;
  const kept = Math.round(s.offshore + s.cash * (1 - (years ? seize : 0)));
  return { years, kept, lost, paid, raided, plea, title: title(s, years, kept, paid) };
}
function title(s, years, kept, paid) {
  if (!s.victims.length && !s.crew.length) return ['Wrong Number', 'You called fifteen strangers and robbed none of them. Get a real job. You\'d be good at it.'];
  if (paid === 1) return ['The One Who Paid It Back', 'The street still tells it as a ghost story.'];
  if (s.bags >= 3) return ['The Bagholder', 'You sold it so well you bought it yourself.'];
  if (years >= 10) return ['Guest of the Crown', 'Three meals, one phone call. You know what to do with a phone.'];
  if (kept >= 1e6) return ['King of Howe Street', 'Nobody will sit beside you at lunch. It is a very good lunch.'];
  if (years <= 1) return ['Teflon', 'Nothing stuck. The commission framed your photo so they\'d remember.'];
  if (kept < 10000) return ['Small Change', 'All that talking, and bus fare home.'];
  return ['Howe Street Regular', 'Somebody else has your desk now. Same phone.'];
}
