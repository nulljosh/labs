// Turns one room's layout into walls, floor and furniture. Used by room3d.js and house3d.js.
import * as T from 'three';
import { TRIM, mat, add, box, paint } from './room-models.js';
import { MAKE, HOLES } from './house-models.js';

export const H = 8;
// where each wall's middle is, how long it is, and its turn so that +z points into the room
const DIRS = (W, D) => [[W/2, 0, W, 0], [W, D/2, D, -Math.PI/2], [W/2, D, W, Math.PI], [0, D/2, D, Math.PI/2]];
// how far a spot is from its wall's middle, left to right as you face it
export const along = (x, y, r, W, D) => [x - W/2, y - D/2, W/2 - x, D/2 - y][r];

const grounds = {
  cream:paint(256, 256, (g, w, h) => { g.fillStyle = '#cfc4ae'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#c4b8a0' : '#d8cdb8'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }),
  carpet:paint(256, 256, (g, w, h) => { g.fillStyle = '#6a6a70'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#5d5d64' : '#787880'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }),
  wood:paint(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { g.fillStyle = ['#6b4129','#74492f','#613a25','#7b5035'][(x + 1 + y * 3) % 4]; g.fillRect(x * 128 + y % 3 * 43, y * 32, 126, 31); } }),
  tile:paint(256, 256, (g, w, h) => { g.fillStyle = '#b9ad99'; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = ['#ddd2bf','#d6cab5','#e0d6c4','#d9cdb9'][x + y * 2]; g.fillRect(x * 128 + 2, y * 128 + 2, 124, 124); } }),
};
const quad = pts => pts.map(p => new T.Vector2(...p));
const rect = (x1, y1, x2, y2) => quad([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);

// a flat slab with stairwells cut out of it; holes are x1, y1, x2, y2 in the room's own feet
export function slab(W, D, thick, m, y, holes = []) {
  const s = new T.Shape(rect(0, 0, W, D));
  for (const [x1, y1, x2, y2] of holes) s.holes.push(new T.Path(rect(Math.max(.02, x1), Math.max(.02, y1), Math.min(W - .02, x2), Math.min(D - .02, y2))));
  const o = new T.Mesh(new T.ExtrudeGeometry(s, { depth:thick, bevelEnabled:false }), m);
  o.rotation.x = Math.PI / 2; o.position.y = y; o.receiveShadow = true;
  return o;
}

// inset 0 puts the wall outside the room's line, for a room alone. In a house each side draws its own thin half inside it.
// cuts are { r, at, w, y1, y2 }: ways through made by the next room. open holds this room's own doors that lead somewhere.
export function buildRoom(room, { inset = 0, thick = .2, cuts = [], open = new Set(), holes = [], height = H } = {}) {
  const { w:W, d:D } = room, group = new T.Group(), over = inset ? 0 : .2;
  const walls = DIRS(W, D).map(([x, z, len, turn], r) => {
    const g = new T.Group(), hang = room.items.filter(i => WALLS[i.t] && i.r === r);
    g.position.set(x, 0, z); g.rotation.y = turn;
    const face = new T.Shape(rect(-len/2 - over, 0, len/2 + over, height)), gaps = [];
    const cut = (c, w, y1, y2) => { face.holes.push(new T.Path(rect(Math.max(-len/2 - over + .02, c - w/2), Math.max(.01, y1), Math.min(len/2 + over - .02, c + w/2), Math.min(height - .02, y2)))); if (y1 <= 0) gaps.push([c - w/2 - .35, c + w/2 + .35]); };
    for (const i of hang) {
      const c = along(i.x, i.y, i.r, W, D), hole = i.t === 'arch' ? HOLES.arch : i.t === 'rail' ? [8, 0, H] : open.has(i) ? [WALLS[i.t].len, 0, 6.7] : HOLES[i.t];
      if (hole) cut(c, ...hole); else if (i.t === 'door' || i.t === 'glass') gaps.push([c - WALLS[i.t].len/2 - .35, c + WALLS[i.t].len/2 + .35]);
    }
    for (const k of cuts) if (k.r === r) cut(k.at, k.w, k.y1, k.y2);
    add(g, new T.ExtrudeGeometry(face, { depth:thick, bevelEnabled:false }), mat(room.wall ?? '#7f8797', { roughness:.95, side:T.DoubleSide }), 0, 0, inset - thick);
    let from = -len/2;
    for (const [a, b] of [...gaps.sort((a, b) => a[0] - b[0]), [len/2, len/2]]) { if (a - from > .05) box(g, a - from, .45, .08, TRIM, (a + from)/2, 0, inset + .04, .01); from = Math.max(from, b); }
    for (const i of hang) { const o = new T.Group(); o.position.set(along(i.x, i.y, i.r, W, D), 0, inset); MAKE[open.has(i) && i.t === 'door' ? 'frame' : i.t](o, i.c); g.add(o); }
    group.add(g);
    return g;
  });
  const map = grounds[room.floor ?? 'carpet'].clone();
  map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(.25, .25); map.needsUpdate = true;
  group.add(slab(W, D, .2, new T.MeshStandardMaterial({ map, roughness:room.floor === 'tile' ? .45 : room.floor === 'wood' ? .55 : 1 }), 0, holes));
  for (const it of room.items) {
    if (WALLS[it.t]) continue;
    const g = new T.Group();
    MAKE[it.t](g, it.c);
    g.position.set(it.x, 0, it.y); g.rotation.y = -it.r * Math.PI / 2;
    g.name = it.t;
    group.add(g);
  }
  return { group, walls };
}
