// Layout, scoring and notes for room.html. No page or network code, so test.mjs can run it.
// r is the way a thing's back points (or the wall a door is on): 0 top, 1 right, 2 bottom, 3 left
const DIR = [[0,-1],[1,0],[0,1],[-1,0]];
const WALLS = {
  door:   { name:'Door',   len:3, z1:0, z2:6.8, color:'#8a5a3a' },
  window: { name:'Window', len:4, z1:3, z2:6,   color:'#8ec1e6' },
  closet: { name:'Closet', len:3, z1:0, z2:6.8, color:'#d8cfbd' },
  smallwin:{ name:'Small window', len:1.3, z1:5.2, z2:6.5, color:'#8ec1e6' },
  niche:  { name:'Wall opening', len:4.5, z1:2.9, z2:6.3, color:'#e9d6ab' },
  picture:{ name:'Picture', len:2, z1:4, z2:6.5, color:'#d0a94f' },
  guitar: { name:'Guitar', len:1.3, z1:3, z2:6.8, color:'#b4511f' },
  bath:   { name:'Bathroom', len:3, z1:0, z2:6.7, color:'#b7cdd4' },
  still:  { name:'Wide picture', len:2.4, z1:4.3, z2:6, color:'#a8622f' },
  mirror: { name:'Mirror', len:2, z1:1, z2:6,   color:'#b7d3dc' },
  arch:   { name:'Open doorway', len:5, z1:0, z2:7, color:'#e8dcc2' },
  glass:  { name:'Glass doors', len:5, z1:0, z2:6.8, color:'#b9d6e4' },
  rail:   { name:'Railing', len:8, z1:0, z2:3, color:'#2b2320' }
};
// boxes in feet with the back toward the top: x1, y1, x2, y2, z1, z2, colour
const TYPES = {
  bed:    { name:'Bed', parts:[[-2.5,-3.2,2.5,3.4,0,1.8,'#7d8bb3'],[-2.5,-3.5,2.5,-3.2,0,3.6,'#7a5c48'],[-2.2,-2.9,-.2,-1.8,1.8,2.2,'#f4f1ec'],[.2,-2.9,2.2,-1.8,1.8,2.2,'#f4f1ec']] },
  desk:   { name:'Desk', parts:[[-2,-.2,2,1.8,2.3,2.5,'#c79a6b'],[-2,-.2,-1.8,1.8,0,2.3,'#9a744e'],[1.8,-.2,2,1.8,0,2.3,'#9a744e'],[-1,1.3,1,1.5,2.5,3.8,'#3a3a3e'],[-.8,-1.8,.8,-.4,0,1.5,'#6c7482'],[-.8,-2,.8,-1.8,0,3.2,'#5c6470']] },
  ldesk:  { name:'Corner desk', parts:[[-2.5,-.2,2.5,1.8,2.3,2.5,'#c79a6b'],[-2.5,-2.7,-.9,-.2,2.3,2.5,'#c79a6b'],[-2.3,-2.5,-2.1,-2.3,0,2.3,'#8d9096'],[-2.3,1.4,-2.1,1.6,0,2.3,'#8d9096'],[2.1,.7,2.3,.9,0,2.3,'#8d9096'],[-1.4,1.3,.4,1.5,2.5,3.8,'#3a3a3e']] },
  couch:  { name:'Sofa', parts:[[-3,-1.1,3,1.5,0,1.5,'#8fa58b'],[-3,-1.5,3,-1.1,0,3,'#7d937a']] },
  chair:  { name:'Armchair', parts:[[-1.5,-1,1.5,1.5,0,1.5,'#b3a27c'],[-1.5,-1.5,1.5,-1,0,3,'#a18f69'],[-1.5,-1,-1,1.5,1.5,2.2,'#a18f69'],[1,-1,1.5,1.5,1.5,2.2,'#a18f69']] },
  office: { name:'Office chair', parts:[[-.9,-.8,.9,.9,0,1.7,'#3a3a3e'],[-.8,-1.1,.8,-.8,0,4,'#2b2b2f']] },
  fan:    { name:'Tower fan', parts:[[-.4,-.4,.4,.4,0,2.8,'#4a4d55']] },
  lamp:   { name:'Lamp', parts:[[-.4,-.4,.4,.4,0,6,'#f0d9a0']] },
  dresser:{ name:'Dresser', parts:[[-1.75,-.75,1.75,.75,0,3,'#b88a63']] },
  shelf:  { name:'Shelf', parts:[[-1.5,-.5,1.5,.5,0,6,'#a07c5e']] },
  stand:  { name:'Nightstand', parts:[[-.75,-.75,.75,.75,0,2,'#c7a27c']] },
  tv:     { name:'TV', parts:[[-2,-.7,2,.7,0,1.5,'#8b8b91'],[-1.8,-.5,1.8,-.3,1.5,3.8,'#3a3a3e']] },
  plant:  { name:'Plant', parts:[[-.4,-.4,.4,.4,0,1,'#b5654a'],[-.7,-.7,.7,.7,1,3,'#5f8f5a']] },
  dining: { name:'Dining table', parts:[[-3.5,-1.6,3.5,1.6,2.3,2.5,'#e9e2cf'],[-3,-2.6,3,-1.7,0,1.6,'#efe9dc'],[-3,1.7,3,2.6,0,1.6,'#efe9dc'],[-.4,-.4,.4,.4,0,2.3,'#cfc6b2']] },
  round:  { name:'Round table', parts:[[-2,-2,2,2,2.3,2.5,'#8a5a34'],[-.3,-.3,.3,.3,0,2.3,'#4a2f22']] },
  coffee: { name:'Coffee table', parts:[[-1.8,-1,1.8,1,1,1.3,'#7a5230']] },
  seat:   { name:'Side chair', parts:[[-.8,-.8,.8,.8,0,1.5,'#a06a3a'],[-.8,-.9,.8,-.7,1.5,3.2,'#a06a3a']] },
  counter:{ name:'Counter', parts:[[-3,-1,3,1,0,3,'#ece4d2'],[-3,-1,3,-.4,4.6,7,'#ece4d2']] },
  sink:   { name:'Sink', parts:[[-1.5,-1,1.5,1,0,3,'#ece4d2']] },
  island: { name:'Kitchen island', parts:[[-3.5,-1.5,3.5,1.5,0,3,'#ece4d2']] },
  stove:  { name:'Stove', parts:[[-1.5,-1,1.5,1,0,3,'#3a3a3e'],[-1.7,-1,1.7,0,5.2,7,'#ece4d2']] },
  fridge: { name:'Fridge', parts:[[-1.5,-1.3,1.5,1.3,0,6,'#b9bcc2']] },
  fire:   { name:'Fireplace', parts:[[-2.5,-.7,2.5,.7,0,4.5,'#6b625a']] },
  media:  { name:'TV cabinet', parts:[[-3.5,-.8,3.5,.8,0,6.8,'#3a241d']] },
  tree:   { name:'Christmas tree', parts:[[-1.7,-1.7,1.7,1.7,.6,7,'#2f5b36']] },
  foos:   { name:'Foosball table', parts:[[-2.3,-1.2,2.3,1.2,1.6,2.9,'#d8a84e']] },
  pinball:{ name:'Pinball machine', parts:[[-1.1,-2.1,1.1,2.1,1.6,3,'#1f2f6b'],[-1.1,-2.1,1.1,-1.5,3,6,'#1f2f6b']] },
  tank:   { name:'Fish tank', parts:[[-1.7,-.8,1.7,.8,0,4.6,'#26343a']] },
  rug:    { name:'Rug', parts:[[-4,-2.75,4,2.75,0,.05,'#6d7f8c']] },
  toilet: { name:'Toilet', parts:[[-.7,-1.1,.7,1.1,0,1.5,'#f4f4f2']] },
  tub:    { name:'Bathtub', parts:[[-2.5,-1.3,2.5,1.3,0,1.8,'#f4f4f2']] },
  stairs: { name:'Stairs', parts:Array.from({ length:12 }, (_, i) => [-1.75, 5-i, 1.75, 6-i, 0, (i+1)*.75, '#d9cdb4']) },
  box:    { name:'Other', parts:[[-1,-1,1,1,0,2,'#a7a9ae']] }
};
const FLOORS = ['carpet', 'cream', 'wood', 'tile'], HEX = /^#[0-9a-f]{6}$/i;
// things you sit or lie in: how far your head is toward the back, and the gap a wall may leave
const SEATS = { bed:{ k:2.3, gap:.5, part:'headboard' }, desk:{ k:1.1, gap:1.5, part:'chair' }, ldesk:{ k:1.1, gap:1.5, part:'desk chair' }, couch:{ k:0, gap:1, part:'sofa' } };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function boxes(it) {
  const w = WALLS[it.t];
  const parts = w ? [[-w.len/2,-.15,w.len/2,.15,w.z1,w.z2,w.color]] : TYPES[it.t].parts;
  return parts.map(([x1,y1,x2,y2,...rest]) => {
    for (let k = 0; k < it.r; k++) [x1,y1,x2,y2] = [-y2,x1,-y1,x2];
    return [x1+it.x, y1+it.y, x2+it.x, y2+it.y, ...rest];
  });
}

