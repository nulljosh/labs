import SwiftUI

/// The birth chart. The rising sign sits on the left, signs run anticlockwise.
struct Wheel: View {
    let chart: Chart

    var body: some View {
        Canvas { g, size in
            let c = CGPoint(x: size.width / 2, y: size.height / 2)
            let r = min(size.width, size.height) / 2 - 2
            let start = chart.ascendant.map { Double(Sign(longitude: $0).rawValue) * 30 } ?? 0
            func at(_ longitude: Double, _ k: Double) -> CGPoint {
                let a = (180 - (longitude - start)) * .pi / 180
                return CGPoint(x: c.x + cos(a) * r * k, y: c.y + sin(a) * r * k)
            }
            func ring(_ k: Double) { g.stroke(Path(ellipseIn: CGRect(x: c.x - r * k, y: c.y - r * k, width: 2 * r * k, height: 2 * r * k)), with: .color(.secondary.opacity(0.5))) }
            func line(_ a: CGPoint, _ b: CGPoint, _ color: Color, _ w: Double = 1) { g.stroke(Path { $0.move(to: a); $0.addLine(to: b) }, with: .color(color), lineWidth: w) }

            ring(1); ring(0.82); ring(0.52)
            for s in Sign.allCases {
                let edge = Double(s.rawValue) * 30
                line(at(edge, 0.52), at(edge, 1), .secondary.opacity(0.35))
                g.draw(Text(s.glyph).font(.system(size: r * 0.12)).foregroundStyle(.secondary), at: at(edge + 15, 0.91))
            }
            for l in chart.aspects where l.aspect != .conjunction {
                let hard = l.aspect == .square || l.aspect == .opposition
                line(at(chart.places[l.a]!, 0.52), at(chart.places[l.b]!, 0.52), hard ? .accentColor : .secondary.opacity(0.6), hard ? 1.2 : 0.8)
            }
            if let asc = chart.ascendant {
                line(at(asc, 0.52), at(asc, 0.82), .accentColor, 2)
                line(at(chart.midheaven!, 0.52), at(chart.midheaven!, 0.82), .accentColor, 2)
            }
            for (body, spot) in Self.spread(chart.places) {
                line(at(chart.places[body]!, 0.82), at(chart.places[body]!, 0.79), .primary, 1.5)
                g.draw(Text(body.glyph).font(.system(size: r * 0.13)).foregroundStyle(.primary), at: at(spot, 0.68))
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityElement()
        .accessibilityLabel("Birth chart wheel. Every placement is listed below.")
    }

    /// Pushes crowded planets apart so their symbols don't overlap. The tick still marks the true spot.
    nonisolated static func spread(_ places: [Planet: Double], by room: Double = 11) -> [(Planet, Double)] {
        var spots = places.sorted { $0.value < $1.value }.map { ($0.key, $0.value) }
        for _ in 0..<100 {
            for i in spots.indices {
                let j = (i + 1) % spots.count
                // Not wrapped: planets pushed past each other must read as negative, not 359.
                let short = room - (spots[j].1 - spots[i].1 + (j == 0 ? 360 : 0))
                if short > 0 { spots[i].1 -= short / 2; spots[j].1 += short / 2 }
            }
        }
        return spots
    }
}
