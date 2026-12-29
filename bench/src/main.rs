//! Yoho against SQLite and MongoDB, each told to wait for the drive on every commit.
//!
//! MongoDB joins in when MONGO_URL points at a server.
//! Every number is the middle one of five rounds.

use mongodb::{bson, options::{Acknowledgment, CollectionOptions, WriteConcern}, sync};
use rusqlite::Connection;
use std::path::Path;
use std::sync::Mutex;
use std::time::Instant;
use yoho::{json, Answer, Value};

const ONE_BY_ONE: usize = 400;
const BULK: usize = 20_000;
const BATCH: usize = 1000;
const READS: usize = 20_000;
const WRITERS: usize = 8;
const ROUNDS: usize = 5;
const ROWS: [&str; 6] = ["Load, 1,000 per commit", "Write, one per commit", "Write, 8 threads at once",
                         "Read by key", "Scan for a match", "Open, ms"];

fn doc(n: usize) -> Value {
    json!({"name": format!("app{n}"), "kind": if n % 4 == 0 { "ios" } else { "web" }, "stars": n % 100})
}

trait Engine: Sync {
    fn put(&self, key: &str, doc: Value);
    fn put_many(&self, docs: Vec<(String, Value)>);
    fn get(&self, key: &str) -> Value;
    fn count_ios(&self) -> usize;
    /// Close, then time the open and the first read.
    fn reopen(&mut self) -> f64;
}

struct Yoho {
    path: std::path::PathBuf,
    db: Option<yoho::DB>,
}

impl Yoho {
    fn new(folder: &Path) -> Yoho {
        let path = folder.join("yoho.log");
        Yoho { db: Some(yoho::DB::open(&path).unwrap()), path }
    }
    fn db(&self) -> &yoho::DB {
        self.db.as_ref().unwrap()
    }
}

impl Engine for Yoho {
    fn put(&self, key: &str, doc: Value) {
        self.db().put(key, doc).unwrap();
    }
    fn put_many(&self, docs: Vec<(String, Value)>) {
        self.db().put_all(docs).unwrap();
    }
    fn get(&self, key: &str) -> Value {
        self.db().get(key).unwrap().unwrap()
    }
    fn count_ios(&self) -> usize {
        match self.db().ask("count where kind is ios").unwrap() {
            Answer::Count(n) => n,
            other => panic!("{other}"),
        }
    }
    fn reopen(&mut self) -> f64 {
        self.db = None;
        let start = Instant::now();
        self.db = Some(yoho::DB::open(&self.path).unwrap());
        self.get("1");
        start.elapsed().as_secs_f64() * 1000.0
    }
}

struct Lite {
    path: std::path::PathBuf,
    con: Mutex<Option<Connection>>,
}

impl Lite {
    fn connect(path: &Path) -> Connection {
        let con = Connection::open(path).unwrap();
        // fullfsync is off by default, and without it a Mac can lose a confirmed write
        con.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA fullfsync=ON; PRAGMA checkpoint_fullfsync=ON;").unwrap();
        con
    }
    fn new(folder: &Path) -> Lite {
        let path = folder.join("lite.db");
        let con = Lite::connect(&path);
        con.execute_batch("CREATE TABLE d (key TEXT PRIMARY KEY, doc TEXT)").unwrap();
        Lite { path, con: Mutex::new(Some(con)) }
    }
    // SQLite takes one writer at a time, so threads share a connection and queue here.
    fn with<T>(&self, run: impl FnOnce(&Connection) -> T) -> T {
        run(self.con.lock().unwrap().as_ref().unwrap())
    }
}

const SAVE: &str = "INSERT OR REPLACE INTO d VALUES (?1, ?2)";

impl Engine for Lite {
    fn put(&self, key: &str, doc: Value) {
        self.with(|con| con.prepare_cached(SAVE).unwrap().execute((key, doc.to_string())).unwrap());
    }
    fn put_many(&self, docs: Vec<(String, Value)>) {
        self.with(|con| {
            let all = con.unchecked_transaction().unwrap();
            for (key, doc) in docs {
                all.prepare_cached(SAVE).unwrap().execute((key, doc.to_string())).unwrap();
            }
            all.commit().unwrap();
        });
    }
    fn get(&self, key: &str) -> Value {
        let text: String = self.with(|con| {
            con.prepare_cached("SELECT doc FROM d WHERE key = ?1").unwrap().query_row([key], |r| r.get(0)).unwrap()
        });
        yoho::parse(&text)
    }
    fn count_ios(&self) -> usize {
        self.with(|con| {
            con.prepare_cached("SELECT count(*) FROM d WHERE json_extract(doc, '$.kind') = 'ios'")
                .unwrap().query_row([], |r| r.get::<_, i64>(0)).unwrap() as usize
        })
    }
    fn reopen(&mut self) -> f64 {
        *self.con.lock().unwrap() = None;
        let start = Instant::now();
        *self.con.lock().unwrap() = Some(Lite::connect(&self.path));
        self.get("1");
        start.elapsed().as_secs_f64() * 1000.0
    }
}

struct Mongo {
    url: String,
    docs: sync::Collection<bson::Document>,
}

