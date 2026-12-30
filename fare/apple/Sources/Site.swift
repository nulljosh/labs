import SwiftUI
import WebKit

struct Card: Codable, Equatable {
    var balance = "", lastUsed = "", autoload = "", noPass = false
    var amount: Double? { Double(balance) }
}

struct Feature: Codable, Identifiable, Hashable {
    var group, title, icon, path: String
    var tap: String?   // opens a flow the person finishes
    var show: String?  // acts at once on the site, so only scrolled to
    var id: String { title }

    /// Runs on the loaded page.
    var script: String {
        if let tap { return "document.querySelector('\(tap)')?.click()" }
        if let show { return "document.querySelector('\(show)')?.scrollIntoView({block:'center'})" }
        return ""
    }
}

func resource(_ name: String, _ ext: String) -> String {
    try! String(contentsOf: Bundle.main.url(forResource: name, withExtension: ext)!, encoding: .utf8)
}

@MainActor @Observable
final class Site {
    enum State { case loading, ready, signedOut, blocked(String) }
    static let origin = "https://www.compasscard.ca"
    static let features = try! JSONDecoder().decode([Feature].self, from: Data(resource("features", "json").utf8))
    /// text of the page -> the card as JSON
    static let reader = "(t => JSON.stringify({balance: (\(resource("balance", "js"))\n)(t), ...(\(resource("card", "js"))\n)(t)}))"

    var card: Card?
    var state = State.loading

    init() {
        if let data = UserDefaults.standard.data(forKey: "card") { card = try? JSONDecoder().decode(Card.self, from: data) }
    }

    func take(_ json: String) {
        guard let found = try? JSONDecoder().decode(Card.self, from: Data(json.utf8)), found.amount != nil else { return }
        card = found
        state = .ready
        UserDefaults.standard.set(Data(json.utf8), forKey: "card")
    }

    #if os(macOS)
    /// Safari is already signed in, so Safari does the browsing and Fare reads the answer.
    func refresh() async {
        state = .loading
        let js = """
        (() => { const x = new XMLHttpRequest(); x.open('GET', '/ManageCards', false); x.send();
        if (/SignIn/i.test(x.responseURL)) return 'signedOut';
        return \(Self.reader)(new DOMParser().parseFromString(x.responseText, 'text/html').body.textContent) })()
        """
        let (out, error) = await Self.safari("read", "/ManageCards", js)
        if out == "signedOut" { state = .signedOut; return }
        take(out)
        if case .ready = state { return }
        state = error.isEmpty ? .signedOut : .blocked(error)
    }

    func open(_ feature: Feature?) async {
        _ = await Self.safari("open", feature?.path ?? "/ManageCards", feature?.script ?? "")
    }

    private static let bridge = """
    on run argv
      set {mode, address, js} to {item 1 of argv, item 2 of argv, item 3 of argv}
      tell application "Safari"
        set {t, home} to {missing value, missing value}
        repeat with w in windows
          try
            repeat with x in tabs of w
              if t is missing value and URL of x starts with "\(origin)/" then set {t, home} to {contents of x, contents of w}
            end repeat
          end try
        end repeat
        set fresh to t is missing value
        if fresh then
          set home to missing value
          repeat with w in windows
            try
              if home is missing value and (count of tabs of w) > 0 then set home to contents of w
            end try
          end repeat
          if home is missing value then
            make new document with properties {URL:address}
            set {t, home} to {current tab of front window, front window}
          else
            set t to make new tab at end of tabs of home with properties {URL:address}
          end if
        else if mode is "open" then
          set URL of t to address
        end if
        if fresh or mode is "open" then
          delay 1
          repeat 40 times
            if (URL of t starts with "\(origin)/") and (do JavaScript "document.readyState" in t) is "complete" then exit repeat
            delay 0.5
          end repeat
        end if
        if mode is "open" then
          set current tab of home to t
          set index of home to 1
          activate
        end if
        if js is "" then return ""
        return do JavaScript js in t
      end tell
    end run
    """

    nonisolated private static func safari(_ mode: String, _ path: String, _ js: String) async -> (String, String) {
        let source = await bridge
        let address = await origin + path
        return await Task.detached {
            let run = Process(), out = Pipe(), err = Pipe()
            run.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
            run.arguments = ["-e", source, mode, address, js]
            run.standardOutput = out
            run.standardError = err
            do { try run.run() } catch { return ("", error.localizedDescription) }
            let text = String(decoding: out.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
            let problem = String(decoding: err.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
            return (text.trimmingCharacters(in: .whitespacesAndNewlines), problem.trimmingCharacters(in: .whitespacesAndNewlines))
        }.value
    }
    #else
    /// iPhone apps cannot see Safari's session, so Fare has a browser of its own and keeps its session.
    let page = WebPage()
    var showsPage = false
    private var pending = ""

    func refresh() async {
        state = .loading
        page.load(URLRequest(url: URL(string: Self.origin + "/ManageCards")!))
    }

    func open(_ feature: Feature?) async {
        pending = feature?.script ?? ""
        showsPage = true
        page.load(URLRequest(url: URL(string: Self.origin + (feature?.path ?? "/ManageCards"))!))
    }

    func loaded() async {
        guard let url = page.url, url.host() == "www.compasscard.ca" else { return }
        await keepSession()
        if !pending.isEmpty, !url.path().localizedCaseInsensitiveContains("signin") {
            let js = pending
            pending = ""
            _ = try? await page.callJavaScript(js)
            return
        }
        if let json = try? await page.callJavaScript("return \(Self.reader)(document.body.innerText)") as? String {
            let was = card
            take(json)
            if case .ready = state { if case nil = was { showsPage = false }; return }
        }
        if case .loading = state { state = .signedOut }
    }

    /// The site's cookies end with the app. Giving them a date keeps the person signed in, for as long as the site allows.
    private func keepSession() async {
        let store = WKWebsiteDataStore.default().httpCookieStore
        for cookie in await store.allCookies() where cookie.isSessionOnly && cookie.domain.hasSuffix("compasscard.ca") {
            var parts = cookie.properties ?? [:]
            parts[.expires] = Date.now.addingTimeInterval(30 * 86400)
            parts[.discard] = nil
            if cookie.isHTTPOnly { parts[HTTPCookiePropertyKey("HttpOnly")] = "TRUE" }
            if let kept = HTTPCookie(properties: parts) { await store.setCookie(kept) }
        }
    }
    #endif
}
