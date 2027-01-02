"""Turns public domain pictures into the app's art: sign figures lifted off the paper, planets cut to their globes.
Needs numpy, pillow, scipy and a compiled scripts/lift.swift. python3 scripts/make_art.py <pictures> <lift binary> [name ...]

Signs: Urania's Mirror, Sidney Hall, 1824 (Library of Congress, via Wikimedia Commons).
Planets and Moon: NASA. Sun SDO 2010-08-19, Mercury PIA11364, Venus PIA00104, Mars PIA00407, Jupiter PIA02873,
Saturn PIA11141, Uranus PIA18182, Neptune PIA01492, Pluto PIA19952, Moon PIA14011."""
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None

SIGNS = 'aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces'.split()
PLANETS = 'sun moon mercury venus mars jupiter saturn uranus neptune pluto'.split()
src, lift, only = sys.argv[1], sys.argv[2], sys.argv[3:]
ASSETS, WEB = 'ios/App/Assets.xcassets', 'web/art'

VIRGO = [
    [(79, 41), (82, 38), (84, 35.5), (87, 34.3), (90, 35), (92, 38), (93, 42), (92.5, 47), (91, 52), (88, 57), (84, 63), (79, 69), (74, 74), (68, 79.5), (62, 84), (57, 87), (55.5, 85.5), (52, 90), (48, 95), (47.5, 91), (50, 86), (54, 79), (58, 74), (63, 68), (67, 62), (71, 56), (76, 53), (79.5, 48)],
    [(50, 13), (60, 13.5), (70, 11), (77, 8), (80.5, 6.5), (82.5, 8), (83, 11), (82, 14), (79.5, 17), (76, 17), (72, 16), (66, 16.5), (62, 18), (57, 18), (53, 15)],
    [(45, 16.5), (47.5, 20), (51, 24), (56, 25.5), (62, 26), (62, 28), (52, 27.5), (44, 30), (36, 31), (28, 30.5), (32, 26.5), (38, 22), (42, 18)],
    [(67, 51), (77, 50), (74, 54), (69, 58.5), (65.5, 65), (60, 72), (56.5, 76), (52, 80), (50, 79), (50, 74.5), (57.5, 70.5), (59.5, 64), (63, 57)], # arm
    [(55.5, 68.5), (56.5, 69.5), (53, 76), (48, 82), (45, 87), (42, 89.5), (38, 87.5), (32.5, 82.5), (33, 80), (39, 77.5), (45, 77), (50, 73.5)]] # wheat

# Neighbours and loose paper the lift brings along, in percent of the lifted figure.
TRIM = {
    'aries': [[(20, 0), (60, 0), (57, 25), (47, 27.8), (40, 26.5), (36, 26), (32.5, 25.6), (30, 26.2), (20, 26.2)]], # the fly, Musca Borealis
    'aquarius': [[(20, 91), (45, 91), (50, 94.5), (52.3, 96.5), (54.5, 98.5), (56.5, 99), (64, 98.4), (64, 100), (20, 100)]], # Piscis Australis
    'pisces': [
        [(45, 28), (41.5, 31.5), (40.2, 33), (38.5, 36), (36.7, 38.2), (34.2, 41.2), (30.6, 43.5), (28.9, 43.8), (28.1, 46.3), (28.3, 50), (28.7, 54.8), (31.4, 56.4), (33.8, 60.6), (34.4, 64.6), (33.2, 67), (31.8, 65.4), (26.5, 65), (22, 66), (22, 80), (25.4, 80.5), (25.6, 78.5), (24.7, 76.5), (25.6, 74.6), (26.8, 74.3), (31.2, 75), (39.9, 75.8), (42.8, 77.9), (50, 77.7), (52.5, 75), (54, 72.7), (57, 71.2), (57.4, 69.4), (59.2, 66.6), (61.6, 66.2), (64, 66), (65, 67.8), (63.3, 69.9), (63.5, 71.8), (65.7, 72.3), (66.1, 76), (68.8, 78.4), (70.7, 78.3), (71.2, 77.6), (75.4, 76.4), (79.3, 75.8), (84, 77.6), (88.5, 79), (89, 80.3), (94.4, 81.4), (97, 76), (94, 70), (70, 60), (57, 25)],
        [(19.5, 38.5), (19, 41), (17.4, 47), (16.5, 51), (14.8, 54.8), (13.8, 57.5), (10, 58), (10, 45), (15, 38.5)],
        [(20.9, 42.5), (19.9, 45.5), (19.2, 50), (18, 53.6), (23, 53.6), (22.2, 50), (21.2, 45.5)]]}

def trim(im, n):
    cut = Image.new('L', im.size, 255); d = ImageDraw.Draw(cut)
    for part in TRIM.get(n, []): d.polygon([(x * im.width / 100, y * im.height / 100) for x, y in part], fill=0)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), cut.filter(ImageFilter.GaussianBlur(1))))
    return box(im)

def box(im): return im.crop(im.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox())

def find(n):
    return next(p for p in (f'{src}/hi-{n}.jpg', f'{src}/{n}.jpg') if os.path.exists(p) and os.path.getsize(p) > 1000)

def mask(im):
    with tempfile.TemporaryDirectory() as d:
        im.save(d + '/a.png'); subprocess.run([lift, d + '/a.png', d + '/m.png'], check=True, capture_output=True)
        return np.asarray(Image.open(d + '/m.png').convert('L').resize(im.size), float) / 255

