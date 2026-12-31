"""Covers, one function per app. See covers.py."""
from draw import *



def turing(u):
    step = u * 10; pos = math.floor(step) + ease(span(step % 1, .35, 1)); c = ['#2EC4B6', '#3D9BFF', '#FF9A2E', '#FF6B5E', '#FFD22E']; gap = 330
    cells = ''
    for i in range(-8, 20):
        x = CX + (i - pos) * gap; k = c[i % 5]
        if -300 < x < W + 300: cells += f'<rect x="{x - 125:.1f}" y="498" width="250" height="250" rx="54" fill="#000" opacity=".22"/><rect x="{x - 125:.1f}" y="484" width="250" height="250" rx="54" fill="{k}"/><rect x="{x - 100:.1f}" y="500" width="200" height="60" rx="30" fill="#fff" opacity=".28"/>'
    tape = f'<rect y="440" width="{W}" height="350" fill="#fff"/><rect y="768" width="{W}" height="22" fill="#B9C9E6"/>' + ''.join(f'<rect x="{CX + (i / 2 - pos % 5) * gap - 9:.1f}" y="{y}" width="18" height="18" rx="6" fill="#C9D6EC"/>' for i in range(-20, 36) for y in (452, 746) if -30 < CX + (i / 2 - pos % 5) * gap < W + 30)
    press = 16 * (1 - abs(2 * span(step % 1, 0, .35) - 1))
    head = 'M1650 430 Q1650 330 1750 330 H2090 Q2190 330 2190 430 V800 Q2190 900 2090 900 H2050 V1500 H1790 V900 H1750 Q1650 900 1650 800Z M1790 540 V680 Q1790 750 1860 750 H1980 Q2050 750 2050 680 V540 Q2050 470 1980 470 H1860 Q1790 470 1790 540Z'
    return sky('#1C5FC4', '#0A2A66', '#04122F') + glow(CX, 620, 1500, '#5FA8FF', .45) + stars(u, 70, 420, 3) + f'<rect y="800" width="{W}" height="60" fill="#02102A" opacity=".35"/>' + tape + cells + f'<g transform="translate(0 {press:.1f})"><path d="{head}" transform="translate(0 26)" fill="#021A4D" opacity=".4" fill-rule="evenodd"/><path d="{head}" fill="#F7FAFF" fill-rule="evenodd"/><path d="M1790 900 H2050 V960 H1790Z" fill="#B9C9E6"/></g>' + hill(1330, 26, 1, '#061C44')


def temida(u):
    d, e = tile('temida'); a = 11 * S(u); r = math.radians(a); out = ''
    beam = f'<g transform="rotate({a:.2f} 512 270)"><rect x="130" y="240" width="764" height="62" rx="31" fill="url(#au)"/></g>'
    for m in (-1, 1):
        x, y = 512 + m * 330 * math.cos(r), 270 + m * 330 * math.sin(r); q = 3 * S(u, 1, .15)
        out += turn(f'<path d="M{x:.1f} {y:.1f} l-150 250 M{x:.1f} {y:.1f} l150 250" fill="none" stroke="#F2D27A" stroke-width="16" stroke-linecap="round"/><path d="M{x - 180:.1f} {y + 250:.1f} h360 c-30 130 -330 130 -360 0Z" fill="url(#au)"/>', q, f'{x:.1f}', f'{y:.1f}')
    cols = ''.join(f'<g opacity=".5"><rect x="{x}" y="250" width="150" height="900" fill="#28457F"/><rect x="{x + 18}" y="250" width="26" height="900" fill="#3A5C9F"/><rect x="{x + 84}" y="250" width="20" height="900" fill="#1D3564"/><rect x="{x - 26}" y="210" width="202" height="60" rx="10" fill="#36589B"/></g>' for x in (90, 420, 750, 1080, 2620, 2950, 3280, 3610))
    return f'<defs>{d}</defs>' + sky('#27488A', '#0A1430') + cols + f'<rect y="120" width="{W}" height="96" fill="#2C4C8C" opacity=".7"/>' + glow(CX, 460, 1000, '#FFD97A', .42 + .06 * S(u, 2)) + at(e[1] + e[2] + beam + out + e[8] + shut(''.join(e[9:]), 262, lid(u, .3, .72)), y=640, k=1.02) + hill(1130, 10, 1, '#0B1838') + f'<rect y="1120" width="{W}" height="14" fill="#F2D27A" opacity=".35"/>'


