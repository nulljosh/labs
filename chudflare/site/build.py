# Builds site/index.html. Run from chudflare/: python3 site/build.py
import re
# Faces are our own line drawings in the chud wojak style, on a 700x840 grid.
def halo(*ds, w=30, more=""): return "".join(f'<path stroke="#fff" stroke-width="{w}" d="{d}"/>' for d in ds) + more
def sym(i, body, ring): return f'<symbol id="{i}" viewBox="95 184 730 876"><g fill="none" stroke="#0b0d10" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{ring}{body}</g></symbol>'
BODY = ('<path fill="#fff" d="M140 1060C130 990 180 975 238 955C270 920 292 860 296 815C286 700 278 640 282 540C270 380 330 250 520 232C690 236 775 330 778 470C790 570 786 660 760 740C730 810 690 870 640 900C625 912 615 915 615 948C700 960 790 955 800 1000V1060z"/>'
        '<path d="M335 958q30-8 40-48M372 780q8 34-2 70M575 875q22-22 50-5M438 996q30 2 42 22h26q14-16 42-20"/>')
HAIR = '<path fill="#0b0d10" d="M283 468C276 400 276 340 296 310C330 268 385 240 450 230C520 222 600 232 650 252L722 278L746 312L748 345L706 312L690 325L640 308L622 318L575 314L500 330L420 350L388 385L375 440L358 505L330 528C305 510 296 480 283 468z"/>'
EAR = '<path d="M318 582c-22-28-4-52 24-48l88 10"/>'
SPECS = '<path stroke-width="14" d="M428 528l146 12q10 40 0 90l-140-12q-14-40-6-90zM668 546l112-6v92l-112 8q-10-48 0-94zM576 572q38-36 90 0"/>'
BROWS = '<path fill="#0b0d10" d="M428 482l40 6 112 44-14 14-60-32-70-16zM682 526l40-28 46-12 4 12-44 14-36 26z"/>'
EYES = '<path d="M455 588q18-28 50-16l38 26-58 4zM670 594l48-16 8 34-40 4zM492 620l40-2M680 628l30 4"/><circle cx="502" cy="588" r="17" fill="#0b0d10"/><circle cx="712" cy="596" r="14" fill="#0b0d10"/>'
CREASE = '<path d="M545 392q28 40 30 80M575 498q-4 12-16 16M662 405l-8 48M650 465q14 48 10 100"/>'
NOSE = '<path d="M556 634l-10 76q-10 30 20 34M668 640l10 72q4 22-12 30M550 712l22-4"/><path fill="#0b0d10" d="M588 742l18-14 16 12zM642 746l20-12 6 8z"/>'
FROWN = '<path d="M540 725l-34 104M672 736l14 100M528 812q34-34 72-24q14 12 28 2q28 2 44 28q-70 14-144-6zM528 812q40 24 80 46q34-18 64-40"/>'
chud = BODY + HAIR + EAR + BROWS + SPECS + EYES + CREASE + NOSE + FROWN
cans = (BODY + HAIR + BROWS + SPECS + '<path d="M458 590q34 18 70 4M672 600q22 12 48 0"/>' + CREASE + NOSE + FROWN
        + '<path stroke-width="34" d="M292 560C250 110 790 120 776 540"/><ellipse cx="300" cy="600" rx="56" ry="92" fill="#0b0d10"/><ellipse cx="780" cy="585" rx="30" ry="80" fill="#0b0d10"/>')
cry = ('<g transform="rotate(24 540 700) translate(-40 40)">' + BODY + HAIR + EAR + BROWS + SPECS
       + '<path d="M458 596q34 14 72 6M672 606q22 10 46-2"/>' + CREASE + NOSE + FROWN
       + '<path fill="#35a7e0" stroke="#35a7e0" d="M500 608q-16 50-4 90q22 8 24-16q-18-30-20-74z"/></g>')
back = (BODY + HAIR + EAR
        + '<path fill="#0b0d10" d="M426 488q58-34 140 2l-6 12q-66-26-132-4zM678 494q42-30 92-10l-2 12q-44-12-86 10z"/>' + SPECS
        + '<path d="M462 590q34-34 72 0M672 596q22-30 48 0"/>' + NOSE
        + '<path fill="#0b0d10" d="M500 786q96 30 208-10q-30 100-108 96q-70-6-100-86z"/><path stroke="#fff" d="M522 800q80 20 160-4"/>')
emo = (BODY
       + '<path fill="#0b0d10" d="M170 1060C180 980 250 950 330 935Q450 1000 610 940C720 950 790 990 800 1060z"/>'
       + '<text x="470" y="1025" fill="#fff" stroke="none" font-family="Comic Sans MS,Marker Felt,cursive" font-size="54" text-anchor="middle">it\'s so over</text>'
       + SPECS + EYES + NOSE + FROWN
       + '<path fill="#0b0d10" d="M250 700L215 560L170 590L225 450L165 430L270 350L240 270L360 290L390 215L470 260L560 218L590 270L720 240L710 310L800 330L760 390L805 480L765 470L790 640L730 600L735 720L690 520L660 380L640 520L600 400L545 640L520 450L470 600L450 430L380 640L370 520L330 740L310 600z"/>')
