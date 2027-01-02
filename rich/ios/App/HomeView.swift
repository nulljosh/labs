import Charts
import SwiftUI

struct HomeView: View {
    @Binding var book: Book
    @State private var editingNumbers = false
    @State private var editingMove: Move?
    @State private var dateInSight = true
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let before = book.plan.forecast()
        let after = book.tried.forecast()
        let trying = book.moves.contains { $0.isOn && $0.fits(book.plan) }

        NavigationStack {
            List {
                Section {
                    headline(before: before.months, after: after.months, trying: trying)
                        .onAppear { dateInSight = true }
                        .onDisappear { dateInSight = false }
                        .listRowBackground(CalendarBand())
                    // Going broke within a couple of years makes a chart of nothing.
                    if after.worth.count > 24 || after.months != nil {
                        WorthChart(before: trying ? before.worth : [], after: after, target: book.tried.target, start: book.updated)
                            .padding(.vertical, 8)
                            .listRowSeparator(.hidden)
                    }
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
            // Scrolled down to the moves, the title becomes the date, so it can be seen moving.
            .navigationTitle(dateInSight ? "How to Get Rich" : after.months.map { $0.months(from: book.updated).formatted(.dateTime.month(.wide).year()) } ?? "No date yet")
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
        VStack(spacing: 4) {
            if let after {
                if after == 0 {
                    Text("You're rich").font(.largeTitle.bold())
                    Text("You already have what you need.")
                } else {
                    Text("You'll be rich in")
                    Text(after.months(from: book.updated), format: .dateTime.month(.wide).year())
                        .font(.largeTitle.bold())
                        .contentTransition(.numericText())
                    Text("\(after.asYearsAndMonths) from now")
                }
                if trying, let before, before > after {
                    Text("\((before - after).asYearsAndMonths) sooner").font(.headline)
                } else if trying, before == nil {
                    Text("Now there's a date").font(.headline)
                }
            } else {
                Text("No date yet").font(.largeTitle.bold())
                Text(noDateReason)
            }
        }
        .foregroundStyle(.white)
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.top, 56)
        .padding(.bottom, 16)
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
                    .foregroundStyle(move.isOn ? Color.accentColor : Color.secondary)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    Text(move.title).foregroundStyle(Color.primary)
                    Text(detail(move)).font(.subheadline).foregroundStyle(Color.secondary)
                    if typeSize.isAccessibilitySize { gainText(move) }
                }
                if !typeSize.isAccessibilitySize {
                    Spacer(minLength: 8)
                    gainText(move).multilineTextAlignment(.trailing)
                }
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

    private func gainText(_ move: Move) -> some View {
        Text(gain(move)).font(.subheadline.weight(.semibold)).foregroundStyle(Color.accentColor)
    }

    private func delete(_ move: Move) {
        change { $0.moves.removeAll { $0.id == move.id } }
    }

    private func detail(_ move: Move) -> String {
        switch move.kind {
        case .spendLess: "Save \(move.amount.money) a month"
        case .earnMore: "Earn \(move.amount.money) a month"
        case .clearDebt: "Clears \(min(book.plan.savings, book.plan.debt).money) today"
        }
    }

    private func gain(_ move: Move) -> String {
        switch book.effect(of: move) {
        case (nil, _?): return "Gets you a date"
        case let (without?, with?) where without >= with:
            let months = without - with
            if months == 0 { return "Under a month" }
            return months < 12 ? "\(months) mo sooner" : "\((Double(months) / 12).formatted(.number.precision(.fractionLength(0...1)))) yr sooner"
        default: return ""
        }
    }
}

/// The top of a wall calendar, the same one as the icon: green binding, two rings.
struct CalendarBand: View {
    var body: some View {
        LinearGradient(colors: [Color("BandTop"), Color("BandBottom")], startPoint: .top, endPoint: .bottom)
            .overlay(alignment: .top) {
                HStack {
                    Spacer(); ring; Spacer(); Spacer(); ring; Spacer()
                }
            }
            .accessibilityHidden(true)
    }

    private var ring: some View {
        Circle().fill(.black.opacity(0.4)).frame(width: 24, height: 24).padding(.top, 20)
            .overlay(alignment: .top) {
                UnevenRoundedRectangle(bottomLeadingRadius: 6, bottomTrailingRadius: 6)
                    .fill(LinearGradient(colors: [.white, Color(white: 0.6)], startPoint: .leading, endPoint: .trailing))
                    .frame(width: 12, height: 36)
            }
    }
}

struct WorthChart: View {
    let before: [Double]
    let after: Plan.Forecast
    let target: Double
    let start: Date

    private struct Point: Identifiable {
        let id: Int
        let worth: Double
        let date: Date
    }

    /// About 60 points is plenty for a smooth line.
    private func points(_ worth: [Double]) -> [Point] {
        let last = drawn(worth).count - 1
        guard last >= 0 else { return [] }
        let step = max(1, last / 60)
        return (Array(stride(from: 0, to: last, by: step)) + [last]).map { Point(id: $0, worth: worth[$0], date: $0.months(from: start)) }
    }

    /// What gets drawn. Paths with no end stop at 40 years.
    private func drawn(_ worth: [Double]) -> ArraySlice<Double> { worth.prefix(worth.count > 1200 ? 481 : worth.count) }
    private var lowest: Double { min(drawn(before).min() ?? 0, drawn(after.worth).min() ?? 0) }
    private var highest: Double { max(drawn(before).max() ?? 0, drawn(after.worth).max() ?? 0) }

    var body: some View {
        Chart {
            ForEach(points(before)) {
                LineMark(x: .value("Date", $0.date), y: .value("Worth", $0.worth), series: .value("Path", "Before"))
                    .foregroundStyle(Color.secondary.opacity(0.5))
                    .lineStyle(StrokeStyle(lineWidth: 2, dash: [4, 4]))
            }
            ForEach(points(after.worth)) {
                LineMark(x: .value("Date", $0.date), y: .value("Worth", $0.worth), series: .value("Path", "Now"))
                    .foregroundStyle(Color.accentColor)
                    .lineStyle(StrokeStyle(lineWidth: 3, lineCap: .round))
            }
            RuleMark(y: .value("You need", target))
                .foregroundStyle(Color.secondary)
                .lineStyle(StrokeStyle(lineWidth: 1))
                .annotation(position: .top, alignment: .leading) {
                    Text("Rich: \(target.money)").font(.footnote).foregroundStyle(.secondary)
                }
            if let months = after.months {
                PointMark(x: .value("Date", months.months(from: start)), y: .value("Worth", target))
                    .symbol { Image("Coin").resizable().frame(width: 32, height: 32) }
            }
        }
        .chartYAxis {
            AxisMarks(position: .leading, values: [0, target / 2]) { value in
                AxisGridLine()
                AxisValueLabel {
                    if let worth = value.as(Double.self) { Text(worth, format: .number.notation(.compactName)) }
                }
            }
        }
        .chartYScale(domain: min(0, lowest)...max(target, highest) * 1.04)
        .chartXScale(range: .plotDimension(startPadding: 0, endPadding: 20))
        .chartXAxis { AxisMarks(values: .automatic(desiredCount: 3)) { AxisValueLabel(anchor: .top) } }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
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
