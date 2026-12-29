//! Yoho: a small document database on an append-only log, that you talk to in plain English.
//!
//! ```no_run
//! let db = yoho::DB::open("apps.log")?;
//! db.tell("save pan with kind ios and stars 5")?;
//! db.ask("show title where kind is ios")?;
//! # Ok::<(), yoho::Error>(())
//! ```

mod language;
mod saved;
mod sys;
#[cfg(target_arch = "wasm32")]
mod web;

pub use language::{show, Answer};
pub use serde_json::{json, Value};

use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fmt;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::Duration;

// --- Errors ------------------------------------------------------------------

#[derive(Debug)]
pub enum Error {
    /// The drive said no.
    Io(std::io::Error),
    /// A finished line no longer matches its checksum. Nothing is thrown away.
    Damaged(u64),
    /// Another DB holds this log.
    Busy,
    /// Closed, or a write failed and this DB can no longer be trusted.
    Closed,
    /// A sentence or a document that can't be used, and why.
    Say(String),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Error::Io(e) => write!(f, "{e}"),
            Error::Damaged(at) => write!(f, "the log is damaged at byte {at}"),
            Error::Busy => write!(f, "the database is already open"),
            Error::Closed => write!(f, "the database is closed"),
            Error::Say(why) => write!(f, "{why}"),
        }
    }
}

impl std::error::Error for Error {}

impl From<std::io::Error> for Error {
    fn from(e: std::io::Error) -> Self {
        Error::Io(e)
    }
}

pub type Result<T> = std::result::Result<T, Error>;

pub(crate) fn say<T>(why: impl Into<String>) -> Result<T> {
    Err(Error::Say(why.into()))
}

// --- The log -----------------------------------------------------------------

// One write is one line: a checksum, then its ["key",doc] records, a tab apart.
// JSON never holds a raw tab or newline, so splitting on them is safe.
fn line(records: &[Vec<u8>]) -> Vec<u8> {
    let body = records.join(&b'\t');
    let mut out = format!("{:08x}\t", crc32fast::hash(&body)).into_bytes();
    out.extend_from_slice(&body);
    out.push(b'\n');
    out
}

fn whole(line: &[u8]) -> bool {
    line.len() > 10
        && line.ends_with(b"\n")
        && line[8] == b'\t'
        && line[..8] == *format!("{:08x}", crc32fast::hash(&line[9..line.len() - 1])).as_bytes()
}

// The key of a record, and whether it says the key is gone. The document stays unread.
fn key_of(record: &[u8]) -> Option<(String, bool)> {
    let body = record.strip_prefix(b"[")?;
    let mut read = serde_json::Deserializer::from_slice(body).into_iter::<String>();
    let key = read.next()?.ok()?;
    let gone = body[read.byte_offset()..] == *b",null]";
    Some((key, gone))
}

pub(crate) fn doc_of(record: &[u8]) -> Option<(String, Value)> {
    serde_json::from_slice(record).ok()
}

// --- Values ------------------------------------------------------------------

/// The value at "a.b.c", or null.
pub(crate) fn dig<'a>(doc: &'a Value, path: &str) -> &'a Value {
    if let Some(found) = doc.get(path) {
        return found;
    }
    path.split('.').try_fold(doc, |at, part| at.get(part)).unwrap_or(&Value::Null)
}

// The plain values a field stands for: itself, or each item of a list.
pub(crate) fn terms(value: &Value) -> Vec<&Value> {
    let items: &[Value] = match value {
        Value::Array(items) => items,
        one => std::slice::from_ref(one),
    };
    items.iter().filter(|v| !v.is_array() && !v.is_object()).collect()
}

// How an index files a value: 1 and 1.0 are the same number.
pub(crate) fn term(value: &Value) -> String {
    match value.as_f64() {
        Some(n) => n.to_string(),
        None => value.to_string(),
    }
}

fn too_deep(value: &Value, left: usize) -> bool {
    match value {
        Value::Array(items) => left == 0 || items.iter().any(|v| too_deep(v, left - 1)),
        Value::Object(map) => left == 0 || map.values().any(|v| too_deep(v, left - 1)),
        _ => false,
    }
}

