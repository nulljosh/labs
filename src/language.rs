//! Plain English in, documents out. See docs/LANGUAGE.md.

use crate::{dig, say, term, terms, Error, Result, DB};
use serde_json::{Map, Value};
use std::cmp::Ordering;
use std::collections::{BTreeSet, HashSet};

// --- Words -------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq)]
enum Token {
    Word(String),
    Text(String),
    Name(String),
    Sign(String),
}

fn tokens(sentence: &str) -> Result<Vec<Token>> {
    let mut out = Vec::new();
    let mut rest = sentence.trim();
    while let Some(first) = rest.chars().next() {
        let used = match first {
            ',' | '[' | ']' | '|' | '=' => {
                out.push(Token::Sign(first.into()));
                1
            }
            '<' | '>' | '!' => {
                let two = rest[1..].starts_with('=');
                out.push(Token::Sign(rest[..1 + two as usize].into()));
                1 + two as usize
            }
            '"' => {
                let mut read = serde_json::Deserializer::from_str(rest).into_iter::<String>();
                match read.next() {
                    Some(Ok(text)) => out.push(Token::Text(text)),
                    _ => return say(format!("this quote never closes: {rest}")),
                }
                read.byte_offset()
            }
            '\'' => {
                let Some(end) = rest[1..].find('\'') else { return say(format!("this quote never closes: {rest}")) };
                out.push(Token::Text(rest[1..1 + end].into()));
                end + 2
            }
            _ => {
                let end = rest
                    .find(|c: char| c.is_whitespace() || ",[]|=<>!\"".contains(c))
                    .unwrap_or(rest.len());
                match rest[..end].strip_prefix('$') {
                    Some(name) => out.push(Token::Name(name.into())),
                    None => out.push(Token::Word(rest[..end].into())),
                }
                end
            }
        };
        rest = rest[used..].trim_start();
    }
    Ok(out)
}

struct Reader<'a> {
    tokens: Vec<Token>,
    at: usize,
    args: &'a [(&'a str, Value)],
}

impl<'a> Reader<'a> {
    fn new(sentence: &str, args: &'a [(&'a str, Value)]) -> Result<Self> {
        let mut tokens = tokens(sentence)?;
        // a full stop or a question mark at the end is just good manners
        if let Some(Token::Word(last)) = tokens.last_mut() {
            let kept = last.trim_end_matches(['.', '?']).len();
            last.truncate(kept);
            if kept == 0 {
                tokens.pop();
            }
        }
        Ok(Reader { tokens, at: 0, args })
    }

    fn peek(&self, ahead: usize) -> Option<&Token> {
        self.tokens.get(self.at + ahead)
    }

    fn done(&self) -> bool {
        self.at >= self.tokens.len()
    }

    /// Is the word `ahead` this one? Capitals don't matter for the language's own words.
    fn is(&self, ahead: usize, word: &str) -> bool {
        match self.peek(ahead) {
            Some(Token::Word(w)) => w.eq_ignore_ascii_case(word),
            Some(Token::Sign(s)) => s == word,
            _ => false,
        }
    }

    /// Takes these words if they come next, all of them or none.
    fn take(&mut self, words: &str) -> bool {
        let count = words.split(' ').count();
        let found = words.split(' ').enumerate().all(|(n, w)| self.is(n, w));
        if found {
            self.at += count;
        }
        found
    }

    fn any(&mut self, choices: &[&str]) -> bool {
        choices.iter().any(|c| self.take(c))
    }

    fn next(&mut self) -> Result<Token> {
        let token = self.tokens.get(self.at).cloned();
        self.at += 1;
        token.ok_or(Error::Say("the sentence stops too soon".into()))
    }

    fn arg(&self, name: &str) -> Result<Value> {
        match self.args.iter().find(|(n, _)| *n == name) {
            Some((_, value)) => Ok(value.clone()),
            None => say(format!("no value given for ${name}")),
        }
    }

    // A document's name is text, even when it looks like a number.
    fn named(&mut self) -> Result<Value> {
        match self.peek(0) {
            Some(Token::Word(_)) => Ok(Value::String(self.name("a name")?)),
            _ => self.value(),
        }
    }

    fn name(&mut self, what: &str) -> Result<String> {
        match self.next()? {
            Token::Word(w) | Token::Text(w) => Ok(w),
            Token::Name(n) => match self.arg(&n)? {
                Value::String(s) => Ok(s),
                _ => say(format!("${n} has to be text to name something")),
            },
            other => say(format!("expected {what}, got {}", spoken(&other))),
        }
    }

    fn value(&mut self) -> Result<Value> {
        if self.take("[") {
            let mut items = Vec::new();
            while !self.take("]") {
                if !items.is_empty() && !self.take(",") {
                    return say("a list looks like [1, 2]");
                }
                items.push(self.value()?);
            }
            return Ok(Value::Array(items));
        }
        Ok(match self.next()? {
            Token::Text(t) => Value::String(t),
            // handed over as a value, never read as words
            Token::Name(n) => self.arg(&n)?,
            Token::Word(w) => match w.as_str() {
                "true" | "yes" => Value::Bool(true),
                "false" | "no" => Value::Bool(false),
                "null" | "nothing" => Value::Null,
                _ => match serde_json::from_str::<Value>(&w) {
                    Ok(n @ Value::Number(_)) => n,
                    _ => Value::String(w), // a bare word is just text
                },
            },
            sign => return say(format!("expected a value, got {}", spoken(&sign))),
        })
    }
}

