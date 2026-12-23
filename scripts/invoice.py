#!/usr/bin/env python3
"""Make a Jaybulb invoice (HTML and PDF) from a small JSON file.

    python3 scripts/invoice.py path/to/JB-2027-001.json    writes both next to the JSON
    python3 scripts/invoice.py --example                   prints a JSON file to start from
    python3 scripts/invoice.py --check                     self-test

This repo is public. Keep real invoices and their JSON out of it: names and prices are private.
"""
import html, json, re, subprocess, sys, tempfile
from decimal import Decimal
from pathlib import Path

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
EXAMPLE = {
    'number': 'JB-2027-001',
    'client': ['Example Plumbing', 'Surrey, BC', 'example.com'],
    'details': ['Issued: Jan 4, 2027', 'Due: Jan 19, 2027', 'Project: New website'],
    'items': [{'title': 'Your new website', 'amount': '3000', 'points': ['**Brand new look** on every page', '**Moving it to your domain** is included']}],
    'discount': {'label': 'Discount', 'amount': '500'},
    'terms': ['Due within 15 days of issue.', 'Thank you for your business.'],
}
CSS = """
@page{size:Letter;margin:0}*{box-sizing:border-box;margin:0}body{width:612pt;height:791pt;padding:48pt 52pt 0;font:10.5pt/16pt -apple-system,system-ui,sans-serif;color:#16202a;-webkit-print-color-adjust:exact;position:relative}
.r{display:flex;justify-content:space-between}.g{color:#5f6b76}.l{font-size:8pt;letter-spacing:.1em;font-weight:600;color:#5f6b76;text-transform:uppercase}b{font-weight:600}
hr{border:0;border-top:1pt solid #e3e7eb}h1{font-size:26pt;line-height:30pt;letter-spacing:-.02em}li{list-style:none;padding-left:11pt;position:relative;font-size:9.5pt;color:#5f6b76}li:before{content:"";position:absolute;left:0;top:5.5pt;width:5pt;height:5pt;border-radius:50%;background:#ffca30;border:.75pt solid #000}
ul li{font-size:12pt;line-height:22pt;color:#16202a;padding-left:15pt}ul li:before{top:8pt}"""
LOGO = '''<svg width="34.5pt" height="42.5pt" viewBox="0 0 360 450"><g stroke="#000" stroke-width="16" stroke-linejoin="round" stroke-linecap="round" fill="#ffca30"><path d="M126 300V282C126 309.9 158.6 309.9 111.1 280.2A130 130 0 1 1 248.9 280.2C201.4 309.9 234 309.9 234 282V300z"/><rect x="110" y="320" width="140" height="26"/><path d="M110 366L180 426L250 366z" fill="#fff3d9"/><path d="M147.3 398L180 426L212.7 398z" fill="#000"/></g></svg>'''


def money(n): return f'{"-" if n < 0 else ""}${abs(n):,.2f}'
def rich(s): return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', html.escape(s, quote=False))
def lines(l): return '<br>'.join(map(rich, l))


