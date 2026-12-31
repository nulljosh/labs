"""Covers, one function per app. See covers.py."""
from draw import *



def hamurapi(u):
    base = 'hamurapi/icon.svg'; P = 16; img = cut(base, 1024, (0, 0, 1024, 832), lambda r, g, b, x, y: r > 112 and r > b + 24 and 110 < x < 914); wheat = cut(base, 1024, (0, 832, 1024, 1024), lambda r, g, b, x, y: r > 60 and r > b + 30 and g > .58 * r and b < 105)
    st = ''.join(f'<rect x="{int(W * rnd(i) // P * P)}" y="{int(860 * rnd(i + 300) ** 1.2 // P * P)}" width="{P if i % 3 else P * 1.5}" height="{P if i % 3 else P * 1.5}" fill="{"#fff" if i % 4 else "#FFE08A"}" opacity="{.3 + .65 * (.5 + .5 * S(u, 1 + i % 3, rnd(i + 9))):.2f}"/>' for i in range(110))
    rows = ''.join(f'<g transform="translate({x + int(1.5 * S(u, 2, x / 3000)) * P:.0f} {y}) scale(1.0)" opacity="{o}">{wheat}</g>' for y, o in ((1090, .75), (1180, 1), (1280, 1)) for x in range(-700 + (y * 7) % 400, W, 1008))
    river = ''.join(f'<rect x="{int((W * rnd(i) + 260 * u * (1 + 0)) % W // P * P)}" y="{1040 + int(rnd(i + 50) * 4) * P}" width="{P * (3 + int(5 * rnd(i + 4)))}" height="{P // 2}" fill="#8FD0FF" opacity="{.5 + .4 * S(u, 2, rnd(i)):.2f}"/>' for i in range(0))
    return '<g shape-rendering="crispEdges">' + sky('#0B1020', '#141B3A', '#3A2348') + st + '</g>' + glow(CX, 520, 1250, '#FFB03A', .55 + .07 * S(u, 2)) + f'<rect y="1080" width="{W}" height="600" fill="#0A0D14"/><rect y="1068" width="{W}" height="22" fill="#2A3A86" opacity=".7"/>' + river + at(img, y=600, k=1.12, py=460) + rows + f'<rect y="1440" width="{W}" height="300" fill="#0A0D14"/>'


def costanza(u):
    d, e = tile('costanza'); go = ease(span(u, .04, .7)); back = ease(span(u, .76, .98)); fade = 1 - ease(span(u, .8, .95)); x0, x1, y0 = 900, 2850, 1010
    def pen(t): f = math.tau * 9 * t; return x0 + (x1 - x0) * t + 84 * (math.sin(f)), y0 + 62 * (math.cos(f) - 1) * (.7 + .3 * math.sin(t * 17))
    n = max(2, int(420 * go)); pts = ' '.join(f'{"L" if i else "M"}{x:.0f} {y:.0f}' for i in range(n + 1) for x, y in [pen(go * i / n)]); nx, ny = pen(go if u < .74 else 1); sx, sy = pen(0)
    nx, ny = nx + (sx - nx) * back, ny + (sy - ny) * back - 260 * math.sin(math.pi * back); q = ''.join(e[2:10])
    return f'<defs>{d}</defs>' + sky('#2B2A77', '#8C4A8A', '#FF8E5E', '#FFC07A') + stars(u, 80, 520, 81) + glow(2700, 900, 1100, '#FFE08A', .7) + '<circle cx="2700" cy="900" r="270" fill="#FFD45E"/>' + hill(1010, 60, 1, '#3A2A78', ph=.3) + hill(1100, 46, 2, '#22206A', ph=.1) + (f'<path d="{pts}" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" opacity="{fade:.2f}"/>' if go > .002 else '') + hill(1330, 40, 1, '#15194A', ph=.6) + at(q, x=nx, y=ny, k=.86, rot=3 * S(u, 9 if .04 < u < .7 else 1), px=190, py=884)


