// The demo runs the real yoho.py in Pyodide, on an in-memory disk.
const $ = id => document.getElementById(id);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => still.matches ? Promise.resolve() : new Promise(done => setTimeout(done, ms));

// The tour stops for good the moment a person touches the demo, even while Python loads.
let touring = 0, touched = false;
const rest = () => { touring++; const b = $("tour"); b.textContent = "\u25B6 Watch"; };
for (const kind of ["pointerdown", "keydown"]) {
  $("try").addEventListener(kind, e => { if (!e.target.closest("#tour")) { touched = true; rest(); } });
}

addEventListener("load", async () => {
  let py;
  try {
    py = await loadPyodide();
    const source = await fetch("/yoho.py");
    if (!source.ok) throw new Error("yoho.py missing");
    py.FS.writeFile("yoho.py", await source.text());
    py.runPython(`
import json, os
from yoho import DB
db = DB("demo.log")

def seed():
    for k, kind in [("nimble", "web"), ("pan", "ios"), ("nimble", "mac")]:
        db.put(k, {"kind": kind})

def run(action, key, text):
    global db
    if action == "reset":
        db.close()
        for name in ("demo.log", "demo.log.idx"):
            if os.path.exists(name):
                os.remove(name)
        db = DB("demo.log")
        seed()
        return "Start: three writes, one of them already replaced."
    if action == "tear":
        with open("demo.log", "ab") as f:
            f.write(b'9c1f04ab\\t["half", {"wr')
        return "The power dies halfway through a write."
    if action == "put":
        doc = json.loads(text)
        if not isinstance(doc, dict):
            raise ValueError('a document looks like {"a": 1}')
        db.put(key, doc)
        return "Added one line to the end of the log."
    if action == "get":
        doc = db.get(key)
        return "Nothing under that key." if doc is None else "Read one line: " + json.dumps(doc)
    if action == "delete":
        db.put(key, None)
        return "Deleting adds a line too: the key with no document."
    if action == "compact":
        db.compact()
        return "Copied the live lines to a new file and swapped it in."
    if action == "query":
        return json.dumps(db.query(text))
    db.close()
    db = DB("demo.log")
    return "Wrote half a line, then reopened. The broken line was cut off."

def view():
    lines, at = [], 0
    with open("demo.log", "rb") as f:
        for line in f:
            keys = [k for k, (a, n) in db.index.items() if at < a < at + len(line)]
            lines.append([line.decode().rstrip().replace("\\t", "  "), keys, not line.endswith(b"\\n")])
            at += len(line)
    return json.dumps([lines, [[k, a, n] for k, (a, n) in db.index.items()]])

poems = [("p1", "Low tide", "ada", 5), ("p2", "Bus 99", "ada", 2), ("p3", "Cedar", "lin", 4), ("p4", "First snow", "ada", 4)]
library = DB("library.log")
library.put_all({"ada": {"name": "Ada"}, "lin": {"name": "Lin"},
    **{k: {"title": t, "author": a, "stars": s} for k, t, a, s in poems}})

def both(sql, yoho):
    import sqlite3
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE people (id, name)")
    con.execute("CREATE TABLE poems (id, title, author, stars)")
    con.executemany("INSERT INTO people VALUES (?, ?)", [("ada", "Ada"), ("lin", "Lin")])
    con.executemany("INSERT INTO poems VALUES (?, ?, ?, ?)", poems)
    theirs = [{"title": t, "stars": s} for t, s in con.execute(sql)]
    return json.dumps([theirs, library.query(yoho)])

jars = DB("jars.log")
jars.put_all({"rent": {"dollars": 100}, "food": {"dollars": 0}})
with open("jars.log", "rb") as f:
    settled = f.read()
jars.put_all({"rent": {"dollars": 60}, "food": {"dollars": 40}})
jars.close()
with open("jars.log", "rb") as f:
    move = f.read()[len(settled):]

def plug(cut):
    with open("jars.log", "wb") as f:
        f.write(settled + move[:cut])
    jars = DB("jars.log")
    found = [jars.get(k)["dollars"] for k in ("rent", "food")]
    jars.close()
    return json.dumps([move.decode().replace("\\t", " ").rstrip(), len(move), *found])

seed()
`);
  } catch (e) {
    console.error(e); $("say").textContent = "Python did not load. Check your connection and reload.";
    return;
  }

  const run = py.globals.get("run"), view = py.globals.get("view");

  // Draw the log and the index, and mark what changed so it can move.
  let lines = new Map(), spots = new Map(), drawn = false;
  const draw = () => {
    const [log, index] = JSON.parse(view()), now = new Map(), seen = {};
    $("log").innerHTML = log.map(([text, keys, torn]) => {
      const id = text + "#" + (seen[text] = (seen[text] || 0) + 1), live = keys.length > 0;
      now.set(id, live);
      const moved = !drawn ? "" : !lines.has(id) ? "new" : lines.get(id) && !live ? "died" : "";
      const cls = [torn ? "torn" : live ? "live" : "dead", moved].join(" ");
      return `<div class="${cls}" data-keys="${esc(JSON.stringify(keys))}">${esc(text)}</div>`;
    }).join("");
    $("index").innerHTML = index.map(([k, at, n]) => {
      const cls = drawn && spots.get(k) !== `${at} ${n}` ? "new" : "";
      return `<div class="${cls}" data-key="${esc(k)}">${esc(k)}  ${at}  ${n}</div>`;
    }).join("");
    lines = now; spots = new Map(index.map(([k, at, n]) => [k, `${at} ${n}`])); drawn = true;
    $("log").scrollTop = $("log").scrollHeight;
  };

  // Light up the lines and index rows that hold these keys.
  const flash = keys => {
    const rows = [...$("index").children].filter(row => keys.includes(row.dataset.key));
    const held = [...$("log").children].filter(row => JSON.parse(row.dataset.keys).some(k => keys.includes(k)));
    for (const row of [...rows, ...held]) { row.classList.remove("new", "hit"); void row.offsetWidth; row.classList.add("hit"); }
    if (held.length) $("log").scrollTop = held[0].offsetTop - $("log").offsetTop - 16;
  };

  const leave = async rows => { rows.forEach(row => row.classList.add("gone")); if (rows.length) await wait(380); };
  const call = action => {
    try { return [run(action, $("key").value, $(action === "query" ? "q" : "doc").value), true]; }
    catch (e) { return ["That did not work: " + e.message.trim().split("\n").pop(), false]; }
  };
  const perform = async action => {
    if (action === "compact") await leave([...$("log").querySelectorAll(".dead")]);
    if (action === "crash") {
      $("say").textContent = call("tear")[0];
      draw();
      await wait(1100);
      await leave([...$("log").querySelectorAll(".torn")]);
    }
    const [said, fine] = call(action);
    $("say").textContent = said;
    draw();
    if (fine && action === "get") flash([$("key").value]);
    if (fine && action === "query") {
      const found = JSON.parse(said);
      if (Array.isArray(found)) flash(found.map(d => d._key));
    }
  };
  let last = Promise.resolve();  // one move at a time, in the order asked
  const act = action => last = last.then(() => perform(action)).catch(console.error);

  $("f").onsubmit = e => { e.preventDefault(); act("put"); };
  for (const b of $("f").querySelectorAll("button")) {
    b.disabled = false;
    if (b.type === "button") b.onclick = () => act(b.dataset.do);
  }
  $("ask").onsubmit = e => { e.preventDefault(); act("query"); };
  $("ask").querySelector("button").disabled = false;

  // Touch a line or an index row to see what it is.
  $("log").onclick = e => {
    const row = e.target.closest("#log > div");
    if (!row) return;
    const keys = JSON.parse(row.dataset.keys);
    flash(keys);
    $("say").textContent = keys.length
      ? "Live. A checksum, then " + keys.join(", ") + " and what it holds. The index points here."
      : "An old line. Nothing points to it, and compaction will drop it.";
  };
  $("index").onclick = e => {
    const row = e.target.closest("[data-key]");
    if (!row) return;
    const [at, size] = spots.get(row.dataset.key).split(" ");
    flash([row.dataset.key]);
    $("say").textContent = `${row.dataset.key} is ${size} bytes, starting at byte ${at}. Reading it touches nothing else.`;
  };

  // The tour: the same buttons, pressed for you, slowly enough to follow.
  const steps = [
    ["put", "bugle", '{"kind": "web"}', "A write is one new line on top. Nothing under it is touched."],
    ["put", "nimble", '{"kind": "ios"}', "Same key again: the old line fades. It is still on disk."],
    ["query", 'where kind = "ios"', null, "Ask top to bottom. The matches light up."],
    ["crash", null, null, "The power died halfway. The broken line is cut off."],
    ["compact", null, null, "Compaction keeps what is live and drops the rest. Your turn."],
  ];
  const type = async (field, text, me) => {
    for (let n = 1; n <= text.length && me === touring; n++) { $(field).value = text.slice(0, n); await wait(24); }
  };
  const tour = async () => {
    const me = ++touring;
    $("tour").textContent = "\u25A0 Stop";
    await act("reset");
    for (const [action, first, second, caption] of steps) {
      await wait(900);
      if (action === "query") await type("q", first, me);
      else if (first) { await type("key", first, me); await type("doc", second, me); }
      if (me !== touring) return;
      await act(action);
      if (me !== touring) return;
      $("say").textContent = caption;
      await wait(1800);
    }
    if (me === touring) rest();
  };
  $("tour").disabled = false;
  $("tour").onclick = () => $("tour").textContent.endsWith("Stop") ? rest() : tour();

  const both = py.globals.get("both"), plug = py.globals.get("plug");
  $("both").disabled = false;
  $("both").onclick = async () => {
    $("both").disabled = true;
    $("same").textContent = "Loading SQLite.";
    try {
      await py.loadPackage("sqlite3");
      const [theirs, ours] = JSON.parse(both($("sql").textContent, $("yoho").textContent));
      const list = rows => rows.map(r => `${r.title} (${r.stars})`).join(", ");
      $("same").textContent = `SQLite: ${list(theirs)}. Yoho: ${list(ours)}.`
        + (list(theirs) === list(ours) ? " Same answer." : " They disagree, which is a bug.");
    } catch (e) { console.error(e); $("same").textContent = "SQLite did not load. Check your connection and try again."; }
    $("both").disabled = false;
  };
  const cut = () => {
    const at = +$("cut").value, [text, size, rent, food] = JSON.parse(plug(at));
    $("cut").max = size;
    $("bytes").innerHTML = esc(text.slice(0, at)) + `<span class="lost">${esc(text.slice(at))}</span>`;
    $("rent").textContent = "$" + rent; $("food").textContent = "$" + food; $("total").textContent = "$" + (rent + food);
    $("woke").textContent = at === size ? "All " + size + " bytes landed. The move happened."
      : `The power died after ${at} of ${size} bytes. The move never happened, and nothing is lost.`;
  };
  $("cut").disabled = false;
  $("cut").oninput = cut;
  cut();
  $("cut").value = Math.floor($("cut").max / 2);  // start with a torn line on show
  cut();
  $("say").classList.remove("loading");
  $("say").textContent = "Ready. Put the same key twice and watch the old line fade.";
  draw();
  if (!still.matches) setTimeout(() => { if (!touched && !touring) tour(); }, 900);
});
