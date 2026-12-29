"""Shale: a tiny document database on an append-only log. Run this file to check it."""
import json
import os

try:
    import fcntl
except ImportError:  # the browser demo has none
    fcntl = None


def _sync(fd):
    # On a Mac, fsync stops at the drive's own cache. F_FULLFSYNC goes all the way.
    if hasattr(fcntl, "F_FULLFSYNC"):
        fcntl.fcntl(fd, fcntl.F_FULLFSYNC)
    else:
        os.fsync(fd)


def _sync_dir(path):
    # A new or renamed file is only safe once its folder is on disk too.
    fd = os.open(os.path.dirname(os.path.abspath(path)), os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def _line(key, doc):
    return json.dumps([key, doc]).encode() + b"\n"


class DB:
    # ponytail: one process at a time, a server (step 5) lifts that. RAM holds only
    # where each document sits in the file, so find() reads them all (step 4).
    def __init__(self, path):
        self.path, self.index, self.end = path, {}, 0
        self.f = open(path, "a+b")
        _sync_dir(path)
        self.f.seek(0)
        for line in self.f:
            if not line.endswith(b"\n"):
                break  # half-written by a crash, never confirmed
            self._apply(line)
        self.f.truncate(self.end)

    def _apply(self, line):
        # Live writes and replay share this, so the index always matches the disk.
        key, doc = json.loads(line)
        if doc is None:
            self.index.pop(key, None)
        else:
            self.index[key] = (self.end, len(line))
        self.end += len(line)

    def _read(self, key):
        at, size = self.index[key]
        return os.pread(self.f.fileno(), size, at)

    def put(self, key, doc):
        """Save a document. doc=None deletes it."""
        if not isinstance(key, str) or not isinstance(doc, (dict, type(None))):
            raise TypeError("key must be a str, doc a dict or None")
        line = _line(key, doc)
        try:
            self.f.write(line)
            self.f.flush()
            _sync(self.f.fileno())
        except OSError:
            self.f.close()  # the end of the log is unknown now, reopen to repair
            raise
        self._apply(line)

    def get(self, key):
        return json.loads(self._read(key))[1] if key in self.index else None

    def find(self, **want):
        docs = (self.get(key) for key in self.index)
        return [d for d in docs if all(d.get(k) == v for k, v in want.items())]

    def compact(self):
        """Rewrite the log with only the live documents."""
        tmp, index, end = self.path + ".tmp", {}, 0
        with open(tmp, "wb") as f:
            for key in self.index:
                line = self._read(key)
                f.write(line)
                index[key] = (end, len(line))
                end += len(line)
            f.flush()
            _sync(f.fileno())
        os.replace(tmp, self.path)  # all or nothing: the old log or the new one
        self.f.close()
        self.f = open(self.path, "a+b")
        self.index, self.end = index, end
        _sync_dir(self.path)


def _check():
    import tempfile
    global _sync

    def crash(*_):
        raise OSError("fake crash")

    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "check.log")
        db = DB(path)
        db.put("1", {"app": "nimble", "kind": "web"})
        db.put("2", {"app": "pan", "kind": "ios"})
        db.put("2", None)
        with open(path, "ab") as f:
            f.write(b'["3", {"ap')  # a crash in the middle of a write

        db = DB(path)
        assert db.get("1")["app"] == "nimble" and db.get("2") is None
        assert db.find(kind="web") == [db.get("1")] and db.find(kind="ios") == []

        for n in range(20):  # old versions pile up in the log
            db.put("1", {"app": "nimble", "n": n})
        size = os.path.getsize(path)

        real, os.replace = os.replace, crash  # a crash before the swap
        try:
            db.compact()
        except OSError:
            pass
        os.replace = real
        assert os.path.getsize(path) == size and DB(path).get("1")["n"] == 19

        db.compact()
        assert os.path.getsize(path) < size
        db.put("3", {"kind": "ios"})  # still writable after the swap
        again = DB(path)
        assert len(db.index) == 2 and again.index == db.index
        assert [again.get(k) for k in db.index] == [{"app": "nimble", "n": 19}, {"kind": "ios"}]

        real, _sync = _sync, crash  # a write that fails
        try:
            db.put("4", {})
        except OSError:
            pass
        _sync = real
        assert db.f.closed and db.get("4") is None
    print("ok")


if __name__ == "__main__":
    _check()
