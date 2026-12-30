import SwiftUI
import WebKit

@main
struct FareApp: App {
    var body: some Scene {
        WindowGroup { ContentView() }
            .defaultSize(width: 420, height: 760)
    }
}

struct ContentView: View {
    @State private var site = Site()
    @Environment(\.scenePhase) private var phase

    var body: some View {
        NavigationStack {
            List {
                Section {
                    CardFace(card: site.card) { open(Site.features[0]) }
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                        .listRowSeparator(.hidden)
                    status
                }
                ForEach(["Card", "Account", "Help"], id: \.self) { group in
                    Section {
                        ForEach(Site.features.filter { $0.group == group }) { feature in
                            Button { open(feature) } label: { row(feature) }
                                .buttonStyle(.plain)
                        }
                    } header: {
                        Text(group).font(.footnote.bold())
                    }
                }
                Text("Unofficial. Not made by TransLink.").font(.footnote).foregroundStyle(.secondary)
            }
            .font(.body)
            .navigationTitle("Fare")
            .toolbar {
                Button("Refresh", systemImage: "arrow.clockwise") { Task { await site.refresh() } }
            }
            .refreshable { await site.refresh() }
            #if os(iOS)
            .navigationDestination(isPresented: $site.showsPage) {
                WebView(site.page).ignoresSafeArea(edges: .bottom)
            }
            #endif
        }
        #if os(iOS)
        .onChange(of: site.page.isLoading) { _, loading in
            if !loading { Task { await site.loaded() } }
        }
        #endif
        .task {
            #if DEBUG
            if CommandLine.arguments.contains("-fixture") {
                site.card = Card(balance: CommandLine.arguments.contains("-low") ? "3.25" : "12.40", lastUsed: "Jan-02-2026 05:11 PM", autoload: "$10.00", noPass: true)
                site.state = .ready
                return
            }
            #endif
            await site.refresh()
        }
        #if DEBUG
        .preferredColorScheme(CommandLine.arguments.contains("-dark") ? .dark : nil)
        #endif
        #if os(macOS)
        .frame(minWidth: 360, minHeight: 480)
        #endif
        #if os(macOS)
        // Coming back from Safari after paying: show the new balance.
        .onChange(of: phase) { old, new in
            if old != .active, new == .active, case .ready = site.state { Task { await site.refresh() } }
        }
        #endif
    }

    private func row(_ feature: Feature) -> some View {
        HStack(spacing: Space.s4) {
            Image(systemName: feature.icon).foregroundStyle(.tint).frame(width: Space.s6).accessibilityHidden(true)
            Text(feature.title)
            Spacer()
            #if os(macOS)
            Image(systemName: "arrow.up.forward").font(.footnote).foregroundStyle(.tertiary).accessibilityHidden(true)
            #else
            Image(systemName: "chevron.forward").font(.footnote.weight(.semibold)).foregroundStyle(.tertiary).accessibilityHidden(true)
            #endif
        }
        .frame(minHeight: 32)
        .contentShape(.rect)
        #if os(macOS)
        .accessibilityHint("Opens in Safari")
        #endif
    }

    @ViewBuilder private var status: some View {
        switch site.state {
        case .ready: EmptyView()
        case .loading: Label("Checking your card", systemImage: "hourglass").foregroundStyle(.secondary)
        case .signedOut:
            if site.card != nil {
                Text("This is the last balance Fare saw.").font(.footnote).foregroundStyle(.secondary)
            }
            #if os(macOS)
            Button("Sign in with Safari", systemImage: "safari") { open(nil) }
            #else
            Button("Sign in to Compass", systemImage: "person.badge.key") { open(nil) }
            #endif
        case .blocked(let why):
            VStack(alignment: .leading, spacing: 4) {
                Text("Fare could not read Safari").font(.body.bold())
                Text(why).font(.footnote).foregroundStyle(.secondary).textSelection(.enabled)
            }
        }
    }

    private func open(_ feature: Feature?) { Task { await site.open(feature) } }
}

struct CardFace: View {
    var card: Card?
    var add: () -> Void

    @ScaledMetric(relativeTo: .largeTitle) private var amountSize = 56
    private var low: Bool { (card?.amount ?? 5) < 5 }
    private var money: String { card?.amount.map { $0.formatted(.currency(code: "CAD").presentation(.narrow)) } ?? "$ –" }

    /// "Dec-16-2026 05:11 PM" as the site writes it, shown the way the device writes dates.
    private var lastTap: String? {
        guard let raw = card?.lastUsed, !raw.isEmpty else { return nil }
        let site = DateFormatter()
        site.locale = Locale(identifier: "en_US_POSIX")
        site.dateFormat = "MMM-dd-yyyy hh:mm a"
        guard let date = site.date(from: raw) else { return raw }
        return date.formatted(.dateTime.month(.abbreviated).day().hour().minute())
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s2) {
            VStack(alignment: .leading, spacing: Space.s1) {
                Text("Stored value").font(.subheadline)
                Text(money)
                    .font(.system(size: amountSize, weight: .bold, design: .rounded)).monospacedDigit()
                    .minimumScaleFactor(0.5).lineLimit(1)
                    .contentTransition(.numericText())
                if low { Label("Under $5", systemImage: "exclamationmark.circle").font(.subheadline.bold()) }
            }
            .accessibilityElement(children: .combine)
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .bottom) { facts; Spacer(minLength: Space.s4); button }
                VStack(alignment: .leading, spacing: Space.s4) { facts; button }
            }
            .padding(.top, Space.s2)
        }
        .foregroundStyle(.white)
        .padding(Space.s6)
        .frame(maxWidth: .infinity, alignment: .leading)
        // Flat blue with a yellow foot, after the site and the card itself.
        .background(low ? Color.low : Color.compassDeep)
        .overlay(alignment: .bottom) { Color.compassYellow.frame(height: 6).accessibilityHidden(true) }
        .clipShape(.rect(cornerRadius: Space.s2))
    }

    private var facts: some View {
        VStack(alignment: .leading, spacing: Space.s1) {
            if let card, !card.autoload.isEmpty { Text("AutoLoad adds \(card.autoload) under $5") }
            if let card, card.noPass { Text("No pass") }
            if let lastTap { Text("Last tap \(lastTap)") }
        }
        .font(.footnote)
        .accessibilityElement(children: .combine)
    }

    private var button: some View {
        Button(action: add) {
            Text("Add value")
                .font(.subheadline.bold())
                .padding(.horizontal, Space.s4)
                .frame(minHeight: 44)
                .background(.white, in: .rect(cornerRadius: Space.s2))
                .foregroundStyle(Color.compassDeep)
        }
        .buttonStyle(.plain)
    }
}
