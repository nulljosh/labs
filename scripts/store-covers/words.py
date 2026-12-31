#!/usr/bin/env python3
"""The App Store words, kept in one place because most versions are locked at any given time.

python3 scripts/store-covers/words.py           say what would change
python3 scripts/store-covers/words.py --apply   change it, on versions Apple will let us edit (drafts and rejected ones)

Submits nothing. A field that is not listed here is left alone. Keywords: under 100 characters, one word each, nothing that
is already in the app's name or subtitle, because Apple counts those anyway.
"""
import json, subprocess, sys
EDITABLE = {'PREPARE_FOR_SUBMISSION', 'REJECTED', 'METADATA_REJECTED', 'DEVELOPER_REJECTED', 'INVALID_BINARY'}
FLAG = dict(keywords='--keywords', promotionalText='--promotional-text', description='--description', supportUrl='--support-url', marketingUrl='--marketing-url')
IOS, MAC, SAME = 'IOS', 'MAC_OS', 'the text the iPhone version has'
site = lambda h: dict(supportUrl=f'https://{h}.jaybulb.com', marketingUrl=f'https://{h}.jaybulb.com')
both = lambda **k: {IOS: k, MAC: k}

SCROUNGER = """Scrounger is a faster way to browse local classifieds.

Every listing shows up in one photo grid instead of a wall of text links. Search any of 700 cities worldwide, filter by price, distance or category, and save the ones worth a second look.

• Every listing in one grid, photos and prices up front
• Search any of 700 cities worldwide
• Save what you're watching. It stays on your device
• No account, no tracking, no ads

Scrounger reads public classifieds listings. It is not affiliated with, endorsed by, or connected to Craigslist. Replying to a posting opens the original site in your browser."""

PLAIN_MAC = """Plain edits the files you already have, right where they live. Open a text, Markdown or code file, change it, and it saves back to the same file. Tabs, Open Recent, autosave, undo and versions all come from the system.

• Line numbers, Go to Line, and an outline of Markdown headings and code symbols
• Markdown preview beside the editor
• Syntax colouring for Markdown and common programming languages
• Find and Replace
• Text Tools: sort lines, remove duplicates, change case, trim spaces, swap tabs and spaces

It respects the file. Plain keeps the encoding and line endings a file came with. The footer shows them, UTF-8, UTF-16, Windows-1252 or ISO Latin 1 and LF, CRLF or CR, and one click changes them.

Settings are a text file. Change the font size, colours or tab width in plain.json and save.

In the Shortcuts app: run any Text Tool on any text, or count its words.

No account, no ads, no tracking."""

DOORSTOCK = """Doorstock is a small, offline inventory and job tracker for garage door installers, repair techs and other small trade crews. It tells you what's on the truck and what's booked this week.

INVENTORY
Track parts by category, such as springs, rollers, hinges, openers and weather seal, with quick quantity controls. Set a low stock level on any part and see everything to reorder in one list.

JOBS
Move work through a simple pipeline: Lead, Quote, Scheduled, Complete, Paid. Add a customer and address, and move a job along with one tap.

AT A GLANCE
One screen shows your stock count, low stock warnings and open jobs, so the morning check takes seconds.

STARTS READY
The common part types are already in the list. Edit them, add to them, or start over."""

