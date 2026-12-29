"""A tiny document database on an append-only log. Run this file to check it."""
import fcntl
import json
import os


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
    # ponytail: one process at a time, everything in RAM. A server (step 5) and
    # file positions (step 3) lift those.
    def __init__(self, path):
        self.path, self.docs, good = path, {}, 0
        self.f = open(path, "a+b")
        _sync_dir(path)
        self.f.seek(0)
        for line in self.f:
            if not line.endswith(b"\n"):
                break  # half-written by a crash, never confirmed
            self._apply(line)
            good += len(line)
        self.f.truncate(good)

    def _apply(self, line):
        # Live writes and replay share this, so memory always matches the disk.
        key, doc = json.loads(line)
        if doc is None:
            self.docs.pop(key, None)
        else:
            self.docs[key] = doc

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

    # get and find hand back the stored dicts: after changing one, put() it.
    def get(self, key):
        return self.docs.get(key)

    def find(self, **want):
        return [d for d in self.docs.values()
                if all(d.get(k) == v for k, v in want.items())]

    def compact(self):
        """Rewrite the log with only the live documents."""
        tmp = self.path + ".tmp"
        with open(tmp, "wb") as f:
            for key, doc in self.docs.items():
                f.write(_line(key, doc))
            f.flush()
            _sync(f.fileno())
        os.replace(tmp, self.path)  # all or nothing: the old log or the new one
        self.f.close()
        self.f = open(self.path, "a+b")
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
        assert DB(path).docs == db.docs and len(db.docs) == 2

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