fn spoken(token: &Token) -> String {
    match token {
        Token::Word(s) | Token::Text(s) | Token::Sign(s) => format!("{s:?}"),
        Token::Name(n) => format!("${n}"),
    }
}

// --- Asking ------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq)]
enum Op {
    Is,
    IsNot,
    Under,
    AtMost,
    Over,
    AtLeast,
    OneOf,
    Has,
}

// Longest first, so "is at least" is not read as "is".
const OPS: &[(&str, Op)] = &[
    ("is not", Op::IsNot),
    ("is at least", Op::AtLeast),
    ("is at most", Op::AtMost),
    ("is more than", Op::Over),
    ("is less than", Op::Under),
    ("is over", Op::Over),
    ("is above", Op::Over),
    ("is under", Op::Under),
    ("is below", Op::Under),
    ("is one of", Op::OneOf),
    ("is in", Op::OneOf),
    ("is", Op::Is),
    ("at least", Op::AtLeast),
    ("at most", Op::AtMost),
    ("more than", Op::Over),
    ("less than", Op::Under),
    ("over", Op::Over),
    ("above", Op::Over),
    ("under", Op::Under),
    ("below", Op::Under),
    ("has", Op::Has),
    ("=", Op::Is),
    ("!=", Op::IsNot),
    ("<=", Op::AtMost),
    (">=", Op::AtLeast),
    ("<", Op::Under),
    (">", Op::Over),
];

struct Test {
    path: String,
    op: Op,
    want: Value,
}

enum Step {
    Where(Vec<Vec<Test>>), // an "or" of "and"s
    Follow(String),
    LinkedBy(String),
    Sort(String, bool),
    First(usize),
    Show(Vec<String>),
    Count,
}

fn starts_step(read: &Reader) -> bool {
    ["where", "follow", "sort", "sorted", "first", "show", "count", "then"].iter().any(|w| read.is(0, w))
        || (read.is(0, "linked") && read.is(1, "by"))
}

fn test(read: &mut Reader) -> Result<Test> {
    let path = read.name("a field")?;
    let path = if path == "key" { "_key".into() } else { path };
    let Some(&(_, op)) = OPS.iter().find(|(words, _)| read.take(words)) else {
        return say(format!("after {path:?} say: is, is not, over, under, at least, at most, has or is one of"));
    };
    let one = |read: &mut Reader| if path == "_key" { read.named() } else { read.value() };
    let want = if op == Op::OneOf && !read.is(0, "[") && !matches!(read.peek(0), Some(Token::Name(_))) {
        let mut items = vec![one(read)?];
        while (read.is(0, ",") || read.is(0, "or")) && read.peek(1).is_some() {
            read.at += 1;
            items.push(one(read)?);
        }
        Value::Array(items)
    } else {
        one(read)?
    };
    Ok(Test { path, op, want })
}

fn fields(read: &mut Reader) -> Result<Vec<String>> {
    let mut out = vec![read.name("a field")?];
    loop {
        let mark = read.at;
        if !read.any(&[",", "and"]) || starts_step(read) || read.done() {
            read.at = mark;
            return Ok(out);
        }
        out.push(read.name("a field")?);
    }
}

