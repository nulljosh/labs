import Cocoa
import WebKit

// A window around one local page. The app loads nothing from the network; web links open in the browser.
final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var win: NSWindow!
    var web: WKWebView!
    var useSample = false
    let sample = Bundle.main.url(forResource: "index", withExtension: "html")!
    var mine = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Tweets/index.html")
    // Your own tweets if you have built them, else the sample that ships inside the app.
    var page: URL { !useSample && FileManager.default.isReadableFile(atPath: mine.path) ? mine : sample }
#if QA   // test builds only: none of these hooks are in the app you install
    let env = ProcessInfo.processInfo.environment
    let started = Date()
    var opened: [String] = [], checked = false
#endif

    func applicationDidFinishLaunching(_ n: Notification) {
        menus()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()   // no cookies, no cache on disk
#if QA
        let p = env["TWEETS_PAGE"] ?? ""
        mine = URL(fileURLWithPath: p.isEmpty ? "/nonexistent" : p)   // a test never reads your own tweets
        config.userContentController.addUserScript(WKUserScript(source: "window.__errors=[];window.__blocked=0;addEventListener('error',e=>__errors.push(String(e.message)));addEventListener('unhandledrejection',e=>__errors.push(String(e.reason)));addEventListener('securitypolicyviolation',()=>__blocked++)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if env["TWEETS_LIGHT"] != nil { NSApp.appearance = NSAppearance(named: .aqua) }
#endif
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        win.title = "Tweets"; win.minSize = NSSize(width: 760, height: 480); win.isReleasedWhenClosed = false
        win.contentView = web; win.center()
#if QA
        if let w = env["TWEETS_WIDTH"], let v = Double(w) { win.setContentSize(NSSize(width: v, height: 760)) }
#else
        win.setFrameAutosaveName("main")
#endif
        load()
        win.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
    }

    func menus() {
        let bar = NSMenu()
        func menu(_ title: String, _ items: [(String, Selector, String)]) {
            let m = NSMenu(title: title), i = NSMenuItem()
            for (t, a, k) in items { m.addItem(withTitle: t, action: a, keyEquivalent: k) }
            i.submenu = m; bar.addItem(i)
        }
        menu("Tweets", [("Hide Tweets", #selector(NSApplication.hide(_:)), "h"), ("Quit Tweets", #selector(NSApplication.terminate(_:)), "q")])
        menu("Edit", [("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
        menu("View", [("Reload", #selector(reload), "r"), ("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f")])
        menu("Window", [("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "w")])
        NSApp.mainMenu = bar
    }

    func load() { let p = page; web.loadFileURL(p, allowingReadAccessTo: p.deletingLastPathComponent()) }
    @objc func reload() { useSample = false; load() }
    // A damaged page of your own never leaves a blank window: fall back to the sample.
    func fallBack() { if !useSample { useSample = true; load() } }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }

    // Only the page itself may load here. Links you click go to the browser; everything else is refused.
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = a.request.url
        if let u = url, u.isFileURL, a.targetFrame != nil, u.resolvingSymlinksInPath().path == page.resolvingSymlinksInPath().path { return done(.allow) }
        if a.navigationType == .linkActivated { openWeb(url) }
        done(.cancel)
    }
    func openWeb(_ url: URL?) {
        guard let u = url, ["http", "https"].contains(u.scheme?.lowercased() ?? "") else { return }
#if QA
        opened.append(u.absoluteString)
#else
        NSWorkspace.shared.open(u)
#endif
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { fallBack() }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        w.evaluateJavaScript("typeof T === 'object' && typeof filter === 'function'") { ok, _ in
            if ok as? Bool != true { return self.fallBack() }
#if QA
            self.check(w)
#endif
        }
    }

#if QA
    func after(_ s: Double, _ f: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + s, execute: f) }
    func check(_ w: WKWebView) {
        guard !checked, let out = env["TWEETS_SNAP"] else { return }
        checked = true
        print("loaded in \(Int(Date().timeIntervalSince(started) * 1000)) ms, \(useSample ? "sample fallback" : page.lastPathComponent)")
        after(0.5) { w.evaluateJavaScript(self.env["TWEETS_JS"] ?? "''") { r, e in
            print(r ?? "", e.map { "FAIL script: \($0)" } ?? "")
            self.after(1.5) { w.evaluateJavaScript(self.env["TWEETS_LATE"] ?? "''") { r, e in
                print(r ?? "", e.map { "FAIL late script: \($0)" } ?? "")
                print("opened: \(self.opened.joined(separator: " "))")
                w.takeSnapshot(with: nil) { i, _ in
                    if let t = i?.tiffRepresentation, let d = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? d.write(to: URL(fileURLWithPath: out + ".png")) }
                    self.crashTest(w)
                }
            } }
        } }
    }
    // kill the web process under the app and see that the page comes back
    func crashTest(_ w: WKWebView) {
        let kill = Selector(("_killWebContentProcessAndResetState"))
        guard env["TWEETS_CRASH"] != nil, w.responds(to: kill) else { print("DONE"); return NSApp.terminate(nil) }
        w.perform(kill)
        after(1) { self.load() }
        after(5) { w.evaluateJavaScript("T.length") { r, _ in print(r == nil ? "FAIL recovers after web crash" : "PASS recovers after web crash"); print("DONE"); NSApp.terminate(nil) } }
    }
#endif
}
let app = NSApplication.shared, delegate = App()
app.delegate = delegate; app.setActivationPolicy(.regular); app.run()