WORDS = {
    '6851578518': ('Samantha', {MAC: dict(keywords='assistant,offline,chatbot,voice,local,llm,calculator,converter,time,zone,code,open,source,writer')}),
    '6787857503': ('Temida', both(keywords='legal,lawsuit,lawyer,court,brief,self-represented,claim,evidence,deadline,witness,facts,journal,pdf')),
    '6826916379': ('Tocks', both(keywords='stopwatch,time,zone,sunrise,sunset,nightstand,meeting,planner,interval,widget,bedtime,countdown')),
    '6779522175': ('Epiphany', {MAC: dict(keywords='portfolio,finance,net,worth,charts,crypto,tracker,dashboard,watchlist,debt,news,flights,etf,goals',
        promotionalText='Your world, on one screen: see what is happening near you, what the markets are doing, and where your money went.')}),
    '6804394619': ('Coda', {MAC: dict(keywords='film,quiz,lyrics,guess,game,cinema,song,puzzle,tv,show,book,party,daily,family,duel,friends', description=SAME,
        promotionalText='Name that line. Beat your streak.', **site('coda'))}),
    '6852645510': ('Pith', both(keywords='compress,zip,archive,lossless,unzip,shrink,folder,stl,ply,3d,backup,storage,pack,unpack,photo,audio')),
    '6787759999': ('Bugle', both(keywords='news,headlines,bias,coverage,local,offline,podcast,briefing,left,right,summary,blog,topics,media',
        promotionalText="Every outlet's take on the news, in one quiet place. Reading never needs an account.")),
    '6854130299': ('Arbutus', {IOS: dict(keywords='houseplant,care,water,reminder,garden,leaf,succulent,fern,poisonous,offline,photo,light,meter,soil',
        promotionalText='64 house and garden plants, how to keep each one alive, and a camera that takes a guess. Photos stay on your device.')}),
    '6854005098': ('Millstream', {IOS: dict(keywords='room,floor,plan,house,layout,lidar,bedroom,furniture,scan,interior,design,decor,apartment,score',
        promotionalText='Scan a room, walk through it in 3D, and see which piece of furniture to move first.')}),
    '6806324937': ('Sockeye', both(keywords='cellular,automaton,automata,simulation,glider,grid,generative,pattern,gosper,math,sandbox,highlife')),
    '6791106082': ('Doorstock', {
        IOS: dict(keywords='garage,door,dispatch,field,service,parts,stock,truck,contractor,technician,trade,schedule,crew', description=DOORSTOCK + "\n\nPRIVATE\nNo account, no sign-in, no network. What you enter stays on your device.", supportUrl='https://bcgd.jaybulb.com/', marketingUrl='https://bcgd.jaybulb.com/'),
        MAC: dict(keywords='garage,door,dispatch,field,service,parts,stock,truck,contractor,technician,trade,schedule,crew')}),
    '6794988370': ('Pan', {
        IOS: dict(keywords='math,equation,plot,graph,function,algebra,calculus,trig,parabola,curve,slider,sine,homework,student', promotionalText='Type an equation, see the curve. Drag a slider to see what each number does.'),
        MAC: dict(keywords='math,equation,plot,graph,function,algebra,calculus,trig,parabola,curve,slider,sine,homework,student', promotionalText='Type an equation, see the curve. Drag a slider to see what each number does.', description=SAME, **site('pan'))}),
    '6809355192': ('Blackcomb', both(keywords='web,webkit,reading,list,offline,reader,float,private,tabs,download,tracker,blocker,ai,agent,bookmark')),
    '6807858746': ('Nimble', both(keywords='search,calculator,math,dictionary,facts,offline,wikipedia,ai,website,units,convert,weather,currency',
        promotionalText='Ask a question. Get one sentence back, with its source named underneath.')),
    '6852204255': ('Ho Ho Horde', both(promotionalText='Every window in town is dark. Light twelve houses before midnight, with a different little game behind every door.')),
    '6809841903': ('Plain', {IOS: dict(keywords='editor,markdown,notes,code,txt,minimal,simple,notepad,syntax,outline,preview,file,ai,rewrite,json'),
        MAC: dict(keywords='editor,markdown,notes,code,txt,minimal,simple,notepad,syntax,outline,preview,file,json,encoding', description=PLAIN_MAC)}),
    '6794988021': ('Eponym', both(promotionalText='Look up a word and follow it back through Latin and Greek to where it began.', description=(
        '— Middle English, Old English,', ': Middle English, Old English,'))),
    '6782618198': ('Gastown', both(keywords='colony,city,builder,building,strategy,simulator,vancouver,base,factory,automation,rts,town,survivor')),
    '6829546496': ('Co-Stanza', both(keywords='poetry,write,writer,verse,poet,haiku,sonnet,lyrics,free,literature,creative,reading,publish,pen,name')),
    '6829546358': ('Sighting', both(keywords='missing,dog,cat,finder,neighbourhood,poster,reunite,stray,animal,alert,puppy,kitten,community,map')),
    '6809031662': ('Scrounger', both(keywords='marketplace,sale,housing,jobs,buy,sell,listings,used,secondhand,furniture,cars,deals,search,city', description=SCROUNGER, **site('scrounger'))),
    '6785162492': ('Melete', {IOS: dict(keywords='forum,brainstorm,notes,community,discussion,creativity,startup,think,feed,invent,project,app,pitch'),
        MAC: dict(keywords='forum,brainstorm,notes,community,discussion,creativity,startup,think,feed,invent,project,app,pitch', description=SAME)}),
    '6840893038': ('Stormy', both(keywords='weather,rain,snow,temperature,hourly,daily,sky,wind,uv,sunrise,sunset,humidity,clouds,storm,moon')),
    '6824157219': ('Atlin', both(keywords='rent,apartment,home,housing,map,flat,condo,listing,lease,cheap,affordable,suite,house,renter,studio')),
    '6783501611': ('Patois', {IOS: dict(keywords='language,vocabulary,quiz,spanish,french,japanese,flashcards,study,math,anatomy,school,drills,daily'),
        MAC: dict(keywords='language,vocabulary,quiz,spanish,french,japanese,flashcards,study,math,anatomy,school,drills,daily', description=SAME,
        promotionalText='Eighteen languages and a BC Grade 12 course library in one skill tree. Short daily drills that actually stick.')}),
}


