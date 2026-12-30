// Many rooms make a house. Rooms sit edge to edge on a plan in feet; f is the floor, 0 at street level.
// Needs room-logic.js first. No page or network code, so test.mjs can run it.
const FLOOR = 9, WAYS = ['door', 'arch', 'glass'];

function cleanHouse(s) {
  const num = v => Number.isFinite(v) ? Math.round(clamp(v, -200, 200) * 4) / 4 : 0;
  return { rooms:(Array.isArray(s?.rooms) ? s.rooms : []).slice(0, 30).map((r, i) => ({
    ...clean(r), name:String(r?.name ?? `Room ${i + 1}`).slice(0, 30), x:num(r?.x), y:num(r?.y),
    f:clamp(Math.round(+r?.f || 0), 0, 3), ...r?.tall === true && { tall:true } })) };
}

// every way through a wall, in house feet, and the room on the other side (-1 is outdoors or not mapped)
function passages({ rooms }) {
  return rooms.flatMap((a, i) => a.items.filter(o => WAYS.includes(o.t) || o.t === 'rail').map(it => {
    const x = a.x + it.x, y = a.y + it.y, [dx, dy] = DIR[it.r];
    const j = rooms.findIndex((b, k) => k !== i && (b.f === a.f || it.t === 'rail' && b.tall && b.f === a.f - 1)
      && x + dx > b.x && x + dx < b.x + b.w && y + dy > b.y && y + dy < b.y + b.d
      && Math.abs([y - b.y - b.d, x - b.x, y - b.y, x - b.x - b.w][it.r]) < .3);
    return { i, j, it, x, y, r:it.r, f:a.f, len:WALLS[it.t].len };
  }));
}

const stairsOf = ({ rooms }) => rooms.flatMap(a => a.items.filter(i => i.t === 'stairs').map(it => {
  const [x1, y1, x2, y2] = bounds(it);
  return { f:a.f, r:it.r, box:[x1 + a.x, y1 + a.y, x2 + a.x, y2 + a.y] };
}));
// how far up the stairs a spot is, 0 at the foot and 1 at the top, or null off them
function climb(s, x, y) {
  const [x1, y1, x2, y2] = s.box;
  if (x < x1 || x > x2 || y < y1 || y > y2) return null;
  return [(y2 - y) / (y2 - y1), (x - x1) / (x2 - x1), (y - y1) / (y2 - y1), (x2 - x) / (x2 - x1)][s.r];
}

const roomAt = ({ rooms }, f, x, y, in_ = 0) => rooms.findIndex(a => a.f === f && x >= a.x + in_ && x <= a.x + a.w - in_ && y >= a.y + in_ && y <= a.y + a.d - in_);
// can a person stand here: clear of the walls, or in an opening between two rooms
const stand = (house, f, x, y, ways = passages(house)) => roomAt(house, f, x, y, .7) >= 0
  || ways.some(p => p.j >= 0 && p.f === f && p.it.t !== 'rail' && Math.abs(p.r % 2 ? x - p.x : y - p.y) < 1 && Math.abs(p.r % 2 ? y - p.y : x - p.x) < p.len / 2 - .4);

// one step from where you are; null if a wall or the side of the stairs is in the way
function step(house, me, x, y, ways = passages(house), stairs = stairsOf(house)) {
  for (const s of stairs) {
    const t = climb(s, x, y);
    if (t === null || me.f !== s.f && me.f !== s.f + 1) continue;
    if (climb(s, me.x, me.y) === null && (me.f === s.f ? t > .25 : t < .75)) return null;
    return { x, y, h:(s.f + t) * FLOOR, f:s.f + (t > .5 ? 1 : 0) };
  }
  let f = me.f;
  const s = stairs.find(s => (f === s.f || f === s.f + 1) && climb(s, me.x, me.y) !== null);
  if (s) { const t = climb(s, me.x, me.y); if (t > .2 && t < .8) return null; f = s.f + (t > .5 ? 1 : 0); }
  return stand(house, f, x, y, ways) ? { x, y, f, h:f * FLOOR } : null;
}

// the way a person would walk from the first room through the others, round the furniture where there is room to
function route(house, stops) {
  const ways = passages(house), stairs = stairsOf(house), { rooms } = house, path = [];
  const stuff = rooms.flatMap(a => a.items.filter(i => TYPES[i.t] && !['rug', 'stairs'].includes(i.t)).map(i => { const b = bounds(i); return { f:a.f, box:[b[0] + a.x - .4, b[1] + a.y - .4, b[2] + a.x + .4, b[3] + a.y + .4] }; }));
  const inBox = p => stuff.some(o => o.f === p.f && p.x > o.box[0] && p.x < o.box[2] && p.y > o.box[1] && p.y < o.box[3]);
  const key = p => `${Math.round(p.x * 2)},${Math.round(p.y * 2)},${p.f}`;
  const centre = a => ({ x:a.x + a.w / 2, y:a.y + a.d / 2 });
  let at = { ...centre(rooms[stops[0]]), f:rooms[stops[0]].f, h:rooms[stops[0]].f * FLOOR };
  for (const [n, i] of stops.entries()) {
    const a = rooms[i], want = centre(a);
    let found = null;
    // furniture first; walk through it only if that is the one way in
    for (const through of [false, true]) {
      const from = new Map([[key(at), null]]), q = [at];
      let best = 99;
      for (let k = 0; k < q.length && k < 20000; k++) {
        const p = q[k];
        if (p.f === a.f && p.x > a.x && p.x < a.x + a.w && p.y > a.y && p.y < a.y + a.d && climbless(p)) {
          const far = Math.hypot(p.x - want.x, p.y - want.y);
          if (far < best) { best = far; found = { p, from }; if (far < .4) break; }
        }
        for (const [dx, dy] of [[.5,0],[-.5,0],[0,.5],[0,-.5],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]]) {
          const next = step(house, p, p.x + dx, p.y + dy, ways, stairs);
          if (!next || from.has(key(next)) || !through && inBox(next)) continue;
          from.set(key(next), p); q.push(next);
        }
      }
      if (found) break;
    }
    if (!found) continue;
    const leg = [];
    for (let p = found.p; p; p = found.from.get(key(p))) leg.unshift({ ...p, room:i });
    path.push(...(n ? leg.slice(1) : leg));
    at = found.p;
  }
  return path;
  function climbless(p) { return !stairs.some(s => climb(s, p.x, p.y) !== null); }
}

