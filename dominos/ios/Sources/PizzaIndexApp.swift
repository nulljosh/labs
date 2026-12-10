import SwiftUI

// Pizza Index: the cheapest way to get 1 to 3 pizzas delivered, all in.
// Pizza Hut prices come from the bundled pizzahut.json snapshot and are worked out here,
// the same way index.py does. Domino's rows come from index.json when the build bundled one.

struct Hut: Decodable {
    struct Size: Decodable { let inches: Double; let base: Double }
    struct Coupon: Decodable { let name: String; let percent: Double; let sizes: [String]; let max_pizzas: Int }
    struct Deal: Decodable { let name: String; let size: String; let pizzas: Int; let price: Double; let toppings: Int; let extras: String? }
    let as_of: String
    let store: String
    let phone: String
    let delivery_fee: Double
    let delivery_minimum: Double
    let tax: Double
    let sizes: [String: Size]
    let topping: Double
    let coupons: [Coupon]
    let deals: [Deal]
}

struct Row: Decodable, Identifiable {
    var id: String { chain + size + how + String(count) }
    let chain: String
    let size: String
    let count: Int
    let how: String
    let total: Double
    let note: String?
    let open: Bool
}

enum Pricing {
    static func money(_ x: Double) -> Double { (x * 100).rounded() / 100 }

    static func delivered(_ food: Double, _ hut: Hut) -> (Double, String?) {
        var food = food, note: String? = nil
        if food < hut.delivery_minimum { food += 1.49; note = "Plus a $1.49 dip to reach the delivery minimum" }
        return (money((food + hut.delivery_fee) * (1 + hut.tax)), note)
    }

    static func hutRows(_ hut: Hut, count: Int, toppings: Int = 2) -> [Row] {
        var out: [Row] = []
        for size in ["medium", "large"] {
            guard let s = hut.sizes[size] else { continue }
            let regular = s.base + Double(toppings) * hut.topping
            var options: [(String, Double, String?)] = [("\(count) x create your own, regular price", regular * Double(count), nil)]
            for c in hut.coupons where c.sizes.contains(size) && count <= c.max_pizzas {
                options.append(("\(count) x create your own, \(c.name)", money(regular * (1 - c.percent / 100)) * Double(count), nil))
            }
            for d in hut.deals where d.size == size && d.toppings >= toppings && count % d.pizzas == 0 {
                let k = count / d.pizzas
                options.append(((k > 1 ? "\(k) x " : "") + d.name, d.price * Double(k), d.extras))
            }
            for (how, food, extras) in options {
                let (total, note) = delivered(money(food), hut)
                out.append(Row(chain: "Pizza Hut", size: size, count: count, how: how, total: total, note: note ?? extras, open: true))
            }
        }
        return out
    }
}

@MainActor
final class Model: ObservableObject {
    @Published var hut: Hut?
    @Published var dominos: [Row] = []

    init() {
        if let url = Bundle.main.url(forResource: "pizzahut", withExtension: "json"),
           let data = try? Data(contentsOf: url) { hut = try? JSONDecoder().decode(Hut.self, from: data) }
        if let url = Bundle.main.url(forResource: "index", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let rows = try? JSONDecoder().decode([Row].self, from: data) { dominos = rows.filter { $0.chain != "Pizza Hut" } }
    }

    func rows(count: Int) -> [Row] {
        let hutRows = hut.map { Pricing.hutRows($0, count: count) } ?? []
        let all = hutRows + dominos.filter { $0.count == count }
        return all.sorted { ($0.open ? 0 : 1, $0.total) < ($1.open ? 0 : 1, $1.total) }
    }
}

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
