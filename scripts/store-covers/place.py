#!/usr/bin/env python3
"""Put rendered covers into each app's Asset Library, then on its drafts. Submits nothing.

python3 scripts/store-covers/place.py [app ...]          upload, and place on every version still open for editing
python3 scripts/store-covers/place.py --live [app ...]   place on the live version too, when nothing newer is open (still needs a review)
A cover already uploaded is found by its name and not sent again.
"""
import hashlib, json, pathlib, sys
from art import ROOT
from words import EDITABLE, asc
IDS = dict(turing=6851578518, temida=6787857503, airwell=6810806058, tocks=6826916379, epiphany=6779522175, echo=6782604262, coda=6804394619, pith=6852645510, bugle=6787759999, arbutus=6854130299, homeqi=6854005098, flamingo=6839451677, elah=6829146794, sockeye=6806324937, bcgd=6791106082, pan=6794988370, mailbag=6811141466, blackcomb=6809355192, nimble=6807858746, hohohorde=6852204255, plain=6809841903, eponym=6794988021, gastown=6782618198, davey=6794988951, hamurapi=6819131590, costanza=6829546496, sighting=6829546358, scrounger=6809031662, melete=6785162492, trippy=6850742030, ringtails=6851942138, dusk=6851942323, stormy=6840893038, cartons=6825115360, atlin=6824157219, keyrate=6830043245, comfrey=6785764864, patois=6783501611)
HEAD = 'PRODUCT_PAGE_HEADER_ASSET'


def one(app, live):
    f, i, name = ROOT / f'_attic/store-headers/{app}/{app}-cover.mp4', str(IDS[app]), ''
    if not f.exists(): print(app, 'not rendered yet'); return
    name = f'{app}-cover-{hashlib.sha1(f.read_bytes()).hexdigest()[:6]}.mp4'                # a cover drawn again gets a new name, and swaps the old one out
    have = [v for v in asc('asset-library', 'videos', 'list', '--app', i, '--paginate').get('data', []) if v['attributes'].get('referenceName') == name]
    if have: vid = have[0]['id']
    else:
        r = asc('asset-library', 'videos', 'upload', '--app', i, '--file', str(f), '--reference-name', name, '--no-wait')
        vid = r.get('id') or r.get('videoId') or (r.get('data') or {}).get('id')
        if not vid: print(app, 'uploaded, but no id in', json.dumps(r)[:300]); return
        print(app, 'uploaded', vid, flush=True)
    newest = {}
    for v in sorted(asc('versions', 'list', '--app', i, '--paginate')['data'], key=lambda v: v['attributes']['createdDate'], reverse=True): newest.setdefault(v['attributes']['platform'], v)
    for p, v in newest.items():
        state = v['attributes']['appVersionState']
        if state not in EDITABLE and not (live and state == 'READY_FOR_DISTRIBUTION'): print(app, p, 'waits,', state, flush=True); continue
        for l in asc('localizations', 'list', '--version', v['id'])['data']:
            loc = l['id']; old = [x for x in asc('asset-library', 'placements', 'list', '--version-localization-id', loc, '--include', 'image,video', '--paginate').get('data', []) if x['attributes']['placementType'] == HEAD]
            if any(((x['relationships']['video'] or {}).get('data') or {}).get('id') == vid for x in old): print(app, p, l['attributes']['locale'], 'already there', flush=True); continue
            a = ['--version-localization-id', loc, '--video-id', vid, '--placement-type', HEAD]
            try: asc('asset-library', 'placements', *(['swap', *a, '--placement-id', old[0]['id'], '--confirm'] if old else ['create', *a])); print(app, p, l['attributes']['locale'], 'swapped' if old else 'placed', flush=True)
            except RuntimeError as e: print(app, p, l['attributes']['locale'], 'FAILED', e, flush=True)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--live']
    for app in args or IDS:
        try: one(app, '--live' in sys.argv)
        except RuntimeError as e: print(app, 'FAILED', e, flush=True)
