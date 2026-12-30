// The 3D view of the planner's room. Units are feet; plan x,y becomes x,z and up is y.
// Every model is built with its back toward -z, then turned a quarter at a time.
import * as T from 'three';
import { add } from './room-models.js';
import { stage } from './stage.js';
import { H, buildRoom } from './room-build.js';

export function start(host, onReady) {
  const { gl, el, scene, cam, orbit, paintNow, size } = stage(host, '3D view of your room');
  let stuff = new T.Group(), walls = [], W = 0, D = 0, inside = false, yaw = 0, pitch = 0, drag = null, far = 0;

  function render() {
    // from outside, drop whichever walls stand between you and the room
    const p = cam.position, out = [p.z < 0, p.x > W, p.z > D, p.x < 0];
    walls.forEach((w, i) => { w.visible = inside || !out[i]; });
    if (walls.top) walls.top.visible = walls.dome.visible = inside;
    paintNow();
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
    const built = buildRoom(room);
    walls = built.walls;
    stuff.add(built.group);
    walls.top = add(stuff, new T.BoxGeometry(W, .1, D), '#e4e1da', W/2, H + .05, D/2);
    stuff.add(new T.HemisphereLight('#eef2ff', '#6b6259', .32));
    const bulb = new T.PointLight('#ffe6c2', 78, 0, 2);
    bulb.position.set(W * .55, H - .9, D * .5); bulb.castShadow = true; bulb.shadow.mapSize.set(2048, 2048); bulb.shadow.bias = -.003; bulb.shadow.radius = 5;
    stuff.add(bulb);
    const dome = add(stuff, new T.SphereGeometry(.6, 32, 12, 0, 7, Math.PI / 2, Math.PI / 2), new T.MeshBasicMaterial({ color:'#fff4dc' }), W * .55, H, D * .5);
    dome.scale.y = .5; dome.castShadow = false; walls.dome = dome;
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
  size(() => { if (W) home(); });
  onReady({ update, walk(on) { inside = on; home(); if (on) el.focus(); }, picture() { render(); return el.toDataURL('image/png'); } });
}
