# The brand kit page. build.py runs this after it has the faces, the mark and the tokens.
def _lum(h):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]
def contrast(a, b):
    a, b = sorted((_lum(a), _lum(b)), reverse=True)
    return (a + .05) / (b + .05)

import re as _re
_tok = open('site/tokens.css').read()
_light, _dark = _tok.split('@media')[0], _tok.split('@media')[1]
_get = lambda src: dict(_re.findall(r'--(bg|soft|line|dim|mid|ink|over|back):(#[0-9a-f]+)', src))
LIGHT, DARK = _get(_light), _get(_dark)
NAMES = [('ink', 'Ink', 'Words, lines, the mark'), ('mid', 'Mid', 'Body text'), ('dim', 'Dim', 'Labels'), ('line', 'Line', 'Borders only'),
         ('soft', 'Soft', 'Panels'), ('bg', 'Paper', 'The page'), ('over', 'Over', 'It broke'), ('back', 'Back', 'It works')]

def swatches(t, bg):
    out = ''
    for k, name, use in NAMES:
        c = contrast(t[k], t['bg'])
        on = '#fff' if contrast(t[k], '#ffffff') > contrast(t[k], '#0b0d10') else '#0b0d10'
        if k in ('ink', 'mid', 'dim', 'over', 'back'): assert c >= 4.5, (k, round(c, 2))
        score = f'{c:.1f} to 1' if k not in ('bg', 'soft', 'line') else 'not for words'
        out += f'<div class="sw" style="background:{t[k]};color:{on}"><b>{name}</b><span>{t[k]}</span><span>{use}</span><span>{score}</span></div>'
    return f'<div class="sws" style="background:{bg}">{out}</div>'

def mk(size, ink='#0b0d10', bg='#fff', extra=''):
    return f'<svg viewBox="0 0 32 32" style="width:{size}px;height:{size}px;--ink:{ink};--bg:{bg};{extra}" role="img" aria-label="chudflare mark">{MARK}</svg>'
fc = lambda i, cls='': f'<svg class="face {cls}" aria-hidden="true"><use href="#{i}"/></svg>'

