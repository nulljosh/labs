"""Fails if a letter lost a piece. python check_font.py"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "site", "fonts")
bad = []
for w in ("Regular", "Semibold", "Bold", "Heavy"):
    f = ImageFont.truetype(os.path.join(D, f"ChudSans-{w}.ttf"), 200)
    for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789":
        im = Image.new("L", (400, 320), 0)
        ImageDraw.Draw(im).text((60, 30), ch, fill=255, font=f)
        px, seen, parts = im.load(), set(), 0
        for y in range(320):
            for x in range(400):
                if px[x, y] > 127 and (x, y) not in seen:
                    parts += 1
                    todo = [(x, y)]
                    seen.add((x, y))
                    while todo:
                        a, b = todo.pop()
                        for q in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                            if 0 <= q[0] < 400 and 0 <= q[1] < 320 and q not in seen and px[q] > 127:
                                seen.add(q)
                                todo.append(q)
        if parts != (2 if ch in "ij" else 1):
            bad.append(f"{w} {ch}: {parts} parts")
print("\n".join(bad) or "every letter is whole")
sys.exit(bool(bad))
