"""Covers, one function per app. See covers.py."""
from draw import *



def arbutus(u):
    d, e = icon('arbutus/icon.svg'); leaves, pot = ''.join(e[:90]), e[91] + e[92] + e[93] + e[98] + e[99] + e[100]
    snake = ''.join(f'<path d="M{x} 0 q-46 {-h * .5:.0f} {t} {-h} q{40 - t} {h * .5:.0f} {60 - t * .4:.0f} {h}Z" fill="{c}"/><path d="M{x + 26} -20 q-10 {-h * .45:.0f} {t * .8 - 6:.0f} {-h * .8:.0f}" stroke="#D8F0A0" stroke-width="9" fill="none"/>' for x, h, t, c in ((-150, 420, -60, '#1E8F4A'), (40, 460, 70, '#1E8F4A'), (-70, 600, -10, '#2BB05E'), (-10, 520, 40, '#23A052')))
    cactus = '<rect x="-90" y="-430" width="180" height="450" rx="90" fill="#2BB05E"/><path d="M-90 -190 h-50 q-50 0 -50 -50 v-70 M90 -240 h50 q50 0 50 -50 v-70" fill="none" stroke="#2BB05E" stroke-width="76" stroke-linecap="round"/>' + ''.join(f'<path d="M{x} -370 V0" stroke="#1E8F4A" stroke-width="10" stroke-linecap="round"/>' for x in (-45, 0, 45)) + '<circle cx="0" cy="-440" r="44" fill="#FF7FAE"/><circle cx="0" cy="-440" r="18" fill="#FFE45C"/>'
    potty = lambda c, c2: f'<path d="M-190 40 H190 L150 300 H-150Z" fill="{c}"/><rect x="-215" y="-20" width="430" height="84" rx="30" fill="{c2}"/>'
    side = lambda x, k, art, c, c2, p: f'<g transform="translate({x} 890) scale({k})"><g transform="rotate({2.2 * S(u, 1, p):.2f})">{art}</g>{potty(c, c2)}</g>'
    rays = ''.join(f'<path d="M0 0 L2600 -150 V150Z" fill="#fff" opacity=".22" transform="rotate({i * 30 + 30 * u:.1f})"/>' for i in range(12))
    fly = f'<g transform="translate({2680 + 260 * S(u):.0f} {330 + 90 * S(u, 2):.0f}) rotate({12 * S(u, 1, .2):.0f})"><g transform="scale({.35 + .65 * abs(S(u, 9)):.2f} 1)"><path d="M0 0 C-30 -110 -150 -110 -120 -20 C-150 50 -60 80 0 0 C30 -110 150 -110 120 -20 C150 50 60 80 0 0Z" fill="#FFB52E"/></g><rect x="-9" y="-50" width="18" height="90" rx="9" fill="#33150C"/></g>'
    return f'<defs>{d}</defs>' + sky('#E9FBFF', '#B8ECFF', '#8FDCF2') + f'<g transform="translate({CX} 560)">{rays}</g>' + f'<rect y="1160" width="{W}" height="500" fill="#3FBF8A"/><rect y="1160" width="{W}" height="40" fill="#7FE0B4"/><rect y="1400" width="{W}" height="300" fill="#2FA877"/>' + side(700, 1.02, snake, '#2F7BFF', '#5B9BFF', .1) + side(3120, .98, cactus, '#FFC52E', '#FFDA6B', .5) + side(1220, .62, cactus, '#FF7FAE', '#FFA4C6', .3) + side(2620, .62, snake, '#7C5CFF', '#A18BFF', .8) + at('<ellipse cx="512" cy="1010" rx="330" ry="36" fill="#06351B" opacity=".18"/>' + turn(leaves, 2.4 * S(u), 512, 640) + pot + shut(''.join(e[94:98]), 810, lid(u, .28, .74)), y=645, k=1.06) + fly


