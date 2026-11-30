import sys, os, json, io
"""Rebuild labs/fleet.svg from fleet.json: python3 runs/2026-11-30-fleet-map/render.py
Uses fleet.py from dotfiles, which sits inside labs on the Mac Mini and next to it elsewhere."""
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SUB = "dotfiles/claude/skills/repo-docs/references/architecture-svg"
D = next(p for p in (os.path.join(ROOT, SUB), os.path.join(ROOT, "..", SUB)) if os.path.isdir(p))
sys.path.insert(0, D)
import glass
# white + cool greys for this map only; the shared skill palette is left alone
glass.LIGHT = dict(bg="#ffffff", band="#eef1f5", ink="#111827", ink2="rgba(17,24,39,.62)", hair="#d5dbe3",
    glass="rgba(255,255,255,.8)", edge="rgba(255,255,255,.95)", line="rgba(17,24,39,.25)",
    clay="#ea580c", leaf="#16a34a", gold="#a16207", gold_fill="#facc15", sky="#2563eb", plum="#7c3aed", shadow="rgba(15,23,42,.08)")
glass.DARK = dict(bg="#0f1115", band="#1b1f26", ink="#e8ebf0", ink2="rgba(232,235,240,.62)", hair="#2d333c",
    glass="rgba(42,47,56,.6)", edge="rgba(255,255,255,.14)", line="rgba(232,235,240,.28)",
    clay="#fb923c", leaf="#4ade80", gold="#facc15", gold_fill="#facc15", sky="#60a5fa", plum="#a78bfa", shadow="rgba(0,0,0,.4)")
glass.NAMES = ("clay", "leaf", "gold", "ink", "sky", "plum")
spec = json.load(open(os.path.join(HERE, "fleet.json")))
spec["out"] = os.path.join(ROOT, "fleet.svg")
sys.stdin = io.StringIO(json.dumps(spec))
import fleet  # runs main() on import