function bounds(it) {
  const b = boxes(it);
  return [0,1,2,3].map(i => Math[i < 2 ? 'min' : 'max'](...b.map(p => p[i])));
}

// keep a thing inside the room; doors, windows and mirrors stick to the nearest wall
function place(it, W, D) {
  const w = WALLS[it.t];
  if (w) {
    const d = [it.y, W - it.x, D - it.y, it.x];
    it.r = d.indexOf(Math.min(...d));
    if (it.r % 2 === 0) { it.y = it.r ? D : 0; it.x = clamp(it.x, w.len/2, W - w.len/2); }
    else { it.x = it.r === 1 ? W : 0; it.y = clamp(it.y, w.len/2, D - w.len/2); }
  } else {
    const [x1,y1,x2,y2] = bounds(it);
    it.x += clamp(x1, 0, Math.max(0, W - (x2 - x1))) - x1;
    it.y += clamp(y1, 0, Math.max(0, D - (y2 - y1))) - y1;
  }
  it.x = Math.round(it.x * 1000) / 1000;
  it.y = Math.round(it.y * 1000) / 1000;
  return it;
}

// anything from storage or a shared link goes through here
function clean(s) {
  const num = (v, lo, hi, other) => Number.isFinite(v) ? clamp(v, lo, hi) : other;
  const w = num(s?.w, 6, 40, 11), d = num(s?.d, 6, 40, 12);
  const items = (Array.isArray(s?.items) ? s.items : []).slice(0, 60)
    .filter(i => i && (Object.hasOwn(TYPES, i.t) || Object.hasOwn(WALLS, i.t)))
    .map(i => place({ t:i.t, x:num(i.x, 0, 40, w/2), y:num(i.y, 0, 40, d/2), r:[0,1,2,3].includes(i.r) ? i.r : 0, ...HEX.test(i.c) && { c:i.c } }, w, d));
  return { w, d, items, ...HEX.test(s?.wall) && { wall:s.wall }, ...FLOORS.includes(s?.floor) && { floor:s.floor } };
}