HEAD_D = "M140 1060C130 990 180 975 238 955C270 920 292 860 296 815C286 700 278 640 282 540C270 380 330 250 520 232C690 236 775 330 778 470C790 570 786 660 760 740C730 810 690 870 640 900C625 912 615 915 615 948C700 960 790 955 800 1000V1060z"
HAIR_D = "M283 468C276 400 276 340 296 310C330 268 385 240 450 230C520 222 600 232 650 252L722 278L746 312L748 345L706 312L690 325L640 308L622 318L575 314L500 330L420 350L388 385L375 440L358 505L330 528C305 510 296 480 283 468z"
EMO_D = "M250 700L215 560L170 590L225 450L165 430L270 350L240 270L360 290L390 215L470 260L560 218L590 270L720 240L710 310L800 330L760 390L805 480L765 470L790 640L730 600L735 720L690 520L660 380L640 520L600 400L545 640L520 450L470 600L450 430L380 640L370 520L330 740L310 600z"
EDGE = halo(HEAD_D, HAIR_D)
CANS = halo("M292 560C250 110 790 120 776 540", w=56, more='<ellipse cx="300" cy="600" rx="56" ry="92" stroke="#fff" stroke-width="30"/><ellipse cx="780" cy="585" rx="30" ry="80" stroke="#fff" stroke-width="30"/>')
SYMS = (sym('back', back, EDGE) + sym('soy', cans, EDGE + CANS) + sym('doom', '', '<g transform="translate(62 150) scale(.86)"><g transform="rotate(24 540 700) translate(-40 40)">' + EDGE + '</g>' + cry + '</g>')
        + sym('chud', chud, EDGE) + sym('emo', emo, EDGE + halo(EMO_D)))
# The mark: two square lenses and a flat mouth. The same drawing is site/icon.svg.
MARK = ('<rect width="32" height="32" rx="7" fill="var(--ink,#0b0d10)"/>'
        '<path d="M5.5 9.5h8.5v7.5H5.5zM18 9.5h8.5v7.5H18zM14 12h4" fill="none" stroke="var(--bg,#fff)" stroke-width="2.4"/>'
        '<path d="M10 23.5h12" stroke="var(--bg,#fff)" stroke-width="2.8"/>')
LOGO = f'<svg class="mark" viewBox="0 0 32 32" aria-hidden="true">{MARK}</svg>'
open('site/icon.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'+MARK.replace('var(--ink,#0b0d10)','#0b0d10').replace('var(--bg,#fff)','#fff')+'</svg>\n')
def face(i, cls=''): return f'<svg class="face {cls}" aria-hidden="true"><use href="#{i}"/></svg>'

