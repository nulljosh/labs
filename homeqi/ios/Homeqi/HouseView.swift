import SwiftUI
import UniformTypeIdentifiers
import WebKit

private let site = URL(string: "https://homeqi.jaybulb.com/")!

/// The house, the room planner and the video scan are the web app; this gives it what a browser would.
@MainActor
final class Web: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate {
    let view = WKWebView()

    override init() {
        super.init()
        view.navigationDelegate = self
        view.uiDelegate = self
        // the app already has tabs and a home button, so the page's own title and back links go
        var trim = "for (const n of [...document.body.childNodes]) if (n.nodeName === 'A' || n.nodeName === 'H1' || n.nodeType === 3) n.remove();"
        #if os(iOS)
        // ponytail: no "Save picture" on iPhone until it gets a share sheet; a screenshot does the job
        trim += "document.querySelector('#shot')?.remove();"
        #endif
        view.configuration.userContentController.addUserScript(WKUserScript(
            source: "if (/^\\/(house|room)/.test(location.pathname)) { \(trim) }", injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        // `-link <url>` opens a shared house once; only our own site is accepted
        let link = UserDefaults.standard.string(forKey: "link").flatMap(URL.init(string:))
        let first = link.flatMap { $0.host() == site.host() ? $0 : nil } ?? site.appending(path: "house")
        // a script fetched mid-deploy can be cached as the wrong thing and break the 3D for good,
        // so start clean; saved rooms are in local storage and stay
        Task {
            await WKWebsiteDataStore.default().removeData(ofTypes: [WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache], modifiedSince: .distantPast)
            view.load(URLRequest(url: first))
        }
    }

    func home() { view.load(URLRequest(url: site.appending(path: "house"))) }

    /// A room measured on this phone, opened in the planner. It travels after the #, so it never reaches the server.
    func show(room json: String) {
        let here = view.url
        let editing = here?.path() == "/room" ? here?.query() : nil
        var parts = URLComponents(url: site.appending(path: "room"), resolvingAgainstBaseURL: false)!
        parts.query = editing
        parts.percentEncodedFragment = json.addingPercentEncoding(withAllowedCharacters: .alphanumerics)
        if let url = parts.url { view.load(URLRequest(url: url)) }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        if action.shouldPerformDownload { return .download }
        if let url = action.request.url, action.navigationType == .linkActivated, url.host() != site.host() {
            #if os(macOS)
            NSWorkspace.shared.open(url)
            #else
            await UIApplication.shared.open(url)
            #endif
            return .cancel
        }
        return .allow
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        webView.loadHTMLString("<meta name=viewport content='width=device-width'><body style='font:17px -apple-system;text-align:center;padding-top:30vh;color:gray'>Could not reach Millstream. Check your connection.<p><a href='\(site)house'>Try again</a>", baseURL: nil)
    }

    // alert, confirm and prompt do nothing in a web view unless the app draws them
    private func ask(_ message: String, text: String? = nil, cancel: Bool = true) async -> String? {
        #if os(macOS)
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        if cancel { alert.addButton(withTitle: "Cancel") }
        var field: NSTextField?
        if let text {
            let f = NSTextField(string: text)
            f.frame = NSRect(x: 0, y: 0, width: 240, height: 24)
            alert.accessoryView = f
            field = f
        }
        return alert.runModal() == .alertFirstButtonReturn ? field?.stringValue ?? "" : nil
        #else
        await withCheckedContinuation { done in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            if let text { alert.addTextField { $0.text = text } }
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume(returning: alert.textFields?.first?.text ?? "") })
            if cancel { alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done.resume(returning: nil) }) }
            guard let root = view.window?.rootViewController else { return done.resume(returning: nil) }
            root.present(alert, animated: true)
        }
        #endif
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        _ = await ask(message, cancel: false)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await ask(message) != nil
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        await ask(prompt, text: defaultText ?? "")
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.allowedContentTypes = [.image, .movie]
        return panel.runModal() == .OK ? panel.urls : nil
    }
    #endif
}

#if os(macOS)
extension Web: WKDownloadDelegate {
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        guard panel.runModal() == .OK, let url = panel.url else { return nil }
        try? FileManager.default.removeItem(at: url)
        return url
    }
}

private struct WebPane: NSViewRepresentable {
    let web: Web
    func makeNSView(context: Context) -> WKWebView { web.view }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#else
private struct WebPane: UIViewRepresentable {
    let web: Web
    func makeUIView(context: Context) -> WKWebView { web.view }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#endif

struct HouseView: View {
    @StateObject private var web = Web()
    #if os(iOS)
    @State private var scanning = false
    #endif

    var body: some View {
        NavigationStack {
            WebPane(web: web)
                .ignoresSafeArea(edges: .bottom)
                #if os(macOS)
                .navigationTitle("")
                #else
                .navigationBarTitleDisplayMode(.inline)
                #endif
                .toolbar {
                    Button("Whole house", systemImage: "house") { web.home() }
                    #if os(iOS)
                    if RoomScan.supported {
                        Button("Scan with LiDAR", systemImage: "viewfinder") { scanning = true }
                    }
                    #endif
                }
        }
        #if os(iOS)
        .fullScreenCover(isPresented: $scanning) {
            RoomScan { room in
                scanning = false
                if let room { web.show(room: room) }
            }
        }
        #endif
    }
}
