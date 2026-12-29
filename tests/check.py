#!/usr/bin/env python3
"""Every promise Yoho makes, tried by breaking it. Prints ok."""
import os
import pathlib
import re
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))
import yoho  # noqa: E402
from yoho import DB  # noqa: E402


def raises(kind, do):
    try:
        do()
    except kind:
        return True
    return False


def crash(*_):
    raise OSError("fake crash")


def read(path):
    with open(path, "rb") as f:
        return f.read()


def write(path, data):
    with open(path, "wb") as f:
        f.write(data)


def state(path):
    db = DB(path)
    found = {key: db.get(key) for key in db.index}
    db.close()
    return found


def check_log(folder):
    path = os.path.join(folder, "log")
    db = DB(path)
    db.put("a", {"n": 1})
    assert raises(RuntimeError, lambda: DB(path))  # opened twice
    os.symlink(path, path + ".link")
    assert raises(RuntimeError, lambda: DB(path + ".link"))  # or by another name
    first = read(path)
    db.put_all({"b": {"n": 2}, "c": {"n": 3}, "a": None})
    assert db.get("a") is None and db.get("c") == {"n": 3}
    db.close()
    full = read(path)

    # Pull the plug after every single byte of a batch: all of it or none of it.
    before, after = {"a": {"n": 1}}, {"b": {"n": 2}, "c": {"n": 3}}
    for cut in range(len(first), len(full) + 1):
        write(path, full[:cut])
        assert state(path) == (after if cut == len(full) else before), cut
        assert read(path) == (full if cut == len(full) else first), cut

    # A last line full of rubbish is cut off, newline or not.
    write(path, first + bytes(20) + b"\n")
    assert state(path) == before and read(path) == first

    # Damage before the end was once confirmed: refuse, and touch nothing.
    for bad in (full.replace(b'"n": 1', b'"n": 9'), b'["a", {"n": 1}]\n'):
        write(path, bad)
        assert raises(ValueError, lambda: DB(path)) and read(path) == bad


def check_writes(folder):
    path = os.path.join(folder, "writes")
    listed, real = [], yoho._sync_dir
    yoho._sync_dir = lambda p: listed.append(p) or real(p)
    db = DB(os.path.join(folder, "new"))
    assert not listed
    db.put("a", {})  # a new file's name is on disk before its first write returns
    db.put("b", {})
    assert len(listed) == 1
    db.close()
    yoho._sync_dir = real
    loop = {}
    loop["self"] = loop
    db = DB(path)
    assert raises((ValueError, RecursionError), lambda: db.put("loop", loop))
    for doc in ({"t": "caf\u00e9 \"q\" \\ \t\n\U0001f600"}, {True: 1, None: [1.5, -0.0, 10**30], 3: {}}, {}):
        assert yoho._encode(doc) == yoho.json.dumps(doc)  # searching looks for these very bytes
    for key, doc in [(1, {}), ("x", []), ("x", {"n": float("nan")}), ("x", {"n": {1}})]:
        assert raises((TypeError, ValueError), lambda: db.put(key, doc))
    assert raises(TypeError, lambda: db.put_all({"ok": {}, "bad": 5}))
    assert read(path) == b""
    db.close()

    for error in (OSError, KeyboardInterrupt):  # a write that does not finish
        def fail(*_, error=error):
            raise error
        db = DB(path)
        real, yoho._sync = yoho._sync, fail
        assert raises(error, lambda: db.put(error.__name__, {}))
        yoho._sync = real
        assert db.f.closed and db.get(error.__name__) is None


def check_stale_and_interrupted(folder):
    path = os.path.join(folder, "stale")
    old = DB(pathlib.Path(path))  # a Path works too
    assert raises(RuntimeError, lambda: DB(pathlib.Path(path)))
    old.close()
    new = DB(path)
    new.put("k", {})
    new.close()
    assert raises(ValueError, old.compact) and state(path) == {"k": {}}

    def interrupt(*_):
        raise KeyboardInterrupt

    db = DB(path)
    db._apply = interrupt  # Ctrl-C while the index is being updated
    assert raises(KeyboardInterrupt, lambda: db.put("late", {}))
    assert db.f.closed
    assert state(path) == {"k": {}, "late": {}}  # it was on disk, so it is there