CSS = open('site/tokens.css').read() + r'''
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:56px}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 var(--sans);font-kerning:normal;overflow-x:hidden}
a{color:inherit}.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
nav{position:sticky;top:0;z-index:40;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;align-items:center;gap:24px;height:56px;font-size:15px}
.brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:17px;letter-spacing:-.01em;text-decoration:none;margin-right:auto}
.mark{width:28px;height:28px}
nav a.l{text-decoration:none;color:var(--mid)}nav a.l:hover{color:var(--ink)}
@media(max-width:720px){nav a.l{display:none}}
header{position:relative;min-height:calc(100vh - 56px);display:flex;align-items:center;overflow:hidden;border-bottom:1px solid var(--line)}
#dither{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;opacity:.55}
header .wrap{position:relative;display:grid;grid-template-columns:1.6fr 1fr;gap:24px;align-items:center;width:100%;padding-top:56px;padding-bottom:56px}
h1{font-size:clamp(56px,7.6vw,84px);line-height:.95;letter-spacing:-.008em;margin:0 0 24px;font-weight:800}
h1 span{display:block}
.glitch{position:relative;animation:jolt 4s steps(1) infinite}
@keyframes jolt{0%,92%,100%{transform:none;text-shadow:none}93%{transform:translateX(-4px);text-shadow:5px 0 var(--over),-5px 0 var(--dim)}95%{transform:translateX(3px);text-shadow:-4px 0 var(--back),4px 0 var(--dim)}97%{transform:none}}
.lead{font-size:22px;color:var(--mid);max-width:27em;width:fit-content;background:var(--bg);box-shadow:0 0 0 8px var(--bg);border-radius:8px}
.btn{font-weight:600;font-size:15px;font-family:inherit;display:inline-block;border:1px solid var(--ink);background:var(--bg);color:var(--ink);padding:8px 16px;border-radius:12px;text-decoration:none;cursor:pointer;transition:transform .15s}
.btn:hover{transform:translateY(-2px)}.btn.solid{background:var(--ink);color:var(--bg)}.btn.on,.btn[aria-pressed="true"]{background:var(--over);border-color:var(--over);color:var(--bg)}.btn[aria-pressed="true"]::before{content:"\2713\00a0"}
.row{display:flex;gap:16px;flex-wrap:wrap}
.face{overflow:hidden;width:100%;aspect-ratio:700/840;color:var(--ink);display:block}
.bob{animation:bob 5s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-12px) rotate(-1.5deg)}}.bob.flip{animation-name:bobf}@keyframes bobf{0%,100%{transform:scaleX(-1)}50%{transform:scaleX(-1) translateY(-12px) rotate(-1.5deg)}}
.hface{max-width:380px;justify-self:center;position:relative}
.hface .on-over{display:none}body.over .hface .on-over,body.kinda .hface .on-over{display:block}body.over .hface .on-back,body.kinda .hface .on-back{display:none}
.bubble{position:relative;display:inline-block;border:2px solid var(--ink);background:var(--bg);border-radius:18px;padding:8px 16px;font-weight:700;font-size:15px}
@media(max-width:820px){header .wrap{grid-template-columns:1fr}.hface{max-width:220px}}
.ticker{overflow:hidden;border-bottom:1px solid var(--line);background:var(--ink);color:var(--bg);font:600 15px var(--sans);white-space:nowrap;padding:8px 0}
.ticker div{display:inline-block;animation:run 30s linear infinite}@keyframes run{to{transform:translateX(-50%)}}
section{padding:96px 0 0}
h2{font-size:clamp(34px,5.5vw,62px);line-height:1;letter-spacing:-.018em;margin:0 0 12px}
.sub{color:var(--mid);max-width:36em;margin:0 0 32px}
.js .reveal{opacity:0;transform:translateY(32px);transition:opacity .7s,transform .7s cubic-bezier(.2,.8,.2,1)}.js .reveal.in{opacity:1;transform:none}
.sim{border:2px solid var(--ink);border-radius:18px;overflow:hidden;background:var(--bg);box-shadow:8px 8px 0 var(--line)}
.simtop{display:flex;gap:16px;align-items:center;padding:16px;border-bottom:2px solid var(--ink)}
.simtop .face{width:64px;flex:none}
.verdict{font-size:clamp(24px,4.4vw,44px);font-weight:850;letter-spacing:-.012em;line-height:1}
body.over .verdict{color:var(--over)}
.why{color:var(--mid);font-size:15px}
#flow{width:100%;height:340px;display:block}
.controls{display:flex;gap:8px;flex-wrap:wrap;padding:16px;border-top:2px solid var(--ink)}
.stats{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--line)}
.stats div{padding:16px;border-right:1px solid var(--line)}.stats div:last-child{border-right:0}.stats b{display:block;font:700 28px/1.2 var(--sans)}.stats span{font-size:13px;color:var(--dim)}
@media(max-width:640px){.stats{grid-template-columns:1fr 1fr}#flow{height:280px}}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}
.card{border:1px solid var(--line);border-radius:18px;padding:24px;background:var(--bg);transition:transform .2s,border-color .2s,box-shadow .2s}
.card:hover{transform:translate(-3px,-3px);border-color:var(--ink);box-shadow:6px 6px 0 var(--line)}
.card h3{margin:0 0 8px;font-size:17px}.card p{margin:0;color:var(--mid);font-size:15px}
.meme{display:grid;grid-template-columns:200px 1fr 200px;gap:28px;align-items:center}
.meme .face{max-width:200px}.flip{transform:scaleX(-1)}
@media(max-width:760px){.meme{grid-template-columns:1fr}.meme .face{margin:0 auto;max-width:150px}}
table{width:100%;border-collapse:collapse;font-size:15px}td,th{text-align:left;padding:12px 10px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--dim);font-weight:500;font-size:13px}
.scroll{overflow-x:auto}
.step{display:grid;grid-template-columns:232px 1fr;gap:16px;margin-bottom:16px;align-items:start}.step h3{margin:8px 0;font-size:17px}.step p{margin:0;color:var(--dim);font-size:15px}
@media(max-width:720px){.step{grid-template-columns:1fr}}
.code{position:relative;min-width:0}pre{margin:0;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:16px;overflow-x:auto;font:13px/1.8 ui-monospace,Menlo,monospace}
.copy{position:absolute;top:8px;right:8px;font:600 12px var(--sans);border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;padding:4px 8px;cursor:pointer}
.price{font-size:52px;font-weight:850;letter-spacing:-.015em;line-height:1;margin:8px 0}
.card.soon{border-style:dashed}
footer{margin-top:96px;border-top:2px solid var(--ink);position:relative;overflow:hidden}
footer::after{content:"";position:absolute;inset:0;z-index:6;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(100,116,139,.12) 0 1px,transparent 1px 3px)}
footer::before{content:"";position:absolute;left:0;right:0;top:-18%;height:18%;z-index:6;pointer-events:none;background:linear-gradient(transparent,rgba(100,116,139,.12),transparent);animation:beam 7s linear infinite}
@keyframes beam{to{top:100%}}
footer .wrap{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:24px;padding-top:48px;padding-bottom:32px;font-size:15px}
footer h2{margin:0 0 8px;font-size:13px;line-height:1.5;letter-spacing:0;color:var(--dim)}footer a{display:block;text-decoration:none;color:var(--mid);padding:4px 0}footer a:hover{color:var(--ink)}
@media(max-width:700px){footer .wrap{grid-template-columns:1fr 1fr}}
#land{display:block;width:100%;image-rendering:pixelated}

.c{margin:0;position:relative;text-align:center}
.c b{display:inline-block;background:#fff;color:#0b0d10;border:2px solid #0b0d10;border-radius:12px;padding:4px 8px;font:700 13px/1.3 var(--sans);white-space:nowrap;position:relative;z-index:1;margin-bottom:4px}
.march{overflow:hidden;margin-top:64px;border-bottom:3px solid var(--ink)}
.march>div{display:flex;width:max-content;animation:run 45s linear infinite}.march.rev>div{animation-direction:reverse}.march:hover>div{animation-play-state:paused}
.march .c{width:150px;padding:0 8px;flex:none}
.march .face,.tile .face,.crowd .face{animation:hop 1.1s ease-in-out infinite;animation-delay:var(--d);transform-origin:50% 100%}
.march .face.flip,.tile .face.flip,.crowd .face.flip{animation-name:hopf}
@keyframes hop{50%{transform:translateY(-7px) rotate(-2deg)}}
@keyframes hopf{0%,100%{transform:scaleX(-1)}50%{transform:scaleX(-1) translateY(-7px) rotate(-2deg)}}
.wall{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;align-items:stretch;margin-top:48px}
@media(max-width:900px){.wall{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tile{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border:2px solid var(--line);border-radius:12px;padding:8px 8px 0;cursor:pointer;background:var(--soft);font:inherit;color:inherit;transition:transform .15s,border-color .15s}
.tile:hover{transform:scale(1.14) rotate(-3deg);border-color:var(--ink);z-index:2}.tile b{font-size:13px;padding:4px 8px;white-space:normal}
.tile.pop .face{animation:pop .5s}@keyframes pop{30%{transform:scale(1.35) rotate(9deg)}60%{transform:scale(.9) rotate(-6deg)}}
.crowd{display:flex;justify-content:center;align-items:flex-end;margin-top:-10px}
.crowd .c{width:11%;min-width:92px;margin:0 -1.5%}
.peek{position:absolute;width:130px;bottom:0;transition:transform .5s}
.peek.l{left:-150px;transform:rotate(14deg) translateY(38px)}.peek.r{right:-150px;transform:rotate(-14deg) translateY(38px)}
.peek:hover{transform:translateY(-6px)}
section{position:relative}
@media(max-width:1400px){.peek{display:none}}@media(max-width:900px){.march .c{width:124px}}
@media(max-width:700px){.wall{grid-template-columns:repeat(3,minmax(0,1fr))}.wall .tile:nth-child(n+13){display:none}.tile{padding:8px 4px 0}.tile b{font-size:12px;padding:4px}footer .wrap>div:first-child{grid-column:1/-1}pre{white-space:pre-wrap;overflow-wrap:anywhere}}
.sunset{position:relative;height:460px;overflow:hidden;border-bottom:2px solid var(--ink)}
.sunset #land{position:absolute;left:0;bottom:0;height:100%;width:100%}
.giant{position:absolute;left:50%;bottom:-30px;width:300px;margin-left:-150px;animation:rise 6s ease-in-out infinite}
@keyframes rise{50%{transform:translateY(-22px) rotate(2deg)}}
.giant{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer}.giant b{font-size:17px}
.walker{position:absolute;bottom:0;left:var(--x);width:88px;animation:walk var(--t) linear infinite;animation-delay:var(--w)}
.walker .face{animation:hop .7s ease-in-out infinite}.walker .face.flip{animation-name:hopf}
@keyframes walk{from{left:-100px}to{left:100%}}
/* Touch first: anything a finger hits is at least 44 tall. */
nav .wrap{padding-left:max(24px,env(safe-area-inset-left));padding-right:max(24px,env(safe-area-inset-right))}
.brand,nav a.l,.bindbtn{min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center}
@media(pointer:coarse){footer a{min-height:44px;display:flex;align-items:center;padding:0}}
.btn{min-height:48px;display:inline-flex;align-items:center;justify-content:center;text-align:center}
.copy{min-height:44px;min-width:56px;top:4px;right:4px}
.crowd{overflow:hidden;padding-top:8px}
.menu{display:none;position:relative}
.menu summary{list-style:none;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:1px solid var(--line);border-radius:8px;cursor:pointer}
.menu summary::-webkit-details-marker{display:none}
.menu svg{width:22px;height:22px;fill:none;stroke:var(--ink);stroke-width:2.2;stroke-linecap:round}
.menu div{position:absolute;right:0;top:52px;width:232px;background:var(--bg);border:2px solid var(--ink);border-radius:12px;padding:8px;box-shadow:6px 6px 0 var(--line)}
.menu div a{display:flex;align-items:center;min-height:48px;padding:0 16px;border-radius:8px;text-decoration:none;font-size:17px;font-weight:600}
.menu div a:active{background:var(--soft)}
@media(max-width:720px){nav a.l{display:none}.menu{display:block}nav .wrap{gap:8px}}
@media(max-width:700px){
header{min-height:calc(100vh - 56px);min-height:calc(100svh - 56px)}
h1{font-size:11.6vw}
pre{font-size:12px;padding:56px 16px 16px}
.controls>:last-child:nth-child(odd){grid-column:span 2}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:16px}.controls .btn{padding:8px;line-height:1.2}
.crowd .c{width:22%;min-width:0}.crowd .c:nth-child(-n+2),.crowd .c:nth-child(n+8){display:none}
}
.still{width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;background:none;border:1px solid var(--line);border-radius:8px;color:var(--ink);cursor:pointer;padding:0}
.still svg{width:18px;height:18px;fill:currentColor}.still .play,.still[aria-pressed="true"] .pause{display:none}.still[aria-pressed="true"] .play{display:block}
.menu div .still{width:100%;height:48px;justify-content:flex-start;gap:12px;padding:0 16px;border:0;font:600 17px var(--sans)}
.menu div .still svg{width:18px;height:18px;fill:currentColor;stroke:none}
@media(max-width:720px){nav .wrap>.still{display:none}}
html.paused *,html.paused *::before,html.paused *::after{animation:none!important;transition:none!important}
html.paused{scroll-behavior:auto}.away,.away *{animation-play-state:paused!important}html.paused .reveal{opacity:1!important;transform:none!important}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{animation:none!important;transition:none!important}.js .reveal{opacity:1;transform:none}.still{display:none!important}}
'''

