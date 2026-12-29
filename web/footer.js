// The footer is the database drawn as rock: new layers land on top, compaction squeezes out stale ones.
(() => {
  const canvas = document.getElementById("rock"), ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tones = ["#ffd21f", "#7fd0ff", "#0d6bbd", "#c4362f", "#14456f"];
  const H = 22;
  let layers = [], width = 0, frame = 0;

  const live = () => new Set(Object.values(Object.fromEntries(layers.map((l, i) => [l.key, i]))));

  function draw() {
    frame = 0;
    const ratio = devicePixelRatio || 1, height = canvas.clientHeight;
    width = canvas.clientWidth;
    canvas.width = width * ratio; canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const fresh = live();
    let moving = false;
    layers.forEach((l, i) => {
      const home = height - (i + 1) * H;
      l.y = still ? home : l.y + (home - l.y) * .22;
      if (Math.abs(l.y - home) > .5) moving = true; else l.y = home;
      // an old layer goes flat grey: a faded colour looks muddy
      ctx.fillStyle = fresh.has(i) ? tones["abcde".indexOf(l.key)] : getComputedStyle(canvas).getPropertyValue("--line");
      ctx.beginPath();
      ctx.moveTo(0, l.y + H);
      for (let x = 0; x <= width + 40; x += 40) ctx.lineTo(x, l.y + Math.sin(x / 130 + l.seed) * 4);
      ctx.lineTo(width + 40, l.y + H + 6);
      ctx.lineTo(0, l.y + H + 6);
      ctx.fill();
      ctx.fillStyle = !fresh.has(i) ? getComputedStyle(canvas).color : "ab".includes(l.key) ? "#062a4a" : "#fff";
      ctx.font = "12px ui-monospace, Menlo, monospace";
      ctx.fillText(l.key, 16 + (i * 53) % Math.max(width - 32, 1), l.y + 16);
    });
    document.getElementById("count").textContent = `${layers.length} layers, ${fresh.size} live`;
    if (moving) frame = requestAnimationFrame(draw);
  }
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };

  function write() {
    if ((layers.length + 1) * H > canvas.clientHeight) squeeze();
    const key = "abcde"[Math.floor(Math.random() * 5)];
    layers.push({ key, y: -H, seed: Math.random() * 6 });
    redraw();
  }
  function squeeze() {
    const fresh = live();
    layers = layers.filter((_, i) => fresh.has(i));
    redraw();
  }
  canvas.onclick = write;
  document.getElementById("write").onclick = write;
  document.getElementById("squeeze").onclick = squeeze;
  addEventListener("resize", redraw);
  for (const key of "abcdeacb") layers.push({ key, y: -H, seed: Math.random() * 6 });
  layers.forEach((l, i) => l.y = canvas.clientHeight - (i + 1) * H);
  redraw();
})();