def homeqi(u):
    d, e = tile('homeqi'); a = 360 * ease(span(u, .05, .95))
    lantern = '<path d="M0 -700 V-150" stroke="#FFD27A" stroke-width="10"/><rect x="-60" y="-160" width="120" height="34" rx="12" fill="#FFC64A"/><ellipse rx="170" ry="140" fill="#FF4B33"/><ellipse rx="100" ry="140" fill="#FF7A4F"/><ellipse rx="34" ry="140" fill="#FFA36B"/><rect x="-60" y="126" width="120" height="34" rx="12" fill="#FFC64A"/><path d="M-26 160 V270 M0 160 V300 M26 160 V270" stroke="#FFC64A" stroke-width="12" stroke-linecap="round"/>'
    lan = ''.join(f'<g transform="translate({x} -120) rotate({3.4 * S(u, 1, p):.2f}) translate(0 {y}) scale({k})">{glow(0, 0, 420, "#FFB04A", .55, f"zl{x}")}{lantern}</g>' for x, y, k, p in ((330, 620, 1.05, 0), (860, 480, .8, .3), (2980, 480, .8, .6), (3510, 620, 1.05, .2)))
    petals = falling(u, 34, lambda i, x, y, t: f'<ellipse cx="{x + 90 * S(t, 2, rnd(i)):.0f}" cy="{y:.0f}" rx="26" ry="15" fill="#FFC1B3" opacity=".85" transform="rotate({360 * t + 90 * rnd(i):.0f} {x + 90 * S(t, 2, rnd(i)):.0f} {y:.0f})"/>', 7, 2, .25)
    return f'<defs>{d}</defs>' + sky('#F0573A', '#C22A17', '#8E1508') + glow(CX, 600, 1500, '#FFB04A', .55) + lan + at(e[0] + turn(''.join(e[1:11]), a, 512, 512) + ''.join(e[11:13]) + f'<g transform="translate(0 {8 * S(u, 2):.1f})">{"".join(e[13:])}</g>', y=610, k=1.0) + petals


def flamingo(u):
    d, e = icon('flamingo/web/brand/icon.svg')
    bird = lambda p: '<path d="M600 1100 C420 960 340 820 380 690 C430 540 660 560 660 400 C660 300 560 260 500 320" fill="none" stroke="#7A0E3A" stroke-width="130" stroke-linecap="round" opacity=".18" transform="translate(0 22)"/>' + e[6] + f'<g transform="rotate({4 * S(u, 1, p):.2f} 640 430)">{e[7]}{e[8]}{e[9]}{shut(e[10] + e[11] + e[12], 300, lid(u, (.3 + p) % 1, (.77 + p) % 1))}</g>'
    waves = ''.join(f'<rect x="{(rnd(i) * W + 120 * S(u, 1, rnd(i + 5))):.0f}" y="{1050 + 460 * rnd(i + 9) ** 1.3:.0f}" width="{120 + 320 * rnd(i + 3):.0f}" height="12" rx="6" fill="{"#FFD9A0" if i % 3 == 0 else "#7FF0F4"}" opacity="{.35 + .3 * S(u, 2, rnd(i + 7)):.2f}"/>' for i in range(46))
    palm = lambda x, k, m, p: f'<g transform="translate({x} 1080) scale({m * k} {k})"><path d="M-20 20 C10 -260 70 -480 190 -660" fill="none" stroke="#8E1F5C" stroke-width="46" stroke-linecap="round"/><g transform="translate(190 -660) rotate({4 * S(u, 1, p):.2f})">' + ''.join(f'<path d="M0 0 C120 -110 280 -90 400 60 C270 10 130 20 0 0Z" fill="#8E1F5C" transform="rotate({a})"/>' for a in (-150, -105, -60, -15, 30, 160, 195)) + '</g></g>'
    wade = lambda art, x, y: f'<clipPath id="zw{x}"><rect width="{W}" height="{y}"/></clipPath><g clip-path="url(#zw{x})">{art}</g>' + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{70 + 230 * p:.0f}" ry="{12 + 34 * p:.0f}" fill="none" stroke="#D8FBFF" stroke-width="9" opacity="{.9 * (1 - p):.2f}"/>' for i in range(3) for p in [(i / 3 + 2 * u) % 1])
    bands = ''.join(f'<rect y="{y}" width="{W}" height="{h}" fill="#FF5C8A"/>' for y, h in ((780, 14), (842, 22), (914, 30)))
    return f'<defs>{d}</defs>' + sky('#FF8A3D', '#FF5C8A', '#FF4F8B') + sheep(u, '#FFD0A8', .45) + glow(CX, 640, 1400, '#FFE08A', .75) + f'<circle cx="{CX}" cy="640" r="470" fill="#FFC93A"/>' + bands + f'<rect y="1000" width="{W}" height="700" fill="#12B6C9"/>' + waves + palm(420, 1.12, 1, 0) + palm(3420, 1.12, -1, .4) + palm(120, .8, 1, .6) + wade(at(bird(.4), x=1010, y=880, k=.5, sx=-1), 960, 1090) + wade(at(bird(.7), x=2830, y=880, k=.5), 2880, 1090) + wade(at(bird(0), x=CX + 40, y=650 + 8 * S(u, 2), k=1.12), 1915, 1190) + hill(1380, 22, 2, '#0E9FB3', S(u) * .02) + hill(1500, 18, 3, '#0B8A9E', -S(u) * .02, .4)


