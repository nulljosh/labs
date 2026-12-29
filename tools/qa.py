"""QA the Yoho site in real Chrome. Usage: qa.py <url|local> <shots dir> [gif path]"""
import functools
import io
import json
import pathlib
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from PIL import Image
from playwright.sync_api import sync_playwright

SITE = str(pathlib.Path(__file__).resolve().parent.parent / "web")
base, shots = sys.argv[1], sys.argv[2]
gif = sys.argv[3] if len(sys.argv) > 3 else None

if base == "local":
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=SITE))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"

failed, frames = [], []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  -> {detail}"))
    if not ok:
        failed.append(name)


with sync_playwright() as p:
    args = []
    if "--resolve" in sys.argv:  # reach a new name without asking this Mac's DNS
        args.append(f"--host-resolver-rules=MAP yoho.jaybulb.com {sys.argv[sys.argv.index('--resolve') + 1]}")
    browser = p.chromium.launch(channel="chrome", args=args)
    errors = []

    def open_page(width, height, scheme="light", motion="reduce"):  # still, so checks need no timers
        page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=scheme,
                                reduced_motion=motion)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("response", lambda r: r.status >= 400 and errors.append(f"{r.status} {r.url}"))
        return page

    page = open_page(900, 900)
    page.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function("!document.querySelector('#ask button').disabled", timeout=180000)

    say = lambda: page.inner_text("#say")
    lines = lambda: page.locator("#log div").count()
    dead = lambda: page.locator("#log div.dead").count()

    def frame():
        page.wait_for_timeout(150)
        frames.append(Image.open(io.BytesIO(page.locator("#try").screenshot())).convert("RGB"))

    def press(label):
        page.locator("#f button", has_text=label).click()

    frame()
    check("starts with three lines, one old", (lines(), dead()) == (3, 1), (lines(), dead()))
    page.locator("#ask button").click()
    check("default query answers", say() == '[{"kind": "mac", "_key": "nimble"}]', say())
    frame()
    page.fill("#key", "bugle")
    page.fill("#doc", '{"kind": "web"}')
    press("Put")
    check("put adds a line", lines() == 4 and "Added" in say(), (lines(), say()))
    frame()
    press("Get")
    check("get reads it back", say() == 'Read one line: {"kind": "web"}', say())
    press("Delete")
    check("delete adds a line", lines() == 5 and dead() >= 2, (lines(), dead()))
    frame()
    press("Compact")
    check("compact leaves only live lines", (lines(), dead()) == (2, 0), (lines(), dead()))
    frame()
    press("Crash mid-write")
    check("half a line is cut off", lines() == 2 and "cut off" in say(), (lines(), say()))
    frame()
    page.fill("#q", "sort kind | select _key, kind")
    page.press("#q", "Enter")
    check("Enter asks, does not put", say().startswith('[{"_key": "pan"') and lines() == 2, (lines(), say()))
    frame()
    page.fill("#q", "frobnicate")
    page.locator("#ask button").click()
    check("a bad query explains itself", "unknown word" in say(), say())
    page.fill("#doc", "[1]")
    press("Put")
    check("a bad document explains itself", "a document looks like" in say() and lines() == 2, say())

    page.locator("#log div").first.click()
    check("a line explains itself", "Live." in say() or "old line" in say(), say())
    page.locator("#index div").first.click()
    check("an index row explains itself", "starting at byte" in say(), say())

    moving = open_page(900, 900, motion="no-preference")
    moving.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
    moving.wait_for_function("document.querySelector('#tour').textContent.includes('Stop')", timeout=180000)
    moving.wait_for_function("document.querySelector('#say').textContent.includes('new line on top')", timeout=30000)
    check("the tour plays by itself", moving.locator("#log div").count() == 4, moving.locator("#log div").count())
    moving.wait_for_function("document.querySelector('#say').textContent.includes('broken line')", timeout=60000)
    moving.wait_for_function("document.querySelector('#say').textContent.includes('Your turn')", timeout=30000)
    check("the tour ends with only live lines", moving.locator("#log .dead, #log .torn").count() == 0,
          moving.inner_text("#log"))
    moving.click("#tour")
    moving.click("#key")
    check("a touch stops the tour", "Watch" in moving.inner_text("#tour"), moving.inner_text("#tour"))
    moving.close()

    page.locator("#both").click()
    page.wait_for_function("/answer|bug|did not/.test(document.querySelector('#same').textContent)", timeout=180000)
    said = page.inner_text("#same")
    check("SQL and Yoho agree", said == "SQLite: Low tide (5), First snow (4). Yoho: Low tide (5), First snow (4). Same answer.", said)

    seen = page.evaluate("""() => { const s = document.querySelector('#cut'), out = [];
        for (let i = 0; i <= +s.max; i++) { s.value = i; s.oninput();
          out.push(['#rent', '#food'].map(q => document.querySelector(q).textContent).join(' ')); }
        return out; }""")
    check("every cut is all or nothing", set(seen[:-1]) == {"$100 $0"} and seen[-1] == "$60 $40" and len(seen) > 40,
          (len(seen), sorted(set(seen))))
    page.locator(".plug").screenshot(path=f"{shots}/plug.png")
    page.locator(".three").screenshot(path=f"{shots}/three.png")

    page.locator("#write").scroll_into_view_if_needed()
    page.click("#write")
    page.click("#squeeze")
    check("footer buttons work", page.inner_text("#count") != "", page.inner_text("#count"))

    for href in page.eval_on_selector_all("a[href]", "a => [...new Set(a.map(x => x.href))]"):
        if href.startswith("mailto:") or "#" in href:
            continue
        ours = "https://github.com/nulljosh/yoho/"
        if href.startswith((ours + "blob/main/", ours + "tree/main/")):  # GitHub limits robots, so look in the repo
            check(f"file {href}", (pathlib.Path(SITE).parent / href.split("/main/")[1]).exists())
            continue
        status = page.request.get(href).status
        check(f"link {href}", status == 200, status)

    for path, name in (("/", "home"), ("/book/", "book"), ("/docs/", "docs"), ("/brand/", "brand")):
        for width, height, scheme in ((390, 844, "light"), (1280, 800, "light"), (1280, 800, "dark")):
            view = open_page(width, height, scheme)
            view.goto(base + path, wait_until="load", timeout=60000)
            if path == "/":
                view.wait_for_function("!document.querySelector('#ask button').disabled", timeout=180000)
            wide = view.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(f"{name} {width} {scheme} fits the width", wide <= 0, wide)
            view.screenshot(path=f"{shots}/{name}-{width}-{scheme}.png", full_page=True)
            if (path, width, scheme) == ("/", 1280, "light"):
                view.set_viewport_size({"width": 1200, "height": 630})
                view.screenshot(path=f"{shots}/og.png")
            view.close()
    page = open_page(1000, 900)
    page.goto(base + "/brand/", wait_until="load")
    page.evaluate("document.fonts.ready")
    check("Burgess loads", page.evaluate("[400,600,700,800].every(w => document.fonts.check(w + ' 20px Burgess'))"))
    wide = """() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#kern'));
        return Math.max(...[...r.getClientRects()].map(b => b.width)); }"""
    on = page.evaluate(wide)
    page.locator("#kern").screenshot(path=f"{shots}/kern-on.png")
    page.click("#toggle")
    off = page.evaluate(wide)
    page.locator("#kern").screenshot(path=f"{shots}/kern-off.png")
    check("kerning tightens the line", on < off, (on, off))
    check("six swatches", page.locator("#swatches > div").count() == 6)
    page.set_viewport_size({"width": 1024, "height": 700})
    page.set_content('<link rel="icon" href="data:,">' + "".join(f'<img src="{base}/icon.svg" width="{n}" style="border-radius:22.5%;margin:8px">' for n in (512, 128, 64, 32, 16)))
    page.wait_for_timeout(500)
    page.screenshot(path=f"{shots}/icon.png")
    browser.close()

check("no page errors", not errors, json.dumps(errors[:5]))

if gif:
    width = max(f.width for f in frames)
    height = max(f.height for f in frames)
    pad = []
    for f in frames:
        sheet = Image.new("RGB", (width, height), "white")
        sheet.paste(f, (0, 0))
        sheet.thumbnail((760, 2000), Image.LANCZOS)
        pad.append(sheet.convert("P", palette=Image.ADAPTIVE, colors=64))
    pad[0].save(gif, save_all=True, append_images=pad[1:], duration=1600, loop=0, optimize=True)
    print("gif", gif, len(pad), "frames")

print("FAILED:" if failed else "ALL PASS", ", ".join(failed))
sys.exit(1 if failed else 0)
