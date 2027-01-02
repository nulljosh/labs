import Testing
import UIKit
@testable import Rich

@MainActor struct TipTests {
    private func day(_ year: Int, _ month: Int, _ day: Int) -> Date {
        Calendar.current.date(from: DateComponents(year: year, month: month, day: day, hour: 15))!
    }

    @Test func everyTopicHasTips() {
        #expect(Tip.all.count == 64)
        for topic in Tip.Topic.allCases { #expect(Tip.all.filter { $0.topic == topic }.count == 8) }
    }

    @Test func everyPictureExists() {
        for name in Tip.all.map(\.symbol) + Tip.Topic.allCases.map(\.symbol) { #expect(UIImage(systemName: name) != nil, "\(name)") }
    }

    /// The same days are checked in test.mjs, so the site and the app show the same page.
    @Test func everyoneGetsTheSamePage() {
        #expect(Tip.on(day(2027, 1, 1)).id == "free-pile")
        #expect(Tip.on(day(2027, 1, 2)) == Tip.all[27])
        #expect(Tip.on(day(2027, 3, 14)) == Tip.all[24])
        #expect(Tip.on(day(2026, 12, 31)) == Tip.all[37])
    }

    @Test func sixtyFourDaysShowEveryTipOnce() {
        let start = day(2027, 3, 1)   // runs across a clock change
        let seen = (0..<64).map { Tip.on(Calendar.current.date(byAdding: .day, value: $0, to: start)!).id }
        #expect(Set(seen).count == 64)
    }

    @Test func notebookRemembers() {
        let store = UserDefaults(suiteName: "test")!
        store.removePersistentDomain(forName: "test")
        let book = Notebook(store: store), tip = Tip.all[0]
        book.toggleTried(tip)
        book.toggleTried(Tip.all[1])
        book.toggleSaved(tip)
        #expect(Notebook(store: store).tried == [Tip.all[1].id, tip.id])
        #expect(Notebook(store: store).saved == [tip.id])
        book.toggleTried(tip)
        #expect(Notebook(store: store).tried == [Tip.all[1].id])
    }

    /// "1" in a colour file means 1 out of 255, which once made everything green invisible.
    @Test(arguments: ["AccentColor", "BandTop", "BandBottom"]) func coloursAreSolid(_ name: String) {
        #expect(UIColor(named: name)?.cgColor.alpha == 1)
    }
}
