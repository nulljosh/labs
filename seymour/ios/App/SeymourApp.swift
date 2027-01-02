import SwiftUI

@main
struct SeymourApp: App {
    var body: some Scene { WindowGroup { Root().preferredColorScheme(.dark) } } // the sky is dark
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
                Tab("Today", systemImage: "moon.fill") { NavigationStack { TodayView(chart: chart).toolbar { edit } } }
                Tab("Chart", systemImage: "circle.dotted.circle") { NavigationStack { ChartView(birth: birth, chart: chart).toolbar { edit } } }
            }
            .sheet(isPresented: $editing) { BirthForm(existing: birth, save: save) }
        } else {
            BirthForm(existing: nil, save: save)
        }
    }

    private var edit: some ToolbarContent {
        ToolbarItem(placement: .primaryAction) { Button("Birth details", systemImage: "person.fill") { editing = true } }
    }
}

// MARK: Today

struct TodayView: View {
    let chart: Chart
    @State private var date = Date.now
    @Environment(\.scenePhase) private var phase
    @Environment(\.dynamicTypeSize) private var type

    var body: some View {
        let links = chart.transits(on: date)
        ScrollView {
            VStack(spacing: Space.m) {
                moon
                if let top = links.first { headline(top) }
                if links.count > 1 {
                    ScrollView(.horizontal) {
                        HStack(spacing: Space.m) { ForEach(links.dropFirst().prefix(8)) { small($0) } }.padding(.horizontal, Space.l)
                    }
                    .scrollIndicators(.hidden)
                    .padding(.horizontal, -Space.l)
                }
                SignCards(places: Planet.allCases.filter { $0 != .moon }.map { ($0, Sky.longitude($0, at: date)) },
                          retrograde: Set(Planet.allCases.filter { Sky.isRetrograde($0, at: date) }))
            }
            .padding(.horizontal, Space.l)
            .padding(.bottom, Space.xl)
        }
        .background { NightSky(seed: 3).ignoresSafeArea() }
        .toolbar {
            ToolbarItem(placement: .principal) {
                DatePicker("Day", selection: $date, in: Sky.range, displayedComponents: .date).labelsHidden()
            }
        }
        .navigationTitle("Today").inlineTitle()
        // Left open overnight, "today" would be yesterday.
        .onChange(of: phase) { old, new in if new == .active, old != .active { date = .now } }
    }

    private var moon: some View {
        let phase = MoonPhase(at: date), sign = Sign(longitude: Sky.longitude(.moon, at: date))
        return VStack(spacing: Space.s) {
            Figure(sign: sign).frame(maxWidth: .infinity).frame(height: 300).padding(.trailing, 72)
                .overlay(alignment: .topTrailing) { MoonPhoto(phase: phase, size: 168) }
            Text(phase.name).font(.largeTitle.bold()).multilineTextAlignment(.center)
            Text("\(sign.name) · \(phase.lit, format: .percent.precision(.fractionLength(0)))").font(.headline).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.bottom, Space.m)
        .accessibilityElement()
        .accessibilityLabel("\(phase.name) in \(sign.name), \(Int((phase.lit * 100).rounded())) percent lit")
    }

    private func headline(_ l: Chart.Link) -> some View {
        VStack(spacing: Space.l) {
            Pair(link: l, size: 112)
            VStack(spacing: Space.xs) {
                Text(Words.headline(l)).font(.title.bold()).multilineTextAlignment(.center)
                Text("\(l.a.name) \(l.aspect.name) \(l.b.name)").font(.subheadline).foregroundStyle(.secondary)
            }
        }
        .padding(Space.xl)
        .frame(maxWidth: .infinity)
        .background(Color.card, in: .rect(cornerRadius: Radius.card, style: .continuous))
        .accessibilityElement(children: .combine)
    }

    private func small(_ l: Chart.Link) -> some View {
        VStack(spacing: Space.m) {
            Pair(link: l, size: 52)
            Text(Words.headline(l)).font(.subheadline.weight(.semibold)).multilineTextAlignment(.center).lineLimit(2, reservesSpace: true)
        }
        .padding(Space.l)
        .frame(width: type.isAccessibilitySize ? 260 : 164)
        .background(Color.card, in: .rect(cornerRadius: Radius.small, style: .continuous))
        .accessibilityElement()
        .accessibilityLabel("\(Words.headline(l)). \(l.a.name) \(l.aspect.name) your \(l.b.name)")
    }
}

// MARK: Chart

/// What a card on the chart opens: a planet, or the rising sign.
enum Placement: Hashable, Identifiable {
    case planet(Planet), rising
    var id: Self { self }
}

struct ChartView: View {
    let birth: Birth
    let chart: Chart
    @State private var open: Placement?

