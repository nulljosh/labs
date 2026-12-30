// The 3D view of the planner's room. Units are feet; plan x,y becomes x,z and up is y.
// Every model is built with its back toward -z, then turned a quarter at a time.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TRIM, MAKE, HOLES, mat, add, box, paint } from './room-models.js';

const H = 8, WALL = '#7f8797';

export function start(host, onReady) {
  const gl = new T.WebGLRenderer({ antialias:true, preserveDrawingBuffer:true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping;
  const el = gl.domElement, scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .1, 200);
  scene.background = new T.Color('#1d1f26');
  const pm = new T.PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .26;
  // contact shadows; phones skip them to stay smooth
  let fx = null, ao = null;
  if (!matchMedia('(pointer: coarse)').matches) {
    fx = new EffectComposer(gl, new T.WebGLRenderTarget(1, 1, { type:T.HalfFloatType, samples:4 }));
    fx.addPass(new RenderPass(scene, cam));
    ao = new GTAOPass(scene, cam, 1, 1);
    ao.updateGtaoMaterial({ radius:1.1, distanceExponent:1.4, thickness:1.2, scale:1.15 });
    fx.addPass(ao);
    fx.addPass(new OutputPass());
  }
  el.tabIndex = 0;
  el.setAttribute('aria-label', '3D view of your room');
  host.append(el);
  const orbit = new OrbitControls(cam, el);
  orbit.enableDamping = false; orbit.maxPolarAngle = 1.45; orbit.minDistance = 5; orbit.maxDistance = 60;

  let stuff = new T.Group(), walls = [], W = 0, D = 0, inside = false, yaw = 0, pitch = 0, drag = null, far = 0;
  const carpet = paint(256, 256, (g, w, h) => { g.fillStyle = '#6a6a70'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#5d5d64' : '#787880'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
  carpet.wrapS = carpet.wrapT = T.RepeatWrapping;

  function render() {
    // from outside, drop whichever walls stand between you and the room
    const p = cam.position, out = [p.z < 0, p.x > W, p.z > D, p.x < 0];
    walls.forEach((w, i) => { w.visible = inside || !out[i]; });
    if (walls.top) walls.top.visible = walls.dome.visible = inside;
    if (fx) fx.render(); else gl.render(scene, cam);
  }
  orbit.addEventListener('change', render);

  function home() {
    orbit.enabled = !inside;
    cam.fov = inside ? 70 : 38;
    cam.updateProjectionMatrix();
    if (inside) { cam.position.set(W * .3, 5.3, D * .82); yaw = -.45; pitch = -.16; look(); return; }
    const k = Math.max(1, 1.25 / cam.aspect), s = Math.max(W, D) * k * 1.12;
    cam.position.set(W/2 - s * .85, s * 1.15, D/2 + s * 1.2);
    orbit.target.set(W/2, 1.8, D/2);
    orbit.update();
    render();
  }
  function look() { cam.rotation.set(pitch, yaw, 0, 'YXZ'); render(); }

  function update(room) {
    const moved = room.w !== W || room.d !== D;
    W = room.w; D = room.d;
    scene.remove(stuff);
    stuff.traverse(o => { o.geometry?.dispose(); if (o.isLight) o.dispose(); });
    stuff = new T.Group();
    // where a wall thing sits, measured from the wall's middle, left to right as you face it
    const along = it => [it.x - W/2, it.y - D/2, W/2 - it.x, D/2 - it.y][it.r];
    walls = DIRS(W, D).map(([x, z, len, turn], r) => {
      const g = new T.Group(), hang = room.items.filter(i => WALLED.has(i.t) && i.r === r);
      g.position.set(x, 0, z); g.rotation.y = turn;
      const face = new T.Shape([[-len/2 - .2, 0], [len/2 + .2, 0], [len/2 + .2, H], [-len/2 - .2, H]].map(p => new T.Vector2(...p)));
      let cuts = [];
      for (const i of hang) {
        const c = along(i), hole = HOLES[i.t];
        if (hole) face.holes.push(new T.Path([[c - hole[0]/2, Math.max(.01, hole[1])], [c + hole[0]/2, Math.max(.01, hole[1])], [c + hole[0]/2, hole[2]], [c - hole[0]/2, hole[2]]].map(p => new T.Vector2(...p))));
        if (hole?.[1] === 0 || i.t === 'door') cuts.push([c - 1.85, c + 1.85]);
      }
      add(g, new T.ExtrudeGeometry(face, { depth:.2, bevelEnabled:false }), mat(WALL, { roughness:.95, side:T.DoubleSide }), 0, 0, -.2);
      let from = -len/2;
      for (const [a, b] of [...cuts.sort((a, b) => a[0] - b[0]), [len/2, len/2]]) { if (a - from > .05) box(g, a - from, .45, .08, TRIM, (a + from)/2, 0, .04, .01); from = Math.max(from, b); }
      for (const i of hang) { const o = new T.Group(); o.position.x = along(i); MAKE[i.t](o); g.add(o); }
      stuff.add(g);
      return g;
    });
    walls.top = add(stuff, new T.BoxGeometry(W, .1, D), '#e4e1da', W/2, H + .05, D/2);
    carpet.repeat.set(W / 4, D / 4);
    add(stuff, new T.BoxGeometry(W + .4, .2, D + .4), new T.MeshStandardMaterial({ map:carpet, roughness:1 }), W/2, -.1, D/2);
    stuff.add(new T.HemisphereLight('#eef2ff', '#6b6259', .32));
    const bulb = new T.PointLight('#ffe6c2', 78, 0, 2);
    bulb.position.set(W * .55, H - .9, D * .5); bulb.castShadow = true; bulb.shadow.mapSize.set(2048, 2048); bulb.shadow.bias = -.003; bulb.shadow.radius = 5;
    stuff.add(bulb);
    const dome = add(stuff, new T.SphereGeometry(.6, 32, 12, 0, 7, Math.PI / 2, Math.PI / 2), new T.MeshBasicMaterial({ color:'#fff4dc' }), W * .55, H, D * .5);
    dome.scale.y = .5; dome.castShadow = false; walls.dome = dome;
    for (const it of room.items) {
      if (WALLED.has(it.t) || !MAKE[it.t]) continue;
      const g = new T.Group();
      MAKE[it.t](g);
      g.position.set(it.x, 0, it.y);
      g.rotation.y = -it.r * Math.PI / 2;
      stuff.add(g);
    }
    scene.add(stuff);
    if (moved) home(); else render();
  }

  // walking: drag to look, WASD or arrows to move
  el.addEventListener('pointerdown', e => { el.focus(); if (inside) { drag = [e.clientX, e.clientY]; far = 0; el.setPointerCapture(e.pointerId); } });
  el.addEventListener('pointermove', e => { if (!inside || !drag) return; far += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); yaw += (e.clientX - drag[0]) * .005; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag[1]) * .005)); drag = [e.clientX, e.clientY]; look(); });
  // tap the floor to walk there
  el.addEventListener('pointerup', e => {
    if (!inside || !drag || far > 6) return;
    const b = el.getBoundingClientRect(), ray = new T.Raycaster(), to = new T.Vector3();
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    if (ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), to)) { cam.position.x = Math.max(.6, Math.min(W - .6, to.x)); cam.position.z = Math.max(.6, Math.min(D - .6, to.z)); look(); }
  });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  el.addEventListener('keydown', e => {
    const k = { w:[0,-1], arrowup:[0,-1], s:[0,1], arrowdown:[0,1], a:[-1,0], arrowleft:[-1,0], d:[1,0], arrowright:[1,0] }[e.key.toLowerCase()];
    if (!inside || !k || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const c = Math.cos(yaw), s = Math.sin(yaw), p = cam.position;
    p.x = Math.max(.6, Math.min(W - .6, p.x + (k[0] * c + k[1] * s) * .4));
    p.z = Math.max(.6, Math.min(D - .6, p.z + (-k[0] * s + k[1] * c) * .4));
    look();
  });
  new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; gl.setSize(w, h); fx?.setPixelRatio(gl.getPixelRatio()); fx?.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); if (W) home(); }).observe(host);
  onReady({ update, walk(on) { inside = on; home(); if (on) el.focus(); }, picture() { render(); return el.toDataURL('image/png'); } });
}

const WALLED = new Set(['door','closet','bath','still','window','smallwin','niche','picture','guitar','mirror']);
// where each wall's middle is, how long it is, and its turn so that +z points into the room
const DIRS = (W, D) => [[W/2, 0, W, 0], [W, D/2, D, -Math.PI/2], [W/2, D, W, Math.PI], [0, D/2, D, Math.PI/2]];