// --- The database ------------------------------------------------------------

type Spot = (u64, u32); // where a record starts, and how long it is

// ponytail: keys and indexes live in RAM, so they have to fit there. A B-tree lifts that.
pub(crate) struct State {
    path: PathBuf,
    log: sys::Log,
    end: u64,
    pub(crate) index: BTreeMap<String, Spot>,
    /// A saved index not yet turned into a map.
    saved: Option<saved::Saved>,
    /// field -> value -> keys
    pub(crate) by: HashMap<String, HashMap<String, BTreeSet<String>>>,
    filed: HashMap<String, Vec<(String, String)>>, // each key's entries, to take them out again
    closed: bool,
}

impl State {
    // Live writes and replay share this, so the index always matches the disk.
    fn apply(&mut self, line: &[u8]) -> Result<()> {
        let mut at = self.end + 9;
        for record in line[9..line.len() - 1].split(|&b| b == b'\t') {
            let (key, gone) = key_of(record).ok_or(Error::Damaged(self.end))?;
            if !self.by.is_empty() {
                let doc = if gone { None } else { Some(doc_of(record).ok_or(Error::Damaged(self.end))?.1) };
                self.file(&key, doc.as_ref());
            }
            if gone {
                self.index.remove(&key);
            } else {
                self.index.insert(key, (at, record.len() as u32));
            }
            at += record.len() as u64 + 1;
        }
        self.end += line.len() as u64;
        Ok(())
    }

    // Take the key out of the indexes, then put back what its new document holds.
    fn file(&mut self, key: &str, doc: Option<&Value>) {
        for (field, value) in self.filed.remove(key).unwrap_or_default() {
            let values = self.by.get_mut(&field).unwrap();
            if let Some(keys) = values.get_mut(&value) {
                keys.remove(key);
                if keys.is_empty() {
                    values.remove(&value);
                }
            }
        }
        let Some(doc) = doc else { return };
        let mut mine = Vec::new();
        for (field, values) in &mut self.by {
            for value in terms(dig(doc, field)) {
                values.entry(term(value)).or_default().insert(key.into());
                mine.push((field.clone(), term(value)));
            }
        }
        self.filed.insert(key.into(), mine);
    }

    // sure: this much of the log was whole when its index was saved.
    fn replay(&mut self, sure: u64) -> Result<()> {
        let all = self.log.read_all()?;
        self.index.clear();
        self.filed.clear();
        self.by.values_mut().for_each(HashMap::clear);
        self.end = 0;
        let mut lines = all.split_inclusive(|&b| b == b'\n').peekable();
        while let Some(line) = lines.next() {
            if whole(line) {
                self.apply(line)?;
            // Only the last write can be unfinished. Anything else was confirmed once,
            // so stop instead of throwing data away.
            } else if self.end < sure || lines.peek().is_some() || (line.starts_with(b"[") && line.ends_with(b"\n")) {
                return Err(Error::Damaged(self.end));
            } else {
                break;
            }
        }
        if self.end < sure {
            return Err(Error::Damaged(self.end));
        }
        self.log.truncate(self.end)?;
        Ok(())
    }

    // Something disagrees with the saved index: read the log itself, checking every line.
    fn reread(&mut self) -> Result<()> {
        let Some(saved) = self.saved.take() else { return Ok(()) };
        let end = self.end;
        if let Err(e) = self.replay(end) {
            self.saved = Some(saved); // still unread, so the next call tries, and fails, again
            self.end = end;
            return Err(e);
        }
        Ok(())
    }

    /// After an open from a saved index there is no map until the first write or search.
    /// Then the table and the whole log are checked, and it is built.
    pub(crate) fn load(&mut self) -> Result<()> {
        if self.closed {
            return Err(Error::Closed);
        }
        let Some(saved) = &self.saved else { return Ok(()) };
        if saved.sound() && crc32fast::hash(self.log.view(self.end as usize)?) == saved.check {
            if let Some(index) = saved.load() {
                self.index = index;
                self.saved = None;
                return Ok(());
            }
        }
        self.reread()
    }

