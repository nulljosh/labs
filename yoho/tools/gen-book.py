#!/usr/bin/env python3
"""docs/BOOK.md -> web/book/index.html. Each "## " heading is one page."""
import html
import math
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent


def box(x, y, w, text, kind="", h=30):
    fill = {"new": "var(--brand)", "tint": "var(--tint)", "bad": "var(--bg)", "old": "var(--bg)"}.get(kind, "var(--bg)")
    edge = {"bad": "#e8664a", "new": "var(--brand)"}.get(kind, "var(--line)")
    ink = {"new": "#fff", "old": "var(--soft)", "bad": "#e8664a"}.get(kind, "var(--ink)")
    dash = ' stroke-dasharray="5 4"' if kind == "bad" else ""
    out = (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{edge}" stroke-width="1.5"{dash}/>'
           f'<text x="{x + w / 2}" y="{y + h / 2 + 4}" text-anchor="middle" fill="{ink}">{html.escape(text)}</text>')
    if kind == "old":
        out += f'<path d="M{x + 10} {y + h / 2}H{x + w - 10}" stroke="var(--soft)" stroke-width="1.5"/>'
    return out


def arrow(x1, y1, x2, y2):
    a = math.atan2(y2 - y1, x2 - x1)
    head = " ".join(f"L{x2 - 8 * math.cos(a + d):.0f} {y2 - 8 * math.sin(a + d):.0f}M{x2} {y2}" for d in (-.5, .5))
    return f'<path d="M{x1} {y1}L{x2} {y2}{head}" fill="none" stroke="var(--brand)" stroke-width="2" stroke-linecap="round"/>'


def note(x, y, text, anchor="middle"):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" fill="var(--soft)">{html.escape(text)}</text>'


def lines(*rows, x=60, y=22, w=240, gap=36):
    return "".join(box(x, y + n * gap, w, text, kind) for n, (text, kind) in enumerate(rows))