def sighting(u):
    d, e = tile('sighting'); tilt = 5 * hold(u, .36, .42, .66, .72) - 5 * hold(u, .02, .08, .26, .32); ear = 5 * S(u, 4)
    pin = lambda x, y, k, c, p: f'<g transform="translate({x} {y - 260 * (1 - pop(span((u + p) % 1, .02, .12))):.0f}) scale({k})" opacity="{hold((u + p) % 1, .01, .05, .93, .99):.2f}"><ellipse cy="8" rx="60" ry="16" fill="#7A2E00" opacity=".3"/><path d="M0 0 C-60 -110 -130 -170 -130 -260 A130 130 0 0 1 130 -260 C130 -170 60 -110 0 0Z" fill="{c}"/><circle cy="-262" r="58" fill="#fff"/></g>'
    paw = '<ellipse rx="46" ry="38" cy="16"/><circle cx="-52" cy="-30" r="20"/><circle cx="-18" cy="-52" r="21"/><circle cx="20" cy="-52" r="21"/><circle cx="54" cy="-30" r="20"/>'; paws = ''
    for i in range(22):
        x = -60 + i * 190; o = hold((u - i / 26) % 1, 0, .03, .45, .6); y = 980 + 90 * S(i / 22, 1.0) + (44 if i % 2 else -44)
        paws += f'<g transform="translate({x} {y:.0f}) rotate({80 + 14 * S(i / 22, 1, .25):.0f})" fill="#fff" opacity="{.75 * o:.2f}">{paw}</g>'
    streets = f'<g stroke="#fff" stroke-width="30" opacity=".16" fill="none"><path d="M-50 420 C900 300 1400 620 3900 330 M-50 860 C1100 760 2300 960 3900 760 M620 -40 C560 500 700 900 560 1700 M3140 -40 C3260 500 3060 900 3220 1700 M1240 -40 L1160 1700 M2560 -40 L2660 1700"/></g>'
    head = turn(e[1] + e[2] + turn(e[3], ear, 330, 430) + turn(e[4], -ear, 694, 430) + shut(''.join(e[5:11]), 650, lid(u, .17, .58, .85)) + ''.join(e[11:14]), tilt, 512, 980) + ''.join(e[15:])
    return f'<defs>{d}</defs>' + sky('#FFC05A', '#FF9430', '#F26A12') + streets + paws + pin(640, 640, 1.1, '#1C7BFF', 0) + pin(3190, 600, 1.1, '#1C7BFF', .5) + pin(1130, 430, .7, '#FF4F45', .25) + pin(2750, 400, .7, '#FF4F45', .75) + at(head, y=560, k=1.08) + hill(1150, 24, 1, '#D95A08', ph=.2) + hill(1330, 24, 2, '#C24E05', ph=.5)


def scrounger(u):
    d, e = tile('scrounger'); look = 22 * (hold(u, .1, .14, .3, .34) - hold(u, .4, .44, .62, .66)); y_ = 10 * hold(u, .72, .75, .86, .9)
    tag = '<path d="M-20 -130 L90 -40 V150 Q90 176 64 176 H-104 Q-130 176 -130 150 V-40Z" fill="{}"/><circle cx="-20" cy="-56" r="24" fill="#0B55E0"/><path d="M-70 40 H34 M-70 100 H10" stroke="#fff" stroke-width="22" stroke-linecap="round" opacity=".85"/>'
    tags = ''.join(f'<g transform="translate({x} -40) rotate({7 * S(u, 1, p):.2f})"><path d="M-20 0 V{y - 60}" stroke="#fff" stroke-width="8" opacity=".6"/><g transform="translate(0 {y}) scale({k})">{tag.format(c)}</g></g>' for x, y, k, c, p in ((300, 640, 1.3, '#FF7A2E', 0), (720, 420, 1.1, '#FFC93A', .3), (1080, 660, .95, '#3DD08A', .55), (2760, 660, .95, '#FF5A7A', .2), (3120, 420, 1.1, '#FFC93A', .7), (3520, 640, 1.3, '#FF7A2E', .45)))
    head = e[0] + e[1] + ''.join(e[3:9]) + f'<g transform="translate({look:.1f} {y_:.1f})">{"".join(e[9:13])}</g>' + e[13] + e[14] + turn(e[15], 8 * S(u, 2), 790, 280)
    if lid(u, .37, .69) < .6: head = head.replace('r="52" fill="#fff"', 'r="0" fill="#fff"').replace('r="34" fill="#15161C"', 'r="0" fill="#fff"').replace('r="12" fill="#fff"', 'r="0" fill="#fff"') + '<path d="M326 684 Q372 720 418 684 M606 684 Q652 720 698 684" stroke="#fff" stroke-width="20" fill="none" stroke-linecap="round"/>'
    bins = ''.join(f'<g transform="translate({x} 1210)"><rect x="-170" y="-{h}" width="340" height="{h + 60}" rx="26" fill="{c}"/><rect x="-190" y="-{h + 44}" width="380" height="64" rx="26" fill="{c2}"/></g>' for x, h, c, c2 in ((300, 210, '#0A46BF', '#0F5BE8'), (3540, 210, '#0A46BF', '#0F5BE8'), (760, 140, '#0B4FD0', '#1C6BFF'), (3080, 140, '#0B4FD0', '#1C6BFF')))
    return f'<defs>{d}</defs>' + sky('#5FB0FF', '#2A7DF5', '#0B55E0') + tags + at(head, y=600, k=1.06, sy=1 + .008 * S(u, 2)) + bins + f'<rect y="1190" width="{W}" height="500" fill="#083A9E"/><rect y="1190" width="{W}" height="20" fill="#5FB0FF" opacity=".6"/>'


