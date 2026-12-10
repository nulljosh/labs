"""Offline checks for the deal index against real Pizza Hut checkouts from 2026-12-10."""
import json
import unittest
from pathlib import Path

import index

HUT = json.loads((Path(__file__).parent / "pizzahut.json").read_text())


def cheapest(size, count):
    best = min(index.hut_options(HUT, size, count), key=lambda o: o["food"])
    return index.delivered(best["food"], HUT["delivery_fee"], HUT["delivery_minimum"], HUT["tax"])


class HutTotals(unittest.TestCase):
    def test_one_large_matches_real_checkout(self):
        # A real order: 1 large pepperoni and bacon at 40% off plus a dip came to $21.03.
        food = [o for o in index.hut_options(HUT, "large", 1) if "40%" in o["how"]][0]["food"]
        self.assertEqual(index.delivered(food, 4.75, 15.00, 0.05), (21.03, "plus a $1.49 dip to reach the delivery minimum"))

    def test_two_large_matches_real_cart(self):
        food = [o for o in index.hut_options(HUT, "large", 2) if "40%" in o["how"]][0]["food"]
        self.assertEqual(index.delivered(food, 4.75, 15.00, 0.05)[0], 33.95)

    def test_deals_need_enough_toppings_and_whole_boxes(self):
        hows = [o["how"] for o in index.hut_options(HUT, "medium", 3)]
        self.assertIn("Triple Pizza Box", hows)
        self.assertFalse(any("Two Medium" in h for h in hows))  # 2-pizza box can't make 3
        self.assertEqual(cheapest("medium", 3)[0], 39.61)


if __name__ == "__main__":
    unittest.main()