// problems no single room can show
function houseNotes(house) {
  const out = [], bad = (text, why) => out.push({ bad:true, text, why }), { rooms } = house, ways = passages(house);
  const outer = ways.filter(p => p.j < 0 && p.f === 0 && p.it.t !== 'rail');
  const front = outer.find(p => p.it.t === 'door' && /entry|foyer|front|hall/i.test(rooms[p.i].name)) ?? outer[0];
  if (front) {
    const a = rooms[front.i], path = deep => lane(front.it, a.w, a.d, deep);
    if (a.items.some(i => i.t === 'stairs' && hit(path(12), bounds(i)))) bad('The stairs face the front door.', 'Energy rushes past the ground floor. A rug or a plant between them slows it down.');
    if (a.items.some(i => TYPES[i.t] && !['stairs', 'rug', 'plant'].includes(i.t) && hit(path(5), bounds(i)))) bad('Things are parked at the front door.', 'This is where good energy comes in. Keep the first five feet clear.');
    if (outer.some(p => p !== front && p.r === (front.r + 2) % 4 && Math.abs(p.r % 2 ? p.y - front.y : p.x - front.x) < 2.5)) bad('The front and back doors line up.', 'Energy comes in and leaves again. Put a screen, a plant or a table in the line.');
  }
  for (const a of rooms) {
    const near = (i, o, by) => { const b = bounds(i); return hit([b[0] - by, b[1] - by, b[2] + by, b[3] + by], bounds(o)); };
    for (const s of a.items.filter(i => i.t === 'stove')) for (const [t, n] of [['sink', 'sink'], ['fridge', 'fridge']])
      if (a.items.some(o => o.t === t && near(s, o, 1))) bad(`${a.name}: the stove touches the ${n}.`, 'Fire beside water. Leave a counter between them, or add something wooden or green.');
    for (const bed of a.items.filter(i => i.t === 'bed')) {
      const [dx, dy] = DIR[bed.r], b = bounds(bed), x = a.x + bed.x + dx * (bed.r % 2 ? 5 : 0), y = a.y + bed.y + dy * (bed.r % 2 ? 0 : 5);
      const next = rooms[roomAt(house, a.f, x, y)];
      if (next && next !== a && next.items.some(i => i.t === 'toilet')) bad(`${a.name}: a bathroom is behind the headboard.`, 'Move the bed to another wall if you can.');
    }
  }
  return out;
}

function houseScore(house) {
  const rated = house.rooms.map(a => score(a.items, notes(a.w, a.d, a.items))).filter(n => n !== null);
  return rated.length ? Math.max(0, Math.round(rated.reduce((s, n) => s + n, 0) / rated.length - 5 * houseNotes(house).length)) : null;
}

// Try every spot for each piece in turn and keep whatever clears a problem for the least carrying.
// ponytail: one piece at a time, so it misses swaps of two; try pairs if rooms get stuck
function improve(room) {
  const items = room.items.map(i => ({ ...i })), { w, d } = room;
  const free = items.filter(i => TYPES[i.t] && !['rug', 'stairs', 'counter', 'sink', 'stove', 'fridge', 'island', 'fire', 'toilet', 'tub'].includes(i.t));
  const problems = () => notes(w, d, items).filter(n => n.bad).length;
  const doors = items.filter(i => ['door', 'arch', 'glass', 'closet', 'bath'].includes(i.t)).map(i => lane(i, w, d, 2.5));
  const fits = it => { const b = bounds(it); return b[0] > -.01 && b[1] > -.01 && b[2] < w + .01 && b[3] < d + .01 && !doors.some(l => hit(l, b)) && !items.some(o => o !== it && TYPES[o.t] && o.t !== 'rug' && hit(bounds(o), b)); };
  const moved = new Set();
  for (let pass = 0; pass < 2; pass++) for (const it of free) {
    const was = { x:it.x, y:it.y, r:it.r }, old = problems();
    let best = { ...was }, cost = old * 100;
    if (!old) break;
    for (let r = 0; r < 4; r++) {
      Object.assign(it, { r, x:0, y:0 });
      const [x1, y1, x2, y2] = bounds(it);
      for (let x = -x1; x <= w - x2 + .01; x += .5) for (let y = -y1; y <= d - y2 + .01; y += .5) {
        const far = Math.abs(x - was.x) + Math.abs(y - was.y) + (r === was.r ? 0 : 3);
        Object.assign(it, { x, y });
        if (far < cost && fits(it)) { const c = problems() * 100 + far; if (c < cost) { cost = c; best = { x, y, r }; } }
      }
    }
    Object.assign(it, best);
    if (cost < old * 100 && (best.x !== was.x || best.y !== was.y || best.r !== was.r)) moved.add(it);
  }
  return { room:{ ...room, items }, moved:[...moved].map(i => TYPES[i.t].name) };
}
