import Foundation
import Testing
import UIKit
@testable import Rich

struct PlanTests {
    @Test func noGrowthIsPlainDivision() {
        // Needs 25 * 12 * 1000 = 300,000 at 1,000 a month.
        #expect(Plan(income: 2000, spending: 1000, growth: 0).forecast().months == 300)
    }

    @Test func growthMatchesTheAnnuityFormula() {
        // ln(1 + 300000 * r / 1000) / ln(1 + r), r = 1.05^(1/12) - 1, is 196.4 months.
        #expect(Plan(income: 2000, spending: 1000, growth: 5).forecast().months == 197)
    }

    @Test func alreadyRich() {
        #expect(Plan(income: 1, spending: 1000, savings: 300_000).forecast().months == 0)
    }

    @Test func spendingItAllHasNoDate() {
        #expect(Plan(income: 1000, spending: 1000).forecast().months == nil)
        #expect(Plan(income: 1000, spending: 1200, savings: 5000).forecast().months == nil)
    }

    @Test func debtBiggerThanTheGapHasNoDateUntilItIsCleared() {
        // 200 a month of interest against 100 spare.
        let plan = Plan(income: 1100, spending: 1000, savings: 24_000, debt: 12_000, debtRate: 20, growth: 0, ownTarget: 24_000)
        #expect(plan.forecast().months == nil)
        #expect(Move(title: "", kind: .clearDebt).applied(to: plan).forecast().months == 120)
    }

    @Test func aDollarSavedBeatsADollarEarned() {
        let plan = Plan(income: 4800, spending: 3600)
        let cut = Move(title: "", kind: .spendLess, amount: 200).applied(to: plan).forecast().months!
        let earn = Move(title: "", kind: .earnMore, amount: 200).applied(to: plan).forecast().months!
        #expect(cut < earn && earn < plan.forecast().months!)
    }

    @Test func finishingMovesKeepsTheDate() {
        var book = Book(plan: Plan(income: 4800, spending: 3600, savings: 9000, debt: 4000))
        book.addMissingStarters()
        for i in book.moves.indices { book.moves[i].isOn = ["debt", "cook"].contains(book.moves[i].id) }
        let date = book.tried.forecast().months
        book.finishMoves()
        #expect(book.plan.forecast().months == date)
        #expect(book.plan.debt == 0 && book.plan.savings == 5000 && book.plan.spending == 3480)
        #expect(book.moves.count == 5)
    }

    @Test func theDateHoldsStillAsTimePasses() {
        var book = Book(plan: Plan(income: 4800, spending: 3600, savings: 9000, debt: 4000))
        let calendar = Calendar.current
        let start = calendar.date(from: DateComponents(year: 2027, month: 1, day: 15))!
        book.updated = start
        let months = book.plan.forecast().months!
        book.catchUp(to: calendar.date(from: DateComponents(year: 2027, month: 7, day: 20))!)
        #expect(book.plan.forecast().months == months - 6)
        #expect(book.updated == calendar.date(byAdding: .month, value: 6, to: start))
        let same = book
        book.catchUp(to: book.updated)
        #expect(book == same)
    }

    /// "1" in a colour file means 1 out of 255, which once made everything green invisible.
    @Test(arguments: ["AccentColor", "BandTop", "BandBottom"]) func coloursAreSolid(_ name: String) {
        #expect(UIColor(named: name)?.cgColor.alpha == 1)
    }

    @Test func aBigMoveOfYourOwnStaysInTheList() {
        let plan = Plan(income: 4800, spending: 3600)
        #expect(Book(plan: plan, moves: [Move(title: "Move home", kind: .spendLess, amount: 2000)]).shown.count == 1)
        #expect(!Move.starters(for: Plan(income: 1500, spending: 1000)).contains { $0.id == "roommate" })
    }
}
