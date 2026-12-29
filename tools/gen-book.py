#!/usr/bin/env python3
"""book/book.md -> web/book/index.html. Each "## " heading is one page."""
import html
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
tones = ["#c3cad3", "#97a1ad", "#8a94a0", "#5b6672", "#333b45"]


def art(n):
    # One more layer on every page.
    bands = "".join(
        f'<path d="M0 {150 - i * 13} Q 90 {141 - i * 13 + (n + i) % 3 * 6} 180 {149 - i * 13} T 360 {147 - i * 13}V160H0Z" '
        f'fill="{tones[i % len(tones)]}"/>'
        for i in reversed(range(n)))  # tallest first, so every layer shows
    return f'<svg viewBox="0 0 360 160" aria-hidden="true">{bands}</svg>'


pages = re.split(r"^## ", (root / "book/book.md").read_text(), flags=re.M)[1:]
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
<title>The Shale Book</title>
<meta name="description" content="How a database works, one idea a page.">
<link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/style.css">
<style>main{{max-width:620px}}section{{min-height:82vh;display:flex;flex-direction:column;justify-content:center;border-bottom:1px solid var(--line);font-size:21px;padding:32px 0}}section h2{{margin:0 0 8px}}svg{{width:100%;margin-top:20px;border-radius:14px;background:var(--card)}}small{{color:var(--soft);text-align:center;margin-top:12px}}</style>
</head>
<body>
<nav class="top"><a class="brand" href="/"><img src="/icon.svg" alt="">Shale</a><a href="/book/">Book</a><a href="/docs/">Docs</a><a href="https://github.com/nulljosh/shale">GitHub</a></nav>
<main class="wrap">
<h1>The Shale Book</h1>
<p class="lead">How a database works, one idea a page.</p>
{body}<p class="cta" style="padding:40px 0"><a class="btn solid" href="/#try">Try it</a><a class="btn" href="/docs/">Read the docs</a></p>
</main>
</body>
</html>
""")
print(len(pages), "pages")