impl Mongo {
    fn pick(url: &str) -> sync::Collection<bson::Document> {
        let client = sync::Client::with_uri_str(url).unwrap();
        let safe = WriteConcern::builder().w(Acknowledgment::Nodes(1)).journal(true).build();
        client.database("yoho_bench").collection_with_options("d", CollectionOptions::builder().write_concern(safe).build())
    }
    fn new(url: &str) -> Mongo {
        sync::Client::with_uri_str(url).unwrap().database("yoho_bench").drop().run().unwrap();
        Mongo { url: url.into(), docs: Mongo::pick(url) }
    }
    fn row(key: &str, doc: Value) -> bson::Document {
        let mut row = bson::serialize_to_document(&doc).unwrap();
        row.insert("_id", key);
        row
    }
}

impl Engine for Mongo {
    fn put(&self, key: &str, doc: Value) {
        self.docs.replace_one(bson::doc! {"_id": key}, Mongo::row(key, doc)).upsert(true).run().unwrap();
    }
    fn put_many(&self, docs: Vec<(String, Value)>) {
        self.docs.insert_many(docs.into_iter().map(|(k, d)| Mongo::row(&k, d))).run().unwrap();
    }
    fn get(&self, key: &str) -> Value {
        let found = self.docs.find_one(bson::doc! {"_id": key}).run().unwrap().unwrap();
        bson::deserialize_from_document(found).unwrap()
    }
    fn count_ios(&self) -> usize {
        self.docs.count_documents(bson::doc! {"kind": "ios"}).run().unwrap() as usize
    }
    // only the connection: the server itself stays up
    fn reopen(&mut self) -> f64 {
        let start = Instant::now();
        self.docs = Mongo::pick(&self.url);
        self.get("1");
        start.elapsed().as_secs_f64() * 1000.0
    }
}

fn rate(n: usize, run: impl FnOnce()) -> f64 {
    let start = Instant::now();
    run();
    n as f64 / start.elapsed().as_secs_f64()
}

fn round(e: &mut dyn Engine) -> [f64; 6] {
    let mut out = [0.0; 6];
    out[0] = rate(BULK, || {
        for at in (0..BULK).step_by(BATCH) {
            e.put_many((at..at + BATCH).map(|n| (n.to_string(), doc(n))).collect());
        }
    });
    out[1] = rate(ONE_BY_ONE, || (0..ONE_BY_ONE).for_each(|n| e.put(&format!("one{n}"), doc(n))));
    out[2] = rate(ONE_BY_ONE * 2, || {
        let e = &*e;
        std::thread::scope(|s| {
            for writer in 0..WRITERS {
                s.spawn(move || {
                    for n in 0..ONE_BY_ONE / WRITERS * 2 {
                        e.put(&format!("crowd{writer}-{n}"), doc(writer * 100 + n));
                    }
                });
            }
        });
    });
    // the same scattered keys every round
    let wanted: Vec<String> = (0..READS).map(|n| (n * 7919 % BULK).to_string()).collect();
    out[3] = rate(READS, || wanted.iter().for_each(|k| { std::hint::black_box(e.get(k)); }));
    let total = BULK + ONE_BY_ONE * 3;
    assert_eq!(e.count_ios(), total / 4);
    out[4] = rate(total * 20, || (0..20).for_each(|_| { std::hint::black_box(e.count_ios()); }));
    out[5] = e.reopen();
    out
}

fn commas(n: f64) -> String {
    if n < 10.0 {
        return format!("{n:.2}");
    }
    let digits = format!("{n:.0}");
    let mut out = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    out
}

fn main() {
    let url = std::env::var("MONGO_URL").ok();
    let mut names = vec!["Yoho", "SQLite"];
    if url.is_some() {
        names.push("MongoDB");
    }
    let mut rounds: Vec<Vec<[f64; 6]>> = vec![Vec::new(); names.len()];
    for turn in 0..ROUNDS {
        for (n, name) in names.iter().enumerate() {
            // taking turns, so a busy moment hits everyone
            let folder = std::env::temp_dir().join(format!("yoho-bench-{}-{turn}-{n}", std::process::id()));
            std::fs::create_dir_all(&folder).unwrap();
            let mut engine: Box<dyn Engine> = match *name {
                "Yoho" => Box::new(Yoho::new(&folder)),
                "SQLite" => Box::new(Lite::new(&folder)),
                _ => Box::new(Mongo::new(url.as_ref().unwrap())),
            };
            rounds[n].push(round(engine.as_mut()));
            drop(engine);
            let _ = std::fs::remove_dir_all(&folder);
        }
    }
    println!("SQLite {}, {} documents\n", rusqlite::version(), commas(BULK as f64));
    println!("| Per second | {} |", names.join(" | "));
    println!("{}|", "|---".repeat(names.len() + 1));
    for (row, label) in ROWS.iter().enumerate() {
        let middle: Vec<String> = rounds.iter().map(|r| {
            let mut values: Vec<f64> = r.iter().map(|x| x[row]).collect();
            values.sort_by(f64::total_cmp);
            commas(values[ROUNDS / 2])
        }).collect();
        println!("| {label} | {} |", middle.join(" | "));
    }
}
