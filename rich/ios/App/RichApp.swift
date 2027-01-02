import SwiftUI

@main
struct RichApp: App {
    @State private var book = Store.load()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            Group {
                if book.plan.isReady {
                    HomeView(book: $book)
                } else {
                    NumbersView(plan: book.plan, isFirstRun: true) { plan in
                        book.plan = plan
                        book.updated = .now
                        book.addMissingStarters()
                    }
                }
            }
            .onChange(of: book) { Store.save(book) }
            .onChange(of: scenePhase, initial: true) { if scenePhase == .active { book.catchUp() } }
        }
    }
}

enum Store {
    private static let key = "book"

    static func load() -> Book {
        UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(Book.self, from: $0) } ?? Book()
    }

    static func save(_ book: Book) {
        UserDefaults.standard.set(try? JSONEncoder().encode(book), forKey: key)
    }
}

extension Double {
    var money: String {
        formatted(.currency(code: Locale.current.currency?.identifier ?? "CAD").precision(.fractionLength(0)))
    }
}

extension Int {
    /// Months as "2 years, 3 months".
    var asYearsAndMonths: String {
        let parts = DateComponents(year: self / 12, month: self % 12)
        return DateComponentsFormatter.localizedString(from: parts, unitsStyle: .full) ?? ""
    }

    func months(from start: Date) -> Date { Calendar.current.date(byAdding: .month, value: self, to: start) ?? start }
}
