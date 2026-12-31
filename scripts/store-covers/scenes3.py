"""Covers, one function per app. See covers.py."""
from draw import *



def mailbag(u):
    d, e = tile('mailbag'); fly = ''; env = '<rect x="-180" y="-130" width="360" height="260" rx="28" fill="{}"/><path d="M-166 -112 L0 28 L166 -112" fill="none" stroke="#B8C6DC" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>'
    hit = 0
    for i in range(8):
        p = (i / 8 + u) % 1; m = -1 if i % 2 else 1; q = p ** 1.15; x = CX + m * (2150 * (1 - q)); y = 470 - 520 * q * (1 - q) * 2.2 + 330 * (1 - q) * rnd(i) + 170 * max(0, q - .86) / .14
        fly += f'<g transform="translate({x:.0f} {y:.0f}) rotate({m * 50 * S(q, 1):.0f}) scale({1.0 - .28 * q:.2f})">{env.format("#FFFFFF" if i % 3 else "#FFF4D2")}</g>'; hit = max(hit, 1 - abs(((p + .5) % 1) - .5) / .035)
    front = ''.join(e[5:12]) + shut(''.join(e[12:18]), 760, lid(u, .2, .66)) + e[18]; b = max(0, hit)
    return f'<defs>{d}</defs>' + sky('#BFE6FF', '#8CCBFF', '#62B4FF') + sheep(u) + at(e[0] + e[1] + e[2] + e[3] + e[4], y=660 + 8 * b, k=.98) + fly + at(front, y=660 + 8 * b, k=.98, sx=1 + .012 * b, sy=1 - .012 * b, py=512) + hill(1190, 26, 1, '#3E97F0', ph=.2) + hill(1360, 30, 2, '#2A80DE', ph=.55)


def blackcomb(u):
    d, e = tile('blackcomb')
    peak = lambda x, y, w, h, a, b: f'<path d="M{x - w} 1700 L{x} {y} L{x + w * .16:.0f} {y + h * .3:.0f} L{x - w * .04:.0f} {y + h * .5:.0f} L{x + w * .12:.0f} 1700Z" fill="{a}"/><path d="M{x} {y} L{x + w} 1700 H{x + w * .12:.0f} L{x - w * .04:.0f} {y + h * .5:.0f} L{x + w * .16:.0f} {y + h * .3:.0f}Z" fill="{b}"/>'
    far = peak(330, 620, 800, 900, '#7FA9E6', '#E79AA0') + peak(3560, 560, 860, 950, '#8A9FE0', '#FFB38A') + peak(900, 780, 620, 760, '#6E98D6', '#D98FA6') + peak(2960, 760, 640, 780, '#7C8FD0', '#F2A08C')
    cab = lambda x: 470 + 190 * (1 - ((x - CX) / 2000) ** 2) * .62
    cable = 'M' + ' L'.join(f'{x} {cab(x):.0f}' for x in range(-100, W + 101, 80))
    cars = ''.join(f'<g transform="translate({x:.0f} {cab(x):.0f}) rotate({2 * S(u, 3, i / 4):.1f})"><path d="M0 0 V70" stroke="#0B2C5E" stroke-width="12"/><rect x="-95" y="66" width="190" height="150" rx="40" fill="#FF4F45"/><rect x="-72" y="90" width="62" height="62" rx="14" fill="#CFE9FF"/><rect x="10" y="90" width="62" height="62" rx="14" fill="#CFE9FF"/></g>' for i in range(4) for x in [-300 + 4440 * ((i / 4 + u) % 1)])
    snow = falling(u, 110, lambda i, x, y, t: f'<circle cx="{x + 50 * S(t, 2, rnd(i)):.0f}" cy="{y:.0f}" r="{5 + 8 * rnd(i + 5):.0f}" fill="#fff" opacity=".85"/>', 3, 2, .1)
    return f'<defs>{d}</defs>' + sky('#0A2A6B', '#3C7FD6', '#FFC79A') + stars(u, 60, 420, 51) + glow(2500, 420, 1300, '#FFD9A0', .8 + .08 * S(u)) + far + at(''.join(e[4:9]), y=700, k=1.28) + f'<path d="{cable}" fill="none" stroke="#0B2C5E" stroke-width="9"/>' + cars + firs(1300, '#0B2C5E', 34, 3, 130, 300) + firs(1440, '#071F47', 26, 90, 170, 330) + f'<rect y="1370" width="{W}" height="300" fill="#071F47"/>' + snow


