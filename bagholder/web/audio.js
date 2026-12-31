// All sound is made on the spot: a small night-club trio, a phone, and voices that are only vowels.
let ac, out, mus, on = true, timer, beat = 0, nextT = 0, tense = 0, root = 0, note = 0;
export const setMute = m => { on = !m; if (out) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .03); };
export const setTension = v => { tense = v; };
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp).connect(ac.destination);
  mus = ac.createGain(); mus.gain.value = .5; mus.connect(out); nextT = ac.currentTime + .1; timer = setInterval(tick, 60);
  document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
}
export const duck = v => mus && mus.gain.setTargetAtTime(v ? .2 : .5, ac.currentTime, .2);
function tone(f, t, len, { type = 'sine', vol = .2, to = out, slide = 0, cut = 0, a = .005 } = {}) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  let n = o; if (cut) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = cut; o.connect(f2); n = f2; }
  n.connect(g).connect(to); o.start(t); o.stop(t + len + .02);
}
let nb; function noise(t, len, vol, hp, to = out) {
  if (!ac) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * .5); s.stop(t + len);
}
const hz = n => 55 * 2 ** (n / 12), ROOTS = [0, 0, 5, 5, 3, 8, 7, 7], WALK = [0, 3, 7, 10, 12, 10, 7, 5];
function tick() {
  if (!ac || ac.state !== 'running') { if (ac) nextT = ac.currentTime + .1; return; }
  if (nextT < ac.currentTime - .5) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .2) {
    const q = 60 / (96 + tense * 60), t = nextT;
    if (beat % 4 === 0) { root = ROOTS[(beat / 4) % 8]; note = Math.floor(Math.random() * 3); }
    const n = beat % 4 === 0 ? 0 : beat % 4 === 3 ? ROOTS[((beat + 1) / 4) % 8] - root + (Math.random() < .5 ? 1 : -1) : WALK[(note += Math.random() < .7 ? 1 : 2) % 8];
    tone(hz(root + n), t, q * .95, { type: 'triangle', vol: .42, to: mus, cut: 700 });
    noise(t, .09, beat % 2 ? .11 : .05, 6500, mus); noise(t + q * .66, .05, .05, 7500, mus);
    if (Math.random() < .3) [3, 7, 10, 14].forEach((k, i) => tone(hz(root + 24 + k), t + q * .66 + i * .006, .7, { vol: .05, to: mus }));
    if (tense > .6 && beat % 2 === 0) tone(48, t, .18, { vol: .4, slide: 34, to: mus });
    beat++; nextT += q;
  }
}
const now = () => ac ? ac.currentTime : 0;
export const sfx = {
  tap() { tone(520, now(), .05, { type: 'square', vol: .05 }); },
  ring() { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) { const t = now() + k * .5 + i * .04; tone(i % 2 ? 1180 : 940, t, .06, { vol: .13 }); } },
  pickup() { noise(now(), .05, .3, 900); tone(170, now() + .02, .08, { type: 'square', vol: .08 }); },
  drop() { noise(now(), .08, .35, 500); tone(130, now(), .16, { type: 'square', vol: .12, slide: 70 }); },
  hit() { [0, 4, 7].forEach((n, i) => tone(440 * 2 ** (n / 12), now() + i * .05, .22, { vol: .12 })); },
  miss() { tone(190, now(), .28, { type: 'sawtooth', vol: .1, slide: 110, cut: 900 }); },
  sold() { [0, 5, 9, 12, 17].forEach((n, i) => tone(392 * 2 ** (n / 12), now() + i * .065, .4, { type: 'triangle', vol: .16 })); noise(now() + .3, .3, .16, 5000); },
  cash() { tone(1500 + Math.random() * 500, now(), .07, { vol: .06 }); },
  bell() { [660, 1320, 1985].forEach(f => tone(f, now(), 1.6, { vol: .1 })); },
  crash() { noise(now(), 1.1, .4, 120); tone(320, now(), 1.3, { type: 'sawtooth', vol: .2, slide: 40, cut: 1200 }); },
  hush() { tone(880, now(), .5, { vol: .1, slide: 440 }); },
  siren() { for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 830, now() + i * .32, .34, { type: 'triangle', vol: .13 }); },
  gavel() { [0, .28].forEach(d => { noise(now() + d, .07, .5, 300); tone(150, now() + d, .12, { vol: .4, slide: 80 }); }); },
  blip(p) { tone(p * (.9 + Math.random() * .25), now(), .06, { type: 'sawtooth', vol: .07, cut: 850 + Math.random() * 900 }); },
};
