"""Every letter, to look at. python proof.py out.png"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "site", "fonts")
F = lambda w, z: ImageFont.truetype(os.path.join(D, f"ChudSans-{w}.ttf"), z, layout_engine=ImageFont.Layout.BASIC if not os.environ.get("RAQM") else None)
im = Image.new("RGB", (2000, 1760), "white")
d = ImageDraw.Draw(im)
y = 20
for w, z, t in [("Heavy", 150, "It's so over. We're so back."), ("Heavy", 110, "ABCDEFGHIJKLMNOPQRS"), ("Heavy", 110, "TUVWXYZ 0123456789"),
                ("Heavy", 110, "abcdefghijklmnopqrstuvwxyz"), ("Bold", 110, "AVATAR Type WAVE To Yo LT r. f,"), ("Regular", 110, "ABCDEFGHIJKLMNOPQRS"),
                ("Regular", 110, "abcdefghijklmnopqrstuvwxyz"), ("Regular", 100, "&@?!$%#*()[]{}/\\+=<>.,:;'\"-–—"),
                ("Regular", 46, "Your server dies. Your pages don't. Bots took 41 GB and paid $0. 502 origin not answering."),
                ("Semibold", 30, "Hamburgefonstiv. The quick brown chud jumps over a lazy origin; 1,234,567 requests in 89 ms."),
                ("Regular", 18, "Small text at eighteen pixels: caching, rate limits, rules, a human check and the bot bill. Illicit 1lI O0 rn m")]:
    d.text((40, y), t, fill="#0b0d10", font=F(w, z))
    y += int(z * 1.25) + 10
im.save(sys.argv[1])