    pub(crate) fn view(&mut self) -> Result<(&[u8], &BTreeMap<String, Spot>, &HashMap<String, HashMap<String, BTreeSet<String>>>)> {
        self.load()?;
        Ok((self.log.view(self.end as usize)?, &self.index, &self.by))
    }

    fn get(&mut self, key: &str) -> Result<Option<Value>> {
        if self.closed {
            return Err(Error::Closed);
        }
        if let Some(saved) = &self.saved {
            match saved.find(key) {
                Some((start, size, check)) => {
                    let view = self.log.view(self.end as usize)?;
                    if let Some(record) = view.get(start as usize..start as usize + size as usize) {
                        if crc32fast::hash(record) == check {
                            return Ok(doc_of(record).map(|(_, doc)| doc));
                        }
                    }
                }
                // "no such key" takes the whole table's word
                None if saved.sound() => return Ok(None),
                None => {}
            }
            self.reread()?;
        }
        let Some(&(at, size)) = self.index.get(key) else { return Ok(None) };
        let view = self.log.view(self.end as usize)?;
        Ok(doc_of(&view[at as usize..at as usize + size as usize]).map(|(_, doc)| doc))
    }

    // Losing this file only makes the next open slower, so it is not synced.
    fn remember(&mut self) -> Result<()> {
        if self.closed || self.saved.is_some() || self.end == 0 || !self.by.is_empty() {
            return Ok(());
        }
        let stamp = self.log.stamp()?;
        let view = self.log.view(self.end as usize)?;
        if let Some(data) = saved::pack(&self.index, view, stamp) {
            let tmp = beside(&self.path, ".idx.tmp");
            sys::write_new(&tmp, &self.path, &data, false)?;
            sys::rename(&tmp, &beside(&self.path, ".idx"))?;
        }
        Ok(())
    }
}

fn beside(path: &Path, tail: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(tail);
    name.into()
}

struct Writer {
    file: sys::Writer,
    unlisted: bool, // the folder may not have the log's name on disk yet
    broken: bool,   // a write failed: adding after it would damage the middle of the file
}

const WAITING: u8 = 0;
const SAVED: u8 = 1;
const FAILED: u8 = 2;

struct Entry {
    line: Vec<u8>,
    fate: AtomicU8,
}

// Group commit: writes waiting, whether someone is leading, how many are writing just
// now, and how long the last trip to the drive took.
#[derive(Default)]
struct Queue {
    entries: Vec<Arc<Entry>>,
    leading: bool,
    crowd: usize,
    trip: Duration,
}

/// One database, one log file. Share it between threads with `&DB` or `Arc<DB>`.
pub struct DB {
    state: Mutex<State>,  // held briefly, never while the drive works
    writer: Mutex<Writer>, // one thread at a time talks to the drive
    queue: Mutex<Queue>,
    news: Condvar,    // writers waiting to hear theirs is down
    arrived: Condvar, // the leader waiting for them to join
    changing: Mutex<()>, // one `change` at a time, so none is lost
    _lock: sys::Lock,
}

