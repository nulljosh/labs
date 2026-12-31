"""The pens every cover shares: sky, glow, clouds, stars, hills, and easing. u runs 0 to 1 once per loop."""
import base64, io, math, os, pathlib, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from art import ROOT, load
W, H, FPS, SECS = 3840, 1646, 30, 10
CX, CY = 1920, 610
OUT = ROOT / '_attic/store-headers'
S = lambda u, n=1, p=0.0: math.sin(math.tau * (n * u + p))
rnd = lambda i: (math.sin(i * 127.1 + 311.7) * 43758.5453) % 1
clamp = lambda t: max(0.0, min(1.0, t))
def ease(t): t = clamp(t); return t * t * (3 - 2 * t)
span = lambda u, a, b: clamp((u - a) / (b - a))
def pop(t): t = clamp(t); c = 1.7; v = t - 1; return 1 + (c + 1) * v ** 3 + c * v * v     # a small overshoot, then rest
hold = lambda u, a, b, c, d: ease(span(u, a, b)) * (1 - ease(span(u, c, d)))                 # up, stay, down
icon = lru_cache(None)(lambda p: load(p))
tile = lambda a: icon(f'{a}/brand/icon-tile.svg')


def sky(*c, id='zs'):
    st = ''.join(f'<stop offset="{i / (len(c) - 1):.3f}" stop-color="{x}"/>' for i, x in enumerate(c))
    return f'<defs><linearGradient id="{id}" x1="0" y1="0" x2="0" y2="1">{st}</linearGradient></defs><rect width="{W}" height="{H}" fill="url(#{id})"/>'
def glow(x, y, r, c, o=.6, id='zg'):
    return f'<defs><radialGradient id="{id}"><stop offset="0" stop-color="{c}" stop-opacity="{o:.3f}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient></defs><circle cx="{x}" cy="{y}" r="{r}" fill="url(#{id})"/>'
def at(inner, x=CX, y=CY, k=1.0, rot=0.0, sx=1.0, sy=1.0, px=512, py=512, o=1.0):
    return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot:.2f}) scale({k * sx:.4f} {k * sy:.4f}) translate({-px} {-py})"' + (f' opacity="{o:.3f}"' if o < 1 else '') + f'>{inner}</g>'
def turn(inner, deg, x, y): return f'<g transform="rotate({deg:.2f} {x} {y})">{inner}</g>'
def shut(inner, cy, b): return f'<g transform="translate(0 {cy * (1 - b):.1f}) scale(1 {b:.3f})">{inner}</g>'
def lid(u, *when):                                                                          # 1 is open; a blink lasts a fifth of a second
    return min([1] + [max(.06, abs(((u - w + .5) % 1 - .5) / .011)) for w in when])
def stars(u, n, y1, seed=0, c='#fff', size=5):
    return ''.join(f'<circle cx="{W * rnd(seed + i):.0f}" cy="{y1 * rnd(seed + i + 400) ** 1.2:.0f}" r="{size * (.5 + rnd(seed + i + 800)):.1f}" fill="{c}" opacity="{.35 + .6 * (.5 + .5 * S(u, 1 + int(3 * rnd(seed + i + 60)), rnd(seed + i + 90))):.2f}"/>' for i in range(n))
def hill(y, amp, n, c, shift=0.0, ph=0.0, amp2=0.3):
    p = ' '.join(f'L{x} {y + amp * S(x / W, n, shift + ph) + amp * amp2 * S(x / W, 2 * n + 1, ph * 2 + .3 + 0 * shift):.1f}' for x in range(0, W + 1, 48))
    return f'<path d="M0 {H} {p} L{W} {H}Z" fill="{c}"/>'
def drift(u, item, n, y, laps=1, off=0.0, pad=500, bob=0.0):                                 # a row of the same thing, always arriving
    L = W + 2 * pad
    return ''.join(f'<g transform="translate({((i + off + laps * u) % n) / n * L - pad:.1f} {y + bob * S(u, 1, i / n):.1f})">{item}</g>' for i in range(n))
def cloud(k=1.0, c='#fff', o=.9): return f'<g transform="scale({k})" fill="{c}" opacity="{o}"><rect x="-190" y="-10" width="380" height="90" rx="45"/><circle cx="-60" cy="-10" r="82"/><circle cx="60" cy="8" r="62"/></g>'
def sheep(u, c='#fff', o=.85): return drift(u, cloud(1.0, c, o), 3, 260, 1, .1) + drift(u, cloud(.62, c, o * .75), 4, 480, 1, .55) + drift(u, cloud(.42, c, o * .6), 5, 130, 1, .3)
def letters(t, x, y, size, c, o=1.0, family='Helvetica Neue', w=700):
    return f'<text x="{x:.0f}" y="{y:.0f}" font-family="{family}, Helvetica, Arial Unicode MS" font-weight="{w}" font-size="{size}" fill="{c}" text-anchor="middle" dominant-baseline="central" opacity="{o:.2f}">{t}</text>'
def falling(u, n, make, seed=0, laps=2, slant=0.0, y1=H):
    out = []
    for i in range(n):
        t = (rnd(seed + i) + (1 + i % laps) * u) % 1
        out.append(make(i, W * 1.1 * rnd(seed + i + 300) - 100 - slant * t * y1, t * (y1 + 200) - 100, t))
    return ''.join(out)
def firs(y, c, n, seed, lo, hi):
    out = []
    for i in range(n):
        x, h = W * (i + .7 * rnd(seed + i)) / n, lo + (hi - lo) * rnd(seed + i + 50)
        out.append(f'M{x:.0f} {y - h:.0f} l{h * .3:.0f} {h} h{-h * .6:.0f}Z M{x:.0f} {y - h * .7:.0f} l{h * .4:.0f} {h} h{-h * .8:.0f}Z')
    return f'<path d="{" ".join(out)}" fill="{c}"/>'
def town(y, c, seed, n=26, lo=90, hi=360, lamp='#FFD27A', u=0.0):                            # a skyline, some of its windows lit
    out, w = [], W / n
    for i in range(n):
        h = lo + (hi - lo) * rnd(seed + i); x = i * w
        out.append(f'<rect x="{x:.0f}" y="{y - h:.0f}" width="{w + 2:.0f}" height="{h + 40:.0f}" fill="{c}"/>')
        for r in range(int(h // 62)):
            for q in range(2):
                k = seed + i * 31 + r * 7 + q
                if rnd(k) > .55: out.append(f'<rect x="{x + w * (.22 + .36 * q):.0f}" y="{y - h + 26 + r * 60:.0f}" width="{w * .2:.0f}" height="30" rx="4" fill="{lamp}" opacity="{.55 + .35 * S(u, 1, rnd(k + 5)):.2f}"/>')
    return ''.join(out)


@lru_cache(None)
def cut(path, size, crop=None, keep=None):
    """A drawing too heavy to redraw 300 times, as a picture. keep(r, g, b, x, y) says which pixels stay."""
    from PIL import Image
    raw = subprocess.run(['rsvg-convert', '-w', '1024', str(ROOT / path)], capture_output=True, check=True).stdout if path.endswith('.svg') else (ROOT / path).read_bytes()
    im = Image.open(io.BytesIO(raw)).convert('RGBA')
    if keep:
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                if not keep(*px[x, y][:3], x, y): px[x, y] = (0, 0, 0, 0)
    if crop: im = im.crop(crop)
    b = io.BytesIO(); im.save(b, 'PNG')
    return f'<image width="{im.width}" height="{im.height}" href="data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}"/>'
