#!/usr/bin/env python3
"""App Store screenshots the way Echo's look: the app's own colours, a few plain words, the real screen in a dark rim.

python3 scripts/store-covers/shots.py OUT app:kind screen.png "First line|second line" [screen.png "..."] ...
kind is iphone (1320x2868), wide and ipadwide (on their side), ipad (2064x2752) or mac (2880x1800). A third line after another | is small, for "With Echo Pro".
Colours come from the app's cover in covers.py, light way up on one picture and the other way up on the next.
"""
import base64, html, io, math, pathlib, re, subprocess, sys
import covers
from PIL import Image
SIZE = dict(wide=(2868, 1320), ipadwide=(2752, 2064), iphone=(1320, 2868), ipad=(2064, 2752), mac=(2880, 1800))
#            words size, first line at, screen width, screen top, corner, rim
LAYOUT = dict(wide=(112, 190, 2140, 300, 90, 18), ipadwide=(128, 230, 2280, 350, 60, 22), iphone=(124, 250, 1080, 640, 150, 20), ipad=(136, 230, 1700, 610, 74, 22), mac=(116, 170, 2320, 400, 30, 0))
OWN = dict(plain=('#4C9BFF', '#1578FF', '#0A4FC0'), davey=('#2B62D6', '#123A8C', '#0A1F55'), mailbag=('#4AA8FF', '#1F7DEB', '#0D55BD'), comfrey=('#8A6BFF', '#6A45E0', '#4B2BB0'), arbutus=('#36B37A', '#1B8A58', '#0E5E3C'), eponym=('#4BA6FA', '#2378D8', '#174F9C'), dusk=('#F2743F', '#B23A5E', '#2A1650'))


def colours(app):
    if app in OWN: return OWN[app]
    svg = covers.APPS[app](.5); g = re.search(r'<linearGradient id="zs".*?</linearGradient>', svg, re.S)[0]
    return re.findall(r'stop-color="(#[0-9a-fA-F]{6})"', g)
def light(c): r, g, b = (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)); return (.2126 * r ** 2.2 + .7152 * g ** 2.2 + .0722 * b ** 2.2)


def embed(path, w):
    path, _, box = path.partition('@'); im = Image.open(path).convert('RGB')                    # shot.png@.11,.06,.89,.94 keeps only that part
    if box: a = [float(v) for v in box.split(',')]; im = im.crop((round(a[0] * im.width), round(a[1] * im.height), round(a[2] * im.width), round(a[3] * im.height)))
    h = round(w * im.height / im.width); b = io.BytesIO(); im.resize((w, h), Image.LANCZOS).save(b, 'PNG')
    return base64.b64encode(b.getvalue()).decode(), h


def tile(app, kind, screen, words, n, out):
    W, H = SIZE[kind]; size, y0, w, top, r, rim = LAYOUT[kind]; c = colours(app); c = c if n % 2 == 0 else c[::-1]
    data, h = embed(screen, w); x = (W - w) / 2; lines = words.split('|'); big, small = lines[:2], lines[2:]
    ink = '#fff' if light(c[0]) < .42 else '#14161C'; one = len(big) == 1
    if kind in ('mac', 'wide', 'ipadwide'): big, y0 = [' '.join(big)], 190
    stops = ''.join(f'<stop offset="{i / (len(c) - 1):.2f}" stop-color="{k}"/>' for i, k in enumerate(c))
    a = math.radians(24 if n % 2 else -24); m = W * .5
    rings = ''.join(f'<circle cx="{W * (.96 if n % 2 else .04):.0f}" cy="{H * .16:.0f}" r="{W * (.16 + .13 * i):.0f}" fill="none" stroke="{ink}" stroke-width="{W * .004:.1f}" opacity="{.16 - .024 * i:.3f}"/>' for i in range(6))
    text = ''.join(f'<text x="{W / 2}" y="{y0 + (size * .55 if one and kind not in ("mac", "wide", "ipadwide") else 0) + i * size * 1.12:.0f}" font-family="Helvetica Neue" font-weight="700" letter-spacing="-2.5" font-size="{size}" fill="{ink}" text-anchor="middle">{html.escape(l)}</text>' for i, l in enumerate(big))
    text += ''.join(f'<text x="{W / 2}" y="{y0 + len(big) * size * 1.12 - size * .28:.0f}" font-family="Helvetica Neue" font-weight="500" font-size="{size * .42:.0f}" fill="{ink}" opacity=".85" text-anchor="middle">{html.escape(l)}</text>' for l in small)
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><defs><linearGradient id="b" x1="{.5 - math.sin(a) / 2:.2f}" y1="0" x2="{.5 + math.sin(a) / 2:.2f}" y2="1">{stops}</linearGradient><filter id="s" x="-20%" y="-10%" width="140%" height="130%"><feGaussianBlur stdDeviation="{W * .018:.0f}"/></filter><clipPath id="c"><rect x="{x}" y="{top}" width="{w}" height="{h}" rx="{r}"/></clipPath></defs>
<rect width="{W}" height="{H}" fill="url(#b)"/>{rings}{text}<rect x="{x - rim}" y="{top - rim + W * .02:.0f}" width="{w + 2 * rim}" height="{h + 2 * rim}" rx="{r + rim}" fill="#000" opacity=".4" filter="url(#s)"/><rect x="{x - rim}" y="{top - rim}" width="{w + 2 * rim}" height="{h + 2 * rim}" rx="{r + rim}" fill="#0B0C10"/><g clip-path="url(#c)"><image x="{x}" y="{top}" width="{w}" height="{h}" href="data:image/png;base64,{data}"/></g></svg>'''
    p = subprocess.run(['rsvg-convert', '--unlimited'], input=svg.encode(), capture_output=True, check=True)
    f = out / f'{n + 1:02d}.png'; Image.open(io.BytesIO(p.stdout)).convert('RGB').save(f); return f


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); app, kind = sys.argv[2].split(':'); a = sys.argv[3:]
    for old in out.glob('*.png'): old.unlink()
    for n in range(0, len(a), 2): print(tile(app, kind, a[n], a[n + 1], n // 2, out))
