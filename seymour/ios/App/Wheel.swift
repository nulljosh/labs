import SwiftUI

/// The birth chart. The rising sign sits on the left, signs run anticlockwise.
struct Wheel: View {
    let chart: Chart

    var body: some View {
        GeometryReader { geo in
            let r = min(geo.size.width, geo.size.height) / 2
            let start = chart.ascendant.map { Double(Sign(longitude: $0).rawValue) * 30 } ?? 0
            let at = { (longitude: Double, k: Double) -> CGPoint in
                let a = (180 - (longitude - start)) * .pi / 180
                return CGPoint(x: geo.size.width / 2 + cos(a) * r * k, y: geo.size.height / 2 + sin(a) * r * k)
            }
            lines(at: at, r: r)
            ForEach(Sign.allCases, id: \.self) { s in
                Figure(sign: s).frame(width: r * 0.29, height: r * 0.25).position(at(Double(s.rawValue) * 30 + 15, 0.845))
            }
            ForEach(Self.spread(chart.places), id: \.0) { planet, spot in
                PlanetPhoto(planet: planet, size: r * 0.155).position(at(spot, 0.585))
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityElement()
        .accessibilityLabel("Birth chart wheel. Every placement is listed below.")
    }

    private func lines(at: @escaping (Double, Double) -> CGPoint, r: Double) -> some View {
        Canvas { g, size in
            func line(_ a: CGPoint, _ b: CGPoint, _ color: Color, _ w: Double) { g.stroke(Path { $0.move(to: a); $0.addLine(to: b) }, with: .color(color), style: StrokeStyle(lineWidth: w, lineCap: .round)) }
            for k in [0.995, 0.695, 0.475] {
                g.stroke(Path(ellipseIn: CGRect(x: size.width / 2 - r * k, y: size.height / 2 - r * k, width: 2 * r * k, height: 2 * r * k)), with: .color(.white.opacity(0.28)))
            }
            for s in Sign.allCases { line(at(Double(s.rawValue) * 30, 0.695), at(Double(s.rawValue) * 30, 0.995), .white.opacity(0.2), 1) }
            for l in chart.aspects where l.aspect != .conjunction {
                let hard = l.aspect == .square || l.aspect == .opposition
                line(at(chart.places[l.a]!, 0.465), at(chart.places[l.b]!, 0.465), hard ? .accentColor : .white.opacity(0.35), hard ? 1.5 : 1)
            }
            for p in Planet.allCases { line(at(chart.places[p]!, 0.695), at(chart.places[p]!, 0.67), .white, 2) }
            if let asc = chart.ascendant, let mc = chart.midheaven {
                for a in [asc, mc] { line(at(a, 0.475), at(a, 0.695), .accentColor, 2.5) }
            }
        }
    }

    /// Pushes crowded planets apart so their pictures don't overlap. The tick still marks the true spot.
    nonisolated static func spread(_ places: [Planet: Double], by room: Double = 16) -> [(Planet, Double)] {
        var spots = places.sorted { $0.value < $1.value }.map { ($0.key, $0.value) }
        for _ in 0..<200 {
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