def elah(u):
    d, e = tile('elah'); out = ''
    for i, c in enumerate(('#FF6B5E', '#FFB03A', '#FFE45C', '#5FD08A', '#5AAEFF')):
        r = 1290 - i * 104; L = math.pi * r; k = ease(span(u, .03 + .04 * i, .34 + .04 * i)); o = 1 - ease(span(u, .9, .985))
        out += f'<path d="M{CX - r} 1330 A{r} {r} 0 0 1 {CX + r} 1330" fill="none" stroke="{c}" stroke-width="100" stroke-dasharray="{L:.0f}" stroke-dashoffset="{L * (1 - k):.0f}" opacity="{.92 * o:.2f}"/>'
    dove = lambda f: f'<path d="M-90 10 Q-20 -30 60 0 Q110 -30 130 0 Q90 20 60 44 Q-20 70 -120 40Z" fill="#fff"/><path d="M-30 6 Q-90 {-150 * f:.0f} 20 {-190 * f:.0f} Q70 {-70 * f:.0f} 40 10Z" fill="#E8EEFF"/>'
    x = -200 + (W + 400) * u
    return f'<defs>{d}</defs>' + sky('#0B1650', '#26308A', '#5560C8') + stars(u, 130, 900, 41, size=6) + out + glow(CX, 860, 900, '#FFF2B0', .75 + .1 * S(u, 2)) + f'<g transform="translate({x:.0f} {360 + 70 * S(u, 2):.0f}) scale(.8)">{dove(S(u, 12))}</g>' + hill(1240, 60, 1, '#1A2272', ph=.15) + hill(1380, 40, 2, '#121A5C', ph=.5) + at(''.join(e[6:]), y=860 + 8 * S(u), k=1.06, py=810)


@lru_cache(None)
def fish():
    """The fish, from the icon's own cells."""
    rows = re.search(r'FISH = """(.*?)"""', (ROOT / 'sockeye/scripts/icon.py').read_text(), re.S)[1].split(); c = dict(R='#F04A34', D='#C42618', P='#FF8A6A', G='#639048', E='#FFFFFF')
    return [(x, y, c[k]) for y, row in enumerate(rows) for x, k in enumerate(row) if k != '.']
@lru_cache(None)
def life():
    """Gliders on a board that wraps, for as long as it takes them to come home."""
    w, h, live = 64, 32, set()
    for gx in range(4):
        for gy in range(2):
            live |= {((x + gx * 16 + (gy % 2) * 8) % w, (y + gy * 16) % h) for x, y in ((1, 0), (2, 1), (0, 2), (1, 2), (2, 2))}
    out = [live]
    for _ in range(63):
        n = {}
        for x, y in out[-1]:
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if a or b: k = ((x + a) % w, (y + b) % h); n[k] = n.get(k, 0) + 1
        out.append({k for k, v in n.items() if v == 3 or v == 2 and k in out[-1]})
    return out
def sockeye(u):
    c = 60; now = life()[int(u * 64) % 64]
    cells = ''.join(f'<rect x="{x * c + 4}" y="{y * c + 4}" width="{c - 8}" height="{c - 8}" rx="12" fill="#BFD6FF" opacity=".55"/>' for x, y in now if y * c < H)
    grid = '<path d="' + ' '.join(f'M{x} 0V{H}' for x in range(0, W, c)) + ' '.join(f'M0 {y}H{W}' for y in range(0, H, c)) + '" stroke="#fff" stroke-width="3" opacity=".16"/>'
    fsh = ''; k = 84
    for gx, gy, col in fish():
        w = 20 * (1 - gx / 18) * S(u, 4, gx * .05) + 12 * S(u, 1); x, y = CX + (gx - 7.5) * k, 610 + (gy - 6.6) * k + w
        fsh += f'<rect x="{x:.1f}" y="{y:.1f}" width="{k - 7}" height="{k - 7}" rx="14" fill="{col}"/><rect x="{x + 9:.1f}" y="{y + 7:.1f}" width="{k - 25}" height="14" rx="7" fill="#fff" opacity=".28"/>' + (f'<rect x="{x + 28:.1f}" y="{y + 22:.1f}" width="38" height="38" rx="8" fill="#111827"/>' if col == '#FFFFFF' else '')
    bub = ''.join(f'<rect x="{2560 + 700 * p + 60 * S(p, 2, i * .3):.0f}" y="{640 - 460 * p:.0f}" width="{26 + 34 * p:.0f}" height="{26 + 34 * p:.0f}" rx="12" fill="#fff" opacity="{.8 * (1 - p):.2f}"/>' for i in range(7) for p in [(i / 7 + u) % 1])
    return sky('#5b8cff', '#2A63E8', '#123FB0') + grid + cells + f'<g opacity=".28" transform="translate(0 60)">{re.sub("fill=.#[0-9a-fA-F]{6}.", "fill=\'#04123A\'", fsh)}</g>' + fsh + bub


