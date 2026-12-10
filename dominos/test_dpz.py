"""Offline tests: coupon parsing and deal picking on a small hand-made menu."""

import unittest

import dpz


def coupon(name, price, **extra):
    c = {"Name": name, "Price": str(price), "Tags": {"ValidServiceMethods": ["Carryout", "Delivery"]}}
    c.update(extra)
    return c


MENU = {"Coupons": {
    "893WS": coupon("Get Any 2 or More: Med 2 Topping Pizza, Stuffed Cheesy Bread, Pasta. Price is per item.", 8.99,
                    PriceInfo={"Value": "8.99", "Type": "Each"}),
    "9730": coupon("Unlimited Large 2 Topping Pizzas. (Price is per pizza. 2 Pizza Minimum.)", 12.99),
    "40WS": coupon("Carry Out Special - 1 Large 2 Topping Pizza", 12.99,
                   Tags={"ValidServiceMethods": ["Carryout"]}),
    "4201": coupon("1 Large 4 Topping Pizza", 16.99),
    "4219": coupon("2 Large 4-Topping Pizzas (8 Toppings Combined, maximum 7 topping per pizza)", 32.99),
    "XL422": coupon("Extra-Large 4 topping Pizza, 2 Dips & 2 Canned Drinks", 27.99),
    "4191": coupon("1 Large Feast Pizza", 18.99),
    "MON40P": coupon("40% Off Build Your Own Pizzas - Monday Only", 0),
}}


class Parse(unittest.TestCase):
    def deal(self, code):
        return dpz.parse_deal(code, MENU["Coupons"][code])

    def test_per_item_with_minimum(self):
        d = self.deal("9730")
        self.assertEqual((d["pizzas"], d["size"], d["toppings"], d["per_item"], d["min_qty"]),
                         (1, "large", 2, True, 2))

    def test_topping_count_is_not_pizza_count(self):
        d = self.deal("XL422")
        self.assertEqual((d["pizzas"], d["size"], d["toppings"], d["extras"]), (1, "xlarge", 4, True))

    def test_combined_toppings_split_across_pizzas(self):
        d = self.deal("4219")
        self.assertEqual((d["pizzas"], d["toppings"], d["per_item"]), (2, 4, False))

    def test_carryout_only(self):
        self.assertEqual(self.deal("40WS")["service"], ["Carryout"])

    def test_weekday(self):
        self.assertEqual(self.deal("MON40P")["weekday_only"], "monday")


class Best(unittest.TestCase):
    def test_two_mediums_delivery(self):
        top = dpz.best(MENU, "medium", 2, 2, "Delivery", weekday="thursday")[0]
        self.assertEqual((top["code"], top["cost"]), ("893WS", 17.98))

    def test_one_large_delivery_skips_carryout_and_feast(self):
        codes = [o["code"] for o in dpz.best(MENU, "large", 2, 1, "Delivery", weekday="thursday")]
        self.assertNotIn("40WS", codes)
        self.assertNotIn("4191", codes)
        self.assertEqual(codes[0], "4201")  # 9730 needs 2 pizzas, so it costs more for 1

    def test_one_large_carryout(self):
        self.assertEqual(dpz.best(MENU, "large", 2, 1, "Carryout", weekday="thursday")[0]["code"], "40WS")

    def test_plan_flags_delivery_minimum(self):
        rows = dpz.plan(MENU, [("large", 1), ("medium", 2)], 2, "Delivery", 18.88, weekday="thursday")
        self.assertEqual(rows[0]["want"], "2 medium")
        self.assertAlmostEqual(rows[0]["under_minimum_by"], 0.90)


if __name__ == "__main__":
    unittest.main()