fn parse(sentence: &str, args: &[(&str, Value)]) -> Result<Vec<Step>> {
    let mut read = Reader::new(sentence, args)?;
    if read.done() {
        return say("say what you want, for example: everything");
    }
    if ["save", "add", "put", "change", "forget", "delete", "remove", "tidy"].iter().any(|w| read.is(0, w)) {
        return say("that changes things: tell it, don't ask it");
    }
    let (mut steps, mut last) = (Vec::new(), None);
    read.any(&["find", "get", "ask", "list"]);
    // "count where ..." and "show title where ..." say the ending first
    if read.take("count") {
        last = Some(Step::Count);
    } else if read.take("show") {
        if !read.any(&["everything", "all"]) {
            last = Some(Step::Show(fields(&mut read)?));
        }
    }
    let all = read.any(&["everything", "all"]);
    // "get pan": one word on its own is a key
    if !all && !read.done() && !starts_step(&read) && !read.is(0, ",") && !read.is(0, "|") {
        let want = read.named()?;
        steps.push(Step::Where(vec![vec![Test { path: "_key".into(), op: Op::Is, want }]]));
    }
    while !read.done() {
        if read.any(&[",", "|", "then", "and"]) {
            continue;
        }
        if matches!(steps.last(), Some(Step::Show(_) | Step::Count)) {
            return say("show and count end a sentence");
        }
        steps.push(if read.take("where") {
            let mut groups = vec![vec![test(&mut read)?]];
            loop {
                let mark = read.at;
                let or = read.take("or");
                if !(or || read.take("and")) || starts_step(&read) {
                    read.at = mark;
                    break;
                }
                if or {
                    groups.push(Vec::new());
                }
                groups.last_mut().unwrap().push(test(&mut read)?);
            }
            Step::Where(groups)
        } else if read.take("follow") {
            Step::Follow(read.name("a field")?)
        } else if read.take("linked by") {
            Step::LinkedBy(read.name("a field")?)
        } else if read.any(&["sort by", "sorted by"]) {
            let path = read.name("a field")?;
            let path = if path == "key" { "_key".into() } else { path };
            read.take(",");
            let down = read.any(&["highest first", "backwards", "descending", "desc"]);
            if !down {
                read.any(&["lowest first", "ascending", "asc"]);
            }
            Step::Sort(path, down)
        } else if read.take("first") {
            match read.value()?.as_u64() {
                Some(n) => Step::First(n as usize),
                None => return say("first takes a whole number"),
            }
        } else if read.take("show") {
            Step::Show(fields(&mut read)?)
        } else if read.take("count") {
            Step::Count
        } else {
            let word = spoken(&read.next()?);
            return say(format!("don't know {word}: use where, follow, linked by, sort by, first, show or count"));
        });
    }
    if let Some(last) = last {
        if matches!(steps.last(), Some(Step::Show(_) | Step::Count)) {
            return say("show and count end a sentence");
        }
        steps.push(last);
    }
    Ok(steps)
}

fn same(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => a.as_f64() == b.as_f64(),
        (Value::Array(a), Value::Array(b)) => a.len() == b.len() && a.iter().zip(b).all(|(a, b)| same(a, b)),
        (Value::Object(a), Value::Object(b)) => {
            a.len() == b.len() && a.iter().all(|(k, v)| b.get(k).is_some_and(|w| same(v, w)))
        }
        _ => a == b,
    }
}

// Comparing the wrong kinds is no answer, and never an error.
fn compare(a: &Value, b: &Value) -> Option<Ordering> {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => a.as_f64()?.partial_cmp(&b.as_f64()?),
        (Value::String(a), Value::String(b)) => Some(a.cmp(b)),
        _ => None,
    }
}

impl Test {
    fn passes(&self, doc: &Value) -> bool {
        let value = dig(doc, &self.path);
        let order = || compare(value, &self.want);
        match self.op {
            Op::Is => same(value, &self.want),
            Op::IsNot => !same(value, &self.want),
            Op::Under => order() == Some(Ordering::Less),
            Op::Over => order() == Some(Ordering::Greater),
            Op::AtMost => matches!(order(), Some(Ordering::Less | Ordering::Equal)),
            Op::AtLeast => matches!(order(), Some(Ordering::Greater | Ordering::Equal)),
            Op::OneOf => self.want.as_array().is_some_and(|many| many.iter().any(|w| same(value, w))),
            Op::Has => match (value, &self.want) {
                (Value::Array(items), want) => items.iter().any(|v| same(v, want)),
                (Value::String(text), Value::String(part)) => text.contains(part.as_str()),
                _ => false,
            },
        }
    }
}

