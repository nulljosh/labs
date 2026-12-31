// Real people, printed: flat steps of light, an ink outline, and arms that do something.
import * as T from './vendor/three.min.js';
import { clone } from './vendor/SkeletonUtils.js';
const steps = new T.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, T.RedFormat); steps.needsUpdate = true;
const printed = new Map(), inks = new Map();
const print = m => { if (!printed.has(m)) printed.set(m, new T.MeshToonMaterial({ map: m.map, color: 0xe4dcd6, gradientMap: steps, transparent: false, alphaTest: m.transparent || m.alphaTest ? .45 : 0, side: m.transparent || m.alphaTest ? T.DoubleSide : T.FrontSide })); return printed.get(m); };
function ink(geo) {
  geo.computeBoundingBox(); const b = geo.boundingBox, big = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), unit = big > 20 ? 100 : 1;
  if (!inks.has(unit)) { const m = new T.MeshBasicMaterial({ color: 0x1b2440, side: T.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${(.0045 * unit).toFixed(4)};`); }; m.customProgramCacheKey = () => 'ink' + unit; inks.set(unit, m); }
  return inks.get(unit);
}
export function dressUp(o) {
  const all = []; o.traverse(m => { if (m.isMesh) all.push(m); });
  all.forEach(m => { const see = m.material.transparent || m.material.alphaTest; m.material = print(m.material); m.castShadow = true; m.frustumCulled = false; if (see || !m.isSkinnedMesh) return; const l = new T.SkinnedMesh(m.geometry, ink(m.geometry)); l.position.copy(m.position); l.quaternion.copy(m.quaternion); l.scale.copy(m.scale); l.bind(m.skeleton, m.bindMatrix); l.frustumCulled = false; m.parent.add(l); });
}
const A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3(), Q = new T.Quaternion(), P = new T.Quaternion(), W = new T.Quaternion();
function aim(bone, child, out, up, fwd, th, side) { // point a bone, in the person's own left/up/forward
  bone.updateWorldMatrix(true, true); A.setFromMatrixPosition(bone.matrixWorld); B.setFromMatrixPosition(child.matrixWorld).sub(A).normalize();
  D.set(Math.cos(th) * out * side + Math.sin(th) * fwd, up, -Math.sin(th) * out * side + Math.cos(th) * fwd).normalize(); Q.setFromUnitVectors(B, D); bone.getWorldQuaternion(W); bone.parent.getWorldQuaternion(P); bone.quaternion.copy(P.invert().multiply(Q.multiply(W)));
}
export function pose(o) {
  const b = {}; o.traverse(n => { if (n.isBone) b[n.name.replace(/^Bip\d+[_ ]?/, '').replace(/ /g, '_')] = n; }); if (!b.L_UpperArm || !b.L_Forearm || !b.L_Hand || !b.R_UpperArm) return null;
  return (how, t) => { const th = o.rotation.y; [['L', 1], ['R', -1]].forEach(([k, side], i) => {
    const u = b[k + '_UpperArm'], f = b[k + '_Forearm'], h = b[k + '_Hand'], w = Math.sin(t * 5 + i * 2), high = how === 'shout' && Math.sin(t * .7 + i * 2.6) > -.35;
    if (how === 'panic') { aim(u, f, .8, .3 + w * .05, .35, th, side); aim(f, h, -.8, .62, -.12 + w * .06, th, side); }
    else if (high) { aim(u, f, .45, .75, .35 + w * .12, th, side); aim(f, h, .05 + w * .22, 1, .2, th, side); } else if (how === 'phone' && k === 'R') { aim(u, f, .4, -.75, .45, th, side); aim(f, h, -.42, .85, -.05, th, side); }
    else if (how === 'phone') { aim(u, f, .3, -.9, .2, th, side); aim(f, h, -.35, -.05 + w * .12, .9, th, side); } else { aim(u, f, .13, -1, .02, th, side); aim(f, h, .04, -1, .16, th, side); }
  }); };
}
// A real left hand off one of the models: fingers closed, the whole sleeve kept, posed once and left still.
export function grip(src, curl = { x: 0, y: 0, z: 1 }, bend = [.95, 1.15, .7], thumb = [.25, .35, .4]) {
  const o = clone(src.scene), b = {}; o.traverse(n => { if (n.isBone) b[n.name.replace(/^Bip\d+[_ ]?/, '').replace(/ /g, '_')] = n; });
  const ax = new T.Vector3(curl.x, curl.y, curl.z); [0, 1, 2, 3, 4].forEach(f => ['', '1', '2'].forEach((j, i) => b[`L_Finger${f}${j}`]?.rotateOnAxis(ax, (f ? bend : thumb)[i]))); o.updateMatrixWorld(true);
  const hand = b.L_Hand, at = new T.Vector3(), turn = new T.Quaternion(); hand.getWorldPosition(at); hand.getWorldQuaternion(turn).invert(); const out = new T.Group();
  o.traverse(m => {
    if (!m.isSkinnedMesh) return; const keep = new Set(m.skeleton.bones.map((n, i) => /L[_ ](Hand|Finger|Forearm|UpperArm)/.test(n.name) ? i : -1)), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, uv = m.geometry.attributes.uv, ix = m.geometry.index, pos = [], uvs = [], idx = [], seen = new Map(), p = new T.Vector3();
    const mine = i => { let best = 'getX'; for (const k of ['getY', 'getZ', 'getW']) if (sw[k](i) > sw[best](i)) best = k; return keep.has(si[best](i)); };
    const put = i => { if (!seen.has(i)) { m.getVertexPosition(i, p); m.localToWorld(p).sub(at).applyQuaternion(turn); seen.set(i, pos.length / 3); pos.push(p.x, p.y, p.z); uvs.push(uv.getX(i), uv.getY(i)); } return seen.get(i); };
    for (let t = 0; t < ix.count; t += 3) { const q = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]; if (q.every(mine)) idx.push(...q.map(put)); }
    if (!idx.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); const near = print(m.material).clone(); near.color.set(0x7d6a60); out.add(new T.Mesh(g, near), // held this close to the lamp it needs less light
      new T.Mesh(g, ink(g)));
  }); return out;
}
