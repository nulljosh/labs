"""Draws the Arbutus icon: subject layer, flat icon, and the Icon Composer bundle. Run: python3 make.py"""
import json, math, pathlib, subprocess

def arbutus(x, y, angle, length, bend, c1, c2, i):
    """A fern arbutus: a curved stem with paired leaflets that shrink toward the tip."""
    a = math.radians(angle)
    p0, p2 = (x, y), (x + length * math.sin(a) + bend * 0.9, y - length * math.cos(a) + abs(bend) * 0.55)
    p1 = (x + length * 0.62 * math.sin(a) - bend * 0.25, y - length * 0.82 * math.cos(a) - abs(bend) * 0.25)
    at = lambda t: tuple((1-t)**2*p0[k] + 2*(1-t)*t*p1[k] + t*t*p2[k] for k in (0, 1))
    out = [f'<path d="M{p0[0]},{p0[1]} Q{p1[0]},{p1[1]} {p2[0]},{p2[1]}" stroke="{c2}" stroke-width="20" fill="none" stroke-linecap="round"/>']
    for n in range(1, 9):
        t = n / 9
        px, py = at(t); qx, qy = at(t + 0.02)
        heading = math.degrees(math.atan2(qy - py, qx - px))
        size = length * 0.25 * (1 - t * 0.68)
        for side, fill in ((-1, c1), (1, c2)):
            out.append(f'<path transform="translate({px:.1f},{py:.1f}) rotate({heading + side*56:.1f})" '
                       f'd="M0,0 C{size*.3:.1f},{-size*.36:.1f} {size*.82:.1f},{-size*.3:.1f} {size:.1f},0 C{size*.82:.1f},{size*.3:.1f} {size*.3:.1f},{size*.36:.1f} 0,0Z" fill="{fill}"/>')
    tx, ty = p2
    out.append(f'<circle cx="{tx:.1f}" cy="{ty:.1f}" r="22" fill="{c1}"/>')
    return "".join(out)

dark, mid, light, lime = "#0B6B33", "#139447", "#2FBF5B", "#8FE36B"
subject = "".join([
    arbutus(470, 640, -68, 500, -90, mid, dark, 0),
    arbutus(555, 640, 68, 500, 90, mid, dark, 1),
    arbutus(480, 640, -33, 600, -70, light, mid, 2),
    arbutus(545, 640, 34, 600, 70, light, mid, 3),
    arbutus(512, 650, 2, 590, 40, lime, light, 4),
]) + '''
<ellipse cx="512" cy="1005" rx="330" ry="44" fill="#06351B" opacity=".22"/>
<path d="M262,668 L762,668 L704,972 Q696,1012 652,1012 L372,1012 Q328,1012 320,972 Z" fill="url(#pot)"/>
<rect x="232" y="596" width="560" height="112" rx="40" fill="url(#rim)"/>
<rect x="268" y="616" width="488" height="22" rx="11" fill="#fff" opacity=".28"/>
<ellipse cx="420" cy="810" rx="38" ry="50" fill="#33150C"/><ellipse cx="604" cy="810" rx="38" ry="50" fill="#33150C"/>
<circle cx="433" cy="791" r="15" fill="#fff"/><circle cx="617" cy="791" r="15" fill="#fff"/>
<path d="M452,884 Q512,944 572,884" stroke="#33150C" stroke-width="24" fill="none" stroke-linecap="round"/>
<ellipse cx="358" cy="882" rx="36" ry="22" fill="#FF5A4E" opacity=".55"/><ellipse cx="666" cy="882" rx="36" ry="22" fill="#FF5A4E" opacity=".55"/>'''

defs = '''<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9FBFF"/><stop offset="1" stop-color="#8ED8F5"/></linearGradient>
<linearGradient id="pot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF8A4C"/><stop offset=".55" stop-color="#F0662F"/><stop offset="1" stop-color="#C9471B"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9D62"/><stop offset="1" stop-color="#E4571F"/></linearGradient>
</defs>'''
svg = lambda body: f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{defs}{body}</svg>'

root = pathlib.Path(__file__).parent
(root / "../icon.svg").write_text(svg('<rect width="1024" height="1024" fill="url(#bg)"/>' + subject))
bundle = root / "../Resources/AppIcon.icon"
(bundle / "Assets").mkdir(parents=True, exist_ok=True)
(root / "subject.svg").write_text(svg(subject))
subprocess.run(["rsvg-convert", root / "subject.svg", "-o", bundle / "Assets/glyph.png"], check=True)
subprocess.run(["rsvg-convert", root / "../icon.svg", "-o", root / "icon-1024.png"], check=True)
subprocess.run(["magick", root / "icon-1024.png", "-alpha", "off", root / "icon-1024.png"], check=True)
srgb = lambda h: "srgb:" + ",".join(f"{int(h[i:i+2], 16)/255:.5f}" for i in (0, 2, 4)) + ",1.00000"
(bundle / "icon.json").write_text(json.dumps({
    "fill": {"linear-gradient": [srgb("E9FBFF"), srgb("8ED8F5")]},
    "groups": [{"layers": [{"image-name": "glyph.png", "name": "plant"}], "shadow": {"kind": "neutral", "opacity": 0.4}, "translucency": {"enabled": False, "value": 0}}],
    "supported-platforms": {"squares": "shared"},
}, indent=2))