def check_compaction(folder):
    path = os.path.join(folder, "compact")
    here = os.getcwd()
    os.chdir(folder)
    db = DB("compact")
    os.chdir(here)  # the log stays where it was opened
    os.chmod(path, 0o600)
    for n in range(20):  # old versions pile up in the log
        db.put("1", {"n": n})
    db.put_all({"2": {"n": 2}, "3": {"n": 3}})
    db.put("2", None)
    size = os.path.getsize(path)

    real, os.replace = os.replace, crash  # a crash before the swap
    assert raises(OSError, db.compact)
    os.replace = real
    assert os.path.getsize(path) == size and db.get("1") == {"n": 19}

    db.compact()
    assert os.path.getsize(path) < size and os.stat(path).st_mode & 0o777 == 0o600
    db.put("4", {"n": 4})  # still writable after the swap
    live = {key: db.get(key) for key in db.index}
    db.close()
    assert live == {"1": {"n": 19}, "3": {"n": 3}, "4": {"n": 4}} == state(path)


def check_threads(folder):
    path = os.path.join(folder, "threads")
    db = DB(path)
    real, yoho._sync = yoho._sync, lambda fd: None  # more collisions, less waiting

    def work(t):
        for n in range(200):
            db.put(f"{t}-{n}", {"n": n})
            assert db.get(f"{t}-{n}") == {"n": n}
            if n % 50 == 0:
                db.compact()

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(work, range(4)))  # list() raises what a thread raised
    yoho._sync = real
    db.close()
    assert len(state(path)) == 800


def check_group_commit(folder):
    path = os.path.join(folder, "group")
    db = DB(path)
    db.put("old", {"n": 1})
    gate, busy, real = threading.Event(), threading.Event(), yoho._sync

    def stuck(fd):
        busy.set()
        assert gate.wait(10)
        real(fd)

    yoho._sync = stuck
    writer = threading.Thread(target=db.put, args=("new", {}))
    writer.start()
    assert busy.wait(10)
    assert db.get("new") is None  # not readable until it is on disk
    assert db.get("old") == {"n": 1}  # and readers do not wait for the drive
    gate.set()
    writer.join()
    assert db.get("new") == {}

    syncs = []

    def slow(fd):
        syncs.append(1)
        time.sleep(0.05)

    yoho._sync = slow
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda n: db.put(str(n), {"n": n}), range(64)))
    yoho._sync = real
    assert len(syncs) < 32, len(syncs)  # writers that arrive together share a wait
    db.close()
    assert len(state(path)) == 66


def check_queries(folder):
    docs = {
        "ada": {"name": "Ada", "city": {"name": "London"}},
        "lin": {"name": "Lin"},
        "p1": {"title": "Shale", "by": "ada", "stars": 3, "tags": ["rock", "bc"]},
        "p2": {"title": "Yoho", "by": "ada", "stars": 5, "tags": ["bc"]},
        "p3": {"title": "Fog", "by": "lin", "editors": ["ada", "lin"]},
    }
    # Every answer must be the same with and without indexes.
    for indexes in ((), ("by", "editors", "name", "tags")):
        path = os.path.join(folder, f"query{len(indexes)}")
        db = DB(path, indexes=indexes)
        db.put_all(docs)

        def ask(query, **args):
            found = db.query(query, **args)
            return found if isinstance(found, int) else [d["_key"] for d in found]

        assert ask("where by = 'ada' | sort stars") == ["p1", "p2"]
        assert ask("where name = $who | <- by | sort stars desc", who="Ada") == ["p2", "p1"]
        assert ask('where _key = "p3" | -> by') == ["lin"]
        assert ask('where _key = "p3" | -> editors | sort name') == ["ada", "lin"]
        assert ask('where _key = "ada" | <- editors') == ["p3"]
        assert ask('where stars > 2 and tags has "rock" or title = "Fog" | sort title') == ["p3", "p1"]
        assert ask("where stars > 2 | where stars < 4") == ["p1"]  # both filters apply
        assert ask('where title in ["Fog", "Yoho"] | sort title') == ["p3", "p2"]
        assert ask('where city.name = "London"') == ["ada"]
        assert ask("where stars != 3 | count") == 4  # a missing field is null
        assert ask('where stars < "many" | count') == 0  # a mismatch is false, not an error
        assert ask("sort stars desc | limit $n", n=2) == ["p2", "p1"]
        assert db.query('where by = "ada" | sort title | select title, stars') == [
            {"title": "Shale", "stars": 3}, {"title": "Yoho", "stars": 5}]
        assert ask("where name = $who", who='Ada" or name != "') == []  # only ever a value
        assert db.find(tags="bc") == [] and len(db.find(by="ada")) == 2

        for bad in ["", "where", "where a", "where a ~ 1", "where a =", "limit -1", "delete",
                    "count | limit 1", "sort a |", "where a = $gone", "where a = [1 2]",
                    'where a = "x" sort a']:
            assert raises(ValueError, lambda: db.query(bad)), bad

        reads, real = [], yoho.json.loads  # which documents get unpacked

        def spy(data):
            if isinstance(data, bytes):
                reads.append(real(data)[0])
            return real(data)

        yoho.json.loads = spy
        db.query("limit 1")
        assert len(reads) == 1  # stops as soon as it has enough
        reads.clear()
        db.query('where _key = "p2"')
        assert reads == ["p2"]
        if indexes:
            reads.clear()
            assert db.find(by="lin") and reads == ["p3"]  # only the match was read
        yoho.json.loads = real

        db.put("p3", {"title": "Fog", "by": "ada"})  # moves from one value to another
        db.put("p1", None)
        for reopen in (False, True):  # live, then replayed
            if reopen:
                db.close()
                db = DB(path, indexes=indexes)
            assert ask('where _key = "ada" | <- by | sort title') == ["p3", "p2"]
            assert ask('where _key = "lin" | <- by') == []
            assert ask('where _key = "ada" | <- editors') == []
        db.close()

    db = DB(os.path.join(folder, "text"))
    for n, text in enumerate(['say "hi"', "caf\u00e9", "a\\b", "tab\there", "\U0001f600"]):
        db.put(str(n), {"t": text})
        assert db.find(t=text) == [{"t": text}], text
        assert db.query("where t = $t | count", t=text) == 1, text
    db.close()

    db = DB(os.path.join(folder, "one"), indexes="by")
    assert list(db.by) == ["by"]
    db.close()


