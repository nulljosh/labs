#!/usr/bin/env python3
"""Fare for Linux: compasscard.ca with your stored value on top."""
import sys
import tempfile
from pathlib import Path

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("WebKit", "6.0")
from gi.repository import Gdk, Gio, GLib, Gtk, WebKit

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import fare  # the CLI: same cache, same formatting

TEST = "--self-test" in sys.argv
FIXTURE = TEST or "--fixture" in sys.argv  # a local page: no network, no sign-in
if FIXTURE:
    fare.CACHE = Path(tempfile.mkdtemp()) / "fare.json"
code = 1 if TEST else 0


def style():
    """The card colours from brand/tokens.css."""
    css = Gtk.CssProvider()
    css.load_from_string(
        "headerbar { background: #005daa; color: white; min-height: 72px; border-bottom: 6px solid #fcf042; }"
        ".balance { font-weight: bold; font-size: 28px; font-feature-settings: 'tnum'; }"
    )
    Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)


def build(app):
    style()
    data = Path(GLib.get_user_data_dir()) / "fare"
    data.mkdir(parents=True, exist_ok=True)
    session = WebKit.NetworkSession.new(str(data), str(Path(GLib.get_user_cache_dir()) / "fare-web"))
    session.get_cookie_manager().set_persistent_storage(
        str(data / "cookies.sqlite"), WebKit.CookiePersistentStorage.SQLITE
    )
    view = WebKit.WebView(network_session=session)

    seen = fare.cached()
    label = Gtk.Label(label=fare.money(seen[0]) if seen else "Sign in to see your balance")
    label.add_css_class("balance")
    header = Gtk.HeaderBar(title_widget=label)
    for icon, action in (("go-previous-symbolic", view.go_back), ("view-refresh-symbolic", view.reload)):
        button = Gtk.Button(icon_name=icon)
        button.connect("clicked", lambda _, act=action: act())
        button.set_tooltip_text("Back" if "previous" in icon else "Reload")
        header.pack_start(button)
    add = Gtk.Button(label="Add value")
    add.connect("clicked", lambda _: view.evaluate_javascript(
        "document.querySelector('[id$=btnAddValue]')?.click()", -1, None, None, None, None))
    header.pack_end(add)

    def got(view, result):
        global code
        value = view.evaluate_javascript_finish(result).to_string()
        if value:
            fare.save(value)
            label.set_label(fare.money(value))
        if TEST:
            code = 0 if label.get_label() == "$12.40" else 1
            app.quit()

    def loaded(view, event):
        if event != WebKit.LoadEvent.FINISHED:
            return
        if GLib.Uri.parse(view.get_uri(), GLib.UriFlags.NONE).get_host() != "www.compasscard.ca":
            return
        view.evaluate_javascript(f"({fare.script()}\n)(document.body.innerText)", -1, None, None, None, got)

    view.connect("load-changed", loaded)
    window = Gtk.ApplicationWindow(application=app, title="Fare", default_width=480, default_height=800)
    window.set_titlebar(header)
    window.set_child(view)
    window.present()

    if FIXTURE:
        view.load_html("<h2>Stored Value</h2><p>$12.40</p>", fare.SITE)
        if TEST:
            GLib.timeout_add_seconds(60, app.quit)
    else:
        view.load_uri(fare.SITE)


application = Gtk.Application(application_id="com.nulljosh.fare", flags=Gio.ApplicationFlags.NON_UNIQUE)
application.connect("activate", build)
application.run(None)
if TEST:
    print("linux self-test", "ok" if code == 0 else "FAILED")
sys.exit(code)
