// The demo runs the real shale.py in Pyodide, on an in-memory disk.
const $ = id => document.getElementById(id);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

addEventListener("load", async () => {
  let py;
  try {
    py = await loadPyodide();
    const source = await fetch("/shale.py");
    if (!source.ok) throw new Error("shale.py missing");
    py.FS.writeFile("shale.py", await source.text());
    py.runPython(`
import json
from shale import DB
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
    with open("demo.log", "ab") as f:
        f.write(b'["half", {"wr')
    db.close()
    db = DB("demo.log")
    return "Wrote half a line, then reopened. The broken line was cut off."

def view():
    live = {at: key for key, (at, size) in db.index.items()}
    lines, at = [], 0
    with open("demo.log", "rb") as f:
        for line in f:
            lines.append([line.decode().rstrip(), at in live])
            at += len(line)
    return json.dumps([lines, [[k, a, n] for k, (a, n) in db.index.items()]])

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
    try { $("say").textContent = run(action, $("key").value, $("doc").value); }
    catch (e) { $("say").textContent = "That did not work: " + e.message.trim().split("\n").pop(); }
    draw();
  };
  $("f").onsubmit = e => { e.preventDefault(); act("put"); };
  for (const b of $("f").querySelectorAll("button")) {
    b.disabled = false;
    if (b.type === "button") b.onclick = () => act(b.dataset.do);
  }
  $("say").textContent = "Ready. Put the same key twice and watch the old line fade.";
  draw();
});