ART = [
    # 1 what is a database
    lambda: (box(8, 20, 130, "save pan: ios", "tint") + arrow(142, 35, 196, 70) + box(200, 62, 150, "database", "new", 44)
             + box(8, 112, 130, "get pan", "tint") + arrow(142, 127, 196, 98) + arrow(222, 108, 150, 146) + note(230, 140, "ios, even later", "start")),
    # 2 start with a file
    lambda: note(180, 16, "one file, one line each") + lines(("pan      kind ios", ""), ("nimble   kind web", ""), ("josh     name Joshua", ""), y=30),
    # 3 only add
    lambda: (lines(("nimble   kind web", "old"), ("pan      kind ios", ""), ("nimble   kind ios", "new"), x=30, w=230)
             + note(270, 41, "stays", "start") + note(270, 113, "wins", "start")),
    # 4 forgetting
    lambda: lines(("pan      kind ios", "old"), ("nimble   kind web", ""), ("pan      nothing", "new")),
    # 5 really saved
    lambda: (box(6, 60, 92, "program", "tint", 40) + arrow(102, 80, 130, 80) + box(134, 60, 92, "memory", "bad", 40)
             + arrow(230, 80, 258, 80) + box(262, 60, 92, "drive", "new", 40) + note(180, 124, "not safe yet") + note(308, 124, "saved")),
    # 6 broken last line
    lambda: lines(("9a1c33d0  pan      kind ios", ""), ("51fe02b7  nimble   kind web", ""), ('c04d9e18  jos', "bad"), x=30, w=300)
            + note(180, 148, "checksum does not match: cut off"),
    # 7 all or nothing
    lambda: (note(180, 36, "one line, one checksum") + box(20, 56, 92, "7f20c1aa", "tint", 44) + box(120, 56, 108, "rent  60", "new", 44)
             + box(236, 56, 108, "food  40", "new", 44) + note(180, 130, "the whole line arrives, or none of it")),
    # 8 remember where
    lambda: (note(52, 20, "memory") + box(8, 34, 90, "pan  line 3") + box(8, 70, 90, "josh line 1")
             + note(246, 20, "file") + lines(("josh  name Joshua", ""), ("pan   kind web", "old"), ("pan   kind ios", ""), x=146, y=30, w=200)
             + arrow(100, 49, 142, 117) + arrow(100, 85, 142, 45)),
    # 9 the pile grows
    lambda: (lines(("pan 1", "old"), ("josh", ""), ("pan 2", "old"), ("pan 3", ""), x=30, y=14, w=110)
             + arrow(152, 80, 208, 80) + lines(("josh", "new"), ("pan 3", "new"), x=220, y=50, w=110)),
    # 10 swap
    lambda: (box(10, 30, 130, "apps.log", "old", 40) + box(10, 92, 130, "apps.log.tmp", "new", 40) + arrow(144, 112, 208, 80)
             + box(212, 58, 138, "apps.log", "new", 40) + note(248, 128, "one rename")),
    # 11 the name
    lambda: ("".join(f'<path d="M0 {60 + i * 24} Q 90 {48 + i * 24} 180 {60 + i * 24} T 360 {58 + i * 24}V160H0Z" fill="{c}"/>'
                     for i, c in enumerate(["#12316f", "#2a63c4", "#8fc0ff", "#ffab85"]))
             + '<path d="M150 118q18 -16 40 0q-18 16 -40 0m40 0l14 -8v16z" fill="#fff"/>' + note(180, 30, "half a billion years, still readable")),
    # 12 asking
    lambda: (box(30, 8, 300, "where name is Ada", "tint") + arrow(180, 40, 180, 50) + box(30, 52, 300, "linked by author", "tint")
             + arrow(180, 84, 180, 94) + box(30, 96, 300, "sort by stars highest first", "tint") + arrow(180, 128, 180, 136)
             + note(180, 153, "Ada's poems, best first", "middle")),
    # 13 what comes next
    lambda: (lines(("program", ""), ("program", ""), ("program", ""), x=8, y=26, w=100) + arrow(112, 41, 156, 72)
             + arrow(112, 77, 156, 77) + arrow(112, 113, 156, 82) + box(160, 58, 80, "server", "tint", 40) + arrow(244, 78, 268, 78)
             + box(272, 58, 80, "one file", "new", 40)),
]


def art(n):
    return f'<svg viewBox="0 0 360 160" role="img" aria-hidden="true">{ART[n - 1]()}</svg>'


pages = re.split(r"^## ", (root / "docs/BOOK.md").read_text(), flags=re.M)[1:]
body = ""
for n, page in enumerate(pages, 1):
    title, text = page.split("\n", 1)
    paras = "".join(f"<p>{html.escape(p)}</p>" for p in text.strip().split("\n\n"))
    body += f'<section id="p{n}"><h2>{html.escape(title)}</h2>{paras}{art(n)}<small>{n} of {len(pages)}</small></section>\n'

(root / "web/book/index.html").write_text(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Yoho Book</title>
<meta name="description" content="How a database works, one idea a page.">
<link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/style.css">
<style>main{{max-width:620px}}section{{min-height:82vh;display:flex;flex-direction:column;justify-content:center;border-bottom:1px solid var(--line);font-size:21px;padding:32px 0}}section h2{{margin:0 0 8px}}svg{{width:100%;margin-top:20px;border-radius:14px;background:var(--card);font:12px ui-monospace,Menlo,monospace;white-space:pre}}small{{color:var(--soft);text-align:center;margin-top:12px}}</style>
</head>
<body>
<nav class="top"><a class="brand" href="/"><img src="/icon.svg" alt="">Yoho</a><a href="/book/">Book</a><a href="/docs/">Docs</a><a href="/brand/">Brand</a><a href="https://github.com/nulljosh/labs/tree/main/yoho">GitHub</a></nav>
<main class="wrap">
<h1>The Yoho Book</h1>
<p class="lead">How a database works, one idea a page.</p>
{body}<p class="cta" style="padding:40px 0"><a class="btn solid" href="/#try">Try it</a><a class="btn" href="/docs/">Read the docs</a></p>
</main>
</body>
</html>
""")
print(len(pages), "pages")
