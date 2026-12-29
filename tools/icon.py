#!/usr/bin/env python3
"""Draws brand/icon.svg: a trilobite from the Burgess Shale whose body is the log, layer on layer."""
import pathlib

root = pathlib.Path(__file__).resolve().parent.parent
LAYERS = [(512, 270, "#ffb08a"), (596, 246, "#ff9f7a"), (678, 212, "#f98a66"), (756, 172, "#f07756"), (828, 126, "#e56547")]


def layer(y, w, fill):
    # A band whose tips sweep back, with a raised lobe down the middle.
    band = (f'<path d="M{512 - w} {y}Q512 {y - 50} {512 + w} {y}q34 22 22 66q-30-30-62-30Q512 {y + 76} {512 - w + 40} {y + 36}'
            f'q-32 0-62 30q-12-44 22-66z" fill="{fill}"/>')
    lobe = f'<rect x="{512 - w * 0.3:.0f}" y="{y - 22}" width="{w * 0.6:.0f}" height="58" rx="29" fill="#ffdcc6" opacity=".45"/>'
    return band + lobe


body = "".join(layer(*one) for one in reversed(LAYERS))
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d86e8"/><stop offset="1" stop-color="#0a1f55"/></linearGradient>
<radialGradient id="head" cx=".38" cy=".28" r=".9"><stop offset="0" stop-color="#fff0e6"/><stop offset=".5" stop-color="#ffc9a8"/><stop offset="1" stop-color="#ff9f7a"/></radialGradient>
</defs>
<rect width="1024" height="1024" fill="url(#water)"/>
<g fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round" opacity=".26"><path d="M84 176h140M800 136h116M64 800h84M868 744h96M150 902h110M776 916h120"/></g>
<g filter="url(#lift)">
{body}<ellipse cx="512" cy="908" rx="44" ry="34" fill="#d2503a"/>
<path d="M176 486C176 246 324 122 512 122S848 246 848 486c0 62 22 112 36 154-66-18-112-60-138-120-62-30-140-46-234-46s-172 16-234 46c-26 60-72 102-138 120 14-42 36-92 36-154Z" fill="url(#head)"/>
<g fill="#0e1a33"><ellipse cx="408" cy="318" rx="40" ry="52"/><ellipse cx="616" cy="318" rx="40" ry="52"/></g>
<g fill="#fff"><circle cx="422" cy="296" r="15"/><circle cx="630" cy="296" r="15"/><circle cx="398" cy="340" r="7"/><circle cx="606" cy="340" r="7"/></g>
<path d="M466 380q46 44 92 0" fill="none" stroke="#0e1a33" stroke-width="22" stroke-linecap="round"/>
<g fill="#f2706a" opacity=".7"><ellipse cx="318" cy="384" rx="36" ry="22"/><ellipse cx="706" cy="384" rx="36" ry="22"/></g>
</g>
<filter id="lift" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="24" stdDeviation="20" flood-color="#00142a" flood-opacity=".4"/></filter>
</svg>
'''
(root / "brand").mkdir(exist_ok=True)
(root / "brand/icon.svg").write_text(svg)