def render(d):
    no, client = html.escape(d['number']), d['client']
    items = [(i['title'], Decimal(i['amount']), i.get('points', [])) for i in d['items']]
    price, off = sum(a for _, a, _ in items), Decimal((d.get('discount') or {}).get('amount', 0))
    if not 0 <= off <= price: raise ValueError(f'discount {off} does not fit a price of {price}')
    big = '<b style="font-size:16pt;line-height:22pt">'
    rows = ''.join(f'''<div class="r" style="padding:11pt 0 4pt">{big}{rich(t)}</b>{big}{money(a)}</b></div>
<ul style="padding:0 0 14pt">{''.join(f'<li>{rich(p)}</li>' for p in ps)}</ul><hr>
''' for t, a, ps in items)
    sums = f'<div class="r g"><span>{"Regular price" if off else "Subtotal"}</span><span>{money(price)}</span></div>'
    if off: sums += f'<div class="r g"><span>{rich(d["discount"]["label"])}</span><span>{money(-off)}</span></div>'
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>Jaybulb Invoice {no}</title><style>{CSS}</style><body>
<div class="r" style="height:78pt"><div style="display:flex;gap:10pt">{LOGO}<div style="padding-top:5pt"><div style="font-size:18pt;font-weight:700;line-height:20pt;letter-spacing:-.02em">Jaybulb</div><div class="g" style="font-size:9.5pt">jaybulb.com</div></div></div>
<div style="text-align:right"><h1>Invoice</h1><div class="g" style="font-size:9.5pt">No. {no}</div></div></div>
<hr><div style="display:grid;grid-template-columns:200pt 164pt 1fr;padding:14pt 0 18pt"><div><div class="l">Billed to</div>{lines(['**' + client[0] + '**'] + client[1:])}</div><div><div class="l">From</div><b>Joshua Trommel</b><br>Jaybulb<br>jaybulb.com</div><div><div class="l">Details</div>{lines(d['details'])}</div></div><hr>
<div class="r l" style="padding:23pt 0 5pt"><span>Description</span><span>Amount</span></div><div style="height:2pt;background:#ffca30"></div>
{rows}<div style="width:220pt;margin:18pt 0 0 auto">{sums}<div class="r" style="margin-top:9pt;height:42pt;align-items:center;padding:0 15pt;background:#ffe48a;border:1pt solid #000;border-radius:8pt"><span style="font-size:8.5pt;font-weight:600;letter-spacing:.08em">YOU PAY (CAD)</span><span style="font-size:18pt;font-weight:700;letter-spacing:-.02em">{money(price - off)}</span></div></div>
<div style="display:grid;grid-template-columns:248pt 1fr;background:#f4f6f8;border-radius:8pt;padding:12pt 16pt 14pt;margin-top:18pt"><div><div class="l">Payment</div>Interac e-Transfer or cheque<br>payable to Joshua Trommel</div><div><div class="l">Terms</div>{lines(d['terms'])}</div></div>
<div class="l" style="margin-top:22pt">Approved by {rich(client[0])}</div>
<div style="display:grid;grid-template-columns:295.5pt 1fr;gap:28pt;margin-top:30pt;font-size:8.5pt" class="g"><div style="border-top:1pt solid #16202a;padding-top:3pt">Signature &amp; name</div><div style="border-top:1pt solid #16202a;padding-top:3pt">Date</div></div>
<div class="r g" style="position:absolute;left:52pt;right:52pt;bottom:26pt;border-top:1pt solid #e3e7eb;padding-top:8pt;font-size:8.5pt"><span>Jaybulb · jaybulb.com</span><span>Invoice {no} · Page 1 of 1</span></div></body></html>'''


def check():
    h = render(EXAMPLE)
    assert '$3,000.00' in h and '-$500.00' in h and '$2,500.00' in h and '<b>Brand new look</b>' in h
    assert '&lt;script&gt;' in render({**EXAMPLE, 'terms': ['<script>']})
    try: render({**EXAMPLE, 'discount': {'label': 'x', 'amount': '9999'}})
    except ValueError: pass
    else: raise AssertionError('a discount bigger than the price went through')
    print('ok')


def main(arg):
    if arg == '--check': return check()
    if arg == '--example': return print(json.dumps(EXAMPLE, indent=2))
    src = Path(arg).resolve()
    d = json.loads(src.read_text())
    out = src.with_name(f'Jaybulb-Invoice-{d["number"]}.html')
    out.write_text(render(d))
    # ponytail: one page. About ten bullet points fit; look at the PDF before you send it.
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([CHROME, '--headless', '--disable-gpu', f'--user-data-dir={tmp}', '--no-pdf-header-footer', f'--print-to-pdf={out.with_suffix(".pdf")}', out.as_uri()], check=True, capture_output=True, timeout=60)
    print(out.with_suffix('.pdf'))


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
