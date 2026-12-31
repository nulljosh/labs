"""python3 submit.py app PLATFORM   sends an app's draft version to App Review. This DOES submit: only on Joshua's yes.
Attaches the newest build of that version, adds any subscriptions not reviewed yet (iPhone goes first, they ride with it), checks, then submits."""
import json, subprocess, sys
from place import EDITABLE, HEAD, IDS, asc

def check(i, v, plat):      # validate exits with an error when something is missing, and still prints its list
    return json.loads(subprocess.run(['asc', 'validate', '--app', i, '--version-id', v, '--platform', plat, '--output', 'json'], capture_output=True, text=True).stdout)

def one(app, plat):
    i = str(IDS[app]); state = lambda x: x['attributes'].get('appVersionState') or x['attributes'].get('state')
    v = next(x for x in asc('versions', 'list', '--app', i, '--paginate')['data'] if x['attributes']['platform'] == plat and state(x) in EDITABLE)
    ver = v['attributes']['versionString']
    d = asc('builds', 'list', '--app', i, '--version', ver, '--platform', plat, '--limit', '5')['data']
    ok = sorted((b for b in d if b['attributes']['processingState'] == 'VALID' and not b['attributes'].get('expired')), key=lambda b: b['attributes']['uploadedDate'])
    if not ok: sys.exit(f'{app} {plat} {ver}: no finished build yet')
    asc('versions', 'attach-build', '--version-id', v['id'], '--build-id', ok[-1]['id'])
    for l in asc('localizations', 'list', '--version', v['id'])['data']:
        if not any(p['attributes']['placementType'] == HEAD for p in asc('asset-library', 'placements', 'list', '--version-localization-id', l['id'], '--paginate').get('data', [])): sys.exit(f"{app} {plat}: no cover on {l['attributes']['locale']}")
    bad = [c['message'] for c in check(i, v['id'], plat).get('checks', []) if c['severity'] == 'error']
    if bad: sys.exit(f'{app} {plat}: ' + '; '.join(bad))
    items = [('appStoreVersions', v['id'])]
    for g in asc('subscriptions', 'groups', 'list', '--app', i).get('data', []):
        new = lambda r: [x['id'] for x in r.get('data', []) if x['attributes']['state'] == 'PREPARE_FOR_SUBMISSION']
        items += [('subscriptionGroupVersions', x) for x in new(asc('subscriptions', 'groups', 'versions', 'list', '--group-id', g['id']))]
        for s in asc('subscriptions', 'list', '--group-id', g['id']).get('data', []): items += [('subscriptionVersions', x) for x in new(asc('subscriptions', 'versions', 'list', '--subscription-id', s['id']))]
    if len(items) > 1:      # Apple turns a subscription app down without this link in every language
        for l in asc('localizations', 'list', '--version', v['id'])['data']:
            if 'stdeula' not in (l['attributes'].get('description') or ''): sys.exit(f"{app} {plat}: no Terms of Use link in {l['attributes']['locale']}")
    subs = [s for s in asc('review', 'submissions-list', '--app', i, '--paginate').get('data', []) if s['attributes']['platform'] == plat and s['attributes']['state'] == 'READY_FOR_REVIEW']
    s = subs[0]['id'] if subs else asc('review', 'submissions-create', '--app', i, '--platform', plat)['data']['id']
    for t, x in items: asc('review', 'items-add', '--submission', s, '--item-type', t, '--item-id', x, '--if-exists', 'skip')
    print(app, plat, ver, 'build', ok[-1]['attributes']['version'], f'{len(items)} items', asc('review', 'submissions-submit', '--id', s, '--confirm')['data']['attributes']['state'], flush=True)

if __name__ == '__main__': one(*sys.argv[1:3])
