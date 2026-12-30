#!/usr/bin/env python3
"""Your Compass Card stored value, from the terminal.

  fare        print the balance
  fare tui    full screen: r refreshes, q quits
  fare add    open the site to add value
  fare web    the same as a page on http://127.0.0.1:8787

On a Mac it reads through the compasscard.ca tab you are signed in to in Safari.
Elsewhere it shows what the Fare app last saw. It never sees your password.
"""
import curses
import html
import json
import os
import subprocess
import sys
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "fare.json"
SITE = "https://www.compasscard.ca/ManageCards"
LOW = 5.0


def script():
    return (HERE / "shared/balance.js").read_text()


def save(balance):
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps({"balance": balance, "at": time.time()}))


def cached():
    try:
        seen = json.loads(CACHE.read_text())
        float(seen["balance"])
        return seen["balance"], float(seen["at"])
    except (OSError, ValueError, KeyError, TypeError):
        return None


def from_safari():
    # Fetches a fresh copy of the page inside the signed-in tab, so the tab itself does not move.
    page = (
        "(()=>{const x=new XMLHttpRequest();x.open('GET','/ManageCards',false);x.send();"
        "const d=new DOMParser().parseFromString(x.responseText,'text/html');"
        "return (%s\n)(d.body.textContent)})()" % script()
    )
    apple = """on run argv
      tell application "Safari"
        repeat with w in windows
          try
            repeat with t in tabs of w
              if URL of t starts with "https://www.compasscard.ca/" then return do JavaScript (item 1 of argv) in t
            end repeat
          end try
        end repeat
        -- No Compass tab yet: open one behind whatever is in front.
        set home to missing value
        repeat with w in windows
          try
            if home is missing value and (count of tabs of w) > 0 then set home to contents of w
          end try
        end repeat
        if home is missing value then
          make new document with properties {URL:"https://www.compasscard.ca/ManageCards"}
          set t to current tab of front window
        else
          set t to make new tab at end of tabs of home with properties {URL:"https://www.compasscard.ca/ManageCards"}
        end if
        delay 1
        repeat 30 times
          if URL of t starts with "https://www.compasscard.ca/" and (do JavaScript "document.readyState" in t) is "complete" then exit repeat
          delay 0.5
        end repeat
        return do JavaScript (item 1 of argv) in t
      end tell
    end run"""
    try:
        run = subprocess.run(["osascript", "-e", apple, page], capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired:
        return ""
    return run.stdout.strip()


def read():
    """(balance, unix time, what to do about it). Balance is None if never seen."""
    if sys.platform == "darwin":
        balance = from_safari()
        if balance:
            save(balance)
            return balance, time.time(), ""
        hint = "Sign in at compasscard.ca in Safari to refresh."
    else:
        hint = "Open the Fare app to refresh."
    seen = cached()
    return (*seen, hint) if seen else (None, None, hint)


def money(balance):
    return "-$" + balance[1:] if balance.startswith("-") else "$" + balance


def line(balance, at):
    if balance is None:
        return "no balance yet"
    low = " low" if float(balance) < LOW else ""
    old = time.strftime(" (as of %b %d %H:%M)", time.localtime(at)) if time.time() - at > 60 else ""
    return money(balance) + low + old


def tui(screen):
    curses.curs_set(0)
    seen = read()
    while True:
        balance, at, hint = seen
        screen.erase()
        height, width = screen.getmaxyx()
        rows = ["Compass stored value", "", line(balance, at), hint, "", "a add value   r refresh   q quit"]
        for i, text in enumerate(rows):
            y = max(0, height // 2 - 3) + i
            if y < height:
                screen.addnstr(y, max(0, (width - len(text)) // 2), text, max(1, width - 1))
        key = screen.getch()
        if key == ord("q"):
            return
        if key == ord("a"):
            webbrowser.open(SITE)
        if key == ord("r"):
            seen = read()


def page(balance, at, hint):
    tokens = (HERE / "brand/tokens.css").read_text()
    low = balance is not None and float(balance) < LOW
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Fare</title>
<style>{tokens}
body{{margin:0;min-height:100vh;display:grid;place-content:center;gap:var(--s4);padding:var(--s6);background:var(--bg);color:var(--text);font:17px var(--font)}}
main{{min-width:280px;padding:var(--s6);border-radius:var(--radius);color:#fff;background:var({"--low" if low else "--blue"});border-bottom:6px solid var(--yellow)}}
h1{{font-size:56px;margin:var(--s1) 0;font-variant-numeric:tabular-nums}}p{{margin:0}}
a{{display:grid;place-content:center;min-height:var(--control);border-radius:var(--radius);background:#fff;color:var(--blue);font-weight:700;text-decoration:none;margin-top:var(--s6)}}
small{{color:var(--quiet);text-align:center}}</style>
<main><p>Stored value</p><h1>{html.escape(line(balance, at))}</h1><p>{html.escape(hint)}</p>
<a href="{SITE}">Add value</a></main><small>Unofficial. Not made by TransLink.</small>"""


def web(port=8787):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            # The Host check stops another site from reading this by pointing its own name at 127.0.0.1.
            if self.headers.get("Host") not in (f"127.0.0.1:{port}", f"localhost:{port}") or self.path != "/":
                return self.send_error(404)
            body = page(*read()).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    print(f"http://127.0.0.1:{port}  (ctrl-c stops)")
    HTTPServer(("127.0.0.1", port), Handler).serve_forever()


def main(args):
    if args == ["tui"]:
        curses.wrapper(tui)
    elif args == ["add"]:
        webbrowser.open(SITE)
    elif args == ["web"]:
        web()
    elif not args:
        balance, at, hint = read()
        print(line(balance, at))
        if hint:
            print(hint, file=sys.stderr)
        return 0 if balance is not None else 1
    else:
        print(__doc__.strip())
        return 0 if args[0] in ("-h", "--help", "help") else 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except KeyboardInterrupt:
        sys.exit(130)
