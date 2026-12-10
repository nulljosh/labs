"""Pizza deal index: the cheapest way to get 1, 2 or 3 pizzas delivered, across chains.

Domino's comes live from its public store API (dpz.py). Pizza Hut has no public API,
so it comes from pizzahut.json, a hand-read snapshot of its public pages.

    python3 index.py "<street>" "<City, PROV POSTAL>"   # writes index.json and index.html (gitignored)
"""
import html
import json
import math
import re
import sys
import time
from pathlib import Path

import dpz

HERE = Path(__file__).parent
TOPPINGS = 2  # pepperoni and bacon
AREA = {"medium": math.pi * 6**2, "large": math.pi * 7**2}


def hut_options(hut: dict, size: str, count: int, toppings: int = TOPPINGS) -> list[dict]:
    """Every way to get `count` Pizza Hut pizzas of `size`, priced as food before delivery and tax."""
    regular = hut["sizes"][size]["base"] + toppings * hut["topping"]
    out = [{"how": f"{count} x create your own at regular price", "food": round(regular * count, 2)}]
    for c in hut["coupons"]:
        if size in c["sizes"] and count <= c["max_pizzas"]:
            each = round(regular * (1 - c["percent"] / 100), 2)
            out.append({"how": f"{count} x create your own with {c['name']}", "food": round(each * count, 2)})
    for d in hut["deals"]:
        if d["size"] != size or d["toppings"] < toppings or count % d["pizzas"]:
            continue
        k = count // d["pizzas"]
        out.append({"how": (f"{k} x " if k > 1 else "") + d["name"], "food": round(d["price"] * k, 2),
                    "extras": d.get("extras")})
    return out


def delivered(food: float, fee: float, minimum: float, tax: float) -> tuple[float, str | None]:
    """All-in total with delivery and tax, topped up with a $1.49 dip when under the minimum."""
    note = None
    if food < minimum:
        food += 1.49
        note = "plus a $1.49 dip to reach the delivery minimum"
    return round((food + fee) * (1 + tax), 2), note


def rows(street: str, city: str) -> list[dict]:
    hut = json.loads((HERE / "pizzahut.json").read_text())
    out = []
    for size in ("medium", "large"):
        for count in (1, 2, 3):
            for o in hut_options(hut, size, count):
                total, note = delivered(o["food"], hut["delivery_fee"], hut["delivery_minimum"], hut["tax"])
                out.append({"chain": "Pizza Hut", "size": size, "count": count, "how": o["how"], "total": total,
                            "note": note or o.get("extras"), "live": False, "open": True})
    try:
        sid = next(s["id"] for s in dpz.stores(street, city)["stores"] if s["delivers_here"])
        st = dpz.status(sid)
        m = dpz.menu(sid)
        fee = st["delivery_fee"]
        for size in ("medium", "large"):
            for count in (1, 2, 3):
                fits = [o for o in dpz.best(m, size, TOPPINGS, count, "Delivery")
                        if not re.match(r"\d+ x ", o["how"]) or o["how"].startswith(f"{count} x ")]
                for o in fits[:2]:
                    total = round((o["cost"] + (fee or 0)) * 1.05, 2)
                    out.append({"chain": "Domino's", "size": size, "count": count, "how": (f"{count} x " if re.match(r"\d+ x ", o["how"]) else "") + o["deal"], "total": total,
                                "note": None if fee is not None else "delivery fee not posted",
                                "live": True, "open": bool(st["online"])})
    except Exception as e:  # Domino's API down or no delivery store: Pizza Hut still ranks
        print("domino's skipped:", e, file=sys.stderr)
    for r in out:
        r["per_pizza"] = round(r["total"] / r["count"], 2)
        r["cents_per_sq_in"] = round(100 * r["total"] / (AREA[r["size"]] * r["count"]), 1)
    out.sort(key=lambda r: (r["count"], not r["open"], r["total"]))
    return out


def page(data: list[dict], address: str) -> str:
    def table(count: int) -> str:
        best = [r for r in data if r["count"] == count]
        trs = []
        for i, r in enumerate(best[:6]):
            cls = ' class="top"' if i == 0 and r["open"] else (' class="off"' if not r["open"] else "")
            note = f'<span class="note">{html.escape(r["note"])}</span>' if r["note"] else ""
            state = "" if r["open"] else '<span class="note">store offline today</span>'
            trs.append(f'<tr{cls}><td><b>{html.escape(r["chain"])}</b> {r["size"]}<br>'
                       f'<span class="how">{html.escape(r["how"])}</span>{note}{state}</td>'
                       f'<td class="n">${r["total"]:.2f}<br><span class="how">${r["per_pizza"]:.2f} each</span></td></tr>')
        word = {1: "One pizza", 2: "Two pizzas", 3: "Three pizzas"}[count]
        return f"<section><h2>{word}</h2><table>{''.join(trs)}</table></section>"

    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Pizza deal index</title>
<style>
:root {{ --bg:#fff; --fg:#1d1d1f; --muted:#6e6e73; --line:#e5e5ea; --blue:#0a66d8; --tint:#eef4fd; }}
@media (prefers-color-scheme: dark) {{ :root {{ --bg:#111113; --fg:#f5f5f7; --muted:#98989d; --line:#2c2c2e; --blue:#4c9bff; --tint:#14233a; }} }}
body {{ margin:0; background:var(--bg); color:var(--fg); font:16px/1.45 -apple-system, BlinkMacSystemFont, "Inter", sans-serif; }}
main {{ max-width:640px; margin:0 auto; padding:32px 16px 64px; }}
h1 {{ font-size:32px; letter-spacing:-0.02em; margin:0 0 4px; }}
h2 {{ font-size:20px; margin:32px 0 8px; }}
p.sub {{ color:var(--muted); margin:0; }}
table {{ width:100%; border-collapse:collapse; }}
td {{ padding:12px 8px; border-top:1px solid var(--line); vertical-align:top; }}
td.n {{ text-align:right; font-variant-numeric:tabular-nums; font-weight:600; white-space:nowrap; }}
tr.top td {{ background:var(--tint); }} tr.top td.n {{ color:var(--blue); }}
tr.off {{ opacity:.45; }}
.how, .note {{ color:var(--muted); font-size:14px; font-weight:400; }} .note {{ display:block; }}
footer {{ color:var(--muted); font-size:13px; margin-top:40px; }}
</style></head><body><main>
<h1>Pizza deal index</h1>
<p class="sub">Pepperoni and bacon, delivered to {html.escape(address)}. Totals include delivery and GST, no tip.</p>
{table(1)}{table(2)}{table(3)}
<footer>Built {time.strftime("%Y-%m-%d %H:%M")}. Domino's prices are live from its store API. Pizza Hut prices are a snapshot of its public site from {json.loads((HERE / "pizzahut.json").read_text())["as_of"]}.</footer>
</main></body></html>"""


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit('usage: python3 index.py "<street>" "<City, PROV POSTAL>"')
    street, city = sys.argv[1:3]
    data = rows(street, city)
    (HERE / "index.json").write_text(json.dumps(data, indent=1))
    (HERE / "index.html").write_text(page(data, f"{street}, {city}"))
    for c in (1, 2, 3):
        r = next(r for r in data if r["count"] == c)
        print(f"{c}: {r['chain']} {r['size']} ${r['total']:.2f} ({r['how']})")
