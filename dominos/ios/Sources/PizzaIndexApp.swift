import SwiftUI

// Pizza Index: the cheapest way to get 1 to 3 pizzas delivered, all in.
// Pizza Hut prices come from the bundled pizzahut.json snapshot and are worked out here,
// the same way index.py does. Domino's rows come from index.json when the build bundled one.

@MainActor
struct ContentView: View {
    @StateObject private var model = Model()
    @State private var count = 2

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Picker("Pizzas", selection: $count) {
                        Text("One").tag(1); Text("Two").tag(2); Text("Three").tag(3)
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets())
                }
                let rows = model.rows(count: count)
                if let best = rows.first {
                    Section("Best deal") { RowView(row: best, highlight: true) }
                }
                Section("Everything else") {
                    ForEach(rows.dropFirst().prefix(8)) { RowView(row: $0, highlight: false) }
                }
                if let hut = model.hut {
                    Section {
                        EmptyView()
                    } footer: {
                        Text("Pepperoni and bacon. Totals include delivery and GST, no tip. Pizza Hut prices from its public site on \(hut.as_of), store \(hut.store), \(hut.phone). Domino's rows are dimmed when the store is offline.")
                    }
                }
            }
            .listStyle(.insetGrouped)
            .navigationTitle("Pizza Index")
        }
        .tint(Color(red: 0.04, green: 0.40, blue: 0.85))
    }
}

struct RowView: View {
    let row: Row
    let highlight: Bool

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("\(row.chain) \(row.size)").font(.headline)
                Text(row.how).font(.subheadline).foregroundStyle(.secondary)
                if let note = row.note { Text(note).font(.footnote).foregroundStyle(.secondary) }
                if !row.open { Text("Store offline today").font(.footnote).foregroundStyle(.secondary) }
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 4) {
                Text(row.total, format: .currency(code: "CAD"))
                    .font(.headline.monospacedDigit())
                    .foregroundStyle(highlight ? Color.accentColor : .primary)
                Text("\(Pricing.money(row.total / Double(row.count)), format: .currency(code: "CAD")) each")
                    .font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
            }
        }
        .padding(.vertical, 4)
        .opacity(row.open ? 1 : 0.45)
    }
}

@main
struct PizzaIndexApp: App {
    var body: some Scene { WindowGroup { ContentView() } }
}
