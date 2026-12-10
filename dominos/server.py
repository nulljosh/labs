"""JSON API over dpz.py. Run: python3 server.py [port]  (default 8787)

GET /stores?street=...&city=City,%20PROV%20POSTAL[&service=Delivery]
GET /store/<id>/status
GET /store/<id>/catalogue[?q=pepperoni]
GET /store/<id>/toppings
GET /store/<id>/deals[?pizza=1]
GET /store/<id>/best?size=medium&toppings=2&count=2[&service=Delivery]
GET /store/<id>/plan?want=large:1,medium:2&toppings=2[&service=Delivery]
"""

from __future__ import annotations

import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import dpz


def route(path: str, q: dict) -> tuple[int, object]:
    one = lambda k, d=None: (q.get(k) or [d])[0]
    if path in ("/", ""):
        return 200, {"endpoints": [l.strip() for l in __doc__.splitlines() if l.strip().startswith("GET")]}
    if path == "/stores":
        if not one("street") or not one("city"):
            return 400, {"error": "street and city are required"}
        return 200, dpz.stores(one("street"), one("city"), one("service", "Delivery"))
    m = re.fullmatch(r"/store/(\d+)/(\w+)", path)
    if not m:
        return 404, {"error": "not found"}
    sid, what = m.groups()
    if what == "status":
        return 200, dpz.status(sid)
    menu = dpz.menu(sid)
    if what == "catalogue":
        items = dpz.catalogue(menu)
        if one("q"):
            needle = one("q").lower()
            items = [i for i in items if needle in (i["name"] + " " + i["product"]).lower()]
        return 200, items
    if what == "toppings":
        return 200, dpz.toppings(menu)
    if what == "deals":
        ds = dpz.deals(menu)
        if one("pizza"):
            ds = [d for d in ds if d["pizzas"]]
        return 200, ds
    if what == "best":
        return 200, dpz.best(menu, one("size", "large"), int(one("toppings", "2")),
                             int(one("count", "1")), one("service", "Delivery"))
    if what == "plan":
        want = [(s, int(n)) for s, n in (p.split(":") for p in one("want", "large:1,medium:2").split(","))]
        minimum = dpz.status(sid).get("delivery_minimum")
        return 200, dpz.plan(menu, want, int(one("toppings", "2")), one("service", "Delivery"), minimum)
    return 404, {"error": "not found"}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        u = urlparse(self.path)
        try:
            code, body = route(u.path.rstrip("/") or "/", parse_qs(u.query))
        except Exception as e:  # upstream down, bad JSON, timeouts
            code, body = 502, {"error": f"upstream: {e}"}
        data = json.dumps(body, indent=2).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    print(f"dpz API on http://127.0.0.1:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