def check_saved_index(folder):
    # A saved index must give the same answers as reading the log, or be ignored.
    path = os.path.join(folder, "saved")
    docs = {str(n): {"n": n} for n in range(50)}
    docs["caf\u00e9"] = {"n": -1}
    db = DB(path)
    db.put_all(docs)
    db.put("7", None)
    db.close()
    db = DB(path)
    assert db.saved and db.get("3") == {"n": 3} and db.get("caf\u00e9") == {"n": -1}
    assert db.get("7") is None and db.get("zzz") is None and db.saved  # still nothing built
    assert len(db.index) == 50 and not db.saved
    db.close()
    with open(path + ".idx", "rb") as f:
        old = f.read()
    db = DB(path)
    db.put("3", {"n": 333})  # a write straight after opening from the saved index
    assert db.get("3") == {"n": 333} and db.get("4") == {"n": 4}
    db.close()
    for wrong in (old, b"rubbish", old[:30]):  # out of date, garbage, cut short
        with open(path + ".idx", "wb") as f:
            f.write(wrong)
        db = DB(path)
        assert not db.saved and db.get("3") == {"n": 333}
        db.close()
    db = DB(path)
    db.compact()  # straight after opening from the saved index
    assert db.get("3") == {"n": 333} and len(db.index) == 50
    db.close()

    # A rotten saved index never changes an answer: break each of its bytes in turn.
    want = {key: {"n": n} for key, n in [("0", 0), ("3", 333), ("49", 49), ("caf\u00e9", -1), ("7", None)]}
    want["7"] = want["zzz"] = None
    good = read(path + ".idx")
    for at in (*range(48), *range(48, len(good), 5)):  # all of the header, then a sample
        write(path + ".idx", good[:at] + bytes([good[at] ^ 0x55]) + good[at + 1:])
        db = DB(path)
        assert {key: db.get(key) for key in want} == want, at
        db.close()

    # A log changed behind our back is read again from the top, so the open stops.
    write(path + ".idx", good)
    state(path)  # an index made for the log as it is now
    full, stamp = read(path), os.stat(path).st_mtime_ns
    spot = full.index(b'"n": 49')
    bad = full[:spot] + b'"n": 94' + full[spot + 7:]  # same length, two bytes changed
    write(path, bad)
    os.utime(path, ns=(stamp + 10**9, stamp + 10**9))
    assert raises(ValueError, lambda: DB(path)) and read(path) == bad

    # A disk that rots changes no time stamp. The damage is found before it is handed out,
    # and before anything is written after it. In the last line too: it was once finished.
    for key, old, new in (("49", b'"n": 49', b'"n": 94'), ("caf\u00e9", b'"n": -1', b'"n": -9')):
        write(path, full)
        os.remove(path + ".idx")
        state(path)
        stamp = os.stat(path).st_mtime_ns
        spot = full.rindex(old)
        bad = full[:spot] + new + full[spot + len(old):]
        write(path, bad)
        os.utime(path, ns=(stamp, stamp))
        db = DB(path)
        assert db.saved and db.get("3") == {"n": 333}  # this record still checks out
        for harm in (lambda: db.get(key), lambda: db.put("new", {}), lambda: db.query("count"),
                     db.compact, lambda: db.get(key)):
            assert raises(ValueError, harm) and read(path) == bad, key
        db.close()
    os.remove(path)
    os.remove(path + ".idx")


