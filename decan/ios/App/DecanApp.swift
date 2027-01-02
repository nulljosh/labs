import SwiftUI

@main
struct DecanApp: App {
    var body: some Scene { WindowGroup { Root() } }
}

struct Root: View {
    @AppStorage("birth") private var stored = Data()
    @State private var editing = false
    private var birth: Birth? { try? JSONDecoder().decode(Birth.self, from: stored) }

    private func save(_ b: Birth) { stored = (try? JSONEncoder().encode(b)) ?? stored }

    var body: some View {
        if let birth {
            let chart = Chart(birth)
            TabView {
                Tab("Today", systemImage: "moon.stars") { screen { TodayView(chart: chart) } }
                Tab("Chart", systemImage: "circle.hexagongrid") { screen { ChartView(birth: birth, chart: chart) } }
            }
            .sheet(isPresented: $editing) { BirthForm(existing: birth, save: save) }
        } else {
            BirthForm(existing: nil, save: save)
        }
    }

    private func screen(@ViewBuilder _ content: () -> some View) -> some View {
        NavigationStack {
            content().toolbar {
                ToolbarItem(placement: .primaryAction) { Button("Birth details", systemImage: "person.crop.circle") { editing = true } }
            }
        }
    }
}

struct TodayView: View {
    let chart: Chart
    @State private var date = Date.now
    @Environment(\.scenePhase) private var phase

    var body: some View {
        let links = chart.transits(on: date)
        let moon = MoonPhase(at: date)
        List {
            Section {
                VStack(alignment: .leading, spacing: 8) {
                    if let top = links.first {
                        Text(title(top)).font(.title2.bold())
                        Text(Words.transit(top))
                    } else {
                        Text("A quiet sky").font(.title2.bold())
                        Text("Nothing overhead is touching your chart. A good day for ordinary things.")
                    }
                }
                .padding(.vertical, 8)
                .accessibilityElement(children: .combine)
            }
            Section {
                Label {
                    VStack(alignment: .leading) {
                        Text("\(moon.name) in \(Sign(longitude: Sky.longitude(.moon, at: date)).name)")
                        Text("\(moon.lit, format: .percent.precision(.fractionLength(0))) lit").font(.subheadline).foregroundStyle(.secondary)
                    }
                } icon: { Image(systemName: moon.symbol) }
                DatePicker("Day", selection: $date, in: Sky.range, displayedComponents: .date)
            }
            if links.count > 1 {
                Section("Also touching your chart") {
                    ForEach(links.dropFirst().prefix(6)) { l in
                        Row(glyph: l.a.glyph, title: title(l), detail: degrees(l.off) + " from exact", text: Words.transit(l))
                    }
                }
            }
            Section {
                ForEach(Planet.allCases) { b in
                    let at = Sky.longitude(b, at: date)
                    Row(glyph: b.glyph, title: "\(b.name) in \(Sign(longitude: at).name)",
                        detail: place(at) + (Sky.isRetrograde(b, at: date) ? ", retrograde" : ""))
                }
            } header: { Text("The sky") } footer: { Text("Positions are worked out on your device. The readings are for fun and reflection.") }
        }
        .navigationTitle(Calendar.current.isDateInToday(date) ? "Today" : date.formatted(date: .abbreviated, time: .omitted))
        // Left open overnight, "today" would be yesterday.
        .onChange(of: phase) { old, new in if new == .active, old != .active { date = .now } }
    }

    private func title(_ l: Chart.Link) -> String { "\(l.a.name) \(l.aspect.name) your \(l.b.name)" }
}

struct ChartView: View {
    let birth: Birth
    let chart: Chart

    var body: some View {
        List {
            Section {
                Wheel(chart: chart).frame(maxWidth: 420).frame(maxWidth: .infinity)
            } footer: { Text(caption) }
            Section("Placements") {
                if let asc = chart.ascendant {
                    let s = Sign(longitude: asc)
                    Row(glyph: s.glyph, title: "\(s.name) rising", detail: place(asc), text: Words.rising(s))
                }
                ForEach(Planet.allCases) { b in
                    let at = chart.places[b]!
                    Row(glyph: b.glyph, title: "\(b.name) in \(chart.sign(b).name)",
                        detail: [place(at), chart.house(at).map { "house \($0)" }, chart.retrograde.contains(b) ? "retrograde" : nil].compactMap { $0 }.joined(separator: ", "),
                        text: Words.placement(b, chart.sign(b)))
                }
            }
            Section("Aspects") {
                ForEach(chart.aspects) { l in
                    Row(glyph: l.a.glyph, title: "\(l.a.name) \(l.aspect.name) \(l.b.name)", detail: degrees(l.off) + " from exact")
                }
            }
        }
        .navigationTitle("Your chart")
    }

    private var caption: String {
        var style = Date.FormatStyle(date: .long, time: birth.timeKnown ? .shortened : .omitted)
        style.timeZone = .gmt
        return "\(birth.wallClock.formatted(style)), \(birth.place)" + (birth.timeKnown ? "" : ". Time unknown, drawn for noon.")
    }
}

struct Row: View {
    let glyph: String, title: String, detail: String
    var text: String?

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(glyph).font(.title3).foregroundStyle(.tint).frame(minWidth: 28).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline)
                Text(detail).font(.subheadline).foregroundStyle(.secondary)
                if let text { Text(text).padding(.top, 2) }
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// "14° 05′ Taurus"
func place(_ longitude: Double) -> String { degrees(Sky.wrap(longitude).truncatingRemainder(dividingBy: 30)) + " " + Sign(longitude: longitude).name }
func degrees(_ d: Double) -> String { String(format: "%d° %02d′", Int(d), Int(d * 60) % 60) }

private let sample = Birth(wallClock: Date(timeIntervalSince1970: 631_195_200), timeKnown: true, place: "Vancouver, BC", latitude: 49.28, longitude: -123.12, timeZone: "America/Vancouver")
#Preview("Today") { NavigationStack { TodayView(chart: Chart(sample)) } }
#Preview("Chart") { NavigationStack { ChartView(birth: sample, chart: Chart(sample)) } }
#Preview("First run") { BirthForm(existing: nil) { _ in } }