def nimble(u):
    d, e = tile('nimble'); rays = ''.join(f'<path d="M0 0 L2700 -170 V170Z" fill="#fff" opacity=".13" transform="rotate({i * 30 + 30 * u:.1f})"/>' for i in range(12)); chips = ''
    for i, (x, y, t, s) in enumerate(((560, 380, '?', 1.2), (1080, 760, '%', .9), (380, 900, '=', .9), (3280, 360, '°C', 1.2), (2760, 740, '$', .9), (3480, 900, 'π', .95), (1180, 270, '×', .7), (2690, 250, '÷', .7))):
        k = s * (1 + .05 * S(u, 2, i * .23)); chips += f'<g transform="translate({x} {y + 34 * S(u, 1, i * .29):.0f}) rotate({7 * S(u, 1, i * .17):.1f}) scale({k:.3f})"><rect x="-150" y="-138" width="300" height="300" rx="92" fill="#B34E00" opacity=".25"/><rect x="-150" y="-150" width="300" height="300" rx="92" fill="#fff"/>{letters(t, 0, 8, 170, "#F47A00")}</g>'
    return f'<defs>{d}</defs>' + sky('#FFC23A', '#FF9E14', '#F47A00') + f'<g transform="translate({CX} 560)">{rays}</g>' + glow(CX, 560, 1150 + 90 * S(u, 2), '#FFF6CF', .95) + chips + at(e[1] + e[2] + e[3] + shut(''.join(e[4:10]), 470, lid(u, .22, .27, .7)) + e[10], y=640 + 10 * S(u), k=1.0, rot=3 * S(u, 1, .1)) + hill(1175, 24, 1, '#E86C00', ph=.1) + hill(1400, 24, 2, '#D65E00', ph=.5)


