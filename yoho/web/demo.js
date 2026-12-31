// The demo runs the real Yoho, built for the browser, on a pretend disk.
const $ = id => document.getElementById(id);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => still.matches ? Promise.resolve() : new Promise(done => setTimeout(done, ms));

// The tour stops for good the moment a person touches the demo.
let touring = 0, touched = false;
const rest = () => { touring++; $("tour").textContent = "\u25B6 Watch"; };
for (const kind of ["pointerdown", "keydown"]) {
  $("try").addEventListener(kind, e => { if (!e.target.closest("#tour")) { touched = true; rest(); } });
}

addEventListener("load", async () => {
  let yoho;
  try {
    const found = await fetch("/yoho.wasm");
    if (!found.ok) throw new Error("yoho.wasm missing");
    yoho = (await WebAssembly.instantiate(await found.arrayBuffer())).instance.exports;
  } catch (e) {
    console.error(e); $("say").textContent = "Yoho did not load. Check your connection and reload.";
    return;
  }

  const run = (what, text = "") => {
    const asked = new TextEncoder().encode(JSON.stringify([what, text]));
    const at = yoho.yoho_alloc(asked.length);
    new Uint8Array(yoho.memory.buffer, at, asked.length).set(asked);
    const size = yoho.yoho_run(at, asked.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(yoho.memory.buffer, yoho.yoho_answer(), size)));
  };

  // Draw the file, and mark what changed so it can move.
  let seen = null;
  const draw = lines => {
    const now = new Map(), count = {};
    $("log").innerHTML = lines.map(([text, live, torn]) => {
      const id = text + "#" + (count[text] = (count[text] || 0) + 1);
      now.set(id, live);
      const moved = !seen ? "" : !seen.has(id) ? "new" : seen.get(id) && !live ? "died" : "";
      // the checksum is for Yoho, not for people
      return `<div class="${torn ? "torn" : live ? "live" : "dead"} ${moved}">${esc(text.slice(10) || text)}</div>`;
    }).join("");
    seen = now;
    $("log").scrollTop = $("log").scrollHeight;
  };

  const answer = (what, text) => {
    const got = run(what, text);
    $("say").textContent = got.said;
    $("say").classList.toggle("failed", !!got.failed);
    draw(got.lines);
  };
  const leave = async rows => { rows.forEach(row => row.classList.add("gone")); if (rows.length) await wait(380); };
  let last = Promise.resolve();  // one move at a time, in the order asked
  const act = (what, text = "") => last = last.then(async () => {
    if (/^\s*(tidy|compact)/i.test(text)) await leave([...$("log").querySelectorAll(".dead")]);
    answer(what, text);
  }).catch(console.error);

  $("f").onsubmit = e => { e.preventDefault(); act("say", $("q").value); };
  for (const b of $("try").querySelectorAll("[data-say]")) {
    b.disabled = false;
    b.onclick = () => { $("q").value = b.dataset.say; act("say", b.dataset.say); };
  }
  $("crash").disabled = $("go").disabled = false;
  $("crash").onclick = () => act("crash");

  // The tour: the same box, typed in for you, slowly enough to follow.
  const steps = [
    ["save bugle with kind web and stars 5", "Saved. A write is one new line at the bottom."],
    ["change pan with stars 2", "Changed. The old line is crossed out, never edited."],
    ["where stars over 3", null],
    ["forget nimble", "Forgetting adds a line too."],
    ["tidy up", "Tidied. Only the lines still in use are left. Your turn."],
  ];
  const tour = async () => {
    const me = ++touring;
    $("tour").textContent = "\u25A0 Stop";
    seen = null;
    await act("reset");
    for (const [sentence, caption] of steps) {
      await wait(900);
      for (let n = 1; n <= sentence.length && me === touring; n++) { $("q").value = sentence.slice(0, n); await wait(30); }
      if (me !== touring) return;
      await act("say", sentence);
      if (me !== touring) return;
      if (caption) $("say").textContent = caption;
      await wait(2200);
    }
    if (me === touring) rest();
  };
  $("tour").disabled = false;
  $("tour").onclick = () => $("tour").textContent.endsWith("Stop") ? rest() : tour();

  answer("reset");
  $("say").classList.remove("loading");
  $("say").textContent = "Ready. Type a sentence, or tap one below.";
  if (!still.matches) setTimeout(() => { if (!touched && !touring) tour(); }, 900);
});
