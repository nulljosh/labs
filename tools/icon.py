#!/usr/bin/env python3
"""Draws brand/icon.svg: a database in three layers. The peach lid is the newest write."""
import pathlib

root = pathlib.Path(__file__).resolve().parent.parent


def disc(y, face):
    return (f'<path d="M248 {y}V{y + 112}A264 92 0 0 0 776 {y + 112}V{y}Z" fill="#fff"/>'
            f'<ellipse cx="512" cy="{y}" rx="264" ry="92" fill="{face}"/>')


body = disc(628, "#bcd9ff") + disc(466, "#bcd9ff") + disc(304, "#ffc4a1")  # lowest first, each on top of the last
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4aa3ff"/><stop offset="1" stop-color="#0a54c4"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#sky)"/>
{body}
</svg>
'''
(root / "brand").mkdir(exist_ok=True)
(root / "brand/icon.svg").write_text(svg)
