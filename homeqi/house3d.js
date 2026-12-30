// The whole house in 3D: a dollhouse from outside, or walk through it and up the stairs.
import * as T from 'three';
import { stage } from './stage.js';
import { H, along, slab, buildRoom } from './room-build.js';
import { HOLES } from './house-models.js';

export function start(host, onReady) {
  const { gl, el, scene, cam, orbit, paintNow, size } = stage(host, '3D view of your house');
  orbit.maxDistance = 220;
  let house = null, stuff = new T.Group(), parts = [], ways = [], stairs = [], floor = 'all', inside = false, yaw = 0, pitch = 0, drag = null, far = 0, focus = -1;
  const me = { x:0, y:0, f:0, h:0 };

  // the little person who gives the tour
  const guide = new T.Group(), legs = [];
  const part = (geo, c, x, y, z, to = guide) => { const o = new T.Mesh(geo, new T.MeshStandardMaterial({ color:c, roughness:.8 })); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
  for (const x of [-.3, .3]) { const hip = new T.Group(); hip.position.set(x, 2.5, 0); guide.add(hip); part(new T.CapsuleGeometry(.24, 2, 6, 12), '#2d4a73', 0, -1.2, 0, hip); part(new T.BoxGeometry(.45, .25, .8), '#f2f2ee', 0, -2.4, .18, hip); legs.push(hip); }
  part(new T.CapsuleGeometry(.62, 1.1, 8, 16), '#d8432b', 0, 3.55, 0);
  for (const x of [-.82, .82]) part(new T.CapsuleGeometry(.17, 1.3, 6, 10), '#d8432b', x, 3.5, 0);
  part(new T.SphereGeometry(.5, 24, 18), '#e8b894', 0, 5.05, 0);
  part(new T.SphereGeometry(.53, 24, 12, 0, 7, 0, 1.5), '#3b2a1e', 0, 5.13, -.04);
  let touring = null;
  const names = new T.Scene(), embedded = document.documentElement.classList.contains('embed');

  function render() {
    const p = cam.position, d = p.clone().sub(orbit.target);
    for (const { g, walls, tag, a, i, covered } of parts) {
      g.visible = touring ? a.f * FLOOR <= touring.h + 1 : inside || floor === 'all' || a.f === floor;
      tag.visible = floor === 'all' ? !covered : a.f === floor;
      // from outside, drop whichever walls stand between you and each room
      const out = [p.z < a.y, p.x > a.x + a.w, p.z > a.y + a.d, p.x < a.x];
      // on tour the walls are cut low instead, so the guide is never hidden
      const near = [d.z < 0, d.x > 0, d.z > 0, d.x < 0];
      walls.forEach((w, r) => { w.visible = inside || !(touring ? near : out)[r]; w.scale.y = touring ? .4 : 1; });
      tag.material.opacity = focus < 0 || focus === i ? 1 : .35;
    }
    paintNow();
    if (inside || touring || embedded) return;
    gl.autoClear = false; gl.clearDepth(); gl.render(names, cam); gl.autoClear = true;
  }
  orbit.addEventListener('change', render);

  function label(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '600 44px -apple-system, sans-serif';
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + 48; c.height = 72;
    g.font = font; g.fillStyle = '#000b'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 36); g.fill();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, 24, 38);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest:false, toneMapped:false }));
    s.scale.set(c.width / 45, c.height / 45, 1);
    return s;
  }

  function update(next) {
    const fresh = !house;
    house = next;
    ways = passages(house); stairs = stairsOf(house);
    scene.remove(stuff);
    stuff.remove(guide);
    stuff.traverse(o => { o.geometry?.dispose(); if (o.isLight) o.dispose(); });
    stuff = new T.Group();
    for (const s of names.children) { s.material.map.dispose(); s.material.dispose(); }
    names.clear();
    parts = house.rooms.map((a, i) => {
      const cuts = [], open = new Set();
      for (const p of ways) {
        if (p.j < 0 || p.it.t === 'rail') { if (p.it.t === 'rail' && p.j === i && a.tall && p.f > a.f) cuts.push({ r:(p.r + 2) % 4, at:along(p.x - a.x, p.y - a.y, (p.r + 2) % 4, a.w, a.d), w:p.len, y1:FLOOR, y2:FLOOR + H }); continue; }
        if (p.i === i) open.add(a.items.find(o => o === p.it));
        if (p.j === i) { const r = (p.r + 2) % 4, hole = p.it.t === 'arch' ? HOLES.arch : [p.len, 0, 6.7]; cuts.push({ r, at:along(p.x - a.x, p.y - a.y, r, a.w, a.d), w:hole[0], y1:0, y2:hole[2] }); }
      }
      // stairs coming up from below need a hole in this floor
      const holes = stairs.filter(s => s.f === a.f - 1).map(s => [s.box[0] - a.x, s.box[1] - a.y, s.box[2] - a.x, s.box[3] - a.y]).filter(h => h[0] < a.w && h[2] > 0 && h[1] < a.d && h[3] > 0);
      const built = buildRoom(a, { inset:.12, thick:.12, cuts, open, holes, height:a.tall ? FLOOR + H : H });
      const g = built.group;
      g.position.set(a.x, a.f * FLOOR, a.y);
      const tag = label(a.name); tag.position.set(a.x + a.w / 2, a.f * FLOOR + H + 1.2, a.y + a.d / 2); names.add(tag);
      const covered = house.rooms.some(b => b.f > a.f && b.x < a.x + a.w / 2 && b.x + b.w > a.x + a.w / 2 && b.y < a.y + a.d / 2 && b.y + b.d > a.y + a.d / 2);
      stuff.add(g);
      return { g, walls:built.walls, tag, a, i, covered };
    });
    const xs = house.rooms.flatMap(a => [a.x, a.x + a.w]), ys = house.rooms.flatMap(a => [a.y, a.y + a.d]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], span = Math.max(20, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    stuff.userData = { mid, span };
    stuff.add(new T.HemisphereLight('#eef2ff', '#6b6259', .85));
    const sun = new T.DirectionalLight('#ffeacc', 1.5);
    sun.position.set(mid[0] - span * .4, span * 1.4, mid[1] + span * .5); sun.target.position.set(mid[0], 0, mid[1]);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.001;
    Object.assign(sun.shadow.camera, { left:-span, right:span, top:span, bottom:-span, far:span * 4 });
    stuff.add(sun, sun.target);
    // ponytail: one unshadowed bulb a room for walking; bake them if a big house gets slow
    for (const a of house.rooms) { const l = new T.PointLight('#ffe2b8', 22, 20, 2); l.position.set(a.x + a.w / 2, a.f * FLOOR + H - 1.2, a.y + a.d / 2); stuff.add(l); }
    stuff.add(guide); guide.visible = false;
    scene.add(stuff);
    if (fresh) home(); else render();
  }

  function home() {
    orbit.enabled = !inside;
    cam.fov = inside ? 72 : 36;
    cam.updateProjectionMatrix();
    if (inside) return look();
    const a = house.rooms[focus], { mid, span } = stuff.userData, k = Math.max(1, 1.2 / cam.aspect);
    const x = a ? a.x + a.w / 2 : mid[0], z = a ? a.y + a.d / 2 : mid[1], y = (a ? a.f : floor === 'all' ? .5 : floor) * FLOOR, s = (a ? Math.max(a.w, a.d) * 1.3 : span) * k;
    cam.position.set(x - s * .55, y + s * 1.15, z + s * 1.05);
    orbit.target.set(x, y + 1, z);
    orbit.update();
    render();
  }
  let path = [], dist = [], eye = null, playing = 0;
  function plan() {
    const find = re => house.rooms.findIndex(a => re.test(a.name));
    const stops = [/entry|foyer/i, /office/i, /living/i, /dining/i, /kitchen/i, /family/i, /mudroom/i, /^hall/i, /landing/i, /joshua|bedroom/i, /loft/i].map(find).filter(i => i >= 0);
    path = route(house, stops.length > 1 ? stops : house.rooms.map((a, i) => i));
    dist = [0];
    for (let i = 1; i < path.length; i++) dist.push(dist[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].h - path[i - 1].h));
  }
  // a spot so many feet along the way, averaged a little so corners are round
  function along_(s) {
    const one = s => { const i = Math.max(1, dist.findIndex(v => v >= s)), a = path[i - 1], b = path[i], k = Math.min(1, Math.max(0, (s - dist[i - 1]) / (dist[i] - dist[i - 1] || 1))); return s >= dist.at(-1) ? path.at(-1) : { x:a.x + (b.x - a.x) * k, y:a.y + (b.y - a.y) * k, h:a.h + (b.h - a.h) * k, room:b.room }; };
    const near = [-1.2, -.6, 0, .6, 1.2].map(o => one(Math.max(0, Math.min(dist.at(-1), s + o))));
    const mean = k => near.reduce((t, p) => t + p[k], 0) / near.length;
    return { x:mean('x'), y:mean('y'), h:mean('h') };
  }
  // t runs 0 to 1 over the whole walk
  function tour(t) {
    if (!path.length) plan();
    const s = t * dist.at(-1), at = along_(s), on = along_(Math.min(dist.at(-1), s + 1.5));
    touring = at; guide.visible = true;
    guide.position.set(at.x, at.h, at.y);
    if (Math.hypot(on.x - at.x, on.y - at.y) > .05) guide.rotation.y = Math.atan2(on.x - at.x, on.y - at.y);
    const walking = t > 0 && t < 1;
    legs.forEach((l, i) => { l.rotation.x = walking ? Math.sin(s * 2.4 + i * Math.PI) * .5 : 0; });
    const aim = new T.Vector3(at.x, at.h + 2.5, at.y);
    eye = eye && t > 0 ? eye.lerp(aim, .12) : aim.clone();
    cam.fov = 36; cam.updateProjectionMatrix();
    const k = Math.max(1, 1.4 / cam.aspect);
    cam.position.set(eye.x - 11 * k, eye.y + 22 * k, eye.z + 17 * k);
    orbit.target.copy(eye); cam.lookAt(eye);
    render();
    const level = at.h / FLOOR;
    return Math.abs(level - Math.round(level)) > .08 ? 'Stairs' : house.rooms[roomAt(house, Math.round(level), at.x, at.y)]?.name;
  }
  function stop() { cancelAnimationFrame(playing); playing = 0; if (touring) { touring = null; guide.visible = false; } }
  function play(say, done) {
    stop(); plan(); eye = null; inside = false; orbit.enabled = false;
    const long = dist.at(-1) / 6.5 * 1000, began = performance.now();
    const frame = now => { const t = Math.min(1, (now - began) / long); say(tour(t)); if (t < 1) playing = requestAnimationFrame(frame); else { playing = 0; done(); } };
    playing = requestAnimationFrame(frame);
  }
  function look() { cam.position.set(me.x, me.h + 5.3, me.y); cam.rotation.set(pitch, yaw, 0, 'YXZ'); render(); }

  function go(x, y) {
    const next = step(house, me, x, y, ways, stairs);
    if (next) Object.assign(me, next);
    return !!next;
  }
  function move(dx, dy) { if (!go(me.x + dx, me.y + dy) && !go(me.x + dx, me.y)) go(me.x, me.y + dy); look(); }

  el.addEventListener('pointerdown', e => { el.focus(); if (inside) { drag = [e.clientX, e.clientY]; far = 0; el.setPointerCapture(e.pointerId); } });
  el.addEventListener('pointermove', e => { if (!inside || !drag) return; far += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); yaw += (e.clientX - drag[0]) * .005; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag[1]) * .005)); drag = [e.clientX, e.clientY]; look(); });
  // tap a spot on the floor to walk toward it
  el.addEventListener('pointerup', e => {
    if (!inside || !drag || far > 6) return;
    const b = el.getBoundingClientRect(), ray = new T.Raycaster(), to = new T.Vector3();
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -me.h), to)) return;
    for (let i = 0; i < 80 && Math.hypot(to.x - me.x, to.z - me.y) > .4; i++) { const k = .35 / Math.hypot(to.x - me.x, to.z - me.y); if (!go(me.x + (to.x - me.x) * k, me.y + (to.z - me.y) * k)) break; }
    look();
  });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  el.addEventListener('keydown', e => {
    const k = { w:[0,-1], arrowup:[0,-1], s:[0,1], arrowdown:[0,1], a:[-1,0], arrowleft:[-1,0], d:[1,0], arrowright:[1,0] }[e.key.toLowerCase()];
    if (!inside || !k || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const c = Math.cos(yaw), s = Math.sin(yaw);
    move((k[0] * c + k[1] * s) * .45, (-k[0] * s + k[1] * c) * .45);
  });
  size(() => { if (house) home(); });

  onReady({
    update,
    tour, play, stop() { stop(); home(); }, feet() { plan(); return dist.at(-1); },
    show(f) { stop(); floor = f; focus = -1; inside = false; home(); },
    focus(i) { stop(); focus = i; floor = i < 0 ? 'all' : house.rooms[i].f; inside = false; home(); },
    walk(on) {
      stop(); inside = on;
      if (on) {
        const i = focus >= 0 ? focus : Math.max(0, house.rooms.findIndex(a => /entry|foyer|front/i.test(a.name)));
        const a = house.rooms[i];
        Object.assign(me, { x:a.x + a.w / 2, y:a.y + a.d * .75, f:a.f, h:a.f * FLOOR });
        yaw = 0; pitch = -.12;
        el.focus();
      }
      home();
    },
    move, turn(by) { yaw += by; look(); }, where:() => ({ ...me }),
    picture() { render(); return el.toDataURL('image/png'); },
    // for the trailer: circle the house
    orbit(t) { const { mid, span } = stuff.userData; cam.position.set(mid[0] + Math.sin(t) * span * .95, span * 1.05, mid[1] + Math.cos(t) * span * .95); orbit.target.set(mid[0], 3, mid[1]); orbit.update(); render(); },
  });
}
