"""Yoho: a small document database on an append-only log, with its own query language.

    db = DB("apps.log")
    db.put("pan", {"kind": "ios"})
    db.query("where kind = $kind | sort _key | limit 5", kind="ios")
"""
import itertools
import json
import mmap
import operator
import os
import re
import shutil
import struct
import threading
import time
import zlib
from json.decoder import scanstring

try:
    import fcntl
except ImportError:  # the browser demo has none
    fcntl = None


# --- The log -----------------------------------------------------------------

def _sync(fd):
    # On a Mac, fsync stops at the drive's own cache. F_FULLFSYNC goes all the way.
    if hasattr(fcntl, "F_FULLFSYNC"):
        fcntl.fcntl(fd, fcntl.F_FULLFSYNC)
    else:  # fdatasync skips the timestamps, nothing needed to read the data back
        getattr(os, "fdatasync", os.fsync)(fd)


def _sync_dir(path):
    # A new or renamed file is only safe once its folder is on disk too.
    fd = os.open(os.path.dirname(os.path.abspath(path)), os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


_json = json.JSONEncoder(allow_nan=False)
_encode = _json.encode
_c_maker = json.encoder.c_make_encoder
if _c_maker:  # the same bytes, from one C encoder instead of a new one for each document
    _c = _c_maker(None, _json.default, json.encoder.encode_basestring_ascii, None, ": ", ", ", False, False, False)
    _encode = lambda value: "".join(_c(value, 0))


def _line(records):
    # One write is one line: a checksum, then its [key, doc] records, a tab apart.
    # JSON never holds a raw tab or newline, so splitting on them is safe.
    body = b"\t".join(records)
    return b"%08x\t%s\n" % (zlib.crc32(body), body)


def _whole(line):
    return line.endswith(b"\n") and line[:9] == b"%08x\t" % zlib.crc32(line[9:-1])


# A record with an escape or a second brace can hold a field's bytes without holding the
# field. Each match runs to the end of its record.
_ODD = re.compile(rb"\\[^\t\n]*"), re.compile(rb"\{[^\t\n{]*\{[^\t\n]*")


# --- Values ------------------------------------------------------------------

def _scalar(value):
    return value is None or isinstance(value, (str, int, float))


def _terms(value):
    # The plain values a field stands for: itself, or each item of a list.
    return dict.fromkeys(v for v in (value if isinstance(value, list) else [value]) if _scalar(v))


def _label(field):
    return json.dumps(field).encode() + b": "


def _needles(equal):
    # A document whose field is this text holds these very bytes, because we wrote it.
    # A key and a dotted path are not written that way, so for those look for the text alone.
    return [(b"" if field == "_key" or "." in field else _label(field)) + json.dumps(value).encode()
            for field, value in equal if isinstance(value, str)]


def _dig(doc, path):
    """The value at "a.b.c", or None."""
    if path in doc:
        return doc[path]
    for part in path.split("."):
        if not isinstance(doc, dict):
            return None
        doc = doc.get(part)
    return doc


# --- The query language: see docs/QUERY.md ------------------------------------

_OPS = {
    "=": operator.eq, "!=": operator.ne,
    "<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge,
    "in": lambda value, many: value in many,
    "has": operator.contains,
}

_TOKEN = re.compile(r"""\s*(?:
    (?P<text>"(?:\\.|[^"\\])*"|'[^']*')
  | (?P<number>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)
  | (?P<sign>->|<-|!=|<=|>=|[=<>|,\[\]])
  | (?P<name>\$\w+)
  | (?P<word>[^\W\d][\w.]*)
)""", re.X)


def _parse(query, args):
    """Turn a query into a list of (word, argument) stages."""
    tokens, at, query = [], 0, query.rstrip()
    while at < len(query):
        found = _TOKEN.match(query, at)
        if not found:
            raise ValueError(f"can't read {query[at:].strip()!r}")
        tokens.append((found.lastgroup, found[found.lastgroup]))
        at = found.end()
    tokens.reverse()  # so pop() takes the next one

    def take(kind=None):
        if not tokens:
            raise ValueError("the query stops too soon")
        found, token = tokens.pop()
        if kind and found != kind:
            raise ValueError(f"expected a {kind}, got {token!r}")
        return token

    def then(expected):  # takes `expected` if it is next
        return bool(tokens) and tokens[-1][1] == expected and bool(tokens.pop())

    def value():
        if then("["):
            items = []
            while not then("]"):
                if items and not then(","):
                    raise ValueError("a list looks like [1, 2]")
                items.append(value())
            return items
        kind = tokens[-1][0] if tokens else None
        token = take()
        if kind == "text":
            return json.loads(token) if token[0] == '"' else token[1:-1]
        if kind == "number" or token in ("true", "false", "null"):
            return json.loads(token)
        if kind == "name":
            if token[1:] not in args:
                raise ValueError(f"no value given for {token}")
            return args[token[1:]]  # handed over as a value, never read as query text
        raise ValueError(f"expected a value, got {token!r}")

    def test():
        path, op = take("word"), take()
        if op not in _OPS:
            raise ValueError(f"expected one of {' '.join(_OPS)}, got {op!r}")
        return path, op, value()

    stages = []
    while True:
        word, arg = take(), None
        if word == "where":
            arg = [[test()]]  # an "or" of "and"s
            while tokens and tokens[-1][1] in ("and", "or"):
                if take() == "or":
                    arg.append([])
                arg[-1].append(test())
        elif word in ("->", "<-"):
            arg = take("word")
        elif word == "sort":
            arg = take("word"), then("desc")
        elif word == "limit":
            arg = value()
            if type(arg) is not int or arg < 0:
                raise ValueError("limit takes a whole number")
        elif word == "select":
            arg = [take("word")]
            while then(","):
                arg.append(take("word"))
        elif word != "count":
            raise ValueError(f"unknown word {word!r}: use where, ->, <-, sort, limit, select or count")
        stages.append((word, arg))
        if not tokens:
            return stages
        if word in ("select", "count"):
            raise ValueError(f"{word} ends a query")
        if not then("|"):
            raise ValueError(f"expected |, got {tokens[-1][1]!r}")


def _plain_count(stages):
    # The field and text of `where field = "text" | count`, when that is the whole query.
    if [word for word, _ in stages] == ["where", "count"]:
        groups = stages[0][1]
        if len(groups) == 1 and len(groups[0]) == 1:
            field, op, value = groups[0][0]
            if op == "=" and isinstance(value, str) and field != "_key" and "." not in field:
                return field, value


def _test(doc, path, op, want):
    try:
        return _OPS[op](_dig(doc, path), want)
    except TypeError:  # 3 < "a" is not a match, and never an error
        return False


def _where(docs, groups):
    return (d for d in docs if any(all(_test(d, *test) for test in group) for group in groups))


def _order(value):
    # One order for mixed types: numbers, then text, then the rest.
    if isinstance(value, (int, float)):
        return 0, value
    if isinstance(value, str):
        return 1, value
    return 2, json.dumps(value, sort_keys=True)


def _sort(docs, path, reverse):
    docs = list(docs)
    have = [d for d in docs if _dig(d, path) is not None]
    have.sort(key=lambda d: _order(_dig(d, path)), reverse=reverse)
    return have + [d for d in docs if _dig(d, path) is None]  # missing goes last, both ways


def _select(docs, paths):
    return ({path: _dig(d, path) for path in paths} for d in docs)


# --- The saved index ---------------------------------------------------------

# close() leaves the index beside the log as a hash table, so the next open reads neither:
# a key is looked up in the table where it lies, and its record is checked as it is read.
# The log stays the only truth: if anything disagrees, it is read again from the top.
_HEAD = struct.Struct("<4sQIQQII")  # mark, log length, checksum, time, file number, slots, keys
_SUM = struct.Struct("<I")  # a checksum, or a slot: where an entry is, 0 for none
_ENTRY = struct.Struct("<QIII")  # record start, record length, record checksum, key length
_TABLE = _HEAD.size + _SUM.size  # the header has its own checksum, then come the slots


class _Saved:
    def __init__(self, data):
        mark, self.end, self.check, when, number, self.slots, self.keys = _HEAD.unpack_from(data)
        if mark != b"yoh2" or _SUM.unpack_from(data, _HEAD.size)[0] != zlib.crc32(data[:_HEAD.size]):
            raise ValueError("not a saved index")
        self.data, self.stamp = data, (self.end, when, number)

    def find(self, key):  # (record start, length, checksum), or None
        name = key.encode("utf-8", "surrogatepass")
        slot = zlib.crc32(name) & self.slots - 1
        for _ in range(self.slots):  # a rotten table must not go round for ever
            at, = _SUM.unpack_from(self.data, _TABLE + _SUM.size * slot)
            if not at:
                break
            start, size, check, length = _ENTRY.unpack_from(self.data, at)
            at += _ENTRY.size
            if self.data[at:at + length] == name:
                return start, size, check
            slot = slot + 1 & self.slots - 1

    def sound(self):  # the whole table is as close() wrote it
        return _SUM.unpack_from(self.data, len(self.data) - 4)[0] == zlib.crc32(self.data[:-4])

    def load(self):  # as a dict, in the order the records sit in the log
        index, at = {}, _TABLE + _SUM.size * self.slots
        for _ in range(self.keys):
            start, size, _, length = _ENTRY.unpack_from(self.data, at)
            at += _ENTRY.size + length
            index[self.data[at - length:at].decode("utf-8", "surrogatepass")] = (start, size)
        return index

    @staticmethod
    def pack(index, log, stat):
        spots = sorted(index.items(), key=operator.itemgetter(1))
        slots = 1 << (2 * len(spots)).bit_length()  # a power of two, under half full
        table, entries, at = [0] * slots, [], _TABLE + _SUM.size * slots
        for key, (start, size) in spots:
            name = key.encode("utf-8", "surrogatepass")
            slot = zlib.crc32(name) & slots - 1
            while table[slot]:
                slot = slot + 1 & slots - 1
            table[slot] = at
            entries.append(_ENTRY.pack(start, size, zlib.crc32(log[start:start + size]), len(name)) + name)
            at += len(entries[-1])
        head = _HEAD.pack(b"yoh2", len(log), zlib.crc32(log), stat.st_mtime_ns, stat.st_ino, slots, len(spots))
        data = b"".join([head, _SUM.pack(zlib.crc32(head)), struct.pack(f"<{slots}I", *table), *entries])
        return data + _SUM.pack(zlib.crc32(data))


# --- The database ------------------------------------------------------------

class DB:
    # ponytail: keys and indexes live in RAM, so they have to fit there. A B-tree lifts that.
    def __init__(self, path, indexes=()):
        if isinstance(indexes, str):  # ("kind") is a string to Python, not a tuple
            indexes = (indexes,)
        # the real file, so a symlink or a change of folder cannot lead elsewhere
        self.path, self.index, self.end = os.path.realpath(path), {}, 0
        self.saved = None  # a saved index not yet turned into a dict
        self.map = None  # the log as one block of memory, made when first read
        self.odd, self.vetted = {}, 0  # where odd records start and end, and how far we looked
        self.rows = None  # every record's start and end, kept from one count to the next write
        # field -> value -> keys, plus each key's entries so they can be taken out again
        self.by, self.terms = {field: {} for field in indexes}, {}
        self.guard = threading.RLock()  # the index: held briefly, never while the drive works
        self.turn = threading.RLock()  # one thread at a time talks to the drive
        # group commit: writes waiting, whether someone is leading, how many are writing
        # just now, and how long the last trip to the drive took
        lock = threading.Lock()
        self.news = threading.Condition(lock)  # writers waiting to hear theirs is down
        self.arrived = threading.Condition(lock)  # the leader waiting for them to join
        self.queue, self.leading, self.crowd, self.trip = [], False, 0, 0.005
        self.unlisted = True  # the folder may not have the log's name on disk yet
        # A second process could cut off a line we are still writing, so lock it out.
        # The lock has its own file because compact() replaces the log.
        self.lock = open(self.path + ".lock", "ab")
        if fcntl:
            try:
                fcntl.flock(self.lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                self.lock.close()
                raise RuntimeError(f"{self.path} is already open")
        self.f = open(self.path, "a+b", buffering=0)
        try:
            if indexes or not self._recall():
                self._replay()
        except BaseException:
            self.close(save=False)
            raise

    def __getattr__(self, name):
        # self.index is key -> (record start, record length). After an open from a saved
        # index it does not exist until the first write or search. Then the table and the
        # whole log are checked, and it is built.
        if name != "index" or not self.__dict__.get("saved"):
            raise AttributeError(name)
        if self.saved.sound() and zlib.crc32(self._view()) == self.saved.check:
            self.index, self.saved = self.saved.load(), None
        else:
            self._reread()
        return self.index

    def _recall(self):
        # Believe a saved index only if it was made for this very log: the same file,
        # length and time of last change. Nothing else is read here.
        try:
            with open(self.path + ".idx", "rb") as f:
                saved = _Saved(mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ))
        except (OSError, ValueError, struct.error):  # none, empty, cut short or not ours
            return False
        stat = os.fstat(self.f.fileno())
        if saved.stamp != (stat.st_size, stat.st_mtime_ns, stat.st_ino):
            return False
        self.saved, self.end = saved, saved.end
        del self.index
        return True

    def _reread(self):
        # Something disagrees with the saved index: read the log itself, checking every line.
        end = self.end
        self._unmap()  # an unfinished last line may be cut off
        self.index, self.end = {}, 0
        try:
            self._replay(end)
        except BaseException:
            del self.index  # still unread, so the next call tries, and fails, again
            self.end = end
            raise
        self.saved = None

    def _remember(self):
        # Losing this file only makes the next open slower, so it is not synced.
        if self.saved or not self.end:
            return
        try:
            data = _Saved.pack(self.index, self._view()[:self.end], os.fstat(self.f.fileno()))
            with open(self.path + ".idx.tmp", "wb") as f:
                shutil.copymode(self.path, self.path + ".idx.tmp")
                f.write(data)
            os.replace(self.path + ".idx.tmp", self.path + ".idx")
        except (OSError, struct.error):  # no room, or a log too big for the table
            pass

    def close(self, save=True):
        with self.turn, self.guard:
            # never after a failure: the index may not match the log
            if save and hasattr(self, "f") and not self.f.closed and not self.by:
                self._remember()
            self._unmap()
            self.f.close()
            self.lock.close()

    def _unmap(self):
        if self.map is not None:
            self.map.close()
            self.map = None

    def _view(self):
        # Mapped once, and again only after the log has grown past it.
        if self.map is None or len(self.map) < self.end:
            self._unmap()
            self.map = mmap.mmap(self.f.fileno(), 0, access=mmap.ACCESS_READ)
        return self.map

    def _replay(self, sure=0):
        # sure: this much of the log was whole when its index was saved
        with open(self.path, "rb") as log:
            for line in log:
                if _whole(line):
                    self._apply(line)
                # Only the last write can be unfinished. Anything else was confirmed
                # once (or predates checksums), so stop instead of throwing data away.
                elif self.end < sure or log.read(1) or (line.startswith(b"[") and line.endswith(b"\n")):
                    raise ValueError(f"{self.path} is damaged at byte {self.end}")
        self.f.truncate(self.end)

    def _apply(self, line, docs=None):
        # Live writes and replay share this, so the index always matches the disk.
        records, at = line[9:-1].split(b"\t"), self.end + 9
        if self.by:  # an index files values as the disk has them
            pairs = map(json.loads, records)
        elif docs:
            pairs = docs.items()
        else:  # only the key and "is it a delete" matter, so leave the document unparsed
            pairs = ((scanstring(r.decode(), 2)[0], None if r.endswith(b" null]") else r) for r in records)
        for record, (key, doc) in zip(records, pairs):
            if self.by:
                self._file(key, doc)
            if doc is None:
                self.index.pop(key, None)
            else:
                self.index[key] = (at, len(record))
            at += len(record) + 1
        self.end, self.rows = self.end + len(line), None

    def _file(self, key, doc):
        # Take the key out of the indexes, then put back what its new document holds.
        for field, term in self.terms.pop(key, ()):
            del self.by[field][term][key]
            if not self.by[field][term]:
                del self.by[field][term]
        if doc is not None:
            self.terms[key] = [(f, t) for f in self.by for t in _terms(_dig(doc, f))]
            for field, term in self.terms[key]:
                self.by[field].setdefault(term, {})[key] = None

    def put(self, key, doc):
        """Save a document. doc=None deletes it."""
        self.put_all({key: doc})

    def put_all(self, docs):
        """Save several documents at once: all of them or none."""
        docs = dict(docs)  # ours now: the caller may change theirs while we wait
        for key, doc in docs.items():
            if not isinstance(key, str) or not isinstance(doc, (dict, type(None))):
                raise TypeError("key must be a str, doc a dict or None")
        if not docs:
            return
        with self.guard:
            self.index  # nothing is added to a log that has not been checked
        line = _line([_encode([k, d]).encode() for k, d in docs.items()])
        entry = [line, None, docs]  # the second is True once saved, or what went wrong
        with self.news:
            self.queue.append(entry)
            self.arrived.notify()
            self.news.wait_for(lambda: entry[1] is not None or not self.leading)
            lead = entry[1] is None  # nobody wrote it for us while we waited
            self.leading = self.leading or lead
        if lead:
            self._lead()
        if entry[1] is not True:
            raise OSError("the write did not reach the disk") from entry[1]

    def _lead(self):
        # Group commit: one writer waits for the drive on behalf of all who queued.
        batch = []
        try:
            with self.news:
                # Others were writing a moment ago: wait for them, but no longer than
                # a couple of the trips to the drive they would otherwise make alone.
                self.arrived.wait_for(lambda: len(self.queue) >= self.crowd, timeout=2 * self.trip)
                batch, self.queue = self.queue, []
            with self.turn:
                self._commit(batch)
        finally:
            with self.news:
                self.crowd = len(batch) + len(self.queue)  # everyone writing just now
                self.leading = False
                self.news.notify_all()

    def _commit(self, batch):
        try:
            rest, left = memoryview(b"".join(line for line, _, _ in batch)), time.perf_counter()
            while rest:  # the system may take it in pieces
                rest = rest[self.f.write(rest):]
            _sync(self.f.fileno())
            if self.unlisted:  # once: the log's name has to survive too
                _sync_dir(self.path)
                self.unlisted = False
            self.trip = min(time.perf_counter() - left, 0.005)
            with self.guard:  # only now, safely on disk, can anyone read it
                for entry in batch:
                    self._apply(entry[0], entry[2])
                    entry[1] = True
        except BaseException as error:  # even Ctrl-C: the log or the index is half done
            for entry in batch:
                entry[1] = entry[1] or error
            self.close(save=False)
            raise

    def get(self, key):
        if not isinstance(key, str):
            return None
        with self.guard:
            if self.saved:
                try:
                    if found := self.saved.find(key):
                        start, size, check = found
                        record = self._view()[start:start + size]
                        if zlib.crc32(record) == check:
                            return json.loads(record)[1]
                    elif self.saved.sound():  # "no such key" takes the whole table's word
                        return None
                except struct.error:
                    pass
                self._reread()
            spot = self.index.get(key)
            if spot is None:
                return None
            at, size = spot
            return json.loads(self._view()[at:at + size])[1]

    def find(self, **want):
        """Documents whose fields equal these, in no promised order."""
        with self.guard:
            found = self._read(self._candidates(want.items()), _needles(want.items()))
            return [doc for _, doc in found if all(doc.get(k) == v for k, v in want.items())]

    def query(self, text, /, **args):
        """Run a query, top to bottom. Values come in by name: $who -> who="Ada"."""
        stages = _parse(text, args)
        with self.guard:
            if plain := _plain_count(stages):
                return self._count(*plain)
            docs = self._start(*stages[0])
            for word, arg in stages:
                if word == "where":
                    docs = _where(docs, arg)
                elif word == "->":
                    docs = self._forward(docs, arg)
                elif word == "<-":
                    docs = self._backward(docs, arg)
                elif word == "sort":
                    docs = _sort(docs, *arg)
                elif word == "limit":
                    docs = itertools.islice(docs, arg)
                elif word == "select":
                    docs = _select(docs, arg)
                else:  # count
                    return sum(1 for _ in docs)
            return list(docs)

    def _candidates(self, equal):
        # The shortest list of keys that could match these field = value pairs.
        keys = self.index
        for field, value in equal:
            if field in self.by and _scalar(value):
                hit = self.by[field].get(value, {})
                if len(hit) < len(keys):
                    keys = hit
        return keys

    def _spans(self, keys):
        # Where these keys' records start and end, as two lazy rows that C code can walk.
        spots = self.index.values() if keys is self.index else list(map(self.index.__getitem__, keys))
        return map(operator.itemgetter(0), spots), map(sum, spots)

    def _found(self, keys, needle):
        # True for each record that holds the bytes. There is no Python step per document,
        # which is what makes a scan quick.
        return map((-1).__ne__, map(self._view().find, itertools.repeat(needle), *self._spans(keys)))

    def _hits(self, keys, needles):
        # The records of these keys that hold every needle. Nothing is unpacked yet,
        # and it is all lazy, so a limit stops early.
        if not keys:
            return []
        spans = map(slice, *self._spans(keys))
        if needles:
            spans = itertools.compress(spans, self._found(keys, needles[0]))
        raws = map(self._view().__getitem__, spans)
        for needle in needles[1:]:
            raws = filter(operator.methodcaller("__contains__", needle), raws)
        return raws

    def _read(self, keys, needles=()):
        return map(json.loads, self._hits(keys, needles))

    def _vet(self):
        # Note the odd records, reading only what was added since last time.
        view = self._view()
        for pattern in _ODD:
            for found in pattern.finditer(view, self.vetted, self.end):
                self.odd[view.rfind(b"\t", 0, found.start()) + 1] = found.end()
        self.vetted = self.end
        return self.odd

    def _count(self, field, text):
        # In a flat document with no escapes, the bytes being there is the answer. Odd
        # records are unpacked and checked properly.
        keys = self._candidates([(field, text)])
        if not keys:
            return 0
        needle = _needles([(field, text)])[0]
        if field in ("true", "false", "null"):  # a key that is not text can write these twice
            return sum(json.loads(raw)[1].get(field) == text for raw in self._hits(keys, [needle]))
        view, odd = self._view(), self._vet()
        if keys is self.index:
            self.rows = self.rows or tuple(map(list, self._spans(keys)))
            starts, ends = self.rows
        else:
            starts, ends = map(list, self._spans(keys))
        found = map(view.find, itertools.repeat(needle), starts, ends)
        if not odd:
            return len(starts) - operator.countOf(found, -1)
        hit = list(map((-1).__ne__, found))
        doubt = odd.keys() & itertools.compress(starts, hit)
        return hit.count(True) - len(doubt) + sum(json.loads(view[at:odd[at]])[1].get(field) == text for at in doubt)

    def _docs(self, keys, needles=()):
        for key, doc in self._read(keys, needles):
            doc["_key"] = key
            yield doc

    def _start(self, word, arg):
        # The planner: with no "or", _key or an index narrows what has to be read.
        keys, equal = self.index, {}
        if word == "where" and len(arg) == 1:
            equal = {path: value for path, op, value in arg[0] if op == "="}
            keys = self._candidates(equal.items())
            if "_key" in equal:
                keys = [k for k in [equal["_key"]] if isinstance(k, str) and k in self.index]
        return self._docs(keys, _needles(equal.items()))

    def _forward(self, docs, field):  # -> field: the documents it names
        return self._docs(dict.fromkeys(
            k for doc in docs for k in _terms(_dig(doc, field)) if k in self.index))

    def _backward(self, docs, field):  # <- field: the documents that name these
        targets = dict.fromkeys(doc["_key"] for doc in docs)
        if field in self.by:
            return self._docs(dict.fromkeys(k for t in targets for k in self.by[field].get(t, ())))
        return (doc for doc in self._docs(self.index)
                if any(t in targets for t in _terms(_dig(doc, field))))

    def compact(self):
        """Rewrite the log with only the live documents."""
        with self.turn, self.guard:
            self.f.fileno()  # raises if closed: a stale handle must not replace anything
            tmp, index, end = self.path + ".tmp", {}, 0
            with open(tmp, "wb") as f:
                shutil.copymode(self.path, tmp)  # whoever could read it still can, no more
                for key, (at, size) in self.index.items():
                    line = _line([os.pread(self.f.fileno(), size, at)])
                    f.write(line)
                    index[key] = (end + 9, size)
                    end += len(line)
                f.flush()
                _sync(f.fileno())
            os.replace(tmp, self.path)  # all or nothing: the old log or the new one
            try:
                self._unmap()
                self.f.close()
                self.f = open(self.path, "a+b", buffering=0)
                self.index, self.end, self.odd, self.vetted, self.rows = index, end, {}, 0, None
                _sync_dir(self.path)
            except BaseException:
                self.close(save=False)
                raise