def airwell(u):
    d, e = tile('airwell'); k = .5 - .5 * math.cos(math.tau * u)
    ring = ''.join(f'<circle cx="{CX}" cy="560" r="{(320 + i * 150) * (.86 + .34 * k):.0f}" fill="#fff" opacity="{.17 - .026 * i:.3f}"/>' for i in range(5, -1, -1))
    wind = ''.join(f'<path d="M{x - 1200 * 0:.0f} {y} c120 -90 240 -90 360 0 s240 90 360 0 s240 -90 360 0" fill="none" stroke="#fff" stroke-width="{w}" stroke-linecap="round" opacity="{o * (1 - .7 * k):.2f}"/>' for x, y, w, o in ((180 - 160 * k, 980, 34, .8), (2580 + 160 * k, 940, 34, .8), (380 - 220 * k, 1090, 24, .55), (2380 + 220 * k, 1060, 24, .55)))
    face = f'<circle cx="512" cy="566" r="270" fill="#0A1E5A" opacity=".22"/>' + e[4] + e[5] + e[6] + f'<ellipse cx="512" cy="640" rx="{26 + 16 * (1 - k):.0f}" ry="{22 + 30 * (1 - k):.0f}" fill="#27406B"/>' + e[8] + e[9]
    return f'<defs>{d}</defs>' + sky('#143FAE', '#6E7FD6', '#FFB58A') + stars(u, 60, 420, 11) + ring + sheep(u, o=.35) + at(face, y=560, k=1.0 + .2 * k, py=540) + wind + hill(1290, 40, 1, '#F79A78', ph=.2) + hill(1430, 30, 2, '#E07C6B', ph=.6)


def tocks(u):
    d, e = tile('tocks'); ticks = ''.join(e[1:61] if 'path' in e[0] else e[:60]); x0 = 1920
    rays = ''.join(f'<rect x="-16" y="-330" width="32" height="90" rx="16" fill="#FFD84A" transform="rotate({i * 30 + 30 * u:.1f})"/>' for i in range(12))
    hand = e[63] + e[64] + turn(e[65], 360 * u, 512, 512) + e[66] + e[67]
    night = f'<clipPath id="zn"><path d="M2140 0H{W}V{H}H1700Z"/></clipPath>'
    moon = '<path d="M3120 250 a190 190 0 1 0 150 310 a150 150 0 1 1 -150 -310Z" fill="#FFF3C4"/>'
    return f'<defs>{d}{night}</defs>' + sky('#69C2FF', '#1E88FF') + f'<g transform="translate(700 400)">{rays}<circle r="190" fill="#FFD84A"/></g>' + sheep(u, o=.8) + town(1330, '#1467D8', 5, u=u, lamp='#9FD4FF') + f'<g clip-path="url(#zn)">' + sky('#101B57', '#050A24', id='zk') + stars(u, 120, 900, 21, size=6) + moon + town(1330, '#0A1240', 5, u=u) + '</g>' + f'<circle cx="{x0}" cy="620" r="560" fill="#04122F" opacity=".28"/>' + at(ticks + e[62] + hand, y=620, k=1.0)


def epiphany(u):
    d, e = tile('epiphany'); go = ease(span(u, .04, .42)); off = 1 - ease(span(u, .9, .98)); L = 4300
    pts = 'M-60 1010 L420 800 L760 930 L1120 640 L1420 760 L1760 440 L2000 580 L2370 250'
    lands = ''.join(f'<g transform="translate({q * 1000 + 1000 * u - 1000:.1f} 0)">{e[6]}{e[7]}{e[8]}</g>' for q in (0, 1))
    globe = e[4] + e[5] + f'<g clip-path="url(#ze)">{lands}</g>' + ''.join(e[9:13])
    star = f'<g transform="translate(2370 250) rotate({14 * S(u, 2):.1f}) scale({1.25 * pop(span(u, .38, .5)) * (1 + .06 * S(u, 4)):.3f}) translate(-830 -215)">{e[15]}{e[16]}</g>'
    line = f'<g stroke-dasharray="{L}" stroke-dashoffset="{L * (1 - go):.0f}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="66"><path d="{pts}" stroke="#04103A" opacity=".45" transform="translate(0 30)"/><path d="{pts}" stroke="#FFC93A"/></g>'
    return f'<defs>{d}<clipPath id="ze"><circle cx="512" cy="1000" r="500"/></clipPath></defs>' + sky('#070F38', '#122C86', '#2B57C9') + stars(u, 130, 1200, 31, size=6) + at(globe, y=1540, k=1.55, py=1000) + f'<g opacity="{off:.2f}">{line}{star if go > .9 else ""}</g>'