def asc(*a):
    r = subprocess.run(['asc', *a], capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip()[:300])
    return json.loads(r.stdout) if r.stdout.strip().startswith('{') else {}


def check():
    for i, (name, p) in WORDS.items():
        for k in p.values():
            w = k.get('keywords', '')
            assert len(w) <= 100, (name, len(w)); assert len(set(w.split(','))) == len(w.split(',')), (name, 'repeats a word')
            assert len(k.get('promotionalText', '')) <= 170, name
            assert '—' not in str(k.get('description', '')) or isinstance(k['description'], tuple), name


def main(apply):
    check()
    for app, (name, plats) in WORDS.items():
        got = asc('versions', 'list', '--app', app, '--paginate'); vs = got.get('items') or got.get('data') or []
        at = lambda v, k: (v.get('attributes') or v).get(k)
        latest = {}
        for v in sorted(vs, key=lambda v: at(v, 'createdDate') or '', reverse=True): latest.setdefault(at(v, 'platform'), v)
        texts = {p: [l for l in asc('localizations', 'list', '--version', v['id'])['data'] if l['attributes']['locale'].startswith('en')] for p, v in latest.items() if p in (IOS, MAC)}
        for p, want in plats.items():
            v = latest.get(p); state = v and (at(v, 'state') or at(v, 'appVersionState') or at(v, 'appStoreState'))
            if not v or state not in EDITABLE: print(f'{name:12} {p:6} locked ({state})'); continue
            for l in texts[p]:
                a, flags = l['attributes'], []
                for k, new in want.items():
                    if new is SAME: new = texts[IOS][0]['attributes']['description']
                    if isinstance(new, tuple): new = a[k].replace(' ' + new[0], new[1])
                    if (a.get(k) or '') != new: flags += [FLAG[k], new]
                print(f"{name:12} {p:6} {a['locale']} {'changing ' + ' '.join(flags[::2]) if flags else 'already right'}", flush=True)
                if flags and apply: asc('localizations', 'update', '--app', app, '--id', l['id'], *flags)


if __name__ == '__main__': main('--apply' in sys.argv)