const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .25 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .25;

// the strip of floor running straight out from a door, window or mirror
function lane(it, W, D, deep = 99) {
  const h = WALLS[it.t].len / 2;
  return [
    [it.x-h, 0, it.x+h, Math.min(deep, D)], [Math.max(W-deep, 0), it.y-h, W, it.y+h],
    [it.x-h, Math.max(D-deep, 0), it.x+h, D], [0, it.y-h, Math.min(deep, W), it.y+h]
  ][it.r];
}

function notes(W, D, items) {
  const out = [], bad = (text, why) => out.push({ bad:true, text, why });
  const of = t => items.filter(i => i.t === t), doors = ['door','arch','glass'].flatMap(of), floor = items.filter(i => TYPES[i.t] && i.t !== 'rug');
  for (const door of doors) {
    for (const it of floor) if (hit(bounds(it), lane(door, W, D, 2.5))) bad(TYPES[it.t].name + ' blocks the doorway.', 'People and energy both need a clear way in.');
    const path = lane(door, W, D);
    if (of('window').some(w => w.r === (door.r + 2) % 4 && hit(path, lane(w, W, D))) && !floor.some(i => hit(bounds(i), path)))
      bad('The door looks straight out a window.', 'Energy runs through without settling. Put something between them.');
  }
  for (const it of floor) {
    const s = SEATS[it.t];
    if (!s) continue;
    const name = TYPES[it.t].name, b = DIR[it.r], box = bounds(it), start = out.length;
    if ([box[1], W - box[2], D - box[3], box[0]][it.r] > s.gap)
      bad(`${name}: no wall behind the ${s.part}.`, 'A solid wall at your back is your support.');
    else if ([...of('window'), ...of('smallwin')].some(w => w.r === it.r && hit(lane(w, W, D), box)))
      bad(`${name}: window behind you.`, 'Glass is weak support. Slide along the wall, or hang heavy curtains.');
    const ex = it.x + b[0] * s.k, ey = it.y + b[1] * s.k;
    for (const door of doors) {
      if ((ex - door.x) * b[0] + (ey - door.y) * b[1] < 0) bad(`${name}: the door is behind you.`, 'You want to see who comes in without turning around.');
      else if (hit(lane(door, W, D), box)) bad(it.t === 'bed' && door.r === (it.r + 2) % 4 ? 'Bed: your feet point straight out the door.' : `${name} is in line with the door.`, 'See the door, but stay out of its direct path.');
    }
    if (out.length === start && doors.length && it.t !== 'couch') out.push({ bad:false, text:`${name} is in the commanding position.`, why:'Wall behind you, door in view, out of its path.' });
  }
  if (of('mirror').some(m => of('bed').some(bed => hit(lane(m, W, D), bounds(bed))))) bad('A mirror reflects the bed.', 'It keeps energy moving while you sleep. Move it, or cover it at night.');
  if (of('bath').some(m => of('bed').some(bed => hit(lane(m, W, D), bounds(bed))))) bad('The bathroom opens toward the bed.', 'Bathrooms are said to drain energy. Keep that door shut.');
  if (!doors.length) out.push({ bad:false, text:'Add your door.', why:'Most of the checks depend on where it is.' });
  return out.sort((a, b) => b.bad - a.bad);
}

