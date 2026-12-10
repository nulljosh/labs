"""Small client for Domino's Canada's public ordering API (order.dominos.ca/power).

Stdlib only. Read-only: finds stores, checks whether a store is taking online
orders, flattens the menu into a catalogue, parses coupons into comparable deals,
and picks the cheapest way to get N pizzas of a size and topping count.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request

BASE = "https://order.dominos.ca/power"
UA = "Mozilla/5.0 (Macintosh) dpz-labs/0.1"

# Crust diameter in inches by size word, and the menu variant prefix.
SIZES = {
    "small": (10, "10"),
    "medium": (12, "12"),
    "large": (14, "14"),
    "xlarge": (16, "16"),
}
SIZE_WORDS = {
    "small": "small", "sm": "small",
    "medium": "medium", "med": "medium",
    "large": "large", "lg": "large",
    "x-large": "xlarge", "xlarge": "xlarge", "extra-large": "xlarge", "extra large": "xlarge", "xl": "xlarge",
}
WORD_NUMS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5}

_cache: dict[str, tuple[float, object]] = {}


def _get(path: str, params: dict | None = None, ttl: int = 600, timeout: int = 20):
    url = f"{BASE}/{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    hit = _cache.get(url)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = json.load(r)
    _cache[url] = (time.time(), data)
    return data


# ---------------------------------------------------------------- stores

def stores(street: str, city: str, service: str = "Delivery") -> dict:
    """Stores near an address. `city` is "City, PROV POSTAL"."""
    d = _get("store-locator", {"type": service, "c": city, "s": street}, ttl=60)
    out = []
    for s in d.get("Stores", []):
        out.append({
            "id": s.get("StoreID"),
            "address": (s.get("AddressDescription") or "").strip().replace("\n", ", "),
            "delivers_here": bool(s.get("IsDeliveryStore")),
            "open": s.get("IsOpen"),
            "online": s.get("IsOnlineNow"),
            "wait": s.get("ServiceMethodEstimatedWaitMinutes") or {},
        })
    return {"matched": d.get("Granularity"), "stores": out}


def status(store_id: str) -> dict:
    """Is the store open, and is it taking online (app/web) orders right now?"""
    p = _get(f"store/{store_id}/profile", ttl=30)
    online = bool(p.get("IsOnlineNow"))
    return {
        "id": p.get("StoreID"),
        "phone": p.get("Phone"),
        "address": (p.get("AddressDescription") or "").strip().replace("\n", ", "),
        "open": p.get("IsOpen"),
        "online": online,
        "online_status": p.get("OnlineStatusCode"),
        "last_seen": p.get("StoreAsOfTime"),
        "delivery_minimum": p.get("MinimumDeliveryOrderAmount"),
        "delivery_fee": p.get("DeliveryFee"),
        "wait": p.get("ServiceMethodEstimatedWaitMinutes") or {},
        "verdict": "taking online orders" if online else (
            "open, but online ordering is down: call the store" if p.get("IsOpen") else "closed"),
    }


def menu(store_id: str) -> dict:
    return _get(f"store/{store_id}/menu", {"lang": "en", "structured": "true"})


# ---------------------------------------------------------------- catalogue

def catalogue(m: dict) -> list[dict]:
    """Every orderable variant, flattened: code, name, category, price, size."""
    products = m.get("Products", {})
    items = []
    for code, v in m.get("Variants", {}).items():
        if v.get("Tags", {}).get("Hidden"):
            continue
        prod = products.get(v.get("ProductCode"), {})
        try:
            price = float(v.get("Price") or 0)
        except ValueError:
            price = 0.0
        items.append({
            "code": code,
            "name": v.get("Name", "").strip(),
            "product": prod.get("Name", v.get("ProductCode")),
            "category": prod.get("ProductType", ""),
            "size": v.get("SizeCode", ""),
            "flavor": v.get("FlavorCode", ""),
            "price": price,
        })
    items.sort(key=lambda i: (i["category"], i["product"], i["price"]))
    return items


def toppings(m: dict) -> list[dict]:
    return [{"code": k, "name": v.get("Name"), "meat": bool(v.get("Tags", {}).get("Meat"))}
            for k, v in m.get("Toppings", {}).get("Pizza", {}).items()]


# ---------------------------------------------------------------- deals

def parse_deal(code: str, c: dict) -> dict:
    """Turn a coupon into something comparable. Fields are None when unknown."""
    name = re.sub(r"\s+", " ", c.get("Name") or "").strip()
    low = name.lower()
    try:
        price = float(c.get("Price") or 0) or None
    except ValueError:
        price = None
    methods = c.get("Tags", {}).get("ValidServiceMethods") or ["Carryout", "Delivery"]
    if "carry out" in low or "carryout" in low:
        methods = [x for x in methods if x == "Carryout"] or ["Carryout"]

    size = None
    m = re.search(r"\b(x-large|extra-large|extra large|xlarge|large|medium|med|small)\b", low)
    if m:
        size = SIZE_WORDS[m.group(1)]

    qty = 1
    bare = re.sub(r"\s+", " ", re.sub(r"\d+[- ]toppings?( combined)?", "", low))  # "4 topping pizza" is not 4 pizzas
    m = re.search(r"\b(\d+|one|two|three|four|five)\s+(?:x-large |extra-large |large |medium |med |small )?"
                  r"(?:[a-z-]+ ){0,2}pizzas?\b", bare)
    if m:
        qty = int(WORD_NUMS.get(m.group(1), m.group(1)))

    per_item = bool(re.search(r"price is per (pizza|item)", low)) or (c.get("PriceInfo") or {}).get("Type") == "Each"
    min_qty = None
    m = re.search(r"(\d+)\s+pizza minimum", low) or re.search(r"any (\d+) or more", low) \
        or re.search(r"(\d+)[- ]item minimum", low)
    if m:
        min_qty = int(m.group(1))
    if per_item:
        qty = 1

    tops = None
    m = re.search(r"(\d+)[- ]toppings? combined", low)
    if m:
        tops = int(m.group(1)) / max(qty, 1)
    else:
        m = re.search(r"(\d+)[- ]toppings?", low)
        if m:
            tops = int(m.group(1))
    if "feast" in low:
        tops = 99  # specialty, fixed recipe
    if "brooklyn style pepperoni" in low:
        tops = 1

    is_pizza = size is not None and "pizza" in low and not low.startswith("add ")
    sq_in = None
    if is_pizza and price:
        d = SIZES[size][0]
        area = 3.14159 * (d / 2) ** 2 * qty
        sq_in = round(price / area * 100, 2)  # cents per square inch

    return {
        "code": code,
        "name": name,
        "price": price,
        "per_item": per_item,
        "min_qty": min_qty,
        "pizzas": qty if is_pizza else 0,
        "size": size if is_pizza else None,
        "toppings": tops,
        "service": methods,
        "local": bool(c.get("Local")),
        "cents_per_sq_in": sq_in,
        "extras": is_pizza and not per_item and bool(
            re.search(r"(&|,| and ).*(cheesy bread|bites|drinks?|dips?|lava|bread side)", low)),
        "weekday_only": next((d for d in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday") if d in low), None),
    }


def deals(m: dict) -> list[dict]:
    out = [parse_deal(k, v) for k, v in m.get("Coupons", {}).items()]
    return sorted(out, key=lambda d: (d["cents_per_sq_in"] is None, d["cents_per_sq_in"] or 0, d["price"] or 0))


def best(m: dict, size: str, toppings_n: int, count: int = 1, service: str = "Delivery",
         weekday: str | None = None) -> list[dict]:
    """Cheapest deal-based ways to get `count` pizzas of `size` with `toppings_n` toppings each."""
    size = SIZE_WORDS.get(size.lower(), size.lower())
    weekday = (weekday or time.strftime("%A")).lower()
    options = []
    for d in deals(m):
        if not d["pizzas"] or d["size"] != size or not d["price"]:
            continue
        if service not in d["service"]:
            continue
        if d["weekday_only"] and d["weekday_only"] != weekday:
            continue
        if d["toppings"] is None or d["toppings"] < toppings_n or d["toppings"] == 99:  # 99 = fixed recipe
            continue
        if d["per_item"]:
            n = max(count, d["min_qty"] or 1)
            cost = d["price"] * n
            how = f"{n} x {d['code']} at ${d['price']:.2f}"
            got = n
        else:
            k = -(-count // d["pizzas"])  # ceil
            cost = d["price"] * k
            how = f"{k} x {d['code']}" if k > 1 else d["code"]
            got = k * d["pizzas"]
        options.append({"cost": round(cost, 2), "pizzas": got, "how": how, "deal": d["name"],
                        "extras": d["extras"], "code": d["code"]})
    options.sort(key=lambda o: (o["cost"], -o["pizzas"]))
    return options


def plan(m: dict, want: list[tuple[str, int]], toppings_n: int, service: str = "Delivery",
         minimum: float | None = None, weekday: str | None = None) -> list[dict]:
    """Compare alternatives like [("large", 1), ("medium", 2)] and note the delivery minimum."""
    rows = []
    for size, count in want:
        opts = best(m, size, toppings_n, count, service, weekday)
        if not opts:
            rows.append({"want": f"{count} {size}", "cost": None, "how": "no deal fits"})
            continue
        o = opts[0]
        d = SIZES[SIZE_WORDS.get(size, size)][0]
        area = 3.14159 * (d / 2) ** 2 * o["pizzas"]
        short = round(minimum - o["cost"], 2) if minimum and service == "Delivery" and o["cost"] < minimum else 0
        rows.append({"want": f"{count} {size}", **o, "sq_in": round(area),
                     "cents_per_sq_in": round(o["cost"] / area * 100, 2),
                     "under_minimum_by": short})
    rows.sort(key=lambda r: (r["cost"] is None, r.get("cents_per_sq_in") or 0))
    return rows
