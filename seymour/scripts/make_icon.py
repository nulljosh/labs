"""Draws the Seymour icon: a lion whose mane is the sun. Run from the repo: python3 scripts/make_icon.py
Writes icon.svg, brand/icon-tile.svg (no corners), brand/mark.svg, the app's 1024, the .icon bundle and the web favicons."""
import json, math, os, subprocess
from PIL import Image

C = (512, 548)

def rays(n, inner, outer, width, turn=0.0, lean=0.0):
    """Flame-shaped rays, each a curved petal."""
    d = ''
    for i in range(n):
        a = math.radians(turn + i * 360 / n)
        p = lambda r, off: (C[0] + r * math.cos(a + math.radians(off)), C[1] + r * math.sin(a + math.radians(off)))
        w = width
        b0, b1, tip = p(inner, -w), p(inner, w), p(outer, lean)
        c0, c1 = p((inner + outer) / 2, -w * 1.15), p((inner + outer) / 2, w * 1.05)
        d += f'M{b0[0]:.1f} {b0[1]:.1f}Q{c0[0]:.1f} {c0[1]:.1f} {tip[0]:.1f} {tip[1]:.1f}Q{c1[0]:.1f} {c1[1]:.1f} {b1[0]:.1f} {b1[1]:.1f}Z'
    return d

stars = [(96, 120, 9), (212, 62, 5), (930, 96, 8), (826, 44, 5), (972, 236, 5), (52, 286, 5), (60, 900, 6), (968, 884, 7), (140, 980, 5), (886, 984, 5)]
star = lambda x, y, r: f'<path d="M{x} {y-r*2.2}Q{x} {y} {x+r*2.2} {y}Q{x} {y} {x} {y+r*2.2}Q{x} {y} {x-r*2.2} {y}Q{x} {y} {x} {y-r*2.2}Z"/>'

DEFS = '''<defs>
<radialGradient id="sky" cx="50%" cy="54%" r="75%"><stop offset="0" stop-color="#3f86ff"/><stop offset=".6" stop-color="#1b4fc4"/><stop offset="1" stop-color="#071338"/></radialGradient>
<radialGradient id="back" gradientUnits="userSpaceOnUse" cx="512" cy="548" r="500"><stop offset=".5" stop-color="#ff7a1a"/><stop offset="1" stop-color="#f0401c"/></radialGradient>
<radialGradient id="front" gradientUnits="userSpaceOnUse" cx="512" cy="500" r="430"><stop offset=".5" stop-color="#ffc63a"/><stop offset="1" stop-color="#ff8a1c"/></radialGradient>
<radialGradient id="face" gradientUnits="userSpaceOnUse" cx="450" cy="420" r="420"><stop offset="0" stop-color="#fff0b0"/><stop offset=".55" stop-color="#ffd458"/><stop offset="1" stop-color="#ffae2b"/></radialGradient>
<linearGradient id="nose" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a2c1a"/><stop offset="1" stop-color="#4a1410"/></linearGradient>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#7a1c06" flood-opacity=".45"/></filter>
</defs>'''

def lion():
    ear = lambda s: f'<g transform="translate({512+s*246} 300) rotate({s*36})"><ellipse rx="74" ry="78" fill="url(#front)"/><ellipse cy="8" rx="40" ry="44" fill="#e8591a"/></g>'
    eye = lambda s: f'<ellipse cx="{512+s*98}" cy="532" rx="33" ry="40" fill="#1b1230"/><circle cx="{512+s*98+11}" cy="517" r="12.5" fill="#fff"/><circle cx="{512+s*98-10}" cy="547" r="6" fill="#fff" opacity=".7"/>'
    whisk = lambda s: ''.join(f'<circle cx="{512+s*x}" cy="{y}" r="6.5" fill="#c9701a"/>' for x, y in ((92, 668), (122, 656), (114, 690)))
    return f'''<g filter="url(#soft)"><path d="{rays(16, 250, 500, 13.5, 11.25, 7)}" fill="url(#back)"/></g>
<g filter="url(#soft)">{ear(-1)}{ear(1)}</g>
<g filter="url(#soft)"><path d="{rays(16, 220, 412, 13.5, 0, 7)}" fill="url(#front)"/></g>
<circle cx="512" cy="548" r="262" fill="url(#front)"/>
<g filter="url(#soft)"><path d="M512 318C650 318 744 410 744 540C744 690 640 782 512 782S280 690 280 540C280 410 374 318 512 318Z" fill="url(#face)"/></g>
<path d="M512 352A56 56 0 1 0 560 436A44 44 0 1 1 512 352Z" transform="rotate(-18 512 400)" fill="#1c4ab4"/>
<path d="M384 470Q416 446 452 462M640 470Q608 446 572 462" fill="none" stroke="#e07a14" stroke-width="15" stroke-linecap="round"/>
{eye(-1)}{eye(1)}
<ellipse cx="366" cy="618" rx="40" ry="26" fill="#ff8a3a" opacity=".55"/><ellipse cx="658" cy="618" rx="40" ry="26" fill="#ff8a3a" opacity=".55"/>
<path d="M512 616C540 590 656 604 656 690C656 748 584 772 512 772S368 748 368 690C368 604 484 590 512 616Z" fill="#fff6dc"/>
<path d="M512 654C490 654 452 622 458 600C463 584 561 584 566 600C572 622 534 654 512 654Z" fill="url(#nose)"/><ellipse cx="494" cy="603" rx="18" ry="6" fill="#fff" opacity=".45"/>
<path d="M512 652V676M512 676C506 706 462 708 450 684M512 676C518 706 562 708 574 684" fill="none" stroke="#4a1410" stroke-width="13" stroke-linecap="round"/>
{whisk(-1)}{whisk(1)}'''