def melete(u):
    d, e = tile('melete'); t = (u * 2 + .24) % 1; gap = 1 - ease(span(t, .0, .12)) if t < .3 else ease(span(t, .45, .95)); f = (1 - span(t, .12, .62)) if t >= .1 else 0; base = .5
    f = max(f, 0); g = base + .65 * f; em = ''
    for j in range(2):
        for i in range(46):
            p = span(t, .1, .55 + .45 * rnd(i)) if j == 0 else (rnd(i + 7) + u * (1 + i % 2)) % 1; a = math.tau * rnd(i + 60 + 90 * j); v = 500 + 1500 * rnd(i + 20)
            if j == 0 and 0 < p < 1: x, y = CX + v * p * math.cos(a), 560 + v * p * math.sin(a) + 420 * p * p; em += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{4 + 20 * rnd(i + 5) * (1 - p):.0f}" fill="{"#FFE9A0" if i % 2 else "#FF9A1E"}" opacity="{1 - p:.2f}"/>'
            elif j == 1: em += f'<circle cx="{W * rnd(i + 200) + 60 * S(p, 2, rnd(i)):.0f}" cy="{H - (H + 60) * p:.0f}" r="{3 + 6 * rnd(i + 9):.0f}" fill="#FFB52E" opacity="{.6 * math.sin(math.pi * p):.2f}"/>'
    low, up = ''.join(e[1:9]), ''.join(e[9:17]); spark = ''.join(e[18:])
    return f'<defs>{d}</defs>' + sky('#232B50', '#0E1226', '#06070E') + glow(CX + 30, 560, 700 + 900 * g, '#FF9A1E', .25 + .6 * g) + hill(1120, 90, 1, '#12172C', ph=.2) + hill(1320, 60, 2, '#0B0E1C', ph=.55) + at(low, x=CX - 40 - 80 * gap, y=580 + 60 * gap, k=1.08) + at(up, x=CX - 40 + 80 * gap, y=580 - 60 * gap, k=1.08) + at(spark, x=CX, y=560, k=.45 + .85 * g, px=545, py=500, o=min(1, .4 + g), rot=8 * S(u, 2)) + em


