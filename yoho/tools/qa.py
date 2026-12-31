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
    ready = "!document.querySelector('#go').disabled"
    page.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function(ready, timeout=60000)

    said = lambda: page.inner_text("#say")
    lines = lambda: page.locator("#log div").count()
    dead = lambda: page.locator("#log div.dead").count()

    def frame():
        page.wait_for_timeout(150)
        frames.append(Image.open(io.BytesIO(page.locator("#try").screenshot())).convert("RGB"))

    def ask(sentence):
        page.fill("#q", sentence)
        page.press("#q", "Enter")
        page.wait_for_timeout(50)

    def press(label):
        page.get_by_role("button", name=label, exact=True).click()
        page.wait_for_timeout(500)

    frame()
    check("starts with three lines, one old", (lines(), dead()) == (3, 1), (lines(), dead()))
    press("Go")
    check("the first question answers", said() == "nimble: kind web, stars 4", said())
    frame()
    press("save")
    check("save adds a line", lines() == 4 and "Done" in said(), (lines(), said()))
    frame()
    press("change")
    check("change crosses out the old line", lines() == 5 and dead() == 2, (lines(), dead()))
    frame()
    press("ask")
    check("ask answers", said() == "nimble: kind web, stars 4", said())
    frame()
    press("forget")
    check("forget adds a line", lines() == 6 and dead() >= 3, (lines(), dead()))
    frame()
    press("tidy up")
    check("tidy up leaves only live lines", (lines(), dead()) == (2, 0), (lines(), dead()))
    frame()
    press("pull the plug")
    check("half a line is cut off", lines() == 2 and "cut off" in said(), (lines(), said()))
    frame()
    ask("show kind sort by kind")
    check("show keeps only what was asked", said() == "pan: kind ios\nbugle: kind web", said())
    frame()
    ask("frobnicate the thing")
    check("a bad sentence explains itself", "say" in said() or "expected" in said() or "don't know" in said(), said())
    ask("save <b> with x 1")
    check("typed text stays text", page.locator("#log b").count() == 0, page.inner_html("#log"))

    moving = open_page(900, 900, motion="no-preference")
    moving.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
    moving.wait_for_function("document.querySelector('#tour').textContent.includes('Stop')", timeout=60000)
    moving.wait_for_function("document.querySelector('#say').textContent.includes('new line at the bottom')", timeout=30000)
    check("the tour plays by itself", moving.locator("#log div").count() == 4, moving.locator("#log div").count())
    moving.wait_for_function("document.querySelector('#say').textContent.includes('Your turn')", timeout=60000)
    check("the tour ends with only live lines", moving.locator("#log .dead, #log .torn").count() == 0,
          moving.inner_text("#log"))
    moving.click("#tour")
    moving.click("#q")
    check("a touch stops the tour", "Watch" in moving.inner_text("#tour"), moving.inner_text("#tour"))
    moving.close()

    page.locator("#try").screenshot(path=f"{shots}/try.png")
    page.locator(".three").screenshot(path=f"{shots}/three.png")

    page.locator("#write").scroll_into_view_if_needed()
    page.click("#write")
    page.click("#squeeze")
    check("footer buttons work", page.inner_text("#count") != "", page.inner_text("#count"))

    for href in page.eval_on_selector_all("a[href]", "a => [...new Set(a.map(x => x.href))]"):
        if href.startswith("mailto:") or "#" in href:
            continue
        ours = "https://github.com/nulljosh/labs/"
        if href.startswith((ours + "blob/main/yoho/", ours + "tree/main/yoho/")):  # GitHub limits robots, so look in the repo
            check(f"file {href}", (pathlib.Path(SITE).parent / href.split("/main/yoho/")[1]).exists())
            continue
        status = page.request.get(href).status
        check(f"link {href}", status == 200, status)

    for path, name in (("/", "home"), ("/book/", "book"), ("/docs/", "docs"), ("/brand/", "brand")):
        for width, height, scheme in ((390, 844, "light"), (1280, 800, "light"), (1280, 800, "dark")):
            view = open_page(width, height, scheme)
            view.goto(base + path, wait_until="load", timeout=60000)
            if path == "/":
                view.wait_for_function(ready, timeout=60000)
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
