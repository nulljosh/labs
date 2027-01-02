import { PLANETS, SIGNS, longitude, ascendant, aspect, phase, sign, spread, instant } from './sky.js';
const $ = s => document.querySelector(s), cap = s => s[0].toUpperCase() + s.slice(1);
const art = s => `art/sign-${s}.webp`, photo = p => `art/${p}.webp`;

// Fixed stars, drawn once per size.
function stars() {
  const c = $('#stars'), d = Math.min(devicePixelRatio || 1, 2), w = c.width = innerWidth * d, h = c.height = innerHeight * d, x = c.getContext('2d');
  let n = 7; const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < innerWidth * innerHeight / 3600; i++) {
    x.fillStyle = `rgba(255,255,255,${.2 + next() * .6})`; x.beginPath(); x.arc(next() * w, next() * h, (.4 + next() ** 2 * 1.1) * d, 0, 7); x.fill();
  }
}
stars(); let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; stars(); } });

// Tonight's Moon: the photo, with the dark side where it really is.
const now = Date.now(), ph = phase(now), at = SIGNS[sign(longitude('moon', now))];
$('#moon-sign').src = art(at);
$('#moon-name').textContent = ph.name;
$('#moon-where').textContent = `Tonight, in ${cap(at)}. ${Math.round(ph.lit * 100)}% lit.`;
$('#moon').setAttribute('aria-label', `${ph.name}, ${Math.round(ph.lit * 100)} percent lit`);
const full = new Image(); full.src = photo('moon');
full.onload = () => {
  const c = $('#moon'), x = c.getContext('2d'), r = c.width / 2, k = Math.cos(ph.angle * Math.PI / 180), waxing = ph.angle < 180, edge = r + (waxing ? -r * 1.1 : r * 1.1);
  x.drawImage(full, 0, 0, 2 * r, 2 * r);
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(3,5,15,.2)';
  for (let soft = -6; soft <= 6; soft++) { // a soft edge in thin layers: Safari has no canvas blur
    x.beginPath(); x.moveTo(edge, 0);
    for (let i = 0; i <= 60; i++) { const y = -r + 2 * r * i / 60; x.lineTo(r + (waxing ? k : -k) * Math.sqrt(r * r - y * y) + soft * r * .008, r + y); }
    x.lineTo(edge, 2 * r); x.fill();
  }
};

$('#reel').innerHTML = SIGNS.map(s => `<div class="plate"><img src="${art(s)}" alt="" loading="lazy"><b>${cap(s)}</b></div>`).join('');
$('#planets').innerHTML = PLANETS.map(p => `<div class="${p}"><img src="${photo(p)}" alt="" loading="lazy">${cap(p)}</div>`).join('');