def trippy(u):
    d, e = tile('trippy'); t = (u * 2) % 1; ck = 1 + .22 * hold(t, .1, .16, .16, .34); eye = lid(u, .2, .24, .7); line = ''
    rails = (('#3DF08A', 380, 0), ('#FFD84A', 620, 1), ('#FF7FB0', 860, 2), ('#7FE0FF', 1080, 3))
    for c, y, i in rails:
        for m in (-1, 1):
            x0, x1 = CX + m * 2000, CX + m * 520; P = f'M{x0} {y} H{CX + m * 1150} C{CX + m * 850} {y} {CX + m * 850} 640 {x1} 640'; line += f'<path d="{P}" fill="none" stroke="{c}" stroke-width="24" opacity=".85"/>'
        for j in range(6):
            p = (j / 6 + u + i * .09) % 1; x = -80 + (W + 160) * p; q = abs(x - CX); k = ease(span(q, 520, 1150)); yy = 640 + (y - 640) * k
            line += f'<circle cx="{x:.0f}" cy="{yy:.0f}" r="40" fill="#fff"/><circle cx="{x:.0f}" cy="{yy:.0f}" r="24" fill="{c}"/>'
    bot = e[0] + f'<circle cx="512" cy="112" r="{70 + 22 * S(u, 4):.0f}" fill="#3DF08A" opacity=".35"/>' + ''.join(e[2:8]) + shut(e[8] + e[9], 540, max(.25, eye)) + e[10] + f'<g transform="translate(804 820) scale({ck:.3f}) translate(-804 -820)">{e[12]}{e[13]}</g>'
    return f'<defs>{d}</defs>' + sky('#9A6BFF', '#6A5BFF', '#2C6BFF') + line + glow(CX, 620, 900, '#C9B8FF', .7) + at(bot, y=650 + 14 * S(u), k=.98, rot=2 * S(u, 1, .2)) + hill(1300, 30, 1, '#2457DB', ph=.2) + hill(1440, 24, 2, '#1D49BD', ph=.6)


def ringtails(u):
    d, e = icon('ringtails/brand/icon.svg'); burst = ''.join(f'<path d="M0 0 L3000 -290 V290Z" fill="#fff" opacity=".10" transform="rotate({i * 30 + 60 * u:.1f})"/>' for i in range(12)); c = ('#FFD22E', '#3DF08A', '#2BD9FF', '#FF6B7E', '#fff')
    tail = [x for x in e if 'tail' in x and 'filter' not in x]; cap = [x for x in e if x.startswith('<circle cx="866"')]; head = [x for x in e if 'id="body"' in x]
    wag = turn(''.join(tail + cap), 7 * S(u, 4), 640, 1010); con = falling(u, 90, lambda i, x, y, t: f'<rect x="{x - 24:.0f}" y="{y - 13:.0f}" width="50" height="26" rx="9" fill="{c[i % 5]}" transform="rotate({720 * t + 360 * rnd(i):.0f} {x:.0f} {y:.0f})"/>', 5, 2, .08)
    ball = lambda x, y, k, col, p: f'<g transform="translate({x + 26 * S(u, 1, p):.0f} {y + 40 * S(u, 1, p + .25):.0f}) rotate({5 * S(u, 1, p):.1f}) scale({k})"><path d="M0 190 q-30 160 10 320 t0 400" fill="none" stroke="#fff" stroke-width="8" opacity=".7"/><ellipse rx="150" ry="185" fill="{col}"/><path d="M0 180 l-26 34 h52Z" fill="{col}"/><ellipse cx="-50" cy="-70" rx="34" ry="54" fill="#fff" opacity=".45" transform="rotate(24 -50 -70)"/></g>'
    bal = ball(420, 480, 1.15, '#FF4F6D', 0) + ball(760, 330, .95, '#FFC52E', .3) + ball(1090, 560, .8, '#2BA8FF', .6) + ball(2800, 520, .85, '#3DD08A', .2) + ball(3130, 330, 1.0, '#FF4F6D', .5) + ball(3460, 500, 1.15, '#2BA8FF', .8)
    hop = abs(S(u, 2)) * 34
    return f'<defs>{d}</defs>' + sky('#6A3BE8', '#A84BDC', '#FF5FA2') + f'<g transform="translate({CX} 640)">{burst}</g>' + glow(CX, 640, 1200, '#FFE9A8', .6) + bal + at(wag + ''.join(head), x=CX + 40, y=600 - hop, k=1.02, sy=1 + .014 * S(u, 4)) + con + hill(1130, 20, 1, '#8B2FC4', ph=.2) + hill(1320, 24, 2, '#7526AC', ph=.5)
