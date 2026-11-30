import SwiftUI

/// Live weather behind the forecast: sun glow and rays, drifting clouds, rain, snow, fog, lightning, stars.
struct WeatherFX: View {
    let code: Int
    let day: Bool
    @Environment(\.accessibilityReduceMotion) private var reduce

    private var rain: Bool { (51...67).contains(code) || (80...82).contains(code) || code >= 95 }
    private var snow: Bool { (71...77).contains(code) || code == 85 || code == 86 }
    private var fog: Bool { code == 45 || code == 48 }
    private var cloudy: Bool { code >= 2 }
    private var clear: Bool { code <= 1 }
    private var storm: Bool { code >= 95 }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: reduce)) { tl in
            let t = reduce ? 0 : tl.date.timeIntervalSinceReferenceDate
            Canvas { g, size in
                if clear || code == 2 { day ? sun(&g, size, t) : stars(&g, size, t) }
                if cloudy { clouds(&g, size, t, count: code == 3 || rain || snow || fog ? 5 : 3) }
                if fog { mist(&g, size, t) }
                if rain { drops(&g, size, t, heavy: code == 65 || code == 82 || storm) }
                if snow { flakes(&g, size, t) }
                if storm { flash(&g, size, t) }
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func rnd(_ i: Int, _ k: Double) -> Double {
        let v = sin(Double(i) * 12.9898 + k * 78.233) * 43758.5453
        return v - v.rounded(.down)
    }

    private func sun(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double) {
        let c = CGPoint(x: s.width * 0.82, y: s.height * 0.12)
        let pulse = 1 + 0.04 * sin(t * 0.8)
        let r = min(s.width, s.height) * 0.5 * pulse
        g.fill(Path(ellipseIn: CGRect(x: c.x - r, y: c.y - r, width: r * 2, height: r * 2)),
               with: .radialGradient(Gradient(colors: [.yellow.opacity(0.55), .orange.opacity(0.16), .clear]), center: c, startRadius: 0, endRadius: r))
        for i in 0..<12 {
            let a = t * 0.05 + Double(i) * .pi / 6
            var p = Path(); p.move(to: c); p.addLine(to: CGPoint(x: c.x + cos(a) * r * 1.6, y: c.y + sin(a) * r * 1.6))
            g.stroke(p, with: .color(.white.opacity(0.05)), lineWidth: r * 0.14)
        }
    }

    private func stars(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double) {
        for i in 0..<70 {
            let tw = 0.35 + 0.65 * abs(sin(t * (0.5 + rnd(i, 3)) + Double(i)))
            let r = 0.6 + rnd(i, 4) * 1.4
            g.fill(Path(ellipseIn: CGRect(x: rnd(i, 1) * s.width, y: rnd(i, 2) * s.height * 0.7, width: r, height: r)), with: .color(.white.opacity(tw * 0.8)))
        }
    }

    private func clouds(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double, count: Int) {
        let dark = rain || storm
        for i in 0..<count {
            let w = s.width * (0.5 + rnd(i, 5) * 0.4), h = w * 0.28
            let speed = 6 + rnd(i, 6) * 10
            let x = (t * speed + rnd(i, 7) * (s.width + w)).truncatingRemainder(dividingBy: s.width + w) - w
            let y = s.height * (0.04 + 0.2 * rnd(i, 8))
            let tone = dark ? 0.28 : (day ? 0.5 : 0.2)
            for k in 0..<3 {
                let r = CGRect(x: x + Double(k) * w * 0.28, y: y + (k == 1 ? -h * 0.25 : 0), width: w * 0.5, height: h * (k == 1 ? 1.2 : 0.9))
                g.fill(Path(ellipseIn: r), with: .color(.white.opacity(tone * 0.3)))
            }
        }
    }

    private func mist(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double) {
        for i in 0..<5 {
            let y = s.height * (0.15 + 0.14 * Double(i)) + sin(t * 0.3 + Double(i)) * 8
            let x = sin(t * 0.12 + Double(i) * 2) * 40
            g.fill(Path(roundedRect: CGRect(x: x - 60, y: y, width: s.width + 120, height: 60), cornerRadius: 30), with: .color(.white.opacity(0.06)))
        }
    }

    private func drops(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double, heavy: Bool) {
        let n = heavy ? 150 : 90
        for i in 0..<n {
            let speed = 520 + rnd(i, 1) * 360, len = 12 + rnd(i, 2) * 14
            let y = (t * speed + rnd(i, 3) * s.height).truncatingRemainder(dividingBy: s.height + len) - len
            let x = rnd(i, 4) * (s.width + 80) - 20 + y * 0.12
            var p = Path(); p.move(to: CGPoint(x: x, y: y)); p.addLine(to: CGPoint(x: x + len * 0.12, y: y + len))
            g.stroke(p, with: .color(.white.opacity(0.18 + rnd(i, 5) * 0.25)), lineWidth: 1)
        }
    }

    private func flakes(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double) {
        for i in 0..<80 {
            let speed = 30 + rnd(i, 1) * 50, r = 1.5 + rnd(i, 2) * 2.5
            let y = (t * speed + rnd(i, 3) * s.height).truncatingRemainder(dividingBy: s.height + 10) - 5
            let x = rnd(i, 4) * s.width + sin(t * 0.8 + Double(i)) * 14
            g.fill(Path(ellipseIn: CGRect(x: x, y: y, width: r * 2, height: r * 2)), with: .color(.white.opacity(0.5 + rnd(i, 5) * 0.4)))
        }
    }

    private func flash(_ g: inout GraphicsContext, _ s: CGSize, _ t: Double) {
        let ph = t.truncatingRemainder(dividingBy: 6)
        let a = ph < 0.08 ? 0.5 : ph > 0.2 && ph < 0.26 ? 0.3 : 0
        if a > 0 { g.fill(Path(CGRect(origin: .zero, size: s)), with: .color(.white.opacity(a))) }
    }
}
