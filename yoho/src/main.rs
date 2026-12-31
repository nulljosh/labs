//! `yoho apps.log "count where kind is ios"`, or leave the sentence off to keep talking.

use std::io::{BufRead, IsTerminal, Write};
use yoho::{Result, Value, DB};

const HELP: &str = "\
yoho <file> [sentence]

  save pan with kind ios and stars 5
  change pan with stars 4
  forget pan
  forget where kind is web
  get pan
  everything
  count where kind is ios
  where stars over 3 sort by stars highest first, first 5, show title
  where name is Ada, linked by author
  tidy up";

fn run(db: &DB, sentence: &str) -> Result<String> {
    let first = sentence.split_whitespace().next().unwrap_or("").to_ascii_lowercase();
    Ok(match first.as_str() {
        "save" | "add" | "put" | "change" | "forget" | "delete" | "remove" | "tidy" | "compact" => {
            match db.tell(sentence)? {
                _ if first == "tidy" || first == "compact" => "tidied".into(),
                1 => "done".into(),
                n => format!("done, {n} documents"),
            }
        }
        _ => db.ask(sentence)?.to_string(),
    })
}

fn fail(e: yoho::Error) -> ! {
    eprintln!("yoho: {e}");
    std::process::exit(1)
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.first().map_or(true, |a| a == "-h" || a == "--help") {
        println!("{HELP}");
        return;
    }
    let db = DB::open(&args[0]).unwrap_or_else(|e| fail(e));
    if args.len() > 1 {
        // the shell strips quotes, so put them back around any word that held spaces
        let sentence = match &args[1..] {
            [one] => one.clone(),
            many => {
                let quoted = |a: &String| if a.contains(' ') { Value::from(a.as_str()).to_string() } else { a.clone() };
                many.iter().map(quoted).collect::<Vec<_>>().join(" ")
            }
        };
        match run(&db, &sentence) {
            Ok(said) => println!("{said}"),
            Err(e) => {
                drop(db);
                fail(e);
            }
        }
        return;
    }
    let talking = std::io::stdin().is_terminal();
    let prompt = || {
        if talking {
            print!("> ");
            let _ = std::io::stdout().flush();
        }
    };
    prompt();
    for line in std::io::stdin().lock().lines().map_while(std::result::Result::ok) {
        match line.trim() {
            "" => {}
            "quit" | "exit" | "bye" => break,
            "help" => println!("{HELP}"),
            sentence => match run(&db, sentence) {
                Ok(said) => println!("{said}"),
                Err(e) => println!("{e}"),
            },
        }
        prompt();
    }
}
