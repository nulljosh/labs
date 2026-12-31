#!/usr/bin/env python3
"""docs/talk.gif: the real yoho command, typed at and answering. Needs pillow and `cargo build --release`."""
import pathlib
import subprocess
import tempfile
import textwrap

from PIL import Image, ImageDraw, ImageFont

root = pathlib.Path(__file__).resolve().parent.parent
yoho = root / "target/release/yoho"
SAY = [
    "save ada with name Ada",
    'save p1 with title "Low tide", author ada, stars 5',
    'save p2 with title "Bus 99", author ada, stars 2',
    "where name is Ada, linked by author, sort by stars highest first",
    "show title where stars over 3",
    "change p2 with stars 4",
    "count where stars at least 4",
    "forget p1",
    "everything",
]
WIDE, TALL, LINE = 760, 440, 24
INK, PALE, BLUE, PEACH = "#0a1f55", "#e6f0ff", "#8fc0ff", "#ffab85"


def font(size):
    for name in ("/System/Library/Fonts/Menlo.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"):
        if pathlib.Path(name).exists():
            return ImageFont.truetype(name, size)
    return ImageFont.load_default(size)


def frame(lines):
    sheet = Image.new("RGB", (WIDE, TALL), INK)
    draw = ImageDraw.Draw(sheet)
    for n, color in enumerate(("#e8664a", PEACH, BLUE)):
        draw.ellipse((20 + n * 22, 16, 32 + n * 22, 28), fill=color)
    for n, (text, color) in enumerate(lines[-((TALL - 52) // LINE):]):
        draw.text((20, 44 + n * LINE), text, font=font(16), fill=color)
    return sheet


frames, times, lines = [], [], []
with tempfile.TemporaryDirectory() as folder:
    log = str(pathlib.Path(folder) / "poems.log")
    for sentence in SAY:
        for n in range(4, len(sentence) + 4, 4):
            frames.append(frame(lines + [("> " + sentence[:n] + "_", PEACH)]))
            times.append(60)
        said = subprocess.run([yoho, log, sentence], capture_output=True, text=True, check=True).stdout
        lines.append(("> " + sentence, PEACH))
        for out in said.rstrip().split("\n"):
            lines += [(part, PALE) for part in textwrap.wrap(out, 72)]
        frames.append(frame(lines))
        times.append(1500)
times[-1] = 4000
frames[0].save(root / "docs/talk.gif", save_all=True, append_images=frames[1:], duration=times, loop=0, optimize=True)
print(len(frames), "frames")
