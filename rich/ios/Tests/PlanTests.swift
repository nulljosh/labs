import Testing
@testable import Rich

struct PlanTests {
    @Test func noGrowthIsPlainDivision() {
        // Needs 25 * 12 * 1000 = 300,000 at 1,000 a month.
        #expect(Plan(income: 2000, spending: 1000, growth: 0).forecast().months == 300)
    }

    @Test func growthMatchesTheAnnuityFormula() {
        // ln(1 + 300000 * r / 1000) / ln(1 + r), r = 1.05^(1/12) - 1, is 195.4 months.
        #expect(Plan(income: 2000, spending: 1000, growth: 5).forecast().months == 196)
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
}