// One order for mixed kinds: numbers, then text, then the rest.
fn order(a: &Value, b: &Value) -> Ordering {
    let rank = |v: &Value| match v {
        Value::Number(_) => 0,
        Value::String(_) => 1,
        _ => 2,
    };
    rank(a).cmp(&rank(b)).then_with(|| compare(a, b).unwrap_or_else(|| a.to_string().cmp(&b.to_string())))
}

// --- Reading what a sentence needs, and no more ------------------------------

/// What `ask` gives back.
#[derive(Debug, PartialEq)]
pub enum Answer {
    Count(usize),
    /// Key and document. After `show`, the document holds only those fields.
    Docs(Vec<(String, Value)>),
}

// The text a record must hold if a field equals this value, because we wrote it.
// A key and a dotted path are not written that way, so for those look for the value alone.
fn needle(path: &str, value: &str) -> Vec<u8> {
    let text = Value::from(value).to_string();
    if path == "_key" || path.contains('.') {
        text.into_bytes()
    } else {
        format!("{}:{text}", Value::from(path)).into_bytes()
    }
}

// A record with an escape or a second brace can hold a field's bytes without holding the field.
fn odd(record: &[u8]) -> bool {
    memchr::memchr(b'\\', record).is_some() || memchr::memchr_iter(b'{', record).nth(1).is_some()
}

struct Source<'a> {
    view: &'a [u8],
    index: &'a std::collections::BTreeMap<String, (u64, u32)>,
    by: &'a std::collections::HashMap<String, std::collections::HashMap<String, BTreeSet<String>>>,
}

type Docs<'a> = Box<dyn Iterator<Item = (&'a str, Value)> + 'a>;
type Records<'a> = Box<dyn Iterator<Item = (&'a str, &'a [u8])> + 'a>;

