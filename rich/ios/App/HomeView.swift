import Charts
import SwiftUI

struct HomeView: View {
    @Binding var book: Book
    @State private var editingNumbers = false
    @State private var editingMove: Move?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let before = book.plan.forecast()
        let after = book.tried.forecast()
        let trying = book.moves.contains { $0.isOn && $0.fits(book.plan) }

        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 24) {
                        headline(before: before.months, after: after.months, trying: trying)
                        WorthChart(before: trying ? before.worth : [], after: after.worth, target: book.tried.target, start: book.updated)
                    }
                    .padding(.vertical, 8)
                }

                Section {
                    ForEach(book.shown) { row($0) }
                    if book.shown.isEmpty {
                        Button("Bring back the ideas", systemImage: "arrow.uturn.backward") { change { $0.addMissingStarters() } }
                    }
                    Button("Add your own", systemImage: "plus") {
                        editingMove = Move(title: "", kind: .spendLess)
                    }
                } header: {
                    Text("What if you")
                } footer: {
                    Text("Tap one to try it. Hold it to change the amount.")
                }

                if trying {
                    Section {
                        Button("I've done these") { change { $0.finishMoves() } }
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                    } footer: {
                        Text("Updates your numbers and clears them from the list.")
                    }
                }

                Section {
                    LabeledContent("You make", value: book.tried.income.money)
                    LabeledContent("You spend", value: book.tried.spending.money)
                    LabeledContent("You have", value: (book.tried.savings - book.tried.debt).money)
                    LabeledContent("You need", value: book.tried.target.money)
                } header: {
                    Text("Your numbers")
                } footer: {
                    Text("An estimate in today's money, not financial advice. It assumes steady growth of \(book.plan.growth.formatted())% a year after inflation, and real markets go up and down. Your savings move along with the plan each month, so edit them when they're off.")
                }
            }
            .navigationTitle("How to Get Rich")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if let months = after.months, months > 0 {
                    ToolbarItem(placement: .topBarLeading) {
                        ShareLink(item: "I'll be rich in \(months.months(from: book.updated).formatted(.dateTime.month(.wide).year())).")
                    }
                }
                ToolbarItem(placement: .primaryAction) {
                    Button("Edit") { editingNumbers = true }
                }
            }
            .sheet(isPresented: $editingNumbers) {
                NumbersView(plan: book.plan, isFirstRun: false) { plan in
                    change { $0.plan = plan; $0.updated = .now }
                }
            }
            .sheet(item: $editingMove) { move in
                MoveEditor(move: move, spending: book.plan.spending) { saved in
                    change { book in
                        if let i = book.moves.firstIndex(where: { $0.id == saved.id }) {
                            book.moves[i] = saved
                        } else {
                            book.moves.append(saved)
                        }
                    }
                }
            }
        }
    }

    private func change(_ edit: (inout Book) -> Void) {
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { edit(&book) }
    }

    @ViewBuilder
    private func headline(before: Int?, after: Int?, trying: Bool) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            if let after {
                if after == 0 {
                    Text("You're rich").font(.largeTitle.bold())
                    Text("You already have what you need.").foregroundStyle(.secondary)
                } else {
                    Text("You'll be rich in").foregroundStyle(.secondary)
                    Text(after.months(from: book.updated), format: .dateTime.month(.wide).year())
                        .font(.largeTitle.bold())
                        .contentTransition(.numericText())
                    Text("\(after.asYearsAndMonths) from now").foregroundStyle(.secondary)
                }
                if trying, let before, before > after {
                    Text("\((before - after).asYearsAndMonths) sooner").font(.headline).foregroundStyle(.tint)
                } else if trying, before == nil {
                    Text("Now there's a date").font(.headline).foregroundStyle(.tint)
                }
            } else {
                Text("No date yet").font(.largeTitle.bold())
                Text(noDateReason).foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var noDateReason: String {
        if book.tried.spending <= 0 { return "That cuts more than you spend. Switch one off." }
        if book.tried.income <= book.tried.spending {
            return "You spend everything you make. Free up a little each month and a date shows up here."
        }
        return "It's more than 100 years away. Try a few changes below."
    }

    private func row(_ move: Move) -> some View {
        Button {
            change { book in
                if let i = book.moves.firstIndex(where: { $0.id == move.id }) { book.moves[i].isOn.toggle() }
            }
        } label: {
            HStack(spacing: 12) {
                Image(systemName: move.isOn ? "checkmark.circle.fill" : "circle")
                    .font(.title2)
                    .foregroundStyle(move.isOn ? AnyShapeStyle(.tint) : AnyShapeStyle(.tertiary))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    Text(move.title).foregroundStyle(Color.primary)
                    Text(detail(move)).font(.subheadline).foregroundStyle(.secondary)
                }
                Spacer(minLength: 8)
                Text(gain(move))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.tint)
                    .multilineTextAlignment(.trailing)
            }
        }
        .accessibilityAddTraits(move.isOn ? .isSelected : [])
        .contextMenu {
            if move.kind != .clearDebt { Button("Edit", systemImage: "pencil") { editingMove = move } }
            Button("Delete", systemImage: "trash", role: .destructive) { delete(move) }
        }
        .swipeActions {
            Button("Delete", role: .destructive) { delete(move) }
            if move.kind != .clearDebt { Button("Edit") { editingMove = move } }
        }
    }

    private func delete(_ move: Move) {
        change { $0.moves.removeAll { $0.id == move.id } }
    }

    private func detail(_ move: Move) -> String {
        switch move.kind {
        case .spendLess: "Spend \(move.amount.money) less a month"
        case .earnMore: "Make \(move.amount.money) more a month"
        case .clearDebt: "Move \(min(book.plan.savings, book.plan.debt).money) across today"
        }
    }

    private func gain(_ move: Move) -> String {
        switch book.effect(of: move) {
        case (nil, _?): return "Gets you a date"
        case let (without?, with?) where without > with:
            let months = without - with
            return months < 12 ? "\(months) mo sooner" : "\((Double(months) / 12).formatted(.number.precision(.fractionLength(0...1)))) yr sooner"
        default: return ""
        }
    }
}

