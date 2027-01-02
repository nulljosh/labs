import Foundation

/// Someone's money, in whole units of their own currency and in today's prices.
struct Plan: Codable, Equatable {
    var income = 0.0      // a month, after tax
    var spending = 0.0    // a month
    var savings = 0.0
    var debt = 0.0
    var debtRate = 20.0   // percent a year
    var growth = 5.0      // percent a year, after inflation
    var ownTarget = 0.0   // 0 means work it out from spending

    /// 25 years of spending, the usual "4% rule" figure.
    var target: Double { ownTarget > 0 ? ownTarget : spending * 12 * 25 }
    var isReady: Bool { income > 0 && spending > 0 }

    struct Forecast: Equatable {
        var months: Int?       // nil: not within 100 years
        var worth: [Double]    // savings minus debt, one value a month from today
    }

    // ponytail: one flat growth rate and no tax on gains. Add a range if people ask how sure the date is.
    func forecast(limit: Int = 1200) -> Forecast {
        let grow = pow(1 + growth / 100, 1.0 / 12)
        let interest = 1 + debtRate / 100 / 12
        var savings = savings, debt = debt
        var worth = [savings - debt]
        guard target > 0 else { return Forecast(months: nil, worth: worth) }

        while savings - debt < target {
            guard worth.count <= limit else { return Forecast(months: nil, worth: worth) }
            savings *= grow
            debt *= interest
            var spare = income - spending
            // Whatever is left each month clears debt first, then gets saved.
            let paid = min(max(spare, 0), debt)
            debt -= paid
            spare -= paid
            savings += spare
            worth.append(savings - debt)
            if savings < 0 { return Forecast(months: nil, worth: worth) }
        }
        return Forecast(months: worth.count - 1, worth: worth)
    }

    func applying(_ moves: [Move]) -> Plan {
        moves.filter(\.isOn).reduce(self) { $1.applied(to: $0) }
    }
}

/// One change that could bring the date closer.
struct Move: Codable, Identifiable, Equatable {
    enum Kind: String, Codable { case spendLess, earnMore, clearDebt }

    var id = UUID().uuidString
    var title: String
    var kind: Kind
    var amount = 0.0      // a month; clearDebt ignores it
    var isOn = false

    func applied(to plan: Plan) -> Plan {
        var plan = plan
        switch kind {
        case .spendLess: plan.spending = max(0, plan.spending - amount)
        case .earnMore: plan.income += amount
        case .clearDebt:
            let paid = min(plan.savings, plan.debt)
            plan.savings -= paid
            plan.debt -= paid
        }
        return plan
    }

    /// Leaves out moves that make no sense for this plan, like cutting most of what someone lives on.
    func fits(_ plan: Plan) -> Bool {
        switch kind {
        case .spendLess: amount <= plan.spending * 0.4
        case .earnMore: true
        case .clearDebt: plan.debt > 0 && plan.savings > 0
        }
    }

    static func starters(for plan: Plan) -> [Move] {
        [
            Move(id: "debt", title: "Pay debt with savings", kind: .clearDebt),
            Move(id: "raise", title: "Get a 5% raise", kind: .earnMore, amount: (plan.income * 0.05).rounded()),
            Move(id: "roommate", title: "Get a roommate", kind: .spendLess, amount: 600),
            Move(id: "car", title: "Sell a car", kind: .spendLess, amount: 500),
            Move(id: "side", title: "Take a small side job", kind: .earnMore, amount: 300),
            Move(id: "cook", title: "Eat out once less a week", kind: .spendLess, amount: 120),
            Move(id: "subs", title: "Cancel subscriptions", kind: .spendLess, amount: 40),
        ]
    }
}

/// Everything the app saves.
struct Book: Codable, Equatable {
    var plan = Plan()
    var moves: [Move] = []

    var tried: Plan { plan.applying(moves.filter { $0.fits(plan) }) }

    /// Moves worth showing, biggest help first. The order ignores what is switched on, so rows never jump.
    var shown: [Move] {
        moves.filter { $0.fits(plan) }
            .map { ($0, $0.applied(to: plan).forecast().months ?? .max) }
            .sorted { $0.1 < $1.1 }
            .map(\.0)
    }

    /// The date with and without one move, leaving the other moves as they are.
    func effect(of move: Move) -> (without: Int?, with: Int?) {
        func months(_ on: Bool) -> Int? {
            var copy = self
            if let i = copy.moves.firstIndex(where: { $0.id == move.id }) { copy.moves[i].isOn = on }
            return copy.tried.forecast().months
        }
        return (months(false), months(true))
    }

    /// Folds the moves that are on into the real numbers.
    mutating func finishMoves() {
        let done = Set(moves.filter { $0.isOn && $0.fits(plan) }.map(\.id))
        plan = tried
        moves.removeAll { done.contains($0.id) }
    }

    mutating func addMissingStarters() {
        let have = Set(moves.map(\.id))
        moves += Move.starters(for: plan).filter { !have.contains($0.id) }
    }
}
