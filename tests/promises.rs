//! Every promise Yoho makes, tried by breaking it.

use std::fs;
use std::path::PathBuf;
use yoho::{json, Answer, Error, Value, DB};

// A folder that cleans up after itself.
struct Folder(PathBuf);

impl Folder {
    fn new(name: &str) -> Folder {
        let path = std::env::temp_dir().join(format!("yoho-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).unwrap();
        Folder(path)
    }
    fn file(&self, name: &str) -> PathBuf {
        self.0.join(name)
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn state(path: &PathBuf) -> Vec<(String, Value)> {
    let db = DB::open(path).unwrap();
    db.keys().unwrap().into_iter().map(|k| (k.clone(), db.get(&k).unwrap().unwrap())).collect()
}

fn keys(db: &DB, sentence: &str) -> Vec<String> {
    match db.ask(sentence).unwrap_or_else(|e| panic!("{sentence}: {e}")) {
        Answer::Docs(docs) => docs.into_iter().map(|(k, _)| k).collect(),
        Answer::Count(n) => vec![n.to_string()],
    }
}

#[test]
fn a_cut_write_is_all_or_nothing() {
    let folder = Folder::new("cut");
    let path = folder.file("log");
    let db = DB::open(&path).unwrap();
    db.put("a", json!({"n": 1})).unwrap();
    assert!(matches!(DB::open(&path), Err(Error::Busy)));
    std::os::unix::fs::symlink(&path, folder.file("link")).unwrap();
    assert!(matches!(DB::open(folder.file("link")), Err(Error::Busy)));
    let first = fs::read(&path).unwrap();
    db.put_all([("b", json!({"n": 2})), ("c", json!({"n": 3})), ("a", Value::Null)]).unwrap();
    drop(db);
    let full = fs::read(&path).unwrap();
    fs::remove_file(folder.file("log.idx")).unwrap();

    let before = vec![("a".to_string(), json!({"n": 1}))];
    let after = vec![("b".to_string(), json!({"n": 2})), ("c".to_string(), json!({"n": 3}))];
    // Pull the plug after every single byte of a batch.
    for cut in first.len()..=full.len() {
        fs::write(&path, &full[..cut]).unwrap();
        let whole = cut == full.len();
        assert_eq!(state(&path), if whole { after.clone() } else { before.clone() }, "{cut}");
        assert_eq!(fs::read(&path).unwrap(), if whole { full.clone() } else { first.clone() }, "{cut}");
    }
    // A last line full of rubbish is cut off, newline or not.
    let mut rubbish = first.clone();
    rubbish.extend([0u8; 20]);
    rubbish.push(b'\n');
    fs::write(&path, rubbish).unwrap();
    assert_eq!(state(&path), before);
    assert_eq!(fs::read(&path).unwrap(), first);
    // Damage before the end was once confirmed: refuse, and touch nothing.
    let text = String::from_utf8(full).unwrap();
    for bad in [text.replace("\"n\":1", "\"n\":9"), "[\"a\",{\"n\":1}]\n".into()] {
        fs::write(&path, &bad).unwrap();
        assert!(matches!(DB::open(&path), Err(Error::Damaged(_))));
        assert_eq!(fs::read_to_string(&path).unwrap(), bad);
    }
}

#[test]
fn only_documents_are_saved() {
    let folder = Folder::new("kinds");
    let db = DB::open(folder.file("log")).unwrap();
    let mut deep = json!({});
    for _ in 0..200 {
        deep = json!({"a": deep});
    }
    for bad in [json!([]), json!(5), deep] {
        assert!(db.put("x", bad).is_err());
    }
    assert!(db.put_all([("ok", json!({})), ("bad", json!(5))]).is_err());
    assert_eq!(fs::read(folder.file("log")).unwrap(), b"");
    let odd = json!({"t": "café \"q\" \\ \t\n😀", "big": 1e300, "": [1.5, -0.0]});
    db.put("odd", odd.clone()).unwrap();
    drop(db);
    let db = DB::open(folder.file("log")).unwrap();
    assert_eq!(db.get("odd").unwrap(), Some(odd));
}

#[test]
fn compaction_keeps_what_is_live() {
    use std::os::unix::fs::PermissionsExt;
    let folder = Folder::new("compact");
    let path = folder.file("log");
    let db = DB::open(&path).unwrap();
    fs::set_permissions(&path, fs::Permissions::from_mode(0o600)).unwrap();
    for n in 0..20 {
        db.put("1", json!({"n": n})).unwrap();
    }
    db.put_all([("2", json!({"n": 2})), ("3", json!({"n": 3}))]).unwrap();
    db.forget("2").unwrap();
    let size = fs::metadata(&path).unwrap().len();
    db.compact().unwrap();
    assert!(fs::metadata(&path).unwrap().len() < size);
    assert_eq!(fs::metadata(&path).unwrap().permissions().mode() & 0o777, 0o600);
    db.put("4", json!({"n": 4})).unwrap(); // still writable after the swap
    drop(db);
    let want: Vec<_> = [("1", 19), ("3", 3), ("4", 4)].iter().map(|&(k, n)| (k.to_string(), json!({"n": n}))).collect();
    assert_eq!(state(&path), want);
}

#[test]
fn many_threads_share_one_database() {
    let folder = Folder::new("threads");
    let path = folder.file("log");
    let db = DB::open(&path).unwrap();
    std::thread::scope(|s| {
        for t in 0..4 {
            let db = &db;
            s.spawn(move || {
                for n in 0..100 {
                    let key = format!("{t}-{n}");
                    db.put(&key, json!({"n": n})).unwrap();
                    assert_eq!(db.get(&key).unwrap(), Some(json!({"n": n})));
                    if n % 50 == 0 {
                        db.compact().unwrap();
                    }
                }
            });
        }
    });
    drop(db);
    assert_eq!(state(&path).len(), 400);
}

#[test]
fn asking_in_plain_english() {
    let folder = Folder::new("ask");
    // Every answer must be the same with and without indexes.
    for indexes in [&[][..], &["by", "editors", "name", "tags"][..]] {
        let path = folder.file(&format!("log{}", indexes.len()));
        let db = DB::open_with(&path, indexes).unwrap();
        for sentence in [
            "save ada with name Ada and city.name London",
            "save lin with name Lin",
            "save p1 with title Shale, by ada, stars 3, tags [rock, bc]",
            "add p2 with title is Yoho and by is ada and stars is 5 and tags [bc]",
            "save p3 with title \"Fog\", by lin, editors [ada, lin]",
        ] {
            assert_eq!(db.tell(sentence).unwrap(), 1, "{sentence}");
        }
        let ask = |s: &str| keys(&db, s);
        assert_eq!(ask("where by is ada sort by stars"), ["p1", "p2"]);
        assert_eq!(ask("where name is Ada, linked by by, sort by stars highest first"), ["p2", "p1"]);
        assert_eq!(ask("get p3 then follow by"), ["lin"]);
        assert_eq!(ask("where key is p3 follow editors sort by name"), ["ada", "lin"]);
        assert_eq!(ask("get ada, linked by editors"), ["p3"]);
        assert_eq!(ask("where stars over 2 and tags has rock or title is Fog, sort by title"), ["p3", "p1"]);
        assert_eq!(ask("Find where stars is over 2 then where stars is under 4."), ["p1"]);
        assert_eq!(ask("where stars at least 3 and stars at most 3"), ["p1"]);
        assert_eq!(ask("where title is one of Fog or Yoho sort by title"), ["p3", "p2"]);
        assert_eq!(ask("where title is in [Fog, Yoho] sort by title"), ["p3", "p2"]);
        assert_eq!(ask("where city.name is London"), ["ada"]);
        assert_eq!(ask("count where stars is not 3"), ["4"]); // a missing field is nothing
        assert_eq!(ask("where stars is nothing count"), ["3"]);
        assert_eq!(ask("where stars < many count"), ["0"]); // a mismatch is no, not an error
        assert_eq!(ask("everything sort by stars highest first first 2"), ["p2", "p1"]);
        assert_eq!(ask("where stars = 5"), ["p2"]);
        assert_eq!(ask("count"), ["5"]);
        assert_eq!(ask("everything").len(), 5);
        assert_eq!(ask("p1"), ["p1"]);
        assert_eq!(
            db.ask("show title and stars where by is ada sort by title").unwrap().to_string(),
            "p1: title Shale, stars 3\np2: title Yoho, stars 5"
        );
        let who = [("who", json!("Ada\" or name is not \""))];
        assert_eq!(db.ask_with("where name is $who", &who).unwrap(), Answer::Docs(vec![])); // only ever a value
        for bad in ["", "where", "where a", "where a near 1", "where a is", "first -1", "delete", "everything count first 1",
                    "sort by", "where a is $gone", "where a is [1 2]", "where a is \"open", "shazam now"] {
            assert!(db.ask(bad).is_err(), "{bad}");
        }

        db.put("p3", json!({"title": "Fog", "by": "ada"})).unwrap(); // moves from one value to another
        db.tell("forget p1").unwrap();
        drop(db);
        let db = DB::open_with(&path, indexes).unwrap(); // replayed
        assert_eq!(keys(&db, "get ada linked by by sort by title"), ["p3", "p2"]);
        assert!(keys(&db, "get lin linked by by").is_empty());
        assert!(keys(&db, "get ada linked by editors").is_empty());
    }
}

#[test]
fn telling_in_plain_english() {
    let folder = Folder::new("tell");
    let db = DB::open(folder.file("log")).unwrap();
    db.tell("save josh with name \"Joshua Trommel\" and city.name Vancouver").unwrap();
    db.tell("change josh with city.since 2001 and happy yes").unwrap();
    assert_eq!(
        db.get("josh").unwrap().unwrap(),
        json!({"name": "Joshua Trommel", "city": {"name": "Vancouver", "since": 2001}, "happy": true})
    );
    assert!(db.tell("change nobody with a 1").is_err());
    // a name that looks like a number is still a name
    db.tell("save 1.50 with kind tea").unwrap();
    assert_eq!(keys(&db, "get 1.50"), ["1.50"]);
    assert_eq!(keys(&db, "where key is 1.50"), ["1.50"]);
    // names from outside come in as values too
    let who = [("who", json!("josh"))];
    db.tell_with("change $who with stars 5", &who).unwrap();
    assert_eq!(db.tell_with("forget $who", &who).unwrap(), 1);
    assert_eq!(db.tell("forget 1.50").unwrap(), 1);
    for n in 0..6 {
        db.put(&n.to_string(), json!({"kind": if n % 2 == 0 { "web" } else { "ios" }})).unwrap();
    }
    assert_eq!(db.tell("forget where kind is web").unwrap(), 3);
    assert_eq!(db.tell("forget 1").unwrap(), 1);
    assert_eq!(db.tell("forget 1").unwrap(), 0);
    assert!(db.tell("forget 3 and 5").is_err());
    db.tell("tidy up").unwrap();
    assert_eq!(keys(&db, "count"), ["2"]);
    assert_eq!(db.tell("forget everything").unwrap(), 2);
    assert!(db.tell("everything").is_err());
}

#[test]
fn counting_agrees_with_reading() {
    let folder = Folder::new("count");
    for indexes in [&[][..], &["kind"][..]] {
        let db = DB::open_with(folder.file(&format!("log{}", indexes.len())), indexes).unwrap();
        db.put_all([
            ("flat", json!({"kind": "ios"})),
            ("other", json!({"kind": "web"})),
            ("nested", json!({"kind": "web", "old": {"kind": "ios"}})),
            ("inside", json!({"old": {"kind": "ios"}})),
            ("listed", json!({"kind": ["ios"]})),
            ("quoted", json!({"note": "\"kind\":\"ios\""})),
            ("brace{", json!({"kind": "ios"})),
            ("lookalike", json!({"x\"kind": "ios"})),
            ("accent", json!({"kind": "ios", "name": "café"})),
        ])
        .unwrap();
        assert_eq!(keys(&db, "count where kind is ios"), ["3"]);
        assert_eq!(keys(&db, "where kind is ios").len(), 3);
        db.put("flat", json!({"kind": "web"})).unwrap(); // old lines stop counting
        db.put("late", json!({"kind": "ios"})).unwrap();
        assert_eq!(keys(&db, "count where kind is ios"), ["3"]);
        db.compact().unwrap();
        assert_eq!(keys(&db, "count where kind is ios"), ["3"]);
    }
}

#[test]
fn a_saved_index_never_changes_an_answer() {
    let folder = Folder::new("saved");
    let path = folder.file("log");
    let index = folder.file("log.idx");
    let db = DB::open(&path).unwrap();
    db.put_all((0..50).map(|n| (n.to_string(), json!({"n": n})))).unwrap();
    db.put("café", json!({"n": -1})).unwrap();
    db.forget("7").unwrap();
    drop(db);
    let want = [("0", Some(0)), ("3", Some(3)), ("49", Some(49)), ("café", Some(-1)), ("7", None), ("zzz", None)];
    let check = |db: &DB, note: usize| {
        for (key, n) in want {
            assert_eq!(db.get(key).unwrap(), n.map(|n| json!({"n": n})), "{key} {note}");
        }
    };
    let good = fs::read(&index).unwrap();
    check(&DB::open(&path).unwrap(), 0);
    // Rot each byte of the header, then a sample of the rest; also cut it short.
    for at in (0..48).chain((48..good.len()).step_by(5)) {
        let mut bad = good.clone();
        bad[at] ^= 0x55;
        fs::write(&index, bad).unwrap();
        check(&DB::open(&path).unwrap(), at);
    }
    for wrong in [&b"rubbish"[..], &good[..30], &[]] {
        fs::write(&index, wrong).unwrap();
        check(&DB::open(&path).unwrap(), wrong.len());
    }

    // A disk that rots changes no time stamp. The damage is found before it is handed
    // out, and before anything is written after it.
    drop(DB::open(&path).unwrap());
    fs::remove_file(&index).unwrap();
    drop(DB::open(&path).unwrap());
    let full = fs::read_to_string(&path).unwrap();
    let stamp = fs::metadata(&path).unwrap().modified().unwrap();
    let bad = full.replace("\"n\":49", "\"n\":94");
    fs::write(&path, &bad).unwrap();
    fs::File::options().append(true).open(&path).unwrap().set_modified(stamp).unwrap();
    let db = DB::open(&path).unwrap();
    assert_eq!(db.get("3").unwrap(), Some(json!({"n": 3}))); // this record still checks out
    assert!(db.get("49").is_err());
    assert!(db.put("new", json!({})).is_err());
    assert!(db.ask("count").is_err());
    assert!(db.compact().is_err());
    drop(db);
    assert_eq!(fs::read_to_string(&path).unwrap(), bad);
}

#[test]
fn links_in_the_docs_point_somewhere() {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let mut pages = vec![root.join("README.md")];
    pages.extend(fs::read_dir(root.join("docs")).unwrap().map(|e| e.unwrap().path()));
    for page in pages.iter().filter(|p| p.extension().is_some_and(|e| e == "md")) {
        let text = fs::read_to_string(page).unwrap();
        let links = text.split("](").skip(1).map(|t| t.split(')').next().unwrap());
        let pictures = text.split("src=\"").skip(1).map(|t| t.split('"').next().unwrap());
        for link in links.chain(pictures) {
            let link = link.split('#').next().unwrap();
            if !link.is_empty() && !link.contains("://") && !link.starts_with("mailto:") {
                assert!(page.parent().unwrap().join(link).exists(), "{}: {link}", page.display());
            }
        }
    }
}