struct WorthChart: View {
    let before: [Double]
    let after: [Double]
    let target: Double
    let start: Date

    private struct Point: Identifiable {
        let id: Int
        let worth: Double
        let date: Date
    }

    /// About 60 points is plenty for a smooth line. Paths with no end stop at 40 years.
    private func points(_ worth: [Double]) -> [Point] {
        let last = worth.count > 1200 ? 480 : worth.count - 1
        guard last >= 0 else { return [] }
        let step = max(1, last / 60)
        return (Array(stride(from: 0, to: last, by: step)) + [last]).map { Point(id: $0, worth: worth[$0], date: $0.months(from: start)) }
    }

    var body: some View {
        Chart {
            ForEach(points(before)) {
                LineMark(x: .value("Date", $0.date), y: .value("Worth", $0.worth), series: .value("Path", "Before"))
                    .foregroundStyle(Color.secondary.opacity(0.5))
                    .lineStyle(StrokeStyle(lineWidth: 2, dash: [4, 4]))
            }
            ForEach(points(after)) {
                LineMark(x: .value("Date", $0.date), y: .value("Worth", $0.worth), series: .value("Path", "Now"))
                    .foregroundStyle(.tint)
                    .lineStyle(StrokeStyle(lineWidth: 3, lineCap: .round))
            }
            RuleMark(y: .value("You need", target))
                .foregroundStyle(Color.secondary)
                .lineStyle(StrokeStyle(lineWidth: 1))
                .annotation(position: .top, alignment: .leading) {
                    Text("Rich: \(target.money)").font(.footnote).foregroundStyle(.secondary)
                }
        }
        .chartYAxis {
            AxisMarks(values: .automatic(desiredCount: 3)) { value in
                AxisGridLine()
                AxisValueLabel {
                    if let worth = value.as(Double.self) { Text(worth, format: .number.notation(.compactName)) }
                }
            }
        }
        .chartXAxis { AxisMarks(values: .automatic(desiredCount: 4)) }
        .frame(height: 200)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Chart of your money growing to \(target.money)")
    }
}

#Preview("Home") {
    @Previewable @State var book = Book(
        plan: Plan(income: 4800, spending: 3600, savings: 15000, debt: 4000),
        moves: Move.starters(for: Plan(income: 4800)).map { var m = $0; m.isOn = m.id == "cook"; return m })
    HomeView(book: $book)
}

#Preview("No date") {
    @Previewable @State var book = Book(
        plan: Plan(income: 3000, spending: 3100, savings: 500),
        moves: Move.starters(for: Plan(income: 3000)))
    HomeView(book: $book).preferredColorScheme(.dark)
}
