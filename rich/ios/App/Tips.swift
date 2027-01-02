import SwiftUI

/// One page of the calendar. The words live in web/tips.json, which the site and the app share.
struct Tip: Codable, Identifiable, Hashable {
    let id: String
    let topic: Topic
    let symbol: String    // SF Symbols, for the app. The site uses "icon" from the same file.
    let title: String
    let line: String
    let say: String?

    enum Topic: String, Codable, CaseIterable, Identifiable {
        case flip, side, online, business, sell, deals, big, traps
        var id: Self { self }

        var name: String {
            switch self {
            case .flip: "Flips"
            case .side: "Quick cash"
            case .online: "Internet money"
            case .business: "Start something"
            case .sell: "Sell anything"
            case .deals: "Deals"
            case .big: "Get properly rich"
            case .traps: "Traps"
            }
        }

        var symbol: String {
            switch self {
            case .flip: "arrow.triangle.2.circlepath"
            case .side: "bolt"
            case .online: "globe"
            case .business: "lightbulb"
            case .sell: "tag"
            case .deals: "scissors"
            case .big: "crown"
            case .traps: "exclamationmark.triangle"
            }
        }
    }

    static let all: [Tip] = {
        guard let url = Bundle.main.url(forResource: "tips", withExtension: "json"),
              let tips = try? JSONDecoder().decode([Tip].self, from: Data(contentsOf: url)), !tips.isEmpty
        else { fatalError("tips.json is missing or broken") }   // it ships inside the app, and a test reads it
        return tips
    }()

    static func matching(_ words: String) -> [Tip] {
        all.filter { "\($0.title) \($0.line) \($0.topic.name)".localizedStandardContains(words) }
    }

    /// Everyone gets the same page on the same day. Stepping by 27 changes the topic daily and still visits all 64.
    static func on(_ date: Date, calendar: Calendar = .current) -> Tip {
        let first = calendar.date(from: DateComponents(year: 2027, month: 1, day: 1)) ?? date
        let day = calendar.dateComponents([.day], from: first, to: calendar.startOfDay(for: date)).day ?? 0
        return all[((day * 27) % all.count + all.count) % all.count]
    }
}

/// What someone has kept and tried, newest first.
@MainActor @Observable final class Notebook {
    private(set) var saved: [String] { didSet { store.set(saved, forKey: "saved") } }
    private(set) var tried: [String] { didSet { store.set(tried, forKey: "tried") } }
    private let store: UserDefaults

    init(store: UserDefaults = .standard) {
        self.store = store
        saved = store.stringArray(forKey: "saved") ?? []
        tried = store.stringArray(forKey: "tried") ?? []
    }

    func toggleSaved(_ tip: Tip) { saved = toggled(tip.id, in: saved) }
    func toggleTried(_ tip: Tip) { tried = toggled(tip.id, in: tried) }

    private func toggled(_ id: String, in list: [String]) -> [String] {
        list.contains(id) ? list.filter { $0 != id } : [id] + list
    }

    func tips(_ ids: [String]) -> [Tip] { ids.compactMap { id in Tip.all.first { $0.id == id } } }
}