fn hold<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl DB {
    pub fn open(path: impl AsRef<Path>) -> Result<DB> {
        DB::open_with(path, &[])
    }

    /// Opens with indexes on these fields, so asking about them stops reading everything.
    pub fn open_with(path: impl AsRef<Path>, indexes: &[&str]) -> Result<DB> {
        let path = sys::real_path(path.as_ref())?;
        // A second process could cut off a line we are still writing, so lock it out.
        // The lock has its own file because compact() replaces the log.
        let lock = sys::lock(&beside(&path, ".lock"))?.ok_or(Error::Busy)?;
        let log = sys::Log::open(&path)?;
        let writer = Writer { file: log.writer()?, unlisted: true, broken: false };
        let mut state = State {
            by: indexes.iter().map(|f| (f.to_string(), HashMap::new())).collect(),
            path,
            log,
            end: 0,
            index: BTreeMap::new(),
            saved: None,
            filed: HashMap::new(),
            closed: false,
        };
        // Believe a saved index only if it was made for this very log. Nothing else is read.
        let saved = if indexes.is_empty() { saved::Saved::open(&beside(&state.path, ".idx")) } else { None };
        match saved {
            Some(saved) if saved.stamp == state.log.stamp()? => {
                state.end = saved.stamp.0;
                state.saved = Some(saved);
            }
            _ => state.replay(0)?,
        }
        Ok(DB {
            state: Mutex::new(state),
            writer: Mutex::new(writer),
            queue: Mutex::new(Queue { trip: Duration::from_millis(5), ..Queue::default() }),
            news: Condvar::new(),
            arrived: Condvar::new(),
            changing: Mutex::new(()),
            _lock: lock,
        })
    }

    /// The document under this key.
    pub fn get(&self, key: &str) -> Result<Option<Value>> {
        hold(&self.state).get(key)
    }

    /// Save a document.
    pub fn put(&self, key: &str, doc: Value) -> Result<()> {
        self.put_all([(key, doc)])
    }

    /// Delete a document.
    pub fn forget(&self, key: &str) -> Result<()> {
        self.put(key, Value::Null)
    }

    /// Save several documents at once: all of them or none. Null deletes.
    pub fn put_all<K: AsRef<str>>(&self, docs: impl IntoIterator<Item = (K, Value)>) -> Result<()> {
        let mut records = Vec::new();
        for (key, doc) in docs {
            if !(doc.is_object() || doc.is_null()) {
                return say("a document is a set of named fields, or null to delete");
            }
            if too_deep(&doc, 100) {
                return say("that document is nested too deep");
            }
            records.push(serde_json::to_vec(&(key.as_ref(), &doc)).map_err(|e| Error::Say(e.to_string()))?);
        }
        if records.is_empty() {
            return Ok(());
        }
        hold(&self.state).load()?; // nothing is added to a log that has not been checked
        let entry = Arc::new(Entry { line: line(&records), fate: AtomicU8::new(WAITING) });
        let mut queue = hold(&self.queue);
        queue.entries.push(entry.clone());
        self.arrived.notify_one();
        while entry.fate.load(Ordering::Acquire) == WAITING && queue.leading {
            queue = self.news.wait(queue).unwrap_or_else(|p| p.into_inner());
        }
        if entry.fate.load(Ordering::Acquire) == WAITING {
            queue.leading = true; // nobody wrote it for us while we waited
            self.lead(queue);
        }
        match entry.fate.load(Ordering::Acquire) {
            SAVED => Ok(()),
            _ => Err(Error::Io(std::io::Error::other("the write did not reach the disk"))),
        }
    }

    // One writer waits for the drive on behalf of all who queued.
    fn lead<'a>(&'a self, mut queue: MutexGuard<'a, Queue>) {
        // Others were writing a moment ago: wait for them, but no longer than a couple
        // of the trips to the drive they would otherwise make alone.
        if queue.entries.len() < queue.crowd {
            let (wait, crowd) = (2 * queue.trip, queue.crowd);
            queue = self
                .arrived
                .wait_timeout_while(queue, wait, |q| q.entries.len() < crowd)
                .unwrap_or_else(|p| p.into_inner())
                .0;
        }
        let batch = std::mem::take(&mut queue.entries);
        drop(queue);
        let trip = self.commit(&batch);
        let mut queue = hold(&self.queue);
        queue.crowd = batch.len() + queue.entries.len(); // everyone writing just now
        queue.trip = trip.min(Duration::from_millis(5));
        queue.leading = false;
        self.news.notify_all();
    }

    fn commit(&self, batch: &[Arc<Entry>]) -> Duration {
        let mut writer = hold(&self.writer);
        #[cfg(not(target_arch = "wasm32"))]
        let left = std::time::Instant::now();
        let mut joined;
        let bytes: &[u8] = if batch.len() == 1 {
            &batch[0].line
        } else {
            joined = Vec::new();
            batch.iter().for_each(|e| joined.extend_from_slice(&e.line));
            &joined
        };
        let added = if writer.broken {
            Err(std::io::Error::other("an earlier write failed"))
        } else {
            writer.file.append(bytes)
        };
        let done = added.and_then(|()| {
            if writer.unlisted {
                // once: the log's name has to survive too
                sys::sync_dir(&hold(&self.state).path)?;
                writer.unlisted = false;
            }
            Ok(())
        });
        writer.broken |= done.is_err();
        #[cfg(not(target_arch = "wasm32"))]
        let trip = left.elapsed();
        #[cfg(target_arch = "wasm32")]
        let trip = Duration::ZERO;
        let mut state = hold(&self.state); // only now, safely on disk, can anyone read it
        for entry in batch {
            let fine = done.is_ok() && !state.closed && state.apply(&entry.line).is_ok();
            state.closed |= !fine; // the log or the index is half done
            entry.fate.store(if fine { SAVED } else { FAILED }, Ordering::Release);
        }
        trip
    }

    /// Rewrite the log with only the live documents.
    pub fn compact(&self) -> Result<()> {
        let mut writer = hold(&self.writer);
        let mut state = hold(&self.state);
        let state = &mut *state;
        state.load()?;
        let view = state.log.view(state.end as usize)?;
        let (mut out, mut index) = (Vec::with_capacity(view.len()), BTreeMap::new());
        for (key, &(at, size)) in &state.index {
            let record = &view[at as usize..at as usize + size as usize];
            index.insert(key.clone(), (out.len() as u64 + 9, size));
            out.extend_from_slice(&line(&[record.to_vec()]));
        }
        let tmp = beside(&state.path, ".tmp");
        sys::write_new(&tmp, &state.path, &out, true)?;
        sys::rename(&tmp, &state.path)?; // all or nothing: the old log or the new one
        let reopen = || -> Result<(sys::Log, sys::Writer)> {
            let log = sys::Log::open(&state.path)?;
            let file = log.writer()?;
            sys::sync_dir(&state.path)?;
            Ok((log, file))
        };
        match reopen() {
            Ok((log, file)) => {
                (state.log, writer.file, state.index, state.end) = (log, file, index, out.len() as u64);
                Ok(())
            }
            Err(e) => {
                state.closed = true;
                Err(e)
            }
        }
    }

    /// Every key, in order.
    pub fn keys(&self) -> Result<Vec<String>> {
        let mut state = hold(&self.state);
        state.load()?;
        Ok(state.index.keys().cloned().collect())
    }

    /// Where each record sits: key, start, length. The demo draws the log with this.
    pub fn spots(&self) -> Result<Vec<(String, u64, u32)>> {
        let mut state = hold(&self.state);
        state.load()?;
        Ok(state.index.iter().map(|(k, &(at, size))| (k.clone(), at, size)).collect())
    }
}

impl Drop for DB {
    fn drop(&mut self) {
        let _ = hold(&self.state).remember();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_is_added_after_a_failed_write() {
        let path = std::env::temp_dir().join(format!("yoho-broken-{}", std::process::id()));
        let _ = std::fs::remove_file(&path);
        let db = DB::open(&path).unwrap();
        db.put("a", json!({})).unwrap();
        let before = std::fs::read(&path).unwrap();
        hold(&db.writer).file = std::fs::File::open(&path).unwrap().into(); // read only: writes fail
        assert!(db.put("b", json!({})).is_err());
        assert!(matches!(db.get("a"), Err(Error::Closed)));
        // a writer that had already queued must not add after the broken line
        hold(&db.writer).file = std::fs::File::options().append(true).open(&path).unwrap().into();
        let entry = Arc::new(Entry { line: line(&[b"[\"c\",{}]".to_vec()]), fate: AtomicU8::new(WAITING) });
        db.commit(&[entry.clone()]);
        assert_eq!(entry.fate.load(Ordering::Acquire), FAILED);
        assert_eq!(std::fs::read(&path).unwrap(), before);
        drop(db);
        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(beside(&path, ".lock"));
    }
}
