"""Reads an app's icon drawing apart, so a cover can move its pieces."""
import pathlib, re
import xml.etree.ElementTree as ET
ROOT = pathlib.Path(__file__).resolve().parents[2]
NS = '{http://www.w3.org/2000/svg}'
ET.register_namespace('', NS[1:-1])
text = lambda e: re.sub(r' xmlns(:\w+)?="[^"]*"', '', ET.tostring(e, encoding='unicode')).strip()


def load(path):
    """(defs, [elements]) of a tile, without its rounded clip and its background."""
    root = ET.parse(ROOT / path).getroot()
    defs = ''.join(text(c) for d in root.iter(NS + 'defs') for c in d)
    kids = [c for c in root if c.tag not in (NS + 'defs', NS + 'title', NS + 'clipPath')]
    if len(kids) == 1 and kids[0].tag == NS + 'g':
        kids = [c for c in kids[0] if c.tag != NS + 'defs']
    els = [text(c) for c in kids if isinstance(c.tag, str)]
    return defs, els[1:] if 'width="1024" height="1024"' in els[0] or 'width="824"' in els[0] else els
