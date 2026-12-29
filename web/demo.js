// The demo runs the real yoho.py in Pyodide, on an in-memory disk.
const $ = id => document.getElementById(id);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

addEventListener("load", async () => {
  let py;
  try {
    py = await loadPyodide();
    const source = await fetch("/yoho.py");
    if (!source.ok) throw new Error("yoho.py missing");
    py.FS.writeFile("yoho.py", await source.text());
    py.runPython(`
import json
from yoho import DB
db = DB("demo.log")

def run(action, key, text):
    global db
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
    with open("demo.log", "ab") as f:
        f.write(b'9c1f04ab\\t["half", {"wr')
    db.close()
    db = DB("demo.log")
    return "Wrote half a line, then reopened. The broken line was cut off."

def view():
    lines, at = [], 0
    with open("demo.log", "rb") as f:
        for line in f:
            live = any(at < a < at + len(line) for a, n in db.index.values())
            lines.append([line.decode().rstrip().replace("\\t", "  "), live])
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

for i, (k, kind) in enumerate([("nimble", "web"), ("pan", "ios"), ("nimble", "mac")]):
    db.put(k, {"kind": kind})
`);
  } catch (e) {
    console.error(e); $("say").textContent = "Python did not load. Check your connection and reload.";
    return;
  }

  const run = py.globals.get("run"), view = py.globals.get("view");
  const draw = () => {
    const [lines, index] = JSON.parse(view());
    $("log").innerHTML = lines.map(([text, live]) => `<div${live ? "" : ' class="dead"'}>${esc(text)}</div>`).join("");
    $("index").innerHTML = index.map(([k, at, n]) => `<div>${esc(k)}  ${at}  ${n}</div>`).join("");
    $("log").scrollTop = $("log").scrollHeight;
  };
  const act = action => {
    try { $("say").textContent = run(action, $("key").value, $(action === "query" ? "q" : "doc").value); }
    catch (e) { $("say").textContent = "That did not work: " + e.message.trim().split("\n").pop(); }
    draw();
  };
  $("f").onsubmit = e => { e.preventDefault(); act("put"); };
  for (const b of $("f").querySelectorAll("button")) {
    b.disabled = false;
    if (b.type === "button") b.onclick = () => act(b.dataset.do);
  }
  $("ask").onsubmit = e => { e.preventDefault(); act("query"); };
  $("ask").querySelector("button").disabled = false;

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
  $("say").textContent = "Ready. Put the same key twice and watch the old line fade.";
  draw();
});