def hohohorde(u):
    img = cut('hohohorde/icon.svg', 1024, None, lambda r, g, b, x, y: (x - 509) ** 2 + (y - 474) ** 2 < 372 ** 2 and ((x - 509) ** 2 + (y - 474) ** 2 < 262 ** 2 or not (b > g + 8 and r < 80))); P = 26
    q = lambda v: int(v // P * P); lit = lambda i: hold(u, .06 + .055 * i, .09 + .055 * i, .93, .98)
    def house(i, x, y, w):
        o = lit(i); roof = ''.join(f'<rect x="{x + r * P}" y="{y - r * P}" width="{w - 2 * r * P}" height="{P}" fill="{"#F2F7FF" if r > w // P // 2 - 5 or r == 0 else "#B7324A"}"/>' for r in range(w // P // 2))
        wins = ''.join(f'<rect x="{x + a * P}" y="{y + 3 * P}" width="{3 * P}" height="{3 * P}" fill="#1a2550"/><rect x="{x + a * P}" y="{y + 3 * P}" width="{3 * P}" height="{3 * P}" fill="#FFC93A" opacity="{o:.2f}"/>' for a in (2, w // P - 5))
        return f'<rect x="{x}" y="{y}" width="{w}" height="400" fill="#4A3A6E"/>{roof}{wins}' + (glow(x + w // 2, y + 110, 330, '#FFC93A', .5 * o, f'zh{i}') if o > .02 else '')
    hs = ''.join(house(i, q(x), q(y), q(w)) for i, (x, y, w) in enumerate(((60, 960, 390), (520, 1010, 340), (930, 940, 390), (2540, 940, 390), (3010, 1010, 340), (3420, 960, 390))))
    snow = falling(u, 150, lambda i, x, y, t: f'<rect x="{q(x + 40 * S(t, 1, rnd(i)))}" y="{q(y)}" width="{13 if i % 2 else 20}" height="{13 if i % 2 else 20}" fill="#fff" opacity=".9"/>', 9, 2, .12)
    ground = ''.join(f'<rect x="{x}" y="{q(1200 + 40 * S(x / W, 3))}" width="{P}" height="600" fill="#DCE8FF"/>' for x in range(0, W, P)) + ''.join(f'<rect x="{x}" y="{q(1330 + 40 * S(x / W, 2, .3))}" width="{P}" height="600" fill="#B4C8F2"/>' for x in range(0, W, P))
    return '<g shape-rendering="crispEdges">' + sky('#0c1024', '#1a2550', '#2a3f86') + stars(u, 90, 900, 61, size=7) + hs + ground + '</g>' + glow(CX, 580, 900, '#FFC93A', .42 + .08 * S(u, 3)) + at(img, y=590, k=1.28, py=474, px=509) + f'<g shape-rendering="crispEdges">{snow}</g>'


def plain(u):
    lines = [[330, 210, 420, 150, 260], [180, 390, 240, 330], [460, 160, 300, 220, 190], [250, 380]]; ys = (300, 490, 680, 870); flat = [(r, j, w) for r, ws in enumerate(lines) for j, w in enumerate(ws)]; total = sum(w for *_, w in flat)
    done = total * (ease(span(u, .03, .72)) if u < .86 else 1 - ease(span(u, .86, .98))); out = ''; cx, cy = 1190, ys[0]; seen = 0
    for r, j, w in flat:
        x = 1190 + sum(v + 46 for v in lines[r][:j]); k = clamp((done - seen) / w); seen += w
        if k > 0: out += f'<rect x="{x}" y="{ys[r] - 42}" width="{max(60, w * k):.0f}" height="84" rx="34" fill="{"#1578FF" if (r, j) == (1, 1) else "#22242C"}"/>'; cx, cy = x + max(60, w * k) + 34, ys[r]
    blink = 1 if .03 < u < .72 or .86 < u < .98 else (1 if S(u, 10) > -.1 else .15)
    rules = ''.join(f'<rect y="{y + 74}" width="{W}" height="9" fill="#C9DCF0"/>' for y in range(-80, H, 190)); marg = '<rect x="1050" width="12" height="1646" fill="#FF9C8A"/>'
    fold = '<path d="M3400 0 L3840 440 H3500 Q3400 440 3400 340Z" fill="#8A7F62" opacity=".25" transform="translate(-14 26)"/><path d="M3400 0 H3840 V440Z" fill="#1578FF"/><path d="M3400 0 L3840 440 H3500 Q3400 440 3400 340Z" fill="#fff"/>'
    return sky('#FFFDF6', '#F8F3E6', '#EEE8D8') + rules + marg + out + f'<g opacity="{blink}"><rect x="{cx - 16:.0f}" y="{cy - 120}" width="76" height="240" rx="38" fill="#0A6CFF" opacity=".25"/><rect x="{cx:.0f}" y="{cy - 104}" width="46" height="208" rx="23" fill="#1578FF"/></g>' + fold


def eponym(u):
    d, e = icon('eponym/brand/icon.svg'); k = ease(span(u, .04, .55)) * (1 - ease(span(u, .9, .99))); L = 1700; gy = 830
    roots = ''.join(f'<path d="{p}" fill="none" stroke="#FFC65C" stroke-width="{w}" stroke-linecap="round" stroke-dasharray="{L * f:.0f}" stroke-dashoffset="{L * f * (1 - ease(span(k, a, b))) + 60 * (k <= a):.0f}"/>' for p, w, f, a, b in (
        ('M1720 830 C1690 1000 1500 990 1330 1090 C1130 1200 900 1080 560 1190', 46, .9, 0, .8), ('M2120 830 C2150 1000 2340 990 2510 1090 C2710 1200 2940 1080 3280 1190', 46, .9, 0, .8), ('M1920 890 C1900 990 1960 1100 1920 1300', 42, .4, 0, .6),
        ('M1480 1020 C1440 1140 1300 1230 1240 1400', 28, .4, .3, .9), ('M2360 1020 C2400 1140 2540 1230 2600 1400', 28, .4, .3, .9), ('M1920 1010 C1800 1080 1760 1180 1660 1260', 28, .4, .3, .9), ('M1920 1060 C2040 1120 2080 1200 2180 1270', 28, .4, .3, .9)))
    seeds = ''.join(f'<g transform="translate({x} {y}) scale({pop(span(k, .7 + .05 * i, .9 + .05 * i)) if k > .7 + .05 * i else 0:.3f})"><circle r="92" fill="#FFC65C"/><circle r="76" fill="#4A2A12"/>{letters(t, 0, 6, 92, "#FFE9B8")}</g>' for i, (x, y, t) in enumerate(((520, 1190, 'α'), (3320, 1190, 'א'), (1235, 1430, 'а'), (2605, 1430, 'á'))))
    dirt = ''.join(f'<circle cx="{W * rnd(i):.0f}" cy="{960 + 640 * rnd(i + 80):.0f}" r="{10 + 22 * rnd(i + 33):.0f}" fill="#7A4A22" opacity=".45"/>' for i in range(60)); grass = 'M0 860 ' + ' '.join(f'L{x} {826 + 10 * S(u, 2, x / 700):.0f} L{x + 24} 846' for x in range(0, W, 48)) + f' L{W} 900 H0Z'
    return f'<defs>{d}</defs>' + sky('#46AAFF', '#8FD0FF') + sheep(u) + f'<rect y="{gy + 10}" width="{W}" height="900" fill="#4A2A12"/><rect y="1200" width="{W}" height="500" fill="#38200D"/>' + dirt + roots + seeds + f'<path d="{grass}" fill="#57C25A"/><rect y="846" width="{W}" height="34" fill="#3EA345"/>' + at(e[9] + e[10], y=gy + 10, k=1.36, py=612)


def gastown(u):
    d, e = tile('gastown'); puff = ''
    for i in range(16):
        p = (i / 16 + u) % 1; puff += f'<circle cx="{CX + 12 + 620 * p ** 1.3 + 50 * S(p, 2, i * .3):.0f}" cy="{190 - 330 * p + 40 * S(p, 1, i * .4):.0f}" r="{36 + 190 * p:.0f}" fill="#fff" opacity="{.92 * (1 - p) ** .8:.2f}"/>'
    face = ''.join(e[8:23]) + f'<path d="M512 740 L410 640" stroke="#3A2A12" stroke-width="34" stroke-linecap="round"/>' + turn('<path d="M512 740 L640 600" stroke="#3A2A12" stroke-width="34" stroke-linecap="round"/>', 360 * ease(span(u, .55, .85)), 512, 740) + e[24]
    lamp = lambda x, k, p: f'<g transform="translate({x} 1180) scale({k})"><rect x="-13" y="-470" width="26" height="490" fill="#0A1C33"/><path d="M-60 -560 H60 L44 -470 H-44Z" fill="#FFE08A"/><path d="M-76 -560 L0 -620 L76 -560Z" fill="#0A1C33"/>{glow(0, -510, 330, "#FFD97A", .7 + .06 * S(u, 3, p), f"zl{x}")}</g>'
    return f'<defs>{d}</defs>' + sky('#16306E', '#6B4B8A', '#F08A4B', '#FFC27A') + stars(u, 60, 360, 71) + town(1190, '#4A3568', 12, u=u, lo=200, hi=560) + town(1190, '#24305E', 77, n=20, lo=110, hi=330, u=u) + f'<rect y="1170" width="{W}" height="500" fill="#13233F"/>' + ''.join(f'<rect x="{(i % 24) * 170 + (i // 24 % 2) * 85 - 60}" y="{1196 + i // 24 * 62}" width="150" height="46" rx="14" fill="#1C3358"/>' for i in range(24 * 8)) + puff + at(''.join(e[4:8]) + face, y=680, k=1.0) + f'<rect x="{CX - 420}" y="1150" width="840" height="60" rx="16" fill="#0D4A44"/>' + lamp(480, 1.1, 0) + lamp(1080, .95, .3) + lamp(2760, .95, .5) + lamp(3360, 1.1, .8)


def davey(u):
    d, e = tile('davey'); dx = 1700 * S(u, 1, .0); k = .84
    inner = re.sub(r'^<g [^>]*>|</g>$', '', e[16]); inner = re.sub(r'^<rect [^>]*/>', '', inner)
    wire = ''.join(e[10:16]); place = lambda art: ''.join(at(art, x=x, y=600, k=k) for x in (CX - 1130, CX, CX + 1130))
    grid = '<path d="' + ' '.join(f'M{x} 0V{H}' for x in range(0, W, 96)) + ' '.join(f'M0 {y}H{W}' for y in range(0, H, 96)) + '" stroke="#8FD0FF" stroke-width="4" opacity=".2"/>'
    top, bot = CX + dx + 170, CX + dx - 270; clip = f'<clipPath id="zc"><path d="M{top:.0f} 0 H{W + 2400} V{H} H{bot:.0f}Z"/></clipPath>'; mx = CX + dx + 170 - 440 * .43
    return f'<defs>{d}{clip}</defs>' + sky('#123A8C', '#0A1F55') + grid + place(wire) + '<g clip-path="url(#zc)">' + sky('#EAF4FF', '#BBDCFF', id='zk') + place(inner) + f'</g><path d="M{top:.0f} 0 L{bot:.0f} {H}" stroke="#fff" stroke-width="18"/>' + at(e[18] + e[19], x=mx, y=700, k=.72, px=560, py=500)