JS = r'''
var $=function(i){return document.getElementById(i)},reduce=matchMedia("(prefers-reduced-motion:reduce)").matches,still=false;
function say(t){$("say").textContent="";setTimeout(function(){$("say").textContent=t},50)}
var stills=document.querySelectorAll("button.still");
function hold(v){still=v;document.documentElement.classList.toggle("paused",v);stills.forEach(function(b){b.setAttribute("aria-pressed",String(v))});try{localStorage.setItem("chud_still",v?"1":"0")}catch(e){}}
try{hold(localStorage.getItem("chud_still")==="1")}catch(e){}
stills.forEach(function(b){b.onclick=function(){hold(!still)}});
var css=function(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()};
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.08});
document.querySelectorAll(".reveal").forEach(function(e){io.observe(e)});
var menu=$("menu");menu.addEventListener("click",function(e){if(e.target.closest("a"))menu.open=false});
document.addEventListener("click",function(e){if(!menu.contains(e.target))menu.open=false});
addEventListener("keydown",function(e){if(e.key==="Escape")menu.open=false});
document.querySelectorAll(".copy").forEach(function(b){function done(t,m){b.textContent=t;say(m);setTimeout(function(){b.textContent="copy"},1600)}
b.onclick=function(){var bad=function(){done("select it","Copy failed. Select the text instead.")};
  try{navigator.clipboard.writeText(b.nextElementSibling.textContent).then(function(){done("copied","Copied.")},bad)}catch(e){bad()}}});
// The wall is one tab stop; arrows walk it.
document.querySelectorAll(".wall").forEach(function(w){var all=[].slice.call(w.querySelectorAll(".tile"));all.forEach(function(x,i){x.tabIndex=i?-1:0});
  w.addEventListener("keydown",function(e){var on=all.filter(function(x){return x.offsetParent}),i=on.indexOf(document.activeElement);if(i<0)return;
    var cols=getComputedStyle(w).gridTemplateColumns.split(" ").length,d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.key];if(!d)return;
    e.preventDefault();var n=on[i+d];if(n){all.forEach(function(x){x.tabIndex=-1});n.tabIndex=0;n.focus()}})});

var BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
// One write of the whole picture, not a square at a time. A still picture is drawn once.
function dither(cv,shade,px,moves){
  var x=cv.getContext("2d"),w=0,h=0,img,buf,was,seen=true,last=0;
  new IntersectionObserver(function(e){seen=e[0].isIntersecting}).observe(cv);
  function draw(t){
    var W=Math.max(1,Math.ceil(cv.clientWidth/px)),H=Math.max(1,Math.ceil(cv.clientHeight/px)),dim=css("--dim");
    var fresh=W!==w||H!==h||dim!==was;
    if(!fresh&&(!moves||still))return;
    if(W!==w||H!==h){w=cv.width=W;h=cv.height=H;img=x.createImageData(w,h);buf=new Uint32Array(img.data.buffer)}
    was=dim;var n=parseInt(dim.slice(1),16),on=(255<<24|(n&255)<<16|(n&65280)|n>>16)>>>0;
    for(var j=0,p=0;j<h;j++)for(var i=0;i<w;i++,p++)buf[p]=shade(i/w,j/h,t)*16>BAYER[(j&3)*4+(i&3)]+.5?on:0;
    x.putImageData(img,0,0);
  }
  (function loop(ms){if(seen&&ms-last>120){last=ms;draw(ms/1000)}if(!reduce)requestAnimationFrame(loop)})(200);
}
dither($("dither"),function(u,v,t){var wave=Math.sin(u*7+t*.5)*.07+Math.sin(u*17-t*.8)*.03;return Math.max(0,v-.55-wave)*1.5+Math.max(0,.5-Math.hypot(u-.82,(v-.3)*1.6))*.5},4,true);
dither($("land"),function(u,v){var far=.45+Math.sin(u*9)*.1+Math.sin(u*23)*.04,near=.72+Math.sin(u*6+2)*.1;return v>near?.85:v>far?.38:.03},3);

// The simulator: visitors on the left, your server on the right, chudflare between.
var s={guard:true,dead:false,swarm:false,attack:false},dots=[],n={ok:0,bad:0,saved:0,origin:0},health=1,hist=[];
var cv=$("flow"),g=cv.getContext("2d"),C={};
function inks(){["ink","line","dim","over","back","bg"].forEach(function(k){C[k]=css("--"+k)})}
inks();matchMedia("(prefers-color-scheme:dark)").addEventListener("change",function(){inks();paint()});
function spawn(){
  var bot=Math.random()<(s.swarm?.85:.15);
  dots.push({bot:bot,x:0,y:.12+Math.random()*.76,v:.008+Math.random()*.005,leg:0,state:"go"});
}
function judge(d){
  if(!s.guard){d.leg=2;return}
  if(d.bot&&(s.attack||(s.swarm&&Math.random()<.85))){d.state="blocked";d.v=-d.v;return}
  if(Math.random()<(s.dead?.94:.7)){d.state="saved";d.v=-d.v;return}
  if(s.dead){d.state="fail";d.v=-d.v;return}
  d.leg=2;
}
function done(d,good){hist.push(good?1:0);if(hist.length>60)hist.shift()}
function step(){
  var rate=s.swarm?.75:.22;if(Math.random()<rate)spawn();if(s.swarm&&Math.random()<.5)spawn();
  var load=dots.filter(function(d){return d.leg===2}).length;
  var drowned=!s.guard&&s.swarm&&load>14;
  dots.forEach(function(d){
    d.x+=d.v;
    if(d.leg===0&&d.x>=.5&&d.state==="go"){d.leg=1;judge(d)}
    if(d.leg===2&&d.x>=.93&&d.state==="go"){
      if(s.dead||drowned){d.state="fail"}else{d.state="ok";n.origin++}
      d.v=-d.v;
    }
    if(d.x<0){d.gone=true;
      if(d.state==="blocked"){n.bad++}else{if(!d.bot){done(d,d.state!=="fail")}if(d.state==="saved")n.saved++;if(d.state!=="fail")n.ok++}}
  });
  dots=dots.filter(function(d){return !d.gone});
  health=hist.length?hist.reduce(function(a,b){return a+b},0)/hist.length:1;
}
function paint(){
  var W=cv.clientWidth,H=cv.clientHeight,r=window.devicePixelRatio||1;
  if(cv.width!==Math.round(W*r)){cv.width=W*r;cv.height=H*r}
  g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,W,H);
  var ink=C.ink,line=C.line,dim=C.dim,over=C.over,back=C.back,bg=C.bg;
  g.strokeStyle=line;g.lineWidth=1;for(var y=20;y<H;y+=20){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  dots.forEach(function(d){
    var X=d.x*W,Y=d.y*H;g.fillStyle=d.state==="blocked"||d.state==="fail"?over:d.state==="saved"?back:d.bot?dim:ink;
    if(d.state==="fail"){g.strokeStyle=over;g.lineWidth=2.5;g.beginPath();g.moveTo(X-4,Y-4);g.lineTo(X+4,Y+4);g.moveTo(X+4,Y-4);g.lineTo(X-4,Y+4);g.stroke()}
    else if(d.bot){g.fillRect(X-4,Y-4,8,8)}
    else if(d.state==="saved"){g.strokeStyle=back;g.lineWidth=2.5;g.beginPath();g.arc(X,Y,4,0,7);g.stroke()}
    else{g.beginPath();g.arc(X,Y,5,0,7);g.fill()}
  });
  g.font='700 14px "Chud Sans",sans-serif';g.textAlign="center";
  if(s.guard){g.fillStyle=ink;g.fillRect(W*.5-5,0,10,H);g.fillRect(W*.5-56,H/2-17,112,34);g.fillStyle=bg;g.fillText("chudflare",W*.5,H/2+5)}
  var sx=Math.min(W*.93,W-38);g.fillStyle=s.dead?over:ink;g.fillRect(sx-26,H/2-44,52,88);g.fillStyle=bg;
  for(var k=0;k<4;k++)g.fillRect(sx-18,H/2-34+k*20,36,4);
  g.fillStyle=s.dead?over:dim;g.fillText(s.dead?"DEAD":"server",sx,H/2+64);
  g.textAlign="left";g.fillStyle=dim;g.fillText("● people   ■ bots   ○ saved copy   ✕ no page",12,H-12);
}
var away=new IntersectionObserver(function(es){es.forEach(function(e){e.target.classList.toggle("away",!e.isIntersecting)})},{rootMargin:"96px"});
document.querySelectorAll("header,.crowd,.ticker,.march,.wall,.meme,.sunset").forEach(function(e){away.observe(e)});
var last="";
document.querySelectorAll(".tile").forEach(function(t){t.onclick=function(){
  var u=t.querySelector("use"),b=t.querySelector("b"),back=u.getAttribute("href")!=="#back";
  u.setAttribute("href",back?"#back":"#doom");b.textContent=back?"we're so back":"we're so over";
  t.classList.remove("pop");void t.offsetWidth;t.classList.add("pop")}});
function verdict(){
  var k=health>.9?"back":health>.5?"kinda":"over";
  var w={back:"We're so back.",kinda:"It's kinda over.",over:"It's so over."}[k];
  document.body.classList.toggle("over",k==="over");document.body.classList.toggle("kinda",k==="kinda");
  if($("v").textContent!==w)$("v").textContent=w;
  $("why").textContent=Math.round(health*100)+"% of people are getting a page. "+(s.dead?(s.guard?"Server is dead; saved pages are going out.":"Server is dead and nothing is in front of it."):s.swarm?(s.guard?"Bot swarm hitting the guard.":"Bot swarm going straight to your server."):"A normal day.");
  if(k!==last){$("simface").setAttribute("href",k==="back"?"#back":k==="kinda"?"#soy":"#doom");$("h1b").textContent=k==="back"?"We're so back.":w;$("giantface").setAttribute("href",k==="back"?"#back":"#doom");$("giantsay").textContent=w.toLowerCase().replace(".","");last=k}
  $("s-ok").textContent=n.ok;$("s-saved").textContent=n.saved;$("s-bad").textContent=n.bad;$("s-origin").textContent=n.origin;
}
["guard","dead","swarm","attack"].forEach(function(k){
  var b=$("b-"+k);b.onclick=function(){s[k]=!s[k];if(k==="guard"||k==="dead")b.classList.toggle("on",k==="guard"?!s[k]:s[k]);else b.setAttribute("aria-pressed",String(s[k]));
    if(k==="guard")b.textContent=s.guard?"Remove chudflare":"Put chudflare back";
    if(k==="dead")b.textContent=s.dead?"Revive the server":"Kill the server";
    hist=hist.slice(-12);
    if(reduce||still)settle()};
});
var vis=true;new IntersectionObserver(function(e){vis=e[0].isIntersecting}).observe(cv);
function settle(){for(var i=0;i<240;i++)step();paint();verdict()}
if(reduce||still)settle();
if(!reduce){var f=0;(function loop(){if(vis&&!still){step();paint();if(++f%12===0)verdict()}requestAnimationFrame(loop)})()}
'''