def echo(u):
    d, e = tile('echo'); y = 600
    rings = ''.join(f'<circle cx="{CX}" cy="{y}" r="{420 + (i + 2 * u % 1) * 210:.0f}" fill="none" stroke="#9fd0ff" stroke-width="14" opacity="{.36 * (1 - (i + 2 * u % 1) / 9) ** 2:.3f}"/>' for i in range(9))
    bars = ''
    for i in range(29):
        x = CX - 390 - i * 56; h = 60 + 640 * math.exp(-((i / 29 - .4) ** 2) / .09) * (.5 + .5 * S(u, 5, i * .11)) * (.55 + .45 * S(u, 3, i * .19 + rnd(i)))
        bars += f'<rect x="{x - 15:.0f}" y="{y - h / 2:.1f}" width="30" height="{h:.1f}" rx="15" fill="#fff" opacity="{.96 - .02 * i:.2f}"/>'
    words = ''
    for r in range(-2, 3):
        ws = [150 + 60 * int(5 * rnd(r * 9 + j + 70)) for j in range(6)]; P = sum(ws) + 6 * 52; x = 2240 - P + (P * u) % P
        for j in range(24):
            w = ws[j % 6]
            if x < W + 60 and x + w > 2240: a = max(x, 2240); words += f'<rect x="{a:.0f}" y="{y + r * 150 - 30}" width="{x + w - a:.0f}" height="60" rx="30" fill="{"#8fdcff" if (j + r) % 7 == 0 else "#fff"}" opacity="{.95 - .13 * abs(r):.2f}"/>'
            x += w + 52
    return f'<defs>{d}</defs>' + sky('#1E88FF', '#0f52b4', '#051f57') + rings + bars + words + glow(CX, y, 760, '#7cc0ff', .6) + at(''.join(e[4:10]) + f'<circle cx="512" cy="595" r="{30 + 5 * S(u, 5):.1f}" fill="#FF4F45"/>' + ''.join(e[11:]), y=y, k=.98, py=560)


def coda(u):
    d, e = tile('coda'); t = (u * 2) % 1; a = -11 - 14 * ease(span(t, .1, .55)) + 25 * ease(span(t, .62, .67)) - 11 * 0 - 0 * ease(span(t, .8, 1))
    a = -4 - 22 * hold(t, .05, .5, .62, .67); snap = 1 - span(t, .67, .85) if t > .66 else 0
    hole = '<rect x="-30" y="-150" width="60" height="44" rx="12" fill="#FFC93A"/><rect x="-30" y="106" width="60" height="44" rx="12" fill="#FFC93A"/>'
    strip = lambda y, r, w: f'<g transform="rotate({r} {CX} {y})"><rect x="-300" y="{y - 190}" width="{W + 600}" height="380" fill="#2B1B00"/>' + drift(u, hole, 40, y, w, pad=300) + drift(u, '<rect x="-190" y="-86" width="380" height="172" rx="22" fill="#FFE08A" opacity=".9"/>', 10, y, w, pad=300) + '</g>'
    quotes = f'<g transform="translate(512 640) scale({1 + .10 * snap:.3f}) translate(-512 -640)">{e[4]}</g>'
    pop_ = ''.join(f'<rect x="-13" y="{-760 - 60 * (1 - snap):.0f}" width="26" height="110" rx="13" fill="#fff" opacity="{snap:.2f}" transform="rotate({i * 24 - 84})"/>' for i in range(8))
    board = '<rect x="-40" y="190" width="1140" height="810" rx="56" fill="#17181F"/><rect x="-40" y="360" width="1140" height="640" rx="56" fill="url(#g)"/>'
    top = re.sub(r'rotate\(-11\)', f'rotate({a:.2f})', e[2])
    return f'<defs>{d}</defs>' + sky('#FFDF5C', '#FFB01F', '#F58A07') + strip(330, -7, 1) + strip(1000, 5, 1) + glow(CX, 600, 1300, '#FFF3B8', .8) + f'<g transform="translate({CX} 640)">{pop_}</g>' + at('<rect x="-40" y="230" width="1140" height="810" rx="56" fill="#7A3E00" opacity=".35"/>' + board + top + e[1] + e[3] + quotes, y=640, k=.86, px=530, py=560)


