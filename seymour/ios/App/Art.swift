import SwiftUI

// The pictures. Signs: Urania's Mirror, Sidney Hall, 1824, lifted off the paper. Planets and Moon: NASA. All public domain.

extension Color {
    static let night = Color(red: 0.027, green: 0.055, blue: 0.145)
    static let dusk = Color(red: 0.075, green: 0.165, blue: 0.40)
    /// Cards and rows. Solid, so the stars behind never land on a word.
    static let card = Color(red: 0.094, green: 0.153, blue: 0.318)
}

/// Spacing and corners. Nothing outside this set.
enum Space { static let xs = 4.0, s = 8.0, m = 12.0, l = 16.0, xl = 24.0, xxl = 32.0 }
enum Radius { static let card = 28.0, small = 20.0 }

struct PlanetPhoto: View {
    let planet: Planet
    let size: Double
    var body: some View {
        // Saturn's rings reach past its globe, so its picture is wider than the others.
        Image(planet.name.lowercased()).resizable().scaledToFit()
            .frame(width: size * (planet == .saturn ? 1.4 : 1), height: size)
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

/// Faint fixed stars. Seeded, so a card keeps its own sky.
struct Stars: View {
    var seed = 1
    var body: some View {
        Canvas { g, size in
            var n = UInt64(seed &* 7919 &+ 13)
            func next() -> Double { n = n &* 6364136223846793005 &+ 1442695040888963407; return Double(n >> 40) / Double(1 << 24) }
            for _ in 0..<Int(size.width * size.height / 1800) {
                let r = 0.4 + next() * next() * 1.3
                g.fill(Path(ellipseIn: CGRect(x: next() * size.width, y: next() * size.height, width: r * 2, height: r * 2)), with: .color(.white.opacity(0.25 + next() * 0.6)))
            }
        }
        .accessibilityHidden(true)
    }
}

struct NightSky: View {
    var seed = 1
    var body: some View {
        LinearGradient(colors: [.dusk, .night], startPoint: .top, endPoint: .bottom).overlay { Stars(seed: seed) }
    }
}

/// A sign's figure.
struct Figure: View {
    let sign: Sign
    var body: some View { Image("sign-\(sign)").resizable().scaledToFit().accessibilityHidden(true) }
}

/// The Moon as it looks on that date, from the northern half of the world.
struct MoonPhoto: View {
    let phase: MoonPhase
    let size: Double
    var body: some View {
        Image("moon").resizable().scaledToFit()
            .overlay {
                Canvas { g, s in
                    let r = s.width / 2, k = cos(phase.angle * .pi / 180), waxing = phase.angle < 180
                    // The dark side runs from the far edge to the terminator, which is half an ellipse.
                    var dark = Path()
                    let edge = waxing ? -r * 1.1 : r * 1.1
                    dark.move(to: CGPoint(x: r + edge, y: 0))
                    for i in 0...60 {
                        let y = -r + 2 * r * Double(i) / 60
                        dark.addLine(to: CGPoint(x: r + (waxing ? k : -k) * (r * r - y * y).squareRoot(), y: r + y))
                    }
                    dark.addLine(to: CGPoint(x: r + edge, y: s.height))
                    dark.closeSubpath()
                    g.addFilter(.blur(radius: r * 0.035))
                    g.fill(dark, with: .color(Color(red: 0.01, green: 0.02, blue: 0.06).opacity(0.93)))
                }
                .clipShape(Circle())
            }
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

/// One sign and every planet in it: a big figure, then the planets. `tap` makes each planet a button.
struct SignCard: View {
    let sign: Sign
    let planets: [Planet]
    var rising = false
    var retrograde: Set<Planet> = []
    var height = 200.0
    var tap: ((Placement) -> Void)?
    @Environment(\.dynamicTypeSize) private var type

    var body: some View {
        // Names need the width at the largest text sizes, so the planets stack instead of sharing a row.
        let row = type.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.s)) : AnyLayout(HStackLayout(alignment: .top, spacing: Space.xs))
        VStack(spacing: Space.m) {
            Figure(sign: sign).frame(maxWidth: .infinity).frame(height: height)
            Text(sign.name).font(.headline)
            row {
                if rising { item(.rising, "Rising") { Image(systemName: "sunrise.fill").font(.title2).foregroundStyle(.tint).frame(height: 40) } }
                ForEach(planets) { p in
                    item(.planet(p), p.name) { PlanetPhoto(planet: p, size: 40) }
                        .overlay(alignment: .topTrailing) { if retrograde.contains(p) { Image(systemName: "arrow.uturn.backward.circle.fill").font(.caption).symbolRenderingMode(.palette).foregroundStyle(Color.night, .tint).offset(x: -4, y: -4) } }
                        .accessibilityLabel("\(p.name) in \(sign.name)" + (retrograde.contains(p) ? ", retrograde" : ""))
                }
            }
        }
        .padding(Space.l)
        .background { NightSky(seed: sign.rawValue * 11 + 4) }
        .clipShape(.rect(cornerRadius: Radius.card, style: .continuous))
        .accessibilityElement(children: .contain)
    }

    @ViewBuilder private func item(_ p: Placement, _ name: String, @ViewBuilder picture: () -> some View) -> some View {
        let box = type.isAccessibilitySize ? AnyLayout(HStackLayout(spacing: Space.m)) : AnyLayout(VStackLayout(spacing: Space.xs))
        let label = box {
            picture()
            Text(name).font(.caption).foregroundStyle(.white.opacity(0.8)).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: type.isAccessibilitySize ? nil : 72, minHeight: 60).contentShape(.rect)
        if let tap { Button { tap(p) } label: { label }.buttonStyle(.plain) } else { label.accessibilityElement(children: .combine) }
    }
}

/// Every occupied sign, once: the busy ones full width, the rest in pairs.
struct SignCards: View {
    let places: [(Planet, Double)]
    var ascendant: Double?
    var retrograde: Set<Planet> = []
    var tap: ((Placement) -> Void)?
    @Environment(\.dynamicTypeSize) private var type

    private struct Group { let sign: Sign, planets: [Planet], rising: Bool; var count: Int { planets.count + (rising ? 1 : 0) } }

    /// In order of the planets, Sun first. A card with more than two things in it needs the width.
    private var rows: [[Group]] {
        let rise = ascendant.map { Sign(longitude: $0) }
        var order: [Sign] = []
        for (_, at) in places where !order.contains(Sign(longitude: at)) { order.append(Sign(longitude: at)) }
        if let rise, !order.contains(rise) { order.insert(rise, at: min(2, order.count)) }
        let groups = order.map { s in Group(sign: s, planets: places.filter { Sign(longitude: $0.1) == s }.map(\.0), rising: s == rise) }
        if type.isAccessibilitySize { return groups.map { [$0] } }
        var rows: [[Group]] = [], waiting: Group?
        for (i, g) in groups.enumerated() {
            if i == 0 || g.count > 2 { rows.append([g]) } else if let w = waiting { rows.append([w, g]); waiting = nil } else { waiting = g }
        }
        if let waiting { rows.append([waiting]) }
        return rows
    }

    var body: some View {
        ForEach(rows, id: \.first!.sign) { row in
            HStack(spacing: Space.m) {
                ForEach(row, id: \.sign) { g in
                    SignCard(sign: g.sign, planets: g.planets, rising: g.rising, retrograde: retrograde, height: row.count == 1 ? 232 : 132, tap: tap)
                }
            }
        }
    }
}

/// Two planets and what passes between them.
struct Pair: View {
    let link: Chart.Link
    let size: Double
    var body: some View {
        HStack(spacing: link.aspect == .conjunction ? -size * 0.22 : size * 0.16) {
            PlanetPhoto(planet: link.a, size: size)
            if link.aspect != .conjunction { AspectMark(aspect: link.aspect).frame(width: size * 0.3, height: size * 0.3) }
            // A planet back in its own place is one planet, not two.
            if link.a != link.b || link.aspect != .conjunction { PlanetPhoto(planet: link.b, size: size) }
        }
        .accessibilityHidden(true)
    }
}

/// The shape of the angle itself: star, square, triangle, or a line with two ends.
struct AspectMark: View {
    let aspect: Aspect
    var body: some View {
        Canvas { g, s in
            let c = CGPoint(x: s.width / 2, y: s.height / 2), r = s.width / 2 - 1.5
            func ring(_ n: Int, _ turn: Double) -> [CGPoint] { (0..<n).map { let a = (turn + Double($0) * 360 / Double(n)) * .pi / 180; return CGPoint(x: c.x + r * cos(a), y: c.y + r * sin(a)) } }
            var p = Path()
            switch aspect {
            case .conjunction: p.addEllipse(in: CGRect(x: c.x - r, y: c.y - r, width: 2 * r, height: 2 * r))
            case .sextile: for i in ring(6, 30) { p.move(to: c); p.addLine(to: i) }
            case .square: p.addLines(ring(4, 45)); p.closeSubpath()
            case .trine: p.addLines(ring(3, -90)); p.closeSubpath()
            case .opposition:
                p.move(to: CGPoint(x: c.x - r * 0.5, y: c.y)); p.addLine(to: CGPoint(x: c.x + r * 0.5, y: c.y))
                for x in [-0.72, 0.72] { p.addEllipse(in: CGRect(x: c.x + r * x - r * 0.24, y: c.y - r * 0.24, width: r * 0.48, height: r * 0.48)) }
            }
            g.stroke(p, with: .color(.accentColor), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
        }
    }
}
