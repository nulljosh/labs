import SwiftUI

/// The few things iPhone and Mac do differently.
#if os(iOS)
extension Color {
    static let page = Color(.systemGroupedBackground)
    static let card = Color(.secondarySystemGroupedBackground)
    static let field = Color(.tertiarySystemGroupedBackground)
    static let onAccent = Color(.systemBackground)
}

extension URL {
    static var notificationSettings: URL { URL(string: UIApplication.openNotificationSettingsURLString)! }
}

extension View {
    func inlineTitle() -> some View { navigationBarTitleDisplayMode(.inline) }
}
#else
extension Color {
    static let page = grey(light: 0.96, dark: 0.12)
    static let card = grey(light: 1, dark: 0.18)
    static let field = grey(light: 0.95, dark: 0.25)
    static let onAccent = grey(light: 1, dark: 0)

    private static func grey(light: CGFloat, dark: CGFloat) -> Color {
        Color(nsColor: NSColor(name: nil) { look in
            NSColor(white: look.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light, alpha: 1)
        })
    }
}

extension URL {
    static let notificationSettings = URL(string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension")!
}

extension View {
    func inlineTitle() -> some View { self }
}

/// The Mac window: everything in one sidebar instead of tabs.
struct MacView: View {
    private enum Place: Hashable { case today, topic(Tip.Topic), coins }
    @State private var place: Place? = .today
    @State private var search = ""

    var body: some View {
        NavigationSplitView {
            List(selection: $place) {
                Label("Today", systemImage: "calendar").tag(Place.today)
                Label("Coins", systemImage: "dollarsign.circle").tag(Place.coins)
                Section("Tips") {
                    ForEach(Tip.Topic.allCases) { Label($0.name, systemImage: $0.symbol).tag(Place.topic($0)) }
                }
            }
            .searchable(text: $search, placement: .sidebar)
            .onChange(of: place) { search = "" }
            .navigationSplitViewColumnWidth(min: 210, ideal: 220)   // wide enough for "Get properly rich"
        } detail: {
            if !search.isEmpty {
                TipList(title: "Search", tips: Tip.matching(search))
            } else {
                switch place ?? .today {
                case .today: TodayView()
                case .coins: CoinsView()
                case .topic(let topic): TipList(title: topic.name, tips: Tip.all.filter { $0.topic == topic }).id(topic)
                }
            }
        }
        .frame(minWidth: 720, minHeight: 620)
    }
}

private struct TipList: View {
    let title: String
    let tips: [Tip]

    var body: some View {
        NavigationStack {
            List(tips) { TipRow(tip: $0) }
                .overlay { if tips.isEmpty { ContentUnavailableView.search } }
                .navigationTitle(title)
                .navigationDestination(for: Tip.self) { TipDetail(tip: $0) }
        }
    }
}
#endif
