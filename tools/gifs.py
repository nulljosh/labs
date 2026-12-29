# Records the two README GIFs from the built site, on a fake clock so they come out the same way.
import io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE, DOCS = ROOT / "site", ROOT / "docs"

def save(frames, ms, name, width):
    frames = [f.resize((width, round(f.height * width / f.width)), Image.LANCZOS) for f in frames]
    # one palette from moments across the whole film, so red and green both survive
    mix = Image.new("RGB", (width, frames[0].height * 6))
    for i in range(6):
        mix.paste(frames[i * (len(frames) - 1) // 5], (0, i * frames[0].height))
    pal = mix.convert("P", palette=Image.ADAPTIVE, colors=128)
    out = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    out[0].save(DOCS / name, save_all=True, append_images=out[1:], duration=ms, loop=0, optimize=True)
    print(name, len(out), "frames", (DOCS / name).stat().st_size // 1024, "KB")

def grab(target):
    return Image.open(io.BytesIO(target.screenshot())).convert("RGB")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")

    page = browser.new_page(viewport={"width": 900, "height": 900}, color_scheme="light")
    page.clock.install()
    page.goto((SITE / "index.html").as_uri())
    page.add_style_tag(content="nav,.skip,footer::after,footer::before,.controls a{display:none}.reveal{opacity:1!important;transform:none!important;transition:none!important}html{scroll-behavior:auto!important}")
    sim = page.locator(".sim")
    sim.scroll_into_view_if_needed()
    page.clock.run_for(3000)
    frames = []
    def film(seconds):
        for _ in range(int(seconds * 8)):
            page.clock.run_for(125)
            frames.append(grab(sim))
    film(2)
    page.click("#b-dead"); film(3)
    page.click("#b-guard"); film(4)
    page.click("#b-guard"); page.click("#b-dead"); film(4)
    save(frames, 125, "demo.gif", 720)
    page.close()

    page = browser.new_page(viewport={"width": 900, "height": 770}, color_scheme="light")
    page.clock.install()
    page.goto((SITE / "demo.html").as_uri())
    page.clock.run_for(16000)
    frames = []
    for _ in range(48):
        page.clock.run_for(500)
        frames.append(grab(page))
    save(frames, 220, "dashboard.gif", 720)
    browser.close()