def bcgd(u):
    d, e = icon('bcgd/shop/brand/icon-tile.svg')
    def unit(p):
        o = hold((u + p) % 1, .12, .3, .62, .82) * 286
        door = f'<g clip-path="url(#zd)"><g transform="translate(0 {-o:.1f})">{e[3]}{e[4]}{e[5]}</g></g>'
        inside = '<rect x="230" y="470" width="180" height="16" rx="8" fill="#C98A3A"/><rect x="250" y="400" width="70" height="70" rx="10" fill="#2A8CFF"/><rect x="332" y="424" width="60" height="46" rx="10" fill="#FF5A45"/><rect x="614" y="470" width="180" height="16" rx="8" fill="#C98A3A"/><circle cx="670" cy="430" r="38" fill="none" stroke="#5B6472" stroke-width="16"/><rect x="724" y="404" width="56" height="66" rx="10" fill="#22B07A"/><circle cx="512" cy="600" r="0"/>'
        return e[0] + inside + e[1] + e[2] + door + e[6]
    row = ''.join(at(unit(p), x=x, y=y, k=k) for x, y, k, p in ((560, 760, .68, .16), (3280, 760, .68, .16), (1130, 730, .74, .08), (2710, 730, .74, .08)))
    return f'<defs>{d}<clipPath id="zd"><path d="M176 396H848V740H176Z"/></clipPath></defs>' + sky('#5FA8FF', '#2F72F0', '#1C4FC8') + sheep(u, o=.75) + row + at(unit(0), y=650, k=1.06) + f'<rect y="1070" width="{W}" height="600" fill="#1B3E99"/><rect y="1070" width="{W}" height="20" fill="#fff" opacity=".35"/>' + drift(0, '<rect x="-110" y="0" width="220" height="22" rx="11" fill="#fff" opacity=".5"/>', 10, 1330)


def pan(u):
    d, e = tile('pan'); lam, A, mid = 1500, 250, 830; g = lam / 12; sh = lam * 2 * u; f = lambda x: mid - A * math.cos(math.tau * (x - CX + sh) / lam)
    grid = '<path d="' + ' '.join(f'M{x - sh % g:.1f} 0V{H}' for x in [i * g + CX % g for i in range(0, 33)]) + ' '.join(f'M0 {y}H{W}' for y in range(80, H, int(g))) + '" stroke="#fff" stroke-width="5" opacity=".22"/>' + ''.join(f'<path d="M{x:.1f} 0V{H}" stroke="#fff" stroke-width="11" opacity=".45"/>' for i in range(5) for x in [CX - 1500 * 1 + i * lam - sh % lam])
    pts = ' '.join(f'{"L" if x else "M"}{x} {f(x):.1f}' for x in range(0, W + 31, 30)); r = 165; slope = (f(CX + 1) - f(CX - 1)) / 2; n = math.hypot(1, slope); lift = r + 52
    bx, by = CX + slope / n * lift, f(CX) - lift / n
    ball = f'<g transform="translate({bx:.1f} {by:.1f}) scale({r / 130:.3f}) translate(-400 -160)"><circle cx="400" cy="160" r="130" fill="url(#o)"/><g transform="rotate({360 * 4 * u:.1f} 400 160)"><path d="M270 160 A130 130 0 0 0 530 160 A170 60 0 0 1 270 160Z" fill="#fff" opacity=".28"/></g><ellipse cx="354" cy="106" rx="40" ry="26" fill="#fff" opacity=".8" transform="rotate(-30 354 106)"/></g>'
    return f'<defs>{d}</defs>' + sky('#22D3EE', '#0C9BD6', '#0477B8') + grid + f'<path d="{pts} V{H} H0Z" fill="#03325C" opacity=".28"/><path d="{pts}" transform="translate(0 30)" fill="none" stroke="#02304F" stroke-width="104" opacity=".28"/><path d="{pts}" fill="none" stroke="#fff" stroke-width="104"/>' + ball
