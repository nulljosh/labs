"""Covers, one function per app. See covers.py."""
from draw import *



def dusk(u):
    img = cut('dusk/icon.svg', 1024, None, lambda r, g, b, x, y: 130 < y < 850 and 120 < x < 905 and not (abs(r - 0xf4) < 9 and abs(g - 0x80) < 9 and abs(b - 0x5c) < 9) and not (abs(r - 0xd9) < 9 and abs(g - 0x47) < 9) and not (b > g + 40 and r < 130 and y > 700) and not (r > 245 and g > 235 and (y < 480 and (x < 200 or x > 820) or y < 260 and not 330 < x < 700))); P = 26; q = lambda v: int(v // P * P)
    bands = ''.join(f'<rect y="{i * 130}" width="{W}" height="132" fill="{c}"/>' for i, c in enumerate(('#2A1650', '#4B1E63', '#7A2A68', '#A8356A', '#D9476A', '#EE6A60', '#F4805C', '#F79A66', '#F9B070')))
    bat = lambda f: '<path d="' + ('M-104 -26h52v26h26v-26h52v26h26v-26h52v26h-26v26h-52v26h-52v-26h-52v-26h-26Z' if f else 'M-78 26h26v-26h26v-26h52v26h26v26h26v26h-26v-26h-26v26h-52v-26h-26v26h-26Z') + '" fill="#1A1033"/>'
    bats = drift(u, bat(int(u * 40) % 2), 4, 300, 1, .1, bob=60) + drift(u, bat(int(u * 40 + 1) % 2), 5, 520, -1, .3, bob=60) + drift(u, f'<g transform="scale(.6)">{bat(int(u * 30) % 2)}</g>', 5, 170, 1, .6, bob=30)
    st = ''.join(f'<rect x="{q(W * rnd(i))}" y="{q(480 * rnd(i + 40))}" width="13" height="13" fill="#FFF4D6" opacity="{.4 + .5 * S(u, 1 + i % 3, rnd(i)):.2f}"/>' for i in range(60))
    land = lambda y, a, n, c, p: ''.join(f'<rect x="{x}" y="{q(y + a * S(x / W, n, p))}" width="{P + 1}" height="900" fill="{c}"/>' for x in range(0, W, P))
    graves = ''.join(f'<path d="M{q(x)} 1230 v-156 h26 v-26 h78 v26 h26 v156Z" fill="#2A1A4E"/>' for x in (260, 620, 1020, 2640, 3060, 3460)); fl = .5 + .12 * S(u, 7) + .1 * S(u, 11)
    return '<g shape-rendering="crispEdges">' + bands + st + f'<circle cx="{CX}" cy="560" r="620" fill="#FFC27A" opacity=".5"/>' + bats + land(1120, 50, 2, '#5B3A92', .1) + graves + land(1230, 30, 3, '#3E2673', .4) + '</g>' + glow(CX, 640, 1000, '#FFD45E', fl) + at(img, y=610 + int(1.4 * S(u, 2)) * 13, k=1.25, py=478) + '<g shape-rendering="crispEdges">' + land(1330, 26, 2, '#271650', .7) + '</g>'


def stormy(u):
    d, e = tile('stormy'); fl = max(hold(u, .3, .31, .33, .4), .8 * hold(u, .42, .43, .45, .52), hold(u, .8, .81, .83, .92))
    rain = falling(u, 120, lambda i, x, y, t: f'<path d="M{x:.0f} {y:.0f} l-34 {80 + 40 * rnd(i):.0f}" stroke="#CFEBFF" stroke-width="{10 + 9 * rnd(i + 3):.0f}" stroke-linecap="round" opacity="{.35 + .45 * rnd(i + 8):.2f}"/>', 13, 5, .22)
    rip = ''.join(f'<ellipse cx="{W * rnd(i + 70):.0f}" cy="{1330 + 260 * rnd(i + 20):.0f}" rx="{150 * p:.0f}" ry="{34 * p:.0f}" fill="none" stroke="#DFF2FF" stroke-width="9" opacity="{.8 * (1 - p):.2f}"/>' for i in range(24) for p in [(rnd(i) + 4 * u) % 1])
    bolt = f'<g transform="translate(535 865) scale({1 + .18 * fl:.3f}) translate(-535 -865)">{e[12]}</g>'; bx = lambda x, y, k, o: f'<g transform="translate({x + 40 * S(u, 1, y / 900):.0f} {y}) scale({k})">{cloud(1.6, "#24488F", o)}</g>'
    return f'<defs>{d}</defs>' + sky('#14306E', '#2F63B8', '#5C9BE8') + f'<rect width="{W}" height="{H}" fill="#EAF4FF" opacity="{.38 * fl:.2f}"/>' + bx(420, 300, 1.2, .9) + bx(1040, 170, .8, .7) + bx(2860, 180, .9, .7) + bx(3440, 330, 1.25, .9) + rain + f'<rect y="1290" width="{W}" height="400" fill="#1C4488"/>' + rip + (glow(CX, 960, 900, '#FFE680', .8 * fl) if fl > .01 else '') + at(bolt + ''.join(e[1:5]) + shut(''.join(e[5:11]), 510, lid(u, .15, .6)) + (e[11] if fl < .3 else '<ellipse cx="512" cy="632" rx="34" ry="40" fill="#14224A"/>'), y=570 + 16 * S(u), k=1.1)


def cartons(u):
    n = 5; st = u * n; pos = math.floor(st) + ease(span(st % 1, .0, .55)); gap = 1060; ok = pop(span(st % 1, .58, .72)) * (1 - ease(span(st % 1, .0, .001) * 0))
    def box(k):
        lab = '<g transform="rotate(-3)"><rect x="40" y="30" width="230" height="190" rx="14" fill="#FFFDF8"/><rect x="64" y="56" width="120" height="14" rx="7" fill="#B9B2A6"/><rect x="64" y="84" width="170" height="14" rx="7" fill="#D3CCBF"/>' + ''.join(f'<rect x="{64 + i * 15}" y="122" width="{5 + 5 * (i * 7 % 2)}" height="70" fill="#22242C"/>' for i in range(12)) + '</g>'
        return f'<g transform="scale({k})"><path d="M-330 -330 L-230 -450 H430 L330 -330Z" fill="#E2B27A"/><path d="M330 -330 L430 -450 V200 L330 330Z" fill="#94602E"/><rect x="-330" y="-330" width="660" height="660" fill="#C08A4E"/><rect x="-330" y="-330" width="660" height="26" fill="#F2CF9C" opacity=".6"/><path d="M-70 -330 L30 -450 H170 L70 -330 V-90 l-20 14 l-22 -14 l-24 14 l-24 -14 l-26 14 l-24 -14Z" fill="#F0DDB6"/>{lab}</g>'
    belt = f'<rect y="1050" width="{W}" height="120" fill="#33405C"/><rect y="1050" width="{W}" height="22" fill="#5A6B90"/>' + ''.join(f'<rect x="{(i * 212 - (pos * gap) % 212):.1f}" y="1096" width="110" height="26" rx="13" fill="#5A6B90"/>' for i in range(-1, 20)) + ''.join(f'<g transform="translate({120 + i * 400} 1230) rotate({-pos * 420:.1f})"><circle r="66" fill="#22304C"/><circle r="22" fill="#8FA3C8"/><rect x="-6" y="-60" width="12" height="40" rx="6" fill="#8FA3C8"/></g>' for i in range(10))
    boxes = ''.join(f'<g transform="translate({CX + (i - pos) * gap:.1f} {736 - 26 * math.sin(math.pi * span(st % 1, .56, .72)) * (abs(i - pos) < .2):.1f})">{box(.95)}</g>' for i in range(-3, 9) if abs(i - pos) < 2.6)
    tick = f'<g transform="translate({CX + 300} 420) scale({ok if st % 1 > .58 else (1 - span(st % 1, 0, .1)) if st % 1 < .1 else 0:.3f})"><circle r="150" fill="#22C55E" stroke="#fff" stroke-width="26"/><path d="M-70 6 L-16 58 L82 -54" fill="none" stroke="#fff" stroke-width="50" stroke-linecap="round" stroke-linejoin="round"/></g>'
    shelves = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="#fff" opacity=".28"/>' for x, y, w, h in [(90 + i * 330 + (j % 2) * 40, 190 + j * 270, 150 + 90 * rnd(i + j * 9), 150) for i in range(12) for j in range(2)]) + ''.join(f'<rect y="{350 + j * 270}" width="{W}" height="20" fill="#fff" opacity=".4"/>' for j in range(2))
    return sky('#FFD79A', '#FFB65E', '#F29A3A') + shelves + glow(CX, 620, 1100, '#FFF3D6', .8) + belt + boxes + tick + f'<rect y="1310" width="{W}" height="400" fill="#D97F22"/>'


def atlin(u):
    d, e = tile('atlin'); w = lambda p: .55 + .45 * hold((u + p) % 1, .05, .1, .8, .9)
    house = lambda p, pin: e[1] + e[3] + e[4] + f'<g opacity="1"><rect x="290" y="560" width="150" height="170" rx="30" fill="#3A5C9F"/><rect x="584" y="560" width="150" height="170" rx="30" fill="#3A5C9F"/></g><g opacity="{w(p):.2f}">{e[5]}{e[6]}</g><g opacity="{w(p + .12):.2f}">{e[7]}{e[8]}</g>' + (f'<g transform="translate(0 {-26 * abs(S(u, 2)):.0f})">{e[9]}{e[10]}</g>' if pin else '<rect x="430" y="800" width="164" height="300" rx="30" fill="#8FB4F0"/>')
    pin = lambda x, y, k, c, p: f'<g transform="translate({x} {y - 420 * (1 - pop(span((u + p) % 1, .03, .13))):.0f}) scale({k})" opacity="{hold((u + p) % 1, .02, .05, .9, .97):.2f}"><path d="M0 0 C-60 -110 -120 -160 -120 -244 A120 120 0 0 1 120 -244 C120 -160 60 -110 0 0Z" fill="{c}"/><circle cy="-246" r="50" fill="#fff"/></g>'
    side = ''.join(at(house(p, False), x=x, y=y, k=k) for x, y, k, p in ((330, 900, .56, .2), (3510, 900, .56, .5), (900, 860, .64, .35), (2940, 860, .64, .7)))
    return f'<defs>{d}</defs>' + sky('#0C2E7A', '#1E62D8', '#4FA0FF') + stars(u, 80, 560, 91) + sheep(u, '#8FC0FF', .35) + side + pin(330, 700, .9, '#FF5A45', 0) + pin(900, 620, .9, '#FFC93A', .2) + pin(2940, 620, .9, '#3DD08A', .4) + pin(3510, 700, .9, '#FF5A45', .6) + glow(CX, 700, 1000, '#FFE9B0', .45) + at(house(0, True), y=620, k=1.0) + hill(1130, 18, 1, '#1A9A5C', ph=.2) + hill(1290, 26, 2, '#148049', ph=.5)


def keyrate(u):
    seq = [(0, 0), (2, -1), (-1, 1), (1, 1), (-2, 0), (0, 0), (-1, -1), (2, 1), (1, -1), (-2, 1)]; t = u * 10; j = int(t) % 10; f = t % 1; out = ''; cw, ch = 400, 366
    for r in range(-3, 4):
        for c in range(-6, 7):
            x, y = c * cw + (r % 2) * 130 - 60, r * ch; down = 0
            for q in (0, 1):
                if seq[(j - q) % 10] == (c, r): down = max(down, (hold(f, .02, .12, .5, .8)) if q == 0 else 0)
            home = (c, r) == (0, 0); z = 34 * down; red = home or down > .02; k = down if not home else 1
            cap = lambda a, b, h, o: f'<rect x="{x - 165}" y="{y - 150}" width="330" height="312" rx="66" fill="{a}" opacity="{o:.2f}"/><rect x="{x - 140}" y="{y - 140 + z:.0f}" width="280" height="244" rx="50" fill="{b}" opacity="{o:.2f}"/><rect x="{x - 112}" y="{y - 124 + z:.0f}" width="224" height="50" rx="25" fill="#fff" opacity="{h * o:.2f}"/>'
            out += f'<rect x="{x - 165}" y="{y - 116}" width="330" height="312" rx="66" fill="#000" opacity=".45"/>' + (f'<circle cx="{x}" cy="{y}" r="340" fill="url(#zr)" opacity="{k:.2f}"/>' if red else '') + cap('#A9A396', '#F4F0E6', .6, 1) + (cap('#B3200A', '#FF5638', .3, k) if red else '') + (f'<rect x="{x - 52}" y="{y + 40 + z:.0f}" width="104" height="22" rx="11" fill="#fff"/>' if home else '')
    return '<defs><radialGradient id="zr"><stop offset="0" stop-color="#FF5638" stop-opacity=".9"/><stop offset="1" stop-color="#FF5638" stop-opacity="0"/></radialGradient></defs>' + sky('#2A2D36', '#15171D', '#0A0B0E') + f'<g transform="translate({CX + 60} 600) rotate(-9)">{out}</g>'


def comfrey(u):
    d, e = tile('comfrey'); sway = 2.6 * S(u); bells = lambda p: ''.join(re.sub(r'rotate\((-?[\d.]+)\)', lambda m: f'rotate({float(m[1]) + 6 * S(u, 2, p + i * .2):.2f})', x, count=1) for i, x in enumerate(e[3:7]))
    plant = lambda p: e[0] + e[1] + turn(e[2] + bells(p), 2.6 * S(u, 1, p), 512, 1040); fl = .3 + .7 * abs(S(u, 7)); bx, by = CX - 330 + 420 * S(u), 330 + 130 * S(u, 2)
    fly = re.sub(r'transform="translate\(300 220\) rotate\(-18\)"', f'transform="translate({bx:.0f} {by:.0f}) rotate({-10 + 16 * S(u, 1, .25):.1f}) scale({1.0 * fl:.3f} 1.0)"', e[7])
    side = at(plant(.2), x=760, y=860, k=.72, sx=-1) + at(plant(.5), x=3080, y=860, k=.72) + at(plant(.7), x=250, y=960, k=.56) + at(plant(.9), x=3590, y=960, k=.56, sx=-1)
    small = ''.join(f'<g transform="translate({x + 260 * S(u, 1, p):.0f} {y + 80 * S(u, 2, p):.0f}) scale({.34 * (.35 + .65 * abs(S(u, 8, p))):.3f} .34)">{re.sub(r" transform=.translate[(]300 220[)] rotate[(]-18[)].", "", e[7])}</g>' for x, y, p in ((2900, 330, .3), (1000, 380, .7)))
    return f'<defs>{d}</defs>' + sky('#CDEBFF', '#A9DAFB', '#8CC8F5') + sheep(u) + hill(1080, 60, 1, '#7CCB6B', ph=.1) + side + at(plant(0), y=660, k=1.12) + hill(1230, 30, 2, '#4FAE55', ph=.3) + hill(1390, 26, 1, '#3C9647', ph=.6) + small + fly


def patois(u):
    d, e = tile('patois'); bubs = ''; talk = max(0, S(u, 8)) * hold(u, .02, .06, .9, .97)
    for i, (x, y, t, s, c) in enumerate(((620, 330, 'Hola!', 1.1, '#fff'), (3290, 280, 'Bonjour!', 1.1, '#fff'), (760, 740, 'x² + y²', .9, '#FFE45C'), (3080, 740, 'H₂O', 1.0, '#8FF0B0'), (1180, 460, '你好', .8, '#8FDCFF'), (2660, 540, 'Ciao!', .8, '#FFE45C'))):
        k = s * pop(span(u, .05 + .08 * i, .13 + .08 * i)) * (1 - ease(span(u, .88 + .01 * i, .94 + .01 * i))); w = 130 + 62 * len(t); m = 1 if x < CX else -1
        if u > .05 + .08 * i and k > .01: bubs += f'<g transform="translate({x} {y + 14 * S(u, 2, i * .2):.0f}) scale({k:.3f})"><path d="M{m * w * .22:.0f} 90 l{m * 110} 110 l{-m * 10} -130Z" fill="{c}"/><rect x="{-w / 2:.0f}" y="-125" width="{w}" height="250" rx="110" fill="{c}"/>{letters(t, 0, 8, 128, "#7A1238")}</g>'
    body = turn(e[0], 7 * S(u, 3), 500, 240) + turn(e[1], 6 * S(u, 3, .2), 520, 240) + turn(e[2], 7 * S(u, 3, .4), 550, 240) + e[4] + e[5] + e[6] + shut(''.join(e[7:13]), 480, lid(u, .3, .68)) + e[13] + e[14] + f'<g transform="translate(0 {44 * talk:.0f})">{e[15]}</g>' + f'<g transform="translate(0 {-10 * talk:.0f})">{e[17]}{e[18]}</g>' + e[19]
    leaf = lambda x, y, r, k, c: f'<path d="M0 0 C200 -170 520 -170 700 0 C520 110 200 130 0 0Z" fill="{c}" transform="translate({x} {y}) rotate({r + 3 * S(u, 1, x / 900):.1f}) scale({k})"/>'
    jungle = ''.join(leaf(*a) for a in ((-120, 1240, -46, 1.2, '#1F8A34'), (180, 1360, -72, 1.0, '#27A544'), (-100, 1330, -16, 1.2, '#2FB552'), (3960, 1240, -134, 1.2, '#1F8A34'), (3660, 1360, -108, 1.0, '#27A544'), (3940, 1330, -164, 1.2, '#2FB552')))
    return f'<defs>{d}</defs>' + sky('#FF9AB8', '#F0588A', '#C92557') + glow(CX, 600, 1300, '#FFD0DE', .7) + bubs + at(body, y=600 + 10 * S(u, 2), k=1.0, rot=2.4 * S(u)) + jungle + hill(1190, 22, 1, '#A81A48', ph=.2) + hill(1350, 26, 2, '#8E123A', ph=.55)