# The same solver the real check page runs.
chal = open('cmd/chudflare/web/challenge.html').read()
SOLVER = chal.split('/*solver*/')[1].split('/*end*/')[0]
POW = r'''
$("pow").onclick=function(){
  var t="demo."+Date.now(),i=0,t0=performance.now(),b=$("pow");b.disabled=true;
  (function go(){var end=i+8000;for(;i<end;i++)if(zeros(t+":"+i)>=18){
    var m="We're so back. "+i.toLocaleString()+" tries in "+((performance.now()-t0)/1000).toFixed(2)+" s, on your machine.";$("powout").textContent=m;say(m);b.disabled=false;return}
    $("powout").textContent="It's so over... "+i.toLocaleString()+" tries";setTimeout(go,0)})();
};
'''

def step_(t, d, code): return f'<div class="step reveal"><div><h3>{t}</h3><p>{d}</p></div><div class="code"><button class="copy" type="button" aria-label="copy: {t}">copy</button><pre>{code}</pre></div></div>'
def card(t, d): return f'<div class="card reveal"><h3>{t}</h3><p>{d}</p></div>'


SAY=["we're so over","we're so back","it's so over","so back","it's joever","we are SO back","502. over.","cache hit. back.",
     "server died","saved copy. back.","bots paid $0","over","back","it was never over","we're cooked","origin who?",
     "rate limited","not human?","it's so back","we're so so over"]