def card(im):
    """The paper inside the printed border: the biggest bright patch, a little inset."""
    small = im.convert('L').resize((im.width // 2, im.height // 2)); a = np.asarray(small, float)
    b = nd.binary_opening(a > 120, iterations=3); lab, n = nd.label(nd.binary_closing(b, iterations=6))
    k = 1 + np.argmax(nd.sum(b, lab, range(1, n + 1))); ys, xs = np.where(lab == k)
    x0, x1, y0, y1 = [2 * v for v in (*np.percentile(xs, [.5, 99.5]), *np.percentile(ys, [.5, 99.5]))]
    ix, iy = (x1 - x0) * .035, (y1 - y0) * .035
    return im.crop((int(x0 + ix), int(y0 + iy), int(x1 - ix), int(y1 - iy)))

def sign(n):
    im = card(Image.open(find(n)).convert('RGB')); a = np.asarray(im, float)
    # Paper to white: divide by the paper's own colour.
    lum = a.mean(2); paper = np.median(a[lum > np.percentile(lum, 70)], axis=0)
    a = np.clip(a / paper, 0, 1); im = Image.fromarray((a * 255).astype('uint8'))
    m = mask(im)
    if n == 'virgo': # her wings, arm and wheat are as pale as the paper, so they are traced by hand, in percent of the card
        t = Image.new('L', im.size); d = ImageDraw.Draw(t)
        for part in VIRGO: d.polygon([(x * im.width / 100, y * im.height / 100) for x, y in part], fill=255)
        m = np.maximum(m * (m > .5), np.asarray(t.filter(ImageFilter.GaussianBlur(1)), float) / 255)
    solid = m > .5
    lab, k = nd.label(solid); sizes = nd.sum(solid, lab, range(1, k + 1)); keep = np.isin(lab, 1 + np.where(sizes > sizes.max() * .03)[0])
    e = max(1, round(max(im.size) / 700)) # edge work in paper widths, not pixels
    m = m * nd.binary_dilation(keep, iterations=3 * e)
    # Pull the edge in a hair so no paper shows.
    m = nd.gaussian_filter(nd.grey_erosion(m, size=(2 * e + 1, 2 * e + 1)), .8 * e)
    rgb = np.clip((a ** 1.12) * 1.04, 0, 1)
    out = Image.fromarray((np.dstack([rgb, np.clip(m, 0, 1)]) * 255).astype('uint8'), 'RGBA')
    return trim(box(out), n), 1100

def planet(n):
    im = Image.open(find(n)).convert('RGB')
    if max(im.size) > 2400: im.thumbnail((2400, 2400))
    a = np.asarray(im, float) / 255; lum = nd.gaussian_filter(a.max(2), 1.5)
    if n == 'saturn':
        al = np.clip((lum - .03) / .10, 0, 1); lab, k = nd.label(nd.binary_closing(al > .3, iterations=4))
        al = al * nd.binary_dilation(lab == 1 + np.argmax(nd.sum(al > .3, lab, range(1, k + 1))), iterations=2)
        out = Image.fromarray((np.dstack([np.clip(a * 1.15, 0, 1), al]) * 255).astype('uint8'), 'RGBA')
        return box(out), 900
    b = lum > {'sun': .5, 'moon': .1}.get(n, .09); lab, k = nd.label(b); b = lab == 1 + np.argmax(nd.sum(b, lab, range(1, k + 1)))
    b = nd.binary_fill_holes(b); ys, xs = np.where(b); cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    w, h = xs.max() - xs.min(), ys.max() - ys.min(); r = max(w, h) / 2
    if w >= h * .99: cy, cx = nd.center_of_mass(b); r = (b.sum() / np.pi) ** .5 # a full globe: its area beats its edges, which flares and glow push out
    if w < h * .99: # one side is in shadow: line up with the lit edge
        mid = int(cx); cx = xs.max() - r if lum[:, mid:].sum() > lum[:, :mid].sum() else xs.min() + r
    r *= {'sun': .95, 'pluto': .97}.get(n, .98); a = np.clip(a * 1.75, 0, 1) ** .9 if n == 'moon' else a 
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
    al = np.clip(r - np.hypot(xx - cx, yy - cy) + .5, 0, 1); print(n, 'centre', cx, cy, 'r', r, 'of', im.size)
    return Image.fromarray((np.dstack([a, al]) * 255).astype('uint8'), 'RGBA').crop((int(cx - r), int(cy - r), int(cx + r) + 1, int(cy + r) + 1)), 900 if n == 'moon' else 480

for n in only or SIGNS + PLANETS:
    im, size = (sign if n in SIGNS else planet)(n)
    im.thumbnail((size, size), Image.LANCZOS)
    name = ('sign-' if n in SIGNS else '') + n; d = f'{ASSETS}/{name}.imageset'
    os.makedirs(d, exist_ok=True); os.makedirs(WEB, exist_ok=True)
    im.save(f'{d}/{name}.png', optimize=True)
    open(f'{d}/Contents.json', 'w').write(json.dumps({"images": [{"idiom": "universal", "filename": name + ".png"}], "info": {"author": "xcode", "version": 1}, "properties": {"compression-type": "lossy"}}) + '\n')
    w = im.copy(); w.thumbnail((720, 720), Image.LANCZOS); w.save(f'{WEB}/{name}.webp', quality=82, method=6)
    print(name, im.size, os.path.getsize(f'{d}/{name}.png') // 1024, 'KB')
