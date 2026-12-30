import SwiftUI

// Pizza Index on the wrist: the cheapest delivery for one, two or three pizzas.

private let blue = Color(red: 0.35, green: 0.65, blue: 1)

@main
struct PizzaWatchApp: App {
    var body: some Scene { WindowGroup { Deals() } }
}

private struct Deals: View {
    @StateObject private var model = Model()
    @State private var count = 2

    var body: some View {
        NavigationStack {
            let rows = model.rows(count: count)
            List {
                Picker("Pizzas", selection: $count) {
                    Text("One").tag(1); Text("Two").tag(2); Text("Three").tag(3)
                }
                if let best = rows.first {
                    Section("Best deal") { Deal(row: best, best: true) }
                }
                Section("Next best") {
                    ForEach(rows.dropFirst().prefix(5)) { Deal(row: $0, best: false) }
                }
                if let hut = model.hut {
                    Section {
                        Text("Two toppings, delivery and GST, no tip. Pizza Hut prices as of \(hut.as_of).")
                            .font(.caption2).foregroundStyle(.secondary)
                    }
                }
            }
            .navigationTitle("Pizza Index")
        }
    }
}

private struct Deal: View {
    let row: Row
    let best: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(row.total, format: .currency(code: "CAD"))
                .font(best ? .title2.monospacedDigit().bold() : .headline.monospacedDigit())
                .foregroundStyle(best ? blue : .primary)
            Text("\(row.chain) \(row.size)").font(.footnote.bold())
            Text(row.how).font(.caption2).foregroundStyle(.secondary)
            if !row.open { Text("Store offline today").font(.caption2).foregroundStyle(.secondary) }
        }
        .opacity(row.open ? 1 : 0.5)
    }
}
