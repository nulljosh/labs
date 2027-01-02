import { forecast, apply, moves, span, target } from './plan.js';

const $ = id => document.getElementById(id);
const money = n => '$' + Math.round(n).toLocaleString('en');
const short = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 });
const fields = ['income', 'spending', 'savings', 'debt'];
const form = $('numbers');

let plan = { income: 4800, spending: 3600, savings: 15000, debt: 4000, debtRate: 20, growth: 5 }, mine = false;
const on = new Set();
try {
  const saved = JSON.parse(localStorage.getItem('rich'));
  if (saved && fields.every(f => Number.isFinite(saved[f]) && saved[f] >= 0)) { plan = { ...plan, ...Object.fromEntries(fields.map(f => [f, saved[f]])) }; mine = true; }
} catch {}

const when = months => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + months); return d; };

function row(move, list) {
  const others = list.filter(m => on.has(m.id) && m.id !== move.id).reduce(apply, plan);
  const a = forecast(others).months, b = forecast(apply(others, move)).months, gain = a - b;
  const li = document.createElement('li'), button = document.createElement('button');
  button.type = 'button';
  button.dataset.id = move.id;
  button.setAttribute('aria-pressed', on.has(move.id));
  const detail = move.kind === 'debt' ? `Clears ${money(Math.min(plan.savings, plan.debt))} today` : `${move.kind === 'earn' ? 'Earn' : 'Save'} ${money(move.amount)} a month`;
  const sooner = b === null ? '' : a === null ? 'Gets you a date' : gain < 0 ? '' : gain === 0 ? 'Under a month' : gain < 12 ? `${gain} mo sooner` : `${+(gain / 12).toFixed(1)} yr sooner`;
  button.append(document.createElement('i'), move.title, Object.assign(document.createElement('small'), { textContent: detail }), Object.assign(document.createElement('em'), { textContent: sooner }));
  button.onclick = () => { on.has(move.id) ? on.delete(move.id) : on.add(move.id); draw(); $('moves').querySelector(`[data-id=${move.id}]`).focus(); };
  li.append(button);
  return li;
}

function chart(before, after, goal) {
  const box = $('chart'), w = box.clientWidth, h = box.clientHeight, left = 52, right = 24, top = 32, bottom = 28;
  const cut = f => f.months === null ? f.worth.slice(0, 481) : f.worth;   // a path with no end stops at 40 years
  const a = cut(after), b = before ? cut(before) : [], n = Math.max(a.length, b.length, 13) - 1;
  const low = Math.min(0, ...a, ...b), high = Math.max(goal, ...a, ...b, 1) * 1.02;
  const x = m => left + m / n * (w - left - right), y = v => h - bottom - (v - low) / (high - low) * (h - top - bottom);
  const line = s => { const step = Math.max(1, Math.floor(s.length / 120)); return s.map((v, m) => [v, m]).filter(([, m]) => m % step === 0 || m === s.length - 1).map(([v, m], i) => `${i ? 'L' : 'M'}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join(''); };
  const years = n / 12, gap = [1, 2, 5, 10, 20, 50].find(g => years / g <= w / 110) ?? 50, first = new Date().getFullYear();
  let ticks = '';
  for (let t = gap; t <= years; t += gap) ticks += `<text x="${x(t * 12)}" y="${h - 4}" text-anchor="middle">${first + t}</text>`;
  const coin = after.months === null ? '' : `<image href="coin.svg" x="${x(after.months) - 18}" y="${y(goal) - 18}" width="36" height="36"/>`;
  box.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="Chart of your money growing to ${money(goal)}">
    <line class="grid" x1="${left}" x2="${w - right}" y1="${y(0)}" y2="${y(0)}"/><line class="goal" x1="${left}" x2="${w - right}" y1="${y(goal)}" y2="${y(goal)}"/>
    <text x="${left}" y="${y(goal) - 12}">Rich: ${money(goal)}</text><text x="${left - 8}" y="${y(0) + 4}" text-anchor="end">$0</text><text x="${left - 8}" y="${y(goal / 2) + 4}" text-anchor="end">${short(goal / 2)}</text>${ticks}
    <path class="was" d="${line(b)}"/><path class="now" d="${line(a)}"/>${coin}</svg>`;
}

function draw() {
  const list = moves(plan), tried = list.filter(m => on.has(m.id));
  const now = tried.reduce(apply, plan), before = forecast(plan), after = forecast(now), m = after.months;
  const gain = before.months - m;
  if (m === null) {
    $('kicker').textContent = '';
    $('date').textContent = 'No date yet';
    $('sub').textContent = !plan.income || !plan.spending ? 'Put in what you make and what you spend.' : now.income <= now.spending ? 'You spend everything you make. Free up a little each month.' : "It's more than 100 years away. Try a few changes below.";
  } else if (m === 0) {
    $('kicker').textContent = '';
    $('date').textContent = "You're rich";
    $('sub').textContent = 'You already have what you need.';
  } else {
    $('kicker').textContent = "You'll be rich in";
    $('date').textContent = when(m).toLocaleDateString('en', { month: 'long', year: 'numeric' });
    $('sub').textContent = `${span(m)} from now`;
    if (tried.length) $('sub').append(Object.assign(document.createElement('b'), { textContent: before.months === null ? "Now there's a date" : gain ? `${span(gain)} sooner` : 'under a month sooner' }));
  }
  // Biggest help first, judged on its own so rows don't jump when one is switched on.
  const order = list.map(v => [v, forecast(apply(plan, v)).months ?? Infinity]).sort((p, q) => p[1] - q[1]).map(([v]) => v);
  $('moves').replaceChildren(...order.map(v => row(v, list)));
  chart(tried.length ? before : null, after, target(now));
  $('pin').textContent = $('date').textContent;
  $('example').hidden = mine;
}

for (const f of fields) {
  const input = form.elements[f];
  input.value = money(plan[f]);
  input.onfocus = () => input.select();
  input.oninput = () => {
    plan[f] = +input.value.replace(/\D/g, '').slice(0, 10);
    input.value = plan[f] ? money(plan[f]) : '';
    mine = true;
    try { localStorage.setItem('rich', JSON.stringify(plan)); } catch {}
    draw();
  };
  input.onblur = () => { input.value = money(plan[f]); };
}
form.onsubmit = e => e.preventDefault();
new ResizeObserver(draw).observe($('chart'));
// The date has to stay in sight while the changes are being tried, so it moves up to the bar.
let band = true, cal = true;
const pin = () => $('pin').classList.toggle('on', cal && !band);
new IntersectionObserver(([e]) => { band = e.isIntersecting; pin(); }, { rootMargin: '-120px 0px 0px' }).observe($('out'));
new IntersectionObserver(([e]) => { cal = e.isIntersecting; pin(); }).observe(document.querySelector('.page'));
draw();

// The footer: every tap drops a coin on the lowest pile.
const piles = $('piles'), heights = [3, 6, 2, 8, 5, 1];
let saved = 0;
const drop = i => piles.children[i].append(document.createElement('i'));
heights.forEach((n, i) => { piles.append(document.createElement('span')); for (let k = 0; k < n; k++) drop(i); });
$('jar').onclick = () => {
  if (Math.min(...heights) >= 11) { heights.fill(0); for (const p of piles.children) p.replaceChildren(); }
  const i = heights.indexOf(Math.min(...heights));
  heights[i]++; saved++; drop(i);
  $('count').textContent = saved === 1 ? 'One coin. That counts.' : `${saved} coins saved.`;
};