impl<'a> Source<'a> {
    fn record(&self, (at, size): (u64, u32)) -> &'a [u8] {
        &self.view[at as usize..at as usize + size as usize]
    }

    fn read(&self, keys: BTreeSet<&'a str>) -> Docs<'a> {
        let records: Vec<_> = keys.into_iter().map(|k| (k, self.record(self.index[k]))).collect();
        Box::new(records.into_iter().filter_map(|(k, r)| crate::doc_of(r).map(|(_, d)| (k, d))))
    }

    // The planner: with no "or", a key or an index narrows what has to be read.
    fn candidates(&self, tests: &[Test]) -> Records<'a> {
        let (index, view) = (self.index, self.view);
        let pair = move |(k, &(at, size)): (&'a String, &'a (u64, u32))| {
            (k.as_str(), &view[at as usize..at as usize + size as usize])
        };
        let equal = tests.iter().filter(|t| t.op == Op::Is);
        if let Some(t) = equal.clone().find(|t| t.path == "_key") {
            let found = t.want.as_str().and_then(|k| index.get_key_value(k));
            return Box::new(found.into_iter().map(pair));
        }
        let narrow = equal
            .filter(|t| !t.want.is_array() && !t.want.is_object())
            .filter_map(|t| self.by.get(&t.path).map(|values| values.get(&term(&t.want))))
            .min_by_key(|keys| keys.map_or(0, BTreeSet::len));
        match narrow {
            Some(keys) => {
                let keys = keys.into_iter().flatten();
                Box::new(keys.filter_map(move |k| index.get_key_value(k)).map(pair))
            }
            None => Box::new(index.iter().map(pair)),
        }
    }

    // Records that hold every needle. Nothing is unpacked yet, and it is all lazy.
    fn start(&self, groups: Option<&[Vec<Test>]>) -> Records<'a> {
        let tests: &[Test] = match groups {
            Some([one]) => one,
            _ => &[],
        };
        let mut records = self.candidates(tests);
        for t in tests.iter().filter(|t| t.op == Op::Is) {
            if let Value::String(value) = &t.want {
                let needle = needle(&t.path, value);
                let find = memchr::memmem::Finder::new(&needle).into_owned();
                records = Box::new(records.filter(move |(_, r)| find.find(r).is_some()));
            }
        }
        records
    }

    fn run(&self, steps: &'a [Step]) -> Answer {
        let groups = match steps.first() {
            Some(Step::Where(groups)) => Some(groups.as_slice()),
            _ => None,
        };
        // `count where field is text`: in a flat record with no escapes, the bytes being there is the answer
        if let (Some([tests]), [_, Step::Count]) = (groups, steps) {
            if let [t @ Test { op: Op::Is, want: Value::String(_), .. }] = tests.as_slice() {
                if t.path != "_key" && !t.path.contains('.') {
                    let records = self.start(groups);
                    let count = records
                        .filter(|(_, r)| !odd(r) || crate::doc_of(r).is_some_and(|(_, d)| t.passes(&d)))
                        .count();
                    return Answer::Count(count);
                }
            }
        }
        let mut docs: Docs<'a> = Box::new(self.start(groups).filter_map(|(k, r)| {
            let (_, mut doc) = crate::doc_of(r)?;
            doc.as_object_mut()?.insert("_key".into(), k.into());
            Some((k, doc))
        }));
        for step in steps {
            docs = match step {
                Step::Where(groups) => {
                    Box::new(docs.filter(move |(_, d)| groups.iter().any(|g| g.iter().all(|t| t.passes(d)))))
                }
                Step::Follow(field) => {
                    let keys = docs
                        .flat_map(|(_, d)| {
                            let found: Vec<_> = terms(dig(&d, field))
                                .iter()
                                .filter_map(|v| v.as_str())
                                .filter_map(|k| self.index.get_key_value(k).map(|(k, _)| k.as_str()))
                                .collect();
                            found
                        })
                        .collect();
                    keyed(self.read(keys))
                }
                Step::LinkedBy(field) => {
                    let targets: HashSet<&str> = docs.map(|(k, _)| k).collect();
                    match self.by.get(field) {
                        Some(values) => {
                            let keys = targets
                                .iter()
                                .filter_map(|t| values.get(&term(&Value::from(*t))))
                                .flatten()
                                .filter_map(|k| self.index.get_key_value(k).map(|(k, _)| k.as_str()))
                                .collect();
                            keyed(self.read(keys))
                        }
                        None => {
                            let all = keyed(self.read(self.index.keys().map(String::as_str).collect()));
                            Box::new(all.filter(move |(_, d)| {
                                terms(dig(d, field)).iter().any(|v| v.as_str().is_some_and(|s| targets.contains(s)))
                            }))
                        }
                    }
                }
                Step::Sort(path, down) => {
                    let (mut have, missing): (Vec<_>, Vec<_>) = docs.partition(|(_, d)| !dig(d, path).is_null());
                    have.sort_by(|(_, a), (_, b)| {
                        let found = order(dig(a, path), dig(b, path));
                        if *down { found.reverse() } else { found }
                    });
                    Box::new(have.into_iter().chain(missing)) // missing goes last, both ways
                }
                Step::First(n) => Box::new(docs.take(*n)),
                Step::Show(paths) => Box::new(docs.map(move |(k, d)| {
                    let shown: Map<String, Value> = paths.iter().map(|p| (p.clone(), dig(&d, p).clone())).collect();
                    (k, Value::Object(shown))
                })),
                Step::Count => return Answer::Count(docs.count()),
            };
        }
        let shown = matches!(steps.last(), Some(Step::Show(_)));
        Answer::Docs(
            docs.map(|(k, mut d)| {
                if !shown {
                    if let Some(map) = d.as_object_mut() {
                        map.shift_remove("_key");
                    }
                }
                (k.to_string(), d)
            })
            .collect(),
        )
    }
}