def pith(u):
    img = cut('pith/brand/icon.svg', 1024, None, lambda r, g, b, x, y: not (max(r, g, b) < 62 and max(r, g, b) - min(r, g, b) < 14) and 40 < x < 984 and 40 < y < 984 and ((x - 512) ** 2 + (y - 566) ** 2 < 398 ** 2 or y < 330 and x > 500 and g > r + 18))
    t = (u * 2) % 1; q = hold(t, .1, .34, .4, .5); b = S(t, 3) * .035 * (1 - span(t, .5, .85)) * (t > .5)
    drops = ''
    for i in range(26):
        p = span(t, .33 + .05 * rnd(i), .8 + .15 * rnd(i + 9)); a = -math.pi * (.04 + .92 * i / 25); v = 760 + 820 * rnd(i + 40)
        if 0 < p < 1: drops += f'<ellipse cx="{CX + (330 + v * p) * math.cos(a):.0f}" cy="{720 + (330 + v * p) * math.sin(a) + 1250 * p * p:.0f}" rx="{20 + 22 * rnd(i + 80):.0f}" ry="{26 + 26 * rnd(i + 80):.0f}" fill="{"#FFB02E" if i % 3 else "#FFD873"}"/>'
    slab = lambda m: f'<rect x="{CX - 620}" y="{(590 + (m * 470 - (92 * q if m < 0 else 0) * m)) - 45:.0f}" width="1240" height="90" rx="34" fill="#E9EDF5"/><rect x="{CX - 620}" y="{(590 + (m * 470 - (92 * q if m < 0 else 0) * m)) + (10 if m < 0 else -45):.0f}" width="1240" height="34" rx="17" fill="#AAB3C5"/><rect x="{CX - 60}" y="{-820 + 92 * q if m < 0 else 2000:.0f}" width="120" height="905" fill="#8C96AB"/>'
    return sky('#33363F', '#17181C', '#08080A') + glow(CX, 600, 1700, '#FF9A1E', .5) + slab(-1) + f'<rect y="1045" width="{W}" height="700" fill="#3A3F4B"/><rect y="1045" width="{W}" height="26" fill="#6B7488"/><rect y="1300" width="{W}" height="400" fill="#2C303A"/>' + drops + at(img, y=632 + 80 * q, k=1.02, sx=1 + .17 * q - b, sy=1 - .2 * q + b, py=566)


def bugle(u):
    d, e = tile('bugle'); t = (u * 3) % 1; toot = hold(t, .02, .1, .3, .6); bx, by = 2235, 390
    arcs = ''.join(f'<path d="M{r * .57:.0f} {-r * .82:.0f} A{r:.0f} {r:.0f} 0 0 1 {r * .97:.0f} {r * .24:.0f}" fill="none" stroke="#fff" stroke-width="{34 - 2 * i}" stroke-linecap="round" opacity="{max(0, .85 - r / 1750):.2f}"/>' for i in range(5) for r in [230 + (i + (3 * u) % 1) * 300])
    page = '<rect x="-120" y="-150" width="240" height="300" rx="20" fill="#fff"/><rect x="-90" y="-120" width="180" height="34" rx="10" fill="#12389A"/><rect x="-90" y="-66" width="84" height="92" rx="10" fill="#8EC6FF"/>' + ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="14" rx="7" fill="#AAB8D6"/>' for x, y, w in ((10, -62, 80), (10, -34, 80), (10, -6, 60), (-90, 48, 180), (-90, 78, 180), (-90, 108, 120)))
    pages = ''
    for i in range(9):
        p = (i / 9 + u) % 1; o = min(1, p * 9, (1 - p) * 9)
        pages += f'<g transform="translate({bx + 1750 * p:.0f} {by + 120 * S(p, 1, i * .37) - 260 * p + 520 * p * p * (1 if i % 2 else .1):.0f}) rotate({-18 + 60 * S(p, 1, i * .21):.0f}) scale({.35 + .85 * p:.2f})" opacity="{o:.2f}">{page}</g>'
    horn = turn(e[0], -3.5 * toot, 300, 700)
    return f'<defs>{d}</defs>' + sky('#3FA9FF', '#1467E8', '#0A45C8') + sheep(u, o=.5) + f'<g transform="translate({bx} {by})">{arcs}</g>' + pages + at(horn, x=CX - 60 - 16 * toot, y=640, k=1.02 + .02 * toot) + hill(1330, 40, 1, '#0A3FB8', ph=.1) + hill(1460, 26, 2, '#08349E', ph=.4)
