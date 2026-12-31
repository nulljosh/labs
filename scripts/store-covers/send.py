"""python3 send.py app...   sends each app's uploaded cover to App Review on its own, for apps already on the store. This DOES submit: only on Joshua's yes.
Once Apple approves it, `place.py --live app` puts it on the page. Apps whose next version is a draft don't need this: the cover goes in with the version."""
import hashlib, sys
from art import ROOT
from place import IDS, asc

def one(app):
    i = str(IDS[app]); f = ROOT / f'_attic/store-headers/{app}/{app}-cover.mp4'
    name = f'{app}-cover-{hashlib.sha1(f.read_bytes()).hexdigest()[:6]}.mp4'
    vid = next((v for v in asc('asset-library', 'videos', 'list', '--app', i, '--paginate').get('data', []) if v['attributes'].get('referenceName') == name), None)
    if not vid: print(app, 'not uploaded yet, run place.py first'); return
    live = {v['attributes']['platform'] for v in asc('versions', 'list', '--app', i, '--paginate')['data'] if v['attributes']['appVersionState'] == 'READY_FOR_DISTRIBUTION'}
    subs = [s for s in asc('review', 'submissions-list', '--app', i, '--paginate').get('data', []) if s['attributes']['state'] != 'COMPLETE']
    empty = {s['attributes']['platform']: s['id'] for s in subs if s['attributes']['state'] == 'READY_FOR_REVIEW' and not asc('review', 'items-list', '--submission', s['id'])['data']}   # started once, never filled
    busy = {s['attributes']['platform'] for s in subs} - set(empty)
    free = sorted(live - busy)
    if not free: print(app, 'no free lane: live on', sorted(live), 'busy on', sorted(busy)); return
    for p in free:                                     # Apple takes some covers on one platform only
        s = empty.get(p) or asc('review', 'submissions-create', '--app', i, '--platform', p)['data']['id']
        try: asc('review', 'items-add', '--submission', s, '--item-type', 'appAssetLibraryVideos', '--item-id', vid['id'])
        except RuntimeError as e: print(app, p, 'refused', str(e)[:160], flush=True); continue
        print(app, p, asc('review', 'submissions-submit', '--id', s, '--confirm')['data']['attributes']['state'], s, flush=True); return

if __name__ == '__main__':
    for a in sys.argv[1:]:
        try: one(a)
        except RuntimeError as e: print(a, 'FAILED', e, flush=True)