BRAND_CSS = r'''
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 var(--sans);overflow-x:hidden}
a{color:inherit}.w{max-width:1080px;margin:0 auto;padding:0 var(--s3)}
nav{border-bottom:1px solid var(--line)}nav .w{display:flex;align-items:center;gap:22px;height:56px;font-size:14px}
nav a{text-decoration:none;color:var(--mid)}nav .brand{display:flex;gap:9px;align-items:center;font-weight:800;font-size:18px;color:var(--ink);margin-right:auto}
.mark{width:28px;height:28px}.face{display:block;width:100%;aspect-ratio:700/840;overflow:hidden}
h1{font-size:clamp(48px,7.4vw,84px);line-height:.95;margin:0 0 var(--s3);font-weight:800}
h2{font-size:clamp(34px,5vw,56px);line-height:1;margin:0 0 var(--s1);font-weight:800}
h3{font-size:17px;margin:var(--s4) 0 var(--s2);font-weight:700}
p{margin:0 0 var(--s2);color:var(--mid);max-width:40em}
section{padding:var(--s12) 0;border-bottom:1px solid var(--line)}
.cover{padding:var(--s8) 0 0;overflow:hidden;border-bottom:2px solid var(--ink)}.cover .w{display:grid;grid-template-columns:1.3fr 1fr;gap:var(--s4);align-items:end}.cover h1{margin-bottom:var(--s8)}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:var(--s2)}
.box{border:1px solid var(--line);border-radius:var(--r3);padding:var(--s4);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--s2);min-height:230px;background:var(--soft);overflow:hidden}
.box span,.cap{font-size:14px;color:var(--mid);text-align:center}.box.k{background:#0b0d10}.box.k span{color:#a3adba}.box.p{background:#fff}.box.p span{color:#535e6c}
.lock{display:flex;align-items:center;gap:.36em;font-weight:800;font-size:54px;line-height:1;letter-spacing:-.01em}.lock svg{width:1.15em;height:1.15em}
.clear{padding:32px;border:2px dashed var(--dim);position:relative}.clear .lock{outline:1px solid var(--line)}
.no{position:relative}.no::before{content:"";position:absolute;left:18px;top:18px;width:22px;height:22px;background:linear-gradient(45deg,transparent 43%,#d92d20 43% 57%,transparent 57%),linear-gradient(-45deg,transparent 43%,#d92d20 43% 57%,transparent 57%)}
.sws{display:grid;grid-template-columns:repeat(4,1fr);gap:var(--s1);padding:var(--s2);border:1px solid var(--line);border-radius:var(--r3);margin-bottom:var(--s2)}
.sw{border-radius:var(--r2);padding:var(--s2);min-height:136px;display:flex;flex-direction:column;font-size:13px;border:1px solid rgba(128,140,155,.35)}.sw b{font-size:19px;margin-bottom:auto}
.spec{font-size:clamp(38px,8vw,92px);line-height:1.02;font-weight:800;margin:var(--s4) 0;color:var(--ink);overflow-wrap:anywhere;max-width:none}
.wt{display:flex;align-items:baseline;gap:var(--s3);border-top:1px solid var(--line);padding:var(--s2) 0;font-size:clamp(24px,4vw,40px);line-height:1.15}.wt small{font-size:13px;color:var(--mid);width:140px;flex:none;font-weight:400}
.ed{width:100%;font:800 clamp(30px,6vw,64px)/1.1 var(--sans);background:var(--soft);color:var(--ink);border:1px solid var(--line);border-radius:var(--r2);padding:var(--s2) var(--s3)}
.btn{font:600 15px var(--sans);border:1px solid var(--ink);background:var(--bg);color:var(--ink);padding:11px 18px;border-radius:10px;cursor:pointer}
.btn.solid{background:var(--ink);color:var(--bg)}.btn.press{transform:translateY(2px);box-shadow:inset 0 3px 0 rgba(100,116,139,.55)}.btn.on{background:var(--over);border-color:var(--over);color:var(--bg)}.btn.on::before{content:"\2713\00a0"}
.btn[disabled]{border-style:dashed;border-color:var(--dim);color:var(--dim);cursor:not-allowed}
.moods{display:grid;grid-template-columns:repeat(5,1fr);gap:var(--s2)}.moods figure{margin:0;text-align:center;font-weight:700}.moods figcaption{padding-top:var(--s1);font-size:14px;line-height:1.3}
.step{display:flex;gap:var(--s1);align-items:flex-end;flex-wrap:wrap}.step i{background:var(--ink);display:block;height:24px}.step div{font-size:12px;color:var(--mid);display:grid;gap:4px}
iframe{width:100%;height:620px;border:2px solid var(--ink);border-radius:var(--r3);background:var(--bg)}
.shirt{width:210px}.stick{transform:rotate(-7deg);background:#fff;color:#0b0d10;border:3px solid #0b0d10;border-radius:16px;padding:14px 20px;font-weight:800;font-size:30px;line-height:1}
.dl a{display:inline-block;margin:0 var(--s1) var(--s1) 0;text-decoration:none}
footer{position:relative;padding:var(--s6) 0;font-size:14px}footer::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(100,116,139,.12) 0 1px,transparent 1px 3px)}footer .w{display:flex;gap:var(--s3);align-items:center;flex-wrap:wrap;color:var(--mid)}
footer svg{width:44px;height:44px;animation:nod 2s ease-in-out 2}@keyframes nod{50%{transform:translateY(-6px) rotate(-6deg)}}
@media(max-width:700px){.sws{grid-template-columns:1fr 1fr}.moods{grid-template-columns:repeat(3,1fr)}.cover .w{grid-template-columns:1fr}.cover h1{margin:0}.cover .face{max-width:260px;margin:0 auto}section{padding:var(--s8) 0}.lock{font-size:38px}.wt{display:block}.wt small{display:block}.ed{font-size:6.4vw;padding:var(--s2)}nav .w{flex-wrap:wrap;height:auto;justify-content:space-between;gap:0 var(--s1);padding-top:var(--s1)}nav .brand{width:100%}}
nav a,footer a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px}
.btn{min-height:48px;display:inline-flex;align-items:center;justify-content:center}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{animation:none!important;transition:none!important}}
'''
WORD = lambda c='': f'<div class="lock" style="{c}">{LOGO}chudflare</div>'
brand = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>chudflare brand kit</title><meta name="description" content="The chudflare mark, colours, typeface and faces."><link rel="icon" href="icon.svg"><style>{open('site/tokens.css').read()}{BRAND_CSS}</style></head><body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>{SYMS}</defs></svg>
<a class="skip" href="#main">Skip to content</a>
<nav aria-label="Main"><div class="w"><a class="brand" href="index.html">{LOGO}chudflare</a><a class="x" href="#logo">Logo</a><a class="x" href="#colour">Colour</a><a class="x" href="#type">Type</a><a class="x" href="#faces">Faces</a><a class="x" href="#parts">Parts</a><a class="x" href="#use">In use</a></div></nav>
<main id="main" tabindex="-1">
<div class="cover"><div class="w"><div><h1>How to look<br>over it.</h1></div>{fc('chud')}</div></div>