fn keyed(docs: Docs<'_>) -> Docs<'_> {
    Box::new(docs.map(|(k, mut d)| {
        if let Some(map) = d.as_object_mut() {
            map.insert("_key".into(), k.into());
        }
        (k, d)
    }))
}

// --- Telling -----------------------------------------------------------------

// `kind ios and stars 5`, with "is" if you like: a field, then its value.
fn pairs(read: &mut Reader, doc: &mut Map<String, Value>) -> Result<()> {
    while !read.done() {
        if read.any(&[",", "and"]) {
            continue;
        }
        let path = read.name("a field")?;
        read.any(&["is", "="]);
        let value = read.value()?;
        // city.name London -> {"city": {"name": "London"}}
        let mut parts: Vec<&str> = path.split('.').collect();
        let field = parts.pop().unwrap();
        let mut at = &mut *doc;
        for part in parts {
            let next = at.entry(part).or_insert_with(|| Value::Object(Map::new()));
            if !next.is_object() {
                *next = Value::Object(Map::new());
            }
            at = next.as_object_mut().unwrap();
        }
        at.insert(field.into(), value);
    }
    Ok(())
}

fn merge(old: &mut Map<String, Value>, new: Map<String, Value>) {
    for (field, value) in new {
        match (old.get_mut(&field), value) {
            (Some(Value::Object(old)), Value::Object(new)) => merge(old, new),
            (_, value) => {
                old.insert(field, value);
            }
        }
    }
}

impl DB {
    /// Ask in plain English. Never changes anything.
    ///
    /// `db.ask("count where kind is ios")`
    pub fn ask(&self, sentence: &str) -> Result<Answer> {
        self.ask_with(sentence, &[])
    }

    /// Ask with values that came from somewhere else: `$who` takes the value named "who",
    /// and is never read as words.
    pub fn ask_with(&self, sentence: &str, args: &[(&str, Value)]) -> Result<Answer> {
        let steps = parse(sentence, args)?;
        let mut state = crate::hold(&self.state);
        let (view, index, by) = state.view()?;
        Ok(Source { view, index, by }.run(&steps))
    }

    /// Change things in plain English. Says how many documents changed.
    ///
    /// `save pan with kind ios`, `change pan with stars 5`, `forget pan`,
    /// `forget where kind is web`, `tidy up`
    pub fn tell(&self, sentence: &str) -> Result<usize> {
        self.tell_with(sentence, &[])
    }

    pub fn tell_with(&self, sentence: &str, args: &[(&str, Value)]) -> Result<usize> {
        let mut read = Reader::new(sentence, args)?;
        if read.any(&["tidy up", "tidy", "compact"]) && read.done() {
            self.compact()?;
            return Ok(0);
        }
        let change = read.take("change");
        if change || read.any(&["save", "add", "put"]) {
            let key = read.name("a name to save it under")?;
            read.take("with");
            let mut new = Map::new();
            pairs(&mut read, &mut new)?;
            let _one = change.then(|| crate::hold(&self.changing));
            let doc = if change {
                let Some(Value::Object(mut old)) = self.get(&key)? else {
                    return say(format!("there is no {key:?} to change"));
                };
                merge(&mut old, new);
                old
            } else {
                new
            };
            self.put(&key, Value::Object(doc))?;
            return Ok(1);
        }
        if read.any(&["forget", "delete", "remove"]) {
            let keys = if read.is(0, "where") || read.any(&["everything", "all"]) {
                let rest: Vec<_> = read.tokens[read.at..].to_vec();
                match rest.first() {
                    None => self.keys()?,
                    Some(Token::Word(w)) if w.eq_ignore_ascii_case("where") => {
                        // the same words as asking, so read them the same way
                        let from = sentence.to_ascii_lowercase().find("where").unwrap_or(0);
                        match self.ask_with(&sentence[from..], args)? {
                            Answer::Docs(docs) => docs.into_iter().map(|(k, _)| k).collect(),
                            Answer::Count(_) => return say("forget needs documents, not a count"),
                        }
                    }
                    _ => return say("say: forget where field is value"),
                }
            } else {
                let key = read.name("what to forget")?;
                if !read.done() {
                    return say("forget one name, or: forget where field is value");
                }
                if self.get(&key)?.is_none() { Vec::new() } else { vec![key] }
            };
            let count = keys.len();
            self.put_all(keys.into_iter().map(|k| (k, Value::Null)))?;
            return Ok(count);
        }
        say("start with save, change, forget or tidy up")
    }
}

// --- Saying it back ----------------------------------------------------------

/// A value the way you would type it.
pub fn show(value: &Value) -> String {
    match value {
        Value::String(s) if !s.is_empty() && s.chars().all(|c| c.is_alphanumeric() || "_-.".contains(c))
            && !matches!(s.as_str(), "true" | "false" | "yes" | "no" | "null" | "nothing")
            && s.parse::<f64>().is_err() => s.clone(),
        Value::Null => "nothing".into(),
        Value::Array(items) => format!("[{}]", items.iter().map(show).collect::<Vec<_>>().join(", ")),
        Value::Object(map) => {
            map.iter().map(|(k, v)| format!("{k} {}", show(v))).collect::<Vec<_>>().join(", ")
        }
        other => other.to_string(),
    }
}

impl std::fmt::Display for Answer {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        match self {
            Answer::Count(n) => write!(f, "{n}"),
            Answer::Docs(docs) if docs.is_empty() => write!(f, "nothing"),
            Answer::Docs(docs) => {
                let lines: Vec<_> = docs.iter().map(|(k, d)| format!("{k}: {}", show(d))).collect();
                write!(f, "{}", lines.join("\n"))
            }
        }
    }
}