def check_counting(folder):
    # Counting from the bytes must agree with unpacking every document.
    path = os.path.join(folder, "count")
    docs = {
        "flat": {"kind": "ios"},
        "other": {"kind": "web"},
        "nested": {"kind": "web", "old": {"kind": "ios"}},
        "inside": {"old": {"kind": "ios"}},
        "listed": {"kind": ["ios"]},
        "quoted": {"note": '"kind": "ios"'},
        "brace{": {"kind": "ios"},
        "twice": {True: "x", "true": "y"},
        "lookalike": {'x"kind': "ios"},  # its escaped name ends in the very bytes we look for
        "accent": {"kind": "ios", "name": "caf\u00e9"},
    }
    for indexes in ((), ("kind",)):
        db = DB(path, indexes=indexes)
        ask = lambda field, text: db.query(f"where {field} = $t | count", t=text)
        assert ask("kind", "ios") == 0 or indexes  # an empty log, then the same one again
        db.put_all(docs)
        for field, text in (("kind", "ios"), ("kind", "web"), ("true", "x"), ("true", "y"), ("kind", "no")):
            slow = sum(db.get(key).get(field) == text for key in db.index)
            assert ask(field, text) == slow == len(db.find(**{field: text})), (field, text)
        db.put("flat", {"kind": "web"})  # the log grows past what was mapped, and old lines stop counting
        db.put("late", {"kind": "ios"})
        assert ask("kind", "ios") == 3 and db.get("late") == {"kind": "ios"}
        db.put("later", {"kind": "web", "old": {"kind": "ios"}})  # an odd one, added after counting
        db.put("e\u0301", {"kind": "ios"})  # its key is written with an escape
        db.put("late", None)
        assert ask("kind", "ios") == 3 == len(db.find(kind="ios"))
        db.put("late", {"kind": "ios"})
        db.put("e\u0301", None)
        assert ask("kind", "ios") == 3
        db.compact()
        assert ask("kind", "ios") == 3 and db.get("flat") == {"kind": "web"}
        db.close()
        assert raises(ValueError, lambda: db.get("late"))  # closed means closed
        os.remove(path)
    db = DB(path)  # nothing odd at all, so no document is ever unpacked
    db.put_all({str(n): {"kind": "ios" if n % 3 else "web"} for n in range(30)})
    db.put("1", {"kind": "web"})
    db.put("2", None)
    slow = sum(db.get(key)["kind"] == "ios" for key in db.index)
    assert db.query('where kind = "ios" | count') == slow == 18
    db.put("4", {"kind": "web"})  # a write after a count: what was kept must be thrown out
    assert db.query('where kind = "ios" | count') == 17
    db.compact()
    assert db.query('where kind = "ios" | count') == 17
    db.close()
    os.remove(path)


def check_docs(folder):
    # Links point somewhere, and the example in the README runs.
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", ".venv", ".wrangler", "node_modules")]
        for name in files:
            if name.endswith(".md"):
                text = read(os.path.join(base, name)).decode()
                for link in re.findall(r"\]\(([^)#]+)", text) + re.findall(r'src="([^"]+)"', text):
                    if "://" not in link and not link.startswith("mailto:"):
                        assert os.path.exists(os.path.join(base, link)), f"{name}: {link}"
    readme = read(os.path.join(ROOT, "README.md")).decode()
    here = os.getcwd()
    os.chdir(folder)
    try:
        exec(re.search(r"```python\n(.*?)```", readme, re.S)[1], {})
    finally:
        os.chdir(here)


if __name__ == "__main__":
    for check in (check_log, check_writes, check_compaction, check_stale_and_interrupted,
                  check_threads, check_group_commit,
                  check_queries, check_counting,
                  check_saved_index, check_docs):
        with tempfile.TemporaryDirectory() as folder:
            check(folder)
    print("ok")