KIND={"back":"back","soy":"cans","doom":"cry","chud":"chud","emo":"emo"}
def mood(t): return "back" if "back" in t else "doom" if ("over" in t or "cooked" in t or "died" in t) else None
def one(i, cls="", say=True, style=""):
    t=SAY[i%len(SAY)]
    k=mood(t) or ["chud","soy","emo"][i%3]
    if k=="doom" and i%3==0: k="emo"
    flip=" flip" if i%4==1 and k!="emo" else ""
    b=f"<b>{t}</b>" if say else ""
    tag,more=('button',' type="button"') if cls=="tile" else ('figure',' aria-hidden="true"')
    return f'<{tag}{more} class="c {cls}" style="--d:-{(i*0.37)%3:.2f}s;{style}">{b}<svg class="face{flip}" aria-hidden="true"><use href="#{k}"/></svg></{tag}>'
def march(start, n, rev=False):
    row="".join(one(start+i) for i in range(n))
    return f'<div class="march{" rev" if rev else ""}" aria-hidden="true"><div>{row}{row}</div></div>'
def wall(start, n):
    return '<div class="wall reveal" role="group" aria-label="Mood wall. Arrow keys move, Enter flips a face.">'+"".join(one(start+i,"tile") for i in range(n))+'</div>'
def peek(i, side): return one(i, "peek "+side)

