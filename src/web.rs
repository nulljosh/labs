//! The browser demo's way in: JSON in, JSON out, on a pretend disk.

use crate::{json, sys, Result, Value, DB};
use std::cell::RefCell;
use std::path::Path;

const LOG: &str = "demo.log";

thread_local! {
    static DEMO: RefCell<Option<DB>> = RefCell::default();
    static OUT: RefCell<Vec<u8>> = RefCell::default();
}

fn seed(db: &DB) -> Result<()> {
    for sentence in ["save pan with kind ios and stars 5", "save nimble with kind web and stars 3",
                     "change nimble with stars 4"] {
        db.tell(sentence)?;
    }
    Ok(())
}

fn fresh() -> Result<DB> {
    sys::write_file(Path::new(LOG), Vec::new());
    sys::write_file(Path::new("demo.log.idx"), Vec::new());
    let db = DB::open(LOG)?;
    seed(&db)?;
    Ok(db)
}

// Each line of the file, and whether anything still points at it.
fn view(db: &DB) -> Result<Value> {
    let spots = db.spots()?;
    let mut at = 0;
    let lines: Vec<Value> = sys::read_file(Path::new(LOG))
        .split_inclusive(|&b| b == b'\n')
        .map(|line| {
            let live = spots.iter().any(|&(_, start, _)| at < start && start < at + line.len() as u64);
            at += line.len() as u64;
            json!([String::from_utf8_lossy(line).trim_end().replace('\t', "  "), live, !line.ends_with(b"\n")])
        })
        .collect();
    Ok(Value::Array(lines))
}

fn handle(db: &mut Option<DB>, what: &str, text: &str) -> Result<Value> {
    if db.is_none() || what == "reset" {
        *db = None;
        *db = Some(fresh()?);
    }
    let said = match what {
        "say" => {
            let open = db.as_ref().unwrap();
            let first = text.split_whitespace().next().unwrap_or("").to_ascii_lowercase();
            match first.as_str() {
                "save" | "add" | "put" | "change" | "forget" | "delete" | "remove" => {
                    let n = open.tell(text)?;
                    format!("Done. {n} changed, by adding a line.")
                }
                "tidy" | "compact" => {
                    open.tell(text)?;
                    "Tidied. Only the lines still in use are left.".into()
                }
                _ => open.ask(text)?.to_string(),
            }
        }
        "crash" => {
            // half a line, as a power cut would leave it
            let mut bytes = sys::read_file(Path::new(LOG));
            bytes.extend_from_slice(b"9c1f04ab\t[\"half\",{\"wr");
            *db = None;
            sys::write_file(Path::new("demo.log.idx"), Vec::new());
            sys::write_file(Path::new(LOG), bytes);
            *db = Some(DB::open(LOG)?);
            "The power died halfway through a write. Yoho reopened and cut off the broken line.".into()
        }
        _ => String::new(),
    };
    Ok(json!({"said": said, "lines": view(db.as_ref().unwrap())?}))
}

#[no_mangle]
pub extern "C" fn yoho_alloc(len: usize) -> *mut u8 {
    Box::into_raw(vec![0u8; len].into_boxed_slice()) as *mut u8
}

/// Takes `["say", "count"]` in the memory from `yoho_alloc`, gives back the answer's length.
///
/// # Safety
/// `ptr` and `len` must come from one `yoho_alloc` call.
#[no_mangle]
pub unsafe extern "C" fn yoho_run(ptr: *mut u8, len: usize) -> usize {
    let input = Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len));
    let (what, text): (String, String) = serde_json::from_slice(&input).unwrap_or_default();
    let answer = DEMO.with(|demo| {
        let mut db = demo.borrow_mut();
        handle(&mut db, &what, &text).unwrap_or_else(|e| {
            let lines = db.as_ref().and_then(|db| view(db).ok()).unwrap_or_default();
            json!({"said": e.to_string(), "lines": lines, "failed": true})
        })
    });
    OUT.with(|out| {
        *out.borrow_mut() = answer.to_string().into_bytes();
        out.borrow().len()
    })
}

#[no_mangle]
pub extern "C" fn yoho_answer() -> *const u8 {
    OUT.with(|out| out.borrow().as_ptr())
}
