#!/usr/bin/env python3
"""App Store covers: each app's own icon, opened up into a wide scene that moves and loops.

python3 scripts/store-covers/covers.py sheet [app ...]   four frames of each on one sheet, to look at
python3 scripts/store-covers/covers.py video [app ...]   3840x1646, 30 fps, 10 s, no sound -> _attic/store-headers/<app>/<app>-cover.mp4

A scene is a function of u, which runs 0 to 1 once per loop. Everything in it is a whole number of cycles, so the end meets the start.
The App Store lays the app's name over the bottom, so the subject sits in the middle, a little high.
"""
import os, pathlib, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import scenes1, scenes2, scenes3, scenes4, scenes5
from draw import FPS, H, OUT, SECS, W
ORDER = "turing temida airwell tocks epiphany echo coda pith bugle arbutus homeqi flamingo elah sockeye bcgd pan mailbag blackcomb nimble hohohorde plain eponym gastown davey hamurapi costanza sighting scrounger melete trippy ringtails dusk stormy cartons atlin keyrate comfrey patois".split()
APPS = {n: f for m in (scenes1, scenes2, scenes3, scenes4, scenes5) for n, f in vars(m).items() if getattr(f, "__module__", "") == m.__name__ and n in ORDER}


def picture(app, u, w=W):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{APPS[app](u)}</svg>'
    r = subprocess.run(['rsvg-convert', '--unlimited', '-w', str(w)], input=svg.encode(), capture_output=True)
    if r.returncode or not r.stdout: raise SystemExit(f'{app} at {u:.2f}: {r.stderr.decode()[:400]}')
    return r.stdout


def shot(job):
    app, u, w, path = job
    pathlib.Path(path).write_bytes(picture(app, u, w))


def video(app, pool):
    with tempfile.TemporaryDirectory() as t:
        n = FPS * SECS
        list(pool.map(shot, [(app, i / n, W, f'{t}/{i:04d}.png') for i in range(n)], chunksize=6))
        out = OUT / app; out.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{t}/%04d.png', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-maxrate', '40M', '-bufsize', '80M', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', str(out / f'{app}-cover.mp4')], check=True)
        print(app, round((out / f'{app}-cover.mp4').stat().st_size / 1e6, 1), 'MB', flush=True)


def sheet(apps, pool, path):
    from PIL import Image, ImageDraw
    us = (.12, .37, .5, .8); jobs = [(a, u, 960, f'{path}.{a}.{i}.png') for a in apps for i, u in enumerate(us)]; list(pool.map(shot, jobs))
    im = Image.new('RGB', (1940, len(apps) * 232), 'white'); dr = ImageDraw.Draw(im)
    for r, a in enumerate(apps):
        dr.text((4, r * 232 + 3), a, fill='black', font_size=16)
        for i in range(4): im.paste(Image.open(f'{path}.{a}.{i}.png').convert('RGB').resize((480, 206)), (i * 485, r * 232 + 24)); os.remove(f'{path}.{a}.{i}.png')
    im.save(path, quality=90); print(path)


if __name__ == '__main__':
    what, apps = sys.argv[1], sys.argv[2:] or list(APPS)
    with ProcessPoolExecutor(8) as pool:
        if what == 'video': [video(a, pool) for a in apps]
        else: sheet(apps, pool, os.environ.get('SHEET', '/tmp/covers.jpg'))
