#!/usr/bin/env python3
"""Yoho against SQLite and MongoDB, each told to wait for the drive on every commit.

MongoDB joins in when pymongo is installed and MONGO_URL points at a server.
Every number is the middle one of five rounds.
"""
import json
import os
import random
import sqlite3
import statistics
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
from yoho import DB  # noqa: E402

ONE_BY_ONE, BULK, BATCH, READS, WRITERS, ROUNDS = 400, 20_000, 1000, 20_000, 8, 5


def doc(n):
    return {"name": f"app{n}", "kind": "web" if n % 4 else "ios", "stars": n % 100}


class Yoho:
    def __init__(self, folder):
        self.path = os.path.join(folder, "yoho.log")
        self.db = DB(self.path)

    def put(self, key, value):
        self.db.put(key, value)

    def put_many(self, docs):
        self.db.put_all(docs)

    def get(self, key):
        return self.db.get(key)

    def count_ios(self):
        return self.db.query('where kind = "ios" | count')

    def reopen(self):
        self.db.close()
        self.db = None  # freeing the old one is not part of opening
        start = time.perf_counter()
        self.db = DB(self.path)
        self.db.get("1")
        return time.perf_counter() - start


class SQLite:
    def __init__(self, folder):
        self.path = os.path.join(folder, "lite.db")
        self.turn = threading.Lock()
        self.con = self.connect()
        self.con.execute("CREATE TABLE d (key TEXT PRIMARY KEY, doc TEXT)")

    def connect(self):
        con = sqlite3.connect(self.path, isolation_level=None, timeout=120, check_same_thread=False)
        # fullfsync is off by default, and without it a Mac can lose a confirmed write
        for pragma in ("journal_mode=WAL", "synchronous=FULL", "fullfsync=ON", "checkpoint_fullfsync=ON"):
            con.execute("PRAGMA " + pragma)
        return con

    def put(self, key, value):
        # SQLite takes one writer at a time, so threads share a connection and queue here.
        # That is about twice as quick as a connection each, which spends its time retrying.
        with self.turn:
            self.con.execute("INSERT OR REPLACE INTO d VALUES (?, ?)", (key, json.dumps(value)))

    def put_many(self, docs):
        self.con.execute("BEGIN")
        self.con.executemany("INSERT OR REPLACE INTO d VALUES (?, ?)",
                             [(k, json.dumps(v)) for k, v in docs.items()])
        self.con.execute("COMMIT")

    def get(self, key):
        return json.loads(self.con.execute("SELECT doc FROM d WHERE key = ?", (key,)).fetchone()[0])

    def count_ios(self):
        return self.con.execute(
            "SELECT count(*) FROM d WHERE json_extract(doc, '$.kind') = 'ios'").fetchone()[0]

    def reopen(self):
        self.con.close()
        self.con = None
        start = time.perf_counter()
        self.con = self.connect()
        self.get("1")
        return time.perf_counter() - start


class Mongo:
    def __init__(self, folder):
        import pymongo
        self.open = lambda: pymongo.MongoClient(os.environ["MONGO_URL"])
        self.client = self.open()
        self.client.drop_database("yoho_bench")
        self.pick()

    def pick(self):
        from pymongo import WriteConcern
        self.d = self.client.yoho_bench.get_collection("d", write_concern=WriteConcern(w=1, j=True))

    def put(self, key, value):
        self.d.replace_one({"_id": key}, value, upsert=True)

    def put_many(self, docs):
        self.d.insert_many([{"_id": k, **v} for k, v in docs.items()])

    def get(self, key):
        return self.d.find_one({"_id": key})

    def count_ios(self):
        return self.d.count_documents({"kind": "ios"})

    def reopen(self):  # only the connection: the server itself stays up
        self.client.close()
        self.client = self.d = None
        start = time.perf_counter()
        self.client = self.open()
        self.pick()
        self.get("1")
        return time.perf_counter() - start


def rate(n, do):
    start = time.perf_counter()
    do()
    return n / (time.perf_counter() - start)


def run(engine, folder):
    """One round: a number per row."""
    e = engine(folder)
    random.seed(1)
    wanted = [str(random.randrange(BULK)) for _ in range(READS)]
    out = {}

    def bulk():
        for at in range(0, BULK, BATCH):
            e.put_many({str(n): doc(n) for n in range(at, at + BATCH)})

    def crowd(writer):
        for n in range(ONE_BY_ONE // WRITERS * 2):
            e.put(f"crowd{writer}-{n}", doc(writer * 100 + n))

    def together():
        with ThreadPoolExecutor(WRITERS) as pool:
            list(pool.map(crowd, range(WRITERS)))

    out["Load, 1,000 per commit"] = rate(BULK, bulk)
    out["Write, one per commit"] = rate(ONE_BY_ONE, lambda: [e.put(f"one{n}", doc(n)) for n in range(ONE_BY_ONE)])
    out["Write, 8 threads at once"] = rate(ONE_BY_ONE * 2, together)
    out["Read by key"] = rate(READS, lambda: [e.get(k) for k in wanted])
    total = BULK + ONE_BY_ONE * 3
    assert e.count_ios() == total // 4, (engine.__name__, e.count_ios(), total)
    out["Scan for a match"] = rate(total * 5, lambda: [e.count_ios() for _ in range(5)])  # one is too short to time
    out["Open, ms"] = e.reopen() * 1000
    return out


def main():
    engines = [Yoho, SQLite] + ([Mongo] if os.environ.get("MONGO_URL") else [])
    rounds = {e: [] for e in engines}
    for _ in range(ROUNDS):
        for e in engines:  # taking turns, so a busy moment hits everyone
            with tempfile.TemporaryDirectory() as folder:
                rounds[e].append(run(e, folder))
    print(f"Python {sys.version.split()[0]}, SQLite {sqlite3.sqlite_version}, {BULK:,} documents\n")
    print("| Per second | " + " | ".join(e.__name__ for e in engines) + " |")
    print("|---" * (len(engines) + 1) + "|")
    for row in rounds[Yoho][0]:
        middle = [statistics.median(r[row] for r in rounds[e]) for e in engines]
        print(f"| {row} | " + " | ".join(f"{m:,.0f}" if m >= 10 else f"{m:.1f}" for m in middle) + " |")


if __name__ == "__main__":
    main()
