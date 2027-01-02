import { tipOn, topics } from './tips.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => Object.assign(document.createElement(tag), text == null ? {} : { textContent: text }, cls ? { className: cls } : {});
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const tips = await (await fetch('tips.json')).json();

let tried = [];
try { tried = JSON.parse(localStorage.getItem('tried')) ?? []; } catch {}
if (!Array.isArray(tried)) tried = [];

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `icons.svg#${name}`);
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}
const words = tip => [el('p', tip.line), ...(tip.say ? [el('p', `\u201c${tip.say}\u201d`, 'say')] : [])];

let ahead = 0;
const now = () => { const d = new Date(); d.setDate(d.getDate() + ahead); return d; };

function page() {
  const date = now(), tip = tipOn(tips, date), has = tried.includes(tip.id);
  $('day').textContent = date.toLocaleDateString('en', { month: 'long', day: 'numeric' });
  $('tip').replaceChildren(icon(tip.icon), el('h2', tip.title), ...words(tip));
  $('page').classList.toggle('has', has);
  $('try').setAttribute('aria-pressed', has);
  $('back').disabled = ahead === 0;
}

$('tear').onclick = () => {
  if (!calm.matches) {
    const torn = $('page').cloneNode(true);
    torn.removeAttribute('id');
    for (const n of torn.querySelectorAll('[id]')) n.removeAttribute('id');
    torn.classList.add('torn');
    torn.setAttribute('aria-hidden', 'true');
    torn.onanimationend = () => torn.remove();
    $('page').after(torn);
  }
  ahead++;
  page();
};
$('back').onclick = () => { ahead = 0; page(); };
$('try').onclick = () => {
  const { id } = tipOn(tips, now());
  tried = tried.includes(id) ? tried.filter(t => t !== id) : [...tried, id];
  try { localStorage.setItem('tried', JSON.stringify(tried)); } catch {}
  page();
  piles();
};

// Every tip, by topic.
function list(topic) {
  for (const b of $('topics').children) b.setAttribute('aria-pressed', b.dataset.topic === topic);
  $('list').replaceChildren(...tips.filter(t => t.topic === topic).map(t => {
    const d = el('details'), s = el('summary'), box = el('div');
    s.append(icon(t.icon), el('span', t.title));
    box.append(...words(t));
    d.append(s, box);
    return d;
  }));
}
for (const [id, [name, picture]] of Object.entries(topics)) {
  const b = el('button');
  b.type = 'button';
  b.dataset.topic = id;
  b.append(icon(picture), el('span', name));
  b.onclick = () => list(id);
  $('topics').append(b);
}

// The footer: a coin for every tip tried. The ghosts are the ones still to earn.
function piles() {
  $('piles').replaceChildren(...Array.from({ length: 8 }, (_, p) => {
    const pile = el('span');
    for (let i = p; i < tips.length; i += 8) pile.append(el('i', null, i < tried.length ? 'on' : ''));
    return pile;
  }));
  $('count').textContent = `${tried.length} of ${tips.length}`;
}

page();
list('flip');
piles();
