const $ = id => document.getElementById(id);
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const pid = read('homeqi.properties')?.current ?? 'p1';
const params = new URLSearchParams(location.search);
let view = null, walking = false, picked = -1;
let house = cleanHouse(read('homeqi.house')?.[pid] ?? SAMPLE_HOUSE), mine = !!read('homeqi.house')?.[pid];
if (params.has('sample')) { house = cleanHouse(SAMPLE_HOUSE); mine = false; }

function save() {
  mine = true;
  try { localStorage.setItem('homeqi.house', JSON.stringify({ ...read('homeqi.house'), [pid]:house })); } catch {}
}

// a link can carry a house after the #, which never reaches the server
function fromHash() {
  if (location.hash.length < 2) return;
  try {
    const linked = cleanHouse(JSON.parse(decodeURIComponent(location.hash.slice(1))));
    if (linked.rooms.length && (!mine || confirm('Replace your saved house with the one in this link?'))) { house = linked; save(); }
  } catch {}
  history.replaceState(null, '', location.pathname + location.search);
}

const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
function draw() {
  const n = houseScore(house), found = houseNotes(house);
  $('score').textContent = n === null ? '' : `House score: ${n} out of 100`;
  $('lead').textContent = mine ? 'Saved on this device.' : 'This is a sample. Scan your own rooms to replace it. Saved on this device.';
  $('notes').innerHTML = found.length ? found.map(f => `<li class="bad"><b>${esc(f.text)}</b><span>${f.why}</span></li>`).join('') : '<li class="good"><b>Nothing wrong with how the rooms fit together.</b></li>';
  $('rooms').innerHTML = house.rooms.map((a, i) => {
    const k = score(a.items, notes(a.w, a.d, a.items));
    return `<div class="room${i === picked ? ' on' : ''}"><button data-room="${i}" aria-pressed="${i === picked}"><b>${esc(a.name)}</b><span>${a.f ? 'Upstairs' : 'Main'}${k === null ? '' : `, ${k} out of 100`}</span></button><a href="room.html?room=${i}">Edit</a></div>`;
  }).join('');
  $('next').innerHTML = house.rooms.map((a, i) => `<option value="${i}">${esc(a.name)}</option>`).join('');
  $('next').value = Math.max(0, picked);
  view?.update(house);
}

$('rooms').onclick = e => {
  const b = e.target.closest('[data-room]');
  if (!b) return;
  const i = +b.dataset.room;
  picked = picked === i ? -1 : i;
  endTour();
  walk(false);
  view?.focus(picked);
  draw();
};
for (const b of document.querySelectorAll('[data-floor]')) b.onclick = () => {
  for (const o of document.querySelectorAll('[data-floor]')) o.setAttribute('aria-pressed', o === b);
  picked = -1;
  endTour();
  walk(false);
  view?.show(b.dataset.floor === 'all' ? 'all' : +b.dataset.floor);
  draw();
};
function endTour() {
  if ($('tour').textContent === 'Take the tour') return;
  $('tour').textContent = 'Take the tour';
  view.stop();
}
$('tour').onclick = () => {
  if ($('tour').textContent !== 'Take the tour') return endTour();
  if (!view) return;
  walk(false);
  $('tour').textContent = 'Stop the tour';
  $('view3d').scrollIntoView({ block:'nearest' });
  view.play(name => { $('hint').textContent = name ?? ''; }, () => { $('tour').textContent = 'Take the tour'; });
};
function walk(on) {
  walking = on && !!view;
  $('walk').textContent = walking ? 'See it from above' : 'Walk inside';
  $('pad').hidden = !walking;
  $('hint').textContent = walking ? 'Drag to look. Tap the floor or use WASD to walk. The stairs work.' : 'Drag to turn the house. Scroll or pinch to zoom.';
  view?.walk(walking);
}
$('walk').onclick = () => { endTour(); walk(!walking); };
$('pad').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.turn) return view.turn(+b.dataset.turn);
  document.querySelector('#view3d canvas').dispatchEvent(new KeyboardEvent('keydown', { key:+b.dataset.go > 0 ? 'w' : 's' }));
};
$('shot').onclick = () => { if (!view) return; const a = document.createElement('a'); a.href = view.picture(); a.download = 'house.png'; a.click(); };

$('add').onclick = () => {
  const by = house.rooms[+$('next').value], side = $('side').value, name = prompt('What is the room called?', 'New room');
  if (!name || !by) return;
  const w = 12, d = 12, at = { up:[by.x, by.y], 0:[by.x, by.y - d], 1:[by.x + by.w, by.y], 2:[by.x, by.y + by.d], 3:[by.x - w, by.y] }[side];
  // the way in is on the side that touches the room it joins
  const door = { up:[w / 2, d], 0:[w / 2, d], 1:[0, d / 2], 2:[w / 2, 0], 3:[w, d / 2] }[side];
  house = cleanHouse({ rooms:[...house.rooms, { name, x:at[0], y:at[1], w, d, f:by.f + (side === 'up' ? 1 : 0), items:[{ t:'door', x:door[0], y:door[1] }] }] });
  save();
  location.href = `room.html?room=${house.rooms.length - 1}`;
};
$('reset').onclick = () => {
  if (!confirm('Delete your saved house and go back to the sample?')) return;
  const all = read('homeqi.house') ?? {};
  delete all[pid];
  localStorage.setItem('homeqi.house', JSON.stringify(all));
  location.href = location.pathname;
};
addEventListener('hashchange', () => { fromHash(); draw(); });

fromHash();
// embedded on the landing page: just the house, turning
if (params.has('embed')) document.documentElement.classList.add('embed');
draw();

import('./house3d.js').then(m => m.start($('view3d'), v => {
  view = v;
  v.update(house);
  window.houseView = v;
  if (params.has('embed') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let t = -.45, touched = false;
    $('view3d').addEventListener('pointerdown', () => { touched = true; });
    const spin = () => { if (touched) return; if (!document.hidden) v.orbit(t += .0025); requestAnimationFrame(spin); };
    spin();
  }
})).catch(e => { $('view3d').textContent = '3D needs a newer browser. The room list and notes still work.'; console.warn(e); });