def svg(rounded):
    clip = '<clipPath id="tile"><rect width="1024" height="1024" rx="230"/></clipPath>' if rounded else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{DEFS.replace('</defs>', clip + '</defs>')}
<g{' clip-path="url(#tile)"' if rounded else ''}><rect width="1024" height="1024" fill="url(#sky)"/><g fill="#dce8ff">{''.join(star(*s) for s in stars)}</g>{lion()}</g></svg>\n'''

def mark():
    """One ink: the sun mane and the face, with the features cut out."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1096"><mask id="m"><path fill="#fff" d="M0 0H1024V1096H0Z"/><circle cx="512" cy="548" r="296" fill="#000"/></mask><path mask="url(#m)" fill="currentColor" d="{rays(16, 276, 500, 11.3, 0, 7)}"/><path fill="currentColor" fill-rule="evenodd" d="M512 292a256 256 0 1 0 0 512a256 256 0 1 0 0-512ZM414 488a36 44 0 1 1 0 88a36 44 0 1 1 0-88ZM610 488a36 44 0 1 1 0 88a36 44 0 1 1 0-88ZM512 668C486 668 446 634 452 610C458 594 566 594 572 610C578 634 538 668 512 668ZM436 690C470 736 554 736 588 690L570 676C546 708 478 708 454 676Z"/></svg>\n'''

def png(src, out, size, flat=True):
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), src, '-o', out], check=True)
    if flat: Image.open(out).convert('RGB').save(out)

def write(p, s):
    os.makedirs(os.path.dirname(p) or '.', exist_ok=True); open(p, 'w').write(s)

if __name__ == '__main__':
    write('icon.svg', svg(True)); write('brand/icon-tile.svg', svg(False)); write('brand/mark.svg', mark())
    png('brand/icon-tile.svg', 'brand/icon-1024.png', 1024)
    # Icon Composer: the sky is the fill, the lion is a layer with its own alpha.
    write('brand/layer.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{DEFS}{lion()}</svg>')
    os.makedirs('ios/App/AppIcon.icon/Assets', exist_ok=True)
    png('brand/layer.svg', 'ios/App/AppIcon.icon/Assets/lion.png', 1024, flat=False); os.remove('brand/layer.svg')
    write('ios/App/AppIcon.icon/icon.json', json.dumps({
        "fill": {"linear-gradient": ["extended-srgb:0.247,0.525,1.000,1.0", "extended-srgb:0.050,0.160,0.480,1.0"]},
        "groups": [{"layers": [{"image-name": "lion.png", "name": "lion", "glass": False}], "shadow": {"kind": "none", "opacity": 0}, "specular": False, "translucency": {"enabled": False, "value": 0}}],
        "supported-platforms": {"squares": "shared"}}, indent=2) + '\n')
    os.makedirs('web', exist_ok=True)
    write('web/icon.svg', svg(True)); write('web/favicon.svg', svg(True)); write('web/mark.svg', mark())
    png('icon.svg', 'web/favicon-32.png', 32, flat=False); png('brand/icon-tile.svg', 'web/apple-touch-icon.png', 180)
