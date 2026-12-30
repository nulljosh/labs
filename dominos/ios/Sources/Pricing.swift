import SwiftUI

// The prices and the sums, shared with the Watch app.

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