// 100 less 12 for each problem; nothing to sit or sleep in means nothing to rate
const score = (items, found) => items.some(i => SEATS[i.t]) && items.some(i => ['door','arch','glass'].includes(i.t)) ? Math.max(0, 100 - 12 * found.filter(n => n.bad).length) : null;

// a scan can put two things in one spot: slide the later one along its wall until it fits
function spread(items, W, D) {
  const size = i => { const b = bounds(i); return (b[2] - b[0]) * (b[3] - b[1]); };
  const settle = (list, taken) => {
    for (const it of list.sort((a, b) => size(b) - size(a))) {
      const r = it.r, side = r % 2 ? 'y' : 'x', from = { x:it.x, y:it.y };
      const free = () => it.r === r && !taken.some(o => hit(o, bounds(it)));
      for (let k = 1; !free() && k < 100; k++) {
        Object.assign(it, from, { r });
        it[side] += (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .25;
        place(it, W, D);
      }
      if (!free()) Object.assign(it, from, { r });
      taken.push(bounds(it));
    }
  };
  const hung = items.filter(i => WALLS[i.t]);
  settle([...hung], []);
  // furniture also keeps clear of the way through each door
  settle(items.filter(i => TYPES[i.t] && i.t !== 'rug'), hung.filter(i => ['door', 'arch', 'glass', 'closet', 'bath'].includes(i.t)).map(i => lane(i, W, D, 2)));
  return items;
}

// painter's order for the drawing: a box goes first if it is wholly behind or under another
const behind = (a, b) => (a[2] <= b[0] || a[3] <= b[1] || a[5] <= b[4]) && !(b[2] <= a[0] || b[3] <= a[1] || b[5] <= a[4]);
function order(list) {
  const left = [...list], out = [];
  while (left.length) out.push(...left.splice(Math.max(0, left.findIndex(b => !left.some(a => a !== b && behind(a, b)))), 1));
  return out;
}
