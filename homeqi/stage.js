// The renderer, camera and soft shadows that the room and house views share.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function stage(host, label) {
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
  el.setAttribute('aria-label', label);
  host.append(el);
  const orbit = new OrbitControls(cam, el);
  orbit.enableDamping = false; orbit.maxPolarAngle = 1.45; orbit.minDistance = 5; orbit.maxDistance = 60;
  return {
    gl, el, scene, cam, orbit,
    paintNow() { if (fx) fx.render(); else gl.render(scene, cam); },
    size(then) { new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; gl.setSize(w, h); fx?.setPixelRatio(gl.getPixelRatio()); fx?.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); then(); }).observe(host); },
  };
}