    var body: some View {
        ScrollView {
            VStack(spacing: Space.m) {
                Wheel(chart: chart).frame(maxWidth: 480).padding(.vertical, Space.s)
                SignCards(places: Planet.allCases.map { ($0, chart.places[$0]!) }, ascendant: chart.ascendant, retrograde: chart.retrograde) { open = $0 }
                Text("Art by Sidney Hall, 1824. Photos by NASA.").font(.footnote).foregroundStyle(.secondary).padding(.top, Space.m)
            }
            .padding(.horizontal, Space.l)
            .padding(.bottom, Space.xl)
        }
        .background { NightSky(seed: 5).ignoresSafeArea() }
        .navigationTitle(born).inlineTitle()
        .sheet(item: $open) { PlacementView(placement: $0, chart: chart) }
    }

    private var born: String {
        var style = Date.FormatStyle(date: .abbreviated, time: .omitted)
        style.timeZone = .gmt
        return birth.wallClock.formatted(style)
    }
}

/// One placement, big. This is where the numbers live.
struct PlacementView: View {
    let placement: Placement
    let chart: Chart
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let (sign, name, line, longitude) = facts
        ScrollView {
            VStack(spacing: Space.l) {
                Figure(sign: sign).frame(maxWidth: .infinity).frame(height: 340)
                    .overlay(alignment: .bottomTrailing) { if case .planet(let p) = placement { PlanetPhoto(planet: p, size: 104) } }
                VStack(spacing: Space.s) {
                    Text("\(name) in \(sign.name)").font(.title3).foregroundStyle(.secondary)
                    Text(line).font(.largeTitle.bold()).multilineTextAlignment(.center)
                }
                .accessibilityElement(children: .combine)
                ViewThatFits {
                    HStack(spacing: Space.s) { chips(longitude) }
                    VStack(spacing: Space.s) { chips(longitude) }
                }
                if case .planet(let p) = placement {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: Space.m)], spacing: Space.m) {
                        ForEach(chart.aspects(of: p)) { l in
                            VStack(spacing: Space.s) {
                                HStack(spacing: Space.s) { AspectMark(aspect: l.aspect).frame(width: 20, height: 20); PlanetPhoto(planet: l.b, size: 48) }
                                Text("\(l.aspect.name.capitalized) \(l.b.name)").font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.center)
                            }
                            .padding(.vertical, Space.m).frame(maxWidth: .infinity)
                            .background(Color.card, in: .rect(cornerRadius: Radius.small, style: .continuous))
                            .accessibilityElement(children: .combine)
                        }
                    }
                }
            }
            .padding(Space.l)
            .padding(.top, Space.xl)
        }
        .background { NightSky(seed: sign.rawValue + 20).ignoresSafeArea() }
        .overlay(alignment: .topTrailing) {
            Button("Close", systemImage: "xmark") { dismiss() }.labelStyle(.iconOnly).font(.headline).frame(width: 44, height: 44).glassEffect(.regular.interactive(), in: .circle)
                .buttonStyle(.plain).padding(Space.l)
        }
    }

    private var facts: (Sign, String, String, Double) {
        switch placement {
        case .rising: let a = chart.ascendant ?? 0, s = Sign(longitude: a); return (s, "Rising", Words.rising(s), a)
        case .planet(let p): return (chart.sign(p), p.name, Words.placement(p, chart.sign(p)), chart.places[p]!)
        }
    }

    @ViewBuilder private func chips(_ longitude: Double) -> some View {
        chip(degrees(Sky.wrap(longitude).truncatingRemainder(dividingBy: 30)))
        if let h = chart.house(longitude) { chip("House \(h)") }
        if case .planet(let p) = placement, chart.retrograde.contains(p) { chip("Retrograde") }
    }
    private func chip(_ t: String) -> some View {
        Text(t).font(.subheadline.weight(.semibold)).monospacedDigit().padding(.horizontal, Space.l).padding(.vertical, Space.s).background(Color.card, in: .capsule)
    }
}

extension View {
    @ViewBuilder func inlineTitle() -> some View {
        #if os(iOS)
        navigationBarTitleDisplayMode(.inline)
        #else
        self
        #endif
    }
}

/// "14° 05′"
func degrees(_ d: Double) -> String { String(format: "%d° %02d′", Int(d), Int(d * 60) % 60) }

private let sample = Birth(wallClock: Date(timeIntervalSince1970: 631_195_200), timeKnown: true, place: "Vancouver, BC", latitude: 49.28, longitude: -123.12, timeZone: "America/Vancouver")
#Preview("Today") { NavigationStack { TodayView(chart: Chart(sample)) }.preferredColorScheme(.dark) }
#Preview("Chart") { NavigationStack { ChartView(birth: sample, chart: Chart(sample)) }.preferredColorScheme(.dark) }
#Preview("First run") { BirthForm(existing: nil) { _ in }.preferredColorScheme(.dark) }
