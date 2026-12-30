import tempfile
import time
from pathlib import Path

import fare

assert fare.money("12.40") == "$12.40"
assert fare.money("-1.25") == "-$1.25"
assert fare.line("12.40", time.time()) == "$12.40"
assert fare.line("4.99", time.time()) == "$4.99 low"
assert "as of" in fare.line("12.40", time.time() - 3600)
assert fare.line(None, None) == "no balance yet"

fare.CACHE = Path(tempfile.mkdtemp()) / "fare.json"
assert fare.cached() is None
fare.save("12.40")
assert fare.cached()[0] == "12.40"
fare.CACHE.write_text('{"balance": "<b>", "at": 1}')
assert fare.cached() is None
print("fare.py ok")