GH = 'https://github.com/nulljosh/labs/tree/main/chudflare'
GH_FILE = GH.replace('/tree/', '/blob/')
PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/><path class="play" d="M7 4l13 8-13 8z"/></svg>'
STILL = f'<button class="still" type="button" aria-pressed="false" aria-label="Pause motion" title="Pause motion">{PAUSE}</button>'
STILL_ROW = f'<button class="still" type="button" aria-pressed="false">{PAUSE}Pause motion</button>'
tick = ("WE'RE SO BACK &nbsp;/&nbsp; IT'S SO OVER &nbsp;/&nbsp; CACHE HIT &nbsp;/&nbsp; BOTS PAID $0 &nbsp;/&nbsp; NO TRAFFIC LIGHTS TO CLICK &nbsp;/&nbsp; ORIGIN DOWN, PAGES UP &nbsp;/&nbsp; ") * 4
page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>chudflare: it's so over for your origin</title>
<script>document.documentElement.className="js"</script>
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#0b0d10" media="(prefers-color-scheme:dark)">
<link rel="canonical" href="https://chudflare.jaybulb.com/">
<meta property="og:type" content="website"><meta property="og:url" content="https://chudflare.jaybulb.com/"><meta property="og:title" content="chudflare: it's so over for your origin">
<meta property="og:description" content="A small front door for your own server. Your server dies, your pages don't."><meta property="og:image" content="https://chudflare.jaybulb.com/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="touch.png">
<meta name="description" content="A small front door for your own server. It caches, limits, checks and blocks, and keeps serving saved pages when your server dies.">
<link rel="icon" href="icon.svg"><style>{CSS}</style></head><body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">{SYMS}</svg>
<a class="skip" href="#main">Skip to content</a>
<nav aria-label="Main"><div class="wrap"><a class="brand" href="#top">{LOGO}chudflare</a>
<a class="l" href="#demo">Demo</a><a class="l" href="#can">Capabilities</a><a class="l" href="#use">Usage</a><a class="l" href="#price">Pricing</a>{STILL}<button class="bindbtn" id="bindbtn" type="button"><span>Cards <b id="have">0</b>/12</span></button>
<details class="menu" id="menu"><summary aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary><div><a href="#demo">Demo</a><a href="#can">Capabilities</a><a href="#use">Usage</a><a href="#price">Pricing</a><a href="brand.html">Brand kit</a><a href="{GH}">GitHub</a>{STILL_ROW}</div></details></div></nav>
<main id="main" tabindex="-1">
<header id="top"><canvas id="dither" aria-hidden="true"></canvas><div class="wrap">
<div><h1><span>It's so over.</span><span class="glitch" id="h1b">We're so back.</span></h1>
<p class="lead">Your server dies. Your pages don't.</p>
<p class="row"><a class="btn solid" href="#demo">Break a server</a><a class="btn" href="{GH}">Get the code</a></p></div>
<div class="hface bob">{face('back','on-back')}{face('doom','on-over')}</div>
</div></header>
<div class="crowd" aria-hidden="true">{"".join(one(i,"",i%2==0) for i in range(9))}</div>
<div class="ticker" aria-hidden="true"><div>{tick}{tick}</div></div>
<div class="wrap">
<section id="demo"><h2 class="reveal">Go on. Break it.</h2><p class="sub reveal">Kill the server. (Simulation.)</p>
<div class="sim reveal">
<div class="simtop"><svg class="face" aria-hidden="true"><use id="simface" href="#back"/></svg><div><div class="verdict" id="v" role="status">We're so back.</div><div class="why" id="why">A normal day.</div></div></div>
<canvas id="flow" role="img" aria-label="Animation: visitors and bots going through chudflare to your server. The numbers below say what happened."></canvas>
<div class="stats"><div><b id="s-ok">0</b><span>pages delivered</span></div><div><b id="s-saved">0</b><span>from saved copies</span></div><div><b id="s-bad">0</b><span>bots turned away</span></div><div><b id="s-origin">0</b><span>reached your server</span></div></div>
<div class="controls"><button class="btn" id="b-dead" type="button">Kill the server</button><button class="btn" id="b-swarm" aria-pressed="false">Bot swarm</button><button class="btn" id="b-attack" aria-pressed="false">Under attack mode</button><button class="btn" id="b-guard" type="button">Remove chudflare</button><a class="btn" href="demo.html">Open the dashboard</a></div>
</div></section>
<section><div class="meme reveal">{face('chud','bob')}<div style="text-align:center"><h2>Prove you're human.</h2><p class="sub" style="margin-inline:auto">No crosswalks. Real check.</p><button class="btn solid" id="pow" type="button">Run the check</button><p class="why" id="powout">&nbsp;</p></div>{face('soy','bob flip')}</div></section>
{march(9,14)}
<section id="can"><h2 class="reveal">What it does.</h2><div class="grid">
{card('Caching','Answers from memory.')}
{card('Stays up','Server dead, pages up.')}
{card('Rate limits','Slow down, bot.')}
{card('Rules','Block by IP, path or agent.')}
{card('Human check','No pictures. No tracking.')}
{card('Bot bill','What bots cost you.')}
{card('Dashboard','Live, on localhost.')}
{card('TLS','Free certificates, on their own.')}{card('Hosting','Point it at a folder.')}
</div>{wall(23,24)}</section>
<section><div class="meme reveal">{face('emo','bob')}<div><h2>It can't do everything.</h2><p class="sub">One machine, not a global network. A big flood still takes you down.</p><div class="bubble">we know. it's so over.</div></div>{face('doom','bob')}</div></section>
{march(41,14,True)}
<section id="use"><h2 class="reveal">Use it.</h2><p class="sub reveal">Go 1.26.</p>
{step_('Build it','One binary.','git clone https://github.com/nulljosh/labs\ncd labs/chudflare\ngo build ./cmd/chudflare')}
{step_('Put it in front','Site :8080, dashboard :9090.','./chudflare quick localhost:3000')}
{step_('Keep the settings','Optional.','./chudflare init\n./chudflare run')}
{step_('See the bill','Optional.','./chudflare report /var/log/nginx/access.log')}
</section>
<section id="price">{peek(1,'r')}{peek(0,'l')}<h2 class="reveal">Pricing.</h2><div class="grid">
<div class="card reveal"><h3>Run it yourself</h3><div class="price">$0</div><p>All of it. MIT.</p><p style="margin-top:14px"><a class="btn solid" href="{GH}">Get the code</a></p></div>
<div class="card soon reveal"><h3>Hosted reports</h3><div class="price">not yet</div><p>Not built.</p></div>
<div class="card soon reveal"><h3>Enterprise</h3><div class="price">no</div><p>Nobody to call.</p></div>
</div></section>
{march(55,14)}
</div></main>
<footer><div class="sunset"><canvas id="land"></canvas><canvas id="game" tabindex="-1" role="application" aria-label="Defend the server. Space zaps the lowest bot, Escape stops."></canvas>
<div class="gbar"><button class="btn solid" id="play" type="button">Defend the server</button><span id="g-msg" role="status">Click the bots. Spare the people.</span></div>
<div class="hud"><span>score <b id="g-score">0</b></span><span>best <b id="g-best">0</b></span><span id="g-lives">&#9632;&#9632;&#9632;</span></div>
<button type="button" class="c giant"><b id="giantsay">we're so back</b><svg class="face" aria-hidden="true"><use id="giantface" href="#back"/></svg><span class="sr">, poke the giant</span></button>
{"".join(one(60+i,"walker",False,f"--t:{26+i*3}s;--w:-{i*5.5}s;--x:{2+i*14}%") for i in range(7))}</div><div class="wrap"><div><a class="brand" href="#top" style="color:var(--ink)">{LOGO}chudflare</a><p class="sub">It's so over. We're so back.<br>Not affiliated with Cloudflare.</p></div>
<div><h2>Product</h2><a href="#demo">Demo</a><a href="demo.html">Dashboard</a><a href="#price">Pricing</a><a href="brand.html">Brand kit</a></div>
<div><h2>Code</h2><a href="{GH}">GitHub</a><a href="{GH}#run-it">Run it</a><a href="{GH_FILE}/docs/BENCHMARKS.md">Benchmarks</a></div>
<div><h2>Elsewhere</h2><a href="https://jaybulb.com">jaybulb.com</a></div></div></footer>
<dialog id="binder" aria-labelledby="bt"><div class="sheet"><div class="bhead"><h2 id="bt">Your cards</h2><button class="btn" id="bclose" type="button">Close</button></div><div id="cards"></div></div></dialog>
<div id="toast" role="status"></div><div class="sr" id="say" role="status"></div>
<script>/*solver*/{SOLVER}{JS}{POW}</script>
</body></html>
'''
def rem(html):
    px = lambda m: f"{float(m.group(1))/16:g}rem"
    return re.sub(r'((?<![-\w.])font(?:-size)?:)([^;}"\']*)', lambda m: m.group(1) + re.sub(r'(\d*\.?\d+)px', px, m.group(2)), html)
page = page.replace('</style>', open('site/extra.css').read() + '</style>').replace('</script>\n</body>', '</script>\n<script>' + open('site/game.js').read() + '</script>\n</body>')
open('site/index.html','w').write(rem(page))

exec(open('site/brand.py').read())

# The same faces, as single drawings for the pages chudflare itself serves.
for i in ('doom', 'back', 'chud'):
    m = re.search(rf'<symbol id="{i}"(.*?)</symbol>', SYMS, re.S)
    open(f'cmd/chudflare/web/face-{i}.svg', 'w').write(f'<svg class="face f-{i}" aria-hidden="true"{m.group(1)}</svg>\n')

# The dashboard with made-up traffic, so it can be tried without a server.
FONTS = '\n'.join(l for l in open('site/tokens.css').read().split('\n') if l.startswith('@font-face'))
dash = open('cmd/chudflare/web/dash.html').read().replace('/*fonts*/', FONTS)
for i in ('doom', 'back', 'chud'): dash = dash.replace(f'<!--{i}-->', open(f'cmd/chudflare/web/face-{i}.svg').read().strip())
assert '<header><b>chudflare</b>' in dash
dash = dash.replace('<header><b>chudflare</b>', '<header><a class="home" href="index.html">&larr; chudflare</a><b class="note">made-up traffic</b>')

# A wrong address gets a face too. Its paths are absolute: it can be served from any depth.
lost = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><title>404: it's so over</title><link rel="icon" href="/icon.svg">
<style>{open('site/tokens.css').read().replace('url(fonts/', 'url(/fonts/')}
body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;background:var(--bg);color:var(--ink);font:1.0625rem/1.5 var(--sans);padding:24px;box-sizing:border-box}}
svg.face{{width:min(200px,40vh);aspect-ratio:700/840;overflow:hidden;color:var(--ink)}}h1{{font-size:clamp(2.75rem,10vw,5rem);line-height:1;margin:24px 0 8px;font-weight:800}}p{{color:var(--mid);margin:0 0 32px}}
a{{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:12px;background:var(--ink);color:var(--bg);text-decoration:none;font-weight:600}}</style></head><body>
<main><svg width="0" height="0" style="position:absolute" aria-hidden="true">{SYMS}</svg><svg class="face" aria-hidden="true"><use href="#doom"/></svg>
<h1>It's so over.</h1><p>404. There is no page here.</p><a href="/">We go back</a></main></body></html>
'''
open('site/404.html','w').write(lost)
open('site/demo.html', 'w').write(dash.replace('<script>', '<script>\n' + open('site/demo.js').read() + '</script>\n<script>', 1))
