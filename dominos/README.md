A small JSON API over Domino's Canada's own ordering backend (`order.dominos.ca/power`). It answers three questions the app won't: is my store actually taking online orders, what are all the deals, and what's the cheapest way to get the pizza I want.

Built after the app kept rejecting a perfectly good address. The real cause: the store's online link was down (`OnlineStatusCode: ConnectionError`) while the store itself was open.

## Run

```sh
python3 server.py          # http://127.0.0.1:8787
python3 -m unittest -v     # offline tests
```

Python 3, no dependencies. Read-only: it never places an order.

## Endpoints

| Path | What |
|---|---|
| `/stores?street=...&city=City, PROV POSTAL` | Stores near an address, and which one delivers there |
| `/store/<id>/status` | Open, taking online orders, phone, delivery minimum |
| `/store/<id>/catalogue?q=pepperoni` | Every menu item with its price |
| `/store/<id>/toppings` | Topping codes |
| `/store/<id>/deals?pizza=1` | Every coupon, ranked by cents per square inch |
| `/store/<id>/best?size=medium&toppings=2&count=2` | Cheapest deals for that order |
| `/store/<id>/plan?want=large:1,medium:2&toppings=2` | Compare options, flags the delivery minimum |

## Notes

- Prices are coupon prices from the menu. The old `price-order` endpoint returns `StoreConnectionError` for every Canadian store (checked 2026-12-10), so there are no live totals. It still validates coupons: a coupon comes back `Fulfilled` when the items qualify. The delivery fee is in each store's `/status` profile (`DeliveryFee`).
- Deal parsing reads the coupon names, so check the winner's name before you order.
- Coupon codes work over the phone too: read them out when you call.

## Deal index

`index.py` ranks the cheapest way to get 1, 2 or 3 pizzas delivered, all in (delivery and GST, no tip). Domino's comes live from the store API above. Pizza Hut has no public API, so it comes from `pizzahut.json`, a hand-read snapshot of its public deals page; its totals match two real checkouts (see `test_index.py`).

```
python3 index.py "<street>" "<City, PROV POSTAL>"   # writes index.json and index.html
```