<section id="logo"><div class="w"><h2>Logo</h2><p>Square glasses and a flat mouth. A face that has seen the status page.</p>
<div class="g"><div class="box p">{mk(120)}<span>On paper</span></div><div class="box k">{mk(120,'#f2f4f7','#0b0d10')}<span>On ink</span></div><div class="box">{WORD('font-size:40px')}<span>With the name</span></div></div>
<h3>Room and size</h3>
<div class="g"><div class="box"><div class="clear">{WORD('font-size:36px')}</div><span>Leave one lens of space on every side</span></div>
<div class="box p"><div style="display:flex;gap:24px;align-items:end">{mk(64)}{mk(32)}{mk(16)}</div><span>64, 32 and 16. Never smaller than 16</span></div></div>
<h3>Not like this</h3>
<div class="g"><div class="box p no">{mk(96,extra='transform:scaleX(1.6)')}<span>Stretched</span></div><div class="box p no">{mk(96,'#c9d1db','#eef1f5')}<span>Too faint to read</span></div><div class="box p no">{mk(96,extra='transform:rotate(180deg)')}<span>Upside down, even when it is over</span></div></div>
</div></section>

<section id="colour"><div class="w"><h2>Colour</h2><p>Black, white and cool greys. Red means it broke, green means it works, and a word always says so too.</p>
{swatches(LIGHT,LIGHT['bg'])}{swatches(DARK,DARK['bg'])}</div></section>

<section id="type"><div class="w"><h2>Chud Sans</h2><p>Our own typeface, drawn from code. Four weights, about 6 KB each, with square dots and hand-set kerning. Code stays in your system's monospace.</p>
<p class="spec">It's so over 502 & we're so back 200</p>
<input class="ed" value="Type something bleak" aria-label="Try the typeface">
<h3>Weights</h3>
<div class="wt" style="font-weight:800"><small>Heavy, headlines</small>Your server dies</div><div class="wt" style="font-weight:700"><small>Bold, labels</small>Your pages don't</div><div class="wt" style="font-weight:600"><small>Semibold, buttons</small>Break a server</div><div class="wt" style="font-weight:400"><small>Regular, reading</small>We kept knocking. Nobody answered.</div>
<h3>Characters</h3><p style="font-size:27px;line-height:1.5;color:var(--ink);max-width:none;overflow-wrap:anywhere">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 &amp;@?!$%#*()[]{{}}/+=&lt;&gt;.,:;</p>
<p class="dl"><a class="btn" href="fonts/ChudSans-Regular.ttf" download>Regular</a><a class="btn" href="fonts/ChudSans-Semibold.ttf" download>Semibold</a><a class="btn" href="fonts/ChudSans-Bold.ttf" download>Bold</a><a class="btn" href="fonts/ChudSans-Heavy.ttf" download>Heavy</a><a class="btn" href="icon.svg" download>Mark</a></p></div></section>

<section id="faces"><div class="w"><h2>Faces</h2><p>One face for each kind of day. Always a black line with a white edge, so they work on anything.</p>
<div class="moods"><figure>{fc('back')}<figcaption>Back. Everything answers</figcaption></figure><figure>{fc('chud')}<figcaption>Waiting. Not sure yet</figcaption></figure><figure>{fc('soy')}<figcaption>Busy. Bots at the door</figcaption></figure><figure>{fc('emo')}<figcaption>Kinda over. One site down</figcaption></figure><figure>{fc('doom')}<figcaption>Over. All of it</figcaption></figure></div></div></section>

<section id="parts"><div class="w"><h2>Parts</h2><p>Spacing goes in steps of 8. Corners are 8, 12 or 18.</p>
<h3>Buttons</h3><div class="g"><div class="box"><button class="btn solid" type="button">Break a server</button><span>Normal</span></div><div class="box"><button class="btn on" type="button">Origin is dead</button><span>Chosen, with a tick</span></div><div class="box"><button class="btn press" type="button">Break a server</button><span>Pressed</span></div><div class="box"><button class="btn" type="button" disabled>Not yet</button><span>Locked, dashed edge</span></div></div>
<h3>Spacing</h3><div class="step">{"".join(f'<div><i style="width:{n}px"></i>{n}</div>' for n in (8,16,24,32,48,64,96))}</div></div></section>

<section id="use"><div class="w"><h2>In use</h2><p>The real dashboard, with made-up traffic. Wait twenty seconds and watch it end.</p>
<iframe src="demo.html" title="chudflare dashboard with made-up traffic" loading="lazy"></iframe>
<h3>Out in the world</h3><div class="g"><div class="box p"><div class="stick">it's so over</div><span>Sticker</span></div><div class="box k"><div class="shirt">{fc('emo')}</div></div><div class="box p"><div class="stick" style="transform:rotate(5deg);background:#0b0d10;color:#fff">we're so back</div><span>The other sticker</span></div></div></div></section>
</main>
<footer><div class="w">{LOGO}<span>It's so over. We're so back. Not affiliated with Cloudflare.</span><a href="index.html">Home</a><a href="{GH}">GitHub</a><a href="tokens.css">tokens.css</a></div></footer>
</body></html>
'''
open('site/brand.html', 'w').write(rem(brand))