// Cities stand in for the app's place search: near enough for a rising sign.
const CITIES = [['Vancouver', 49.28, -123.12, 'America/Vancouver'], ['Calgary', 51.05, -114.07, 'America/Edmonton'], ['Winnipeg', 49.9, -97.14, 'America/Winnipeg'], ['Toronto', 43.65, -79.38, 'America/Toronto'], ['Montreal', 45.5, -73.57, 'America/Toronto'], ['Halifax', 44.65, -63.58, 'America/Halifax'],
  ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles'], ['Denver', 39.74, -104.99, 'America/Denver'], ['Chicago', 41.88, -87.63, 'America/Chicago'], ['New York', 40.71, -74.01, 'America/New_York'], ['Miami', 25.76, -80.19, 'America/New_York'], ['Mexico City', 19.43, -99.13, 'America/Mexico_City'], ['Bogotá', 4.71, -74.07, 'America/Bogota'], ['São Paulo', -23.55, -46.63, 'America/Sao_Paulo'], ['Buenos Aires', -34.6, -58.38, 'America/Argentina/Buenos_Aires'],
  ['London', 51.51, -.13, 'Europe/London'], ['Paris', 48.86, 2.35, 'Europe/Paris'], ['Berlin', 52.52, 13.4, 'Europe/Berlin'], ['Rome', 41.9, 12.5, 'Europe/Rome'], ['Athens', 37.98, 23.73, 'Europe/Athens'], ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'], ['Lagos', 6.52, 3.38, 'Africa/Lagos'], ['Cairo', 30.04, 31.24, 'Africa/Cairo'], ['Nairobi', -1.29, 36.82, 'Africa/Nairobi'], ['Cape Town', -33.92, 18.42, 'Africa/Johannesburg'],
  ['Dubai', 25.2, 55.27, 'Asia/Dubai'], ['Delhi', 28.61, 77.21, 'Asia/Kolkata'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'], ['Bangkok', 13.76, 100.5, 'Asia/Bangkok'], ['Singapore', 1.35, 103.82, 'Asia/Singapore'], ['Manila', 14.6, 120.98, 'Asia/Manila'], ['Hong Kong', 22.32, 114.17, 'Asia/Hong_Kong'], ['Shanghai', 31.23, 121.47, 'Asia/Shanghai'], ['Seoul', 37.57, 126.98, 'Asia/Seoul'], ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'], ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Auckland', -36.85, 174.76, 'Pacific/Auckland']];
const form = $('#birth'), home = Intl.DateTimeFormat().resolvedOptions().timeZone, near = CITIES.findIndex(c => c[3] === home);
form.city.innerHTML = CITIES.map((c, i) => `<option value="${i}"${i === Math.max(near, 0) ? ' selected' : ''}>${c[0]}</option>`).join('');
form.date.max = new Date().toISOString().slice(0, 10);

// The same words as ios/App/Words.swift.
const SUN = ['You go first.', 'You build, then you keep.', 'You think out loud.', 'You remember how it felt.', 'You warm the room.', 'You spot the loose thread.', 'You hear both sides.', 'All in, or not at all.', 'You need the long view.', 'You take the long road.', 'You were early.', 'You feel the whole room.'];
const MOON = ['Quick to spark, quick to cool.', 'Good food fixes most things.', 'You talk it through.', 'Home puts you right.', 'You like being the favourite.', 'A tidy drawer helps.', 'You need the peace kept.', 'You feel it all and say little.', 'Leave the house, feel better.', 'Cope first, feel later.', 'You step back to feel.', 'You cry at films. It helps.'];
const RISING = ['You walk in fast.', "You won't be rushed.", 'You have a question ready.', "You check it's safe first.", 'You get noticed.', 'You read the instructions.', "You're easy to like.", "You're watching closely.", "You're already mid-story.", 'Serious first, then funny.', "You're hard to place.", "You're half somewhere else."];

function draw() {
  if (!form.date.value || !form.date.checkValidity()) return;
  const [, lat, lon, zone] = CITIES[form.city.value], t = instant(form.date.value, form.time.value, zone);
  const places = Object.fromEntries(PLANETS.map(p => [p, longitude(p, t)])), asc = form.time.value ? ascendant(t, lat, lon) : null, start = asc === null ? 0 : sign(asc) * 30;
  const at = (l, k) => { const a = (180 - (l - start)) * Math.PI / 180; return [Math.cos(a) * 396 * k, Math.sin(a) * 396 * k].map(v => v.toFixed(1)); };
  const line = (a, b, c, w) => `<path d="M${a}L${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`, sun = 'var(--accent)', faint = 'rgba(255,255,255,.25)';
  const pic = (src, [x, y], w, h) => `<image href="${src}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`;
  let s = [1, .695, .475].map(k => `<circle r="${396 * k}" fill="none" stroke="${faint}" stroke-width="1.5"/>`).join('');
  SIGNS.forEach((n, i) => { s += line(at(i * 30, .695), at(i * 30, 1), faint, 1.5) + pic(art(n), at(i * 30 + 15, .845), 116, 100); });
  PLANETS.forEach((a, i) => PLANETS.slice(i + 1).forEach(b => {
    const x = aspect(places[a], places[b], 6); if (!x || x.name === 'conjunct') return;
    const hard = x.name === 'square' || x.name === 'opposite'; s += line(at(places[a], .465), at(places[b], .465), hard ? sun : 'rgba(255,255,255,.35)', hard ? 3 : 2);
  }));
  PLANETS.forEach(p => { s += line(at(places[p], .695), at(places[p], .67), '#fff', 4); });
  if (asc !== null) s += line(at(asc, .475), at(asc, .695), sun, 5);
  spread(places).forEach(([p, l]) => { const w = p === 'saturn' ? 86 : 62; s += pic(photo(p), at(l, .585), w, 62); });
  $('#wheel').innerHTML = s;
  const row = (what, i, line) => `<div class="sign"><img src="${art(SIGNS[i])}" alt=""><div><small>${what}</small><b>${cap(SIGNS[i])}</b><p>${line}</p></div></div>`;
  const a = sign(places.sun), b = sign(places.moon);
  $('#three').innerHTML = row('Sun', a, SUN[a]) + row('Moon', b, MOON[b]) + (asc === null ? '' : row('Rising', sign(asc), RISING[sign(asc)]));
}
form.addEventListener('input', draw); form.addEventListener('submit', e => e.preventDefault()); draw();
