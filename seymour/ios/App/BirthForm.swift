import SwiftUI
import MapKit

struct BirthForm: View {
    let existing: Birth?
    let save: (Birth) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var wallClock: Date
    @State private var timeKnown: Bool
    @State private var place: Place?

    init(existing: Birth?, save: @escaping (Birth) -> Void) {
        self.existing = existing
        self.save = save
        _wallClock = State(initialValue: existing?.wallClock ?? Date(timeIntervalSince1970: 631_195_200)) // noon, 1 Jan 1990
        _timeKnown = State(initialValue: existing?.timeKnown ?? true)
        _place = State(initialValue: existing.map { Place(name: $0.place, latitude: $0.latitude, longitude: $0.longitude, timeZone: $0.timeZone) })
    }

    /// The picture follows the date: pick a birthday and your sign appears.
    private var sunSign: Sign { Sign(longitude: Sky.longitude(.sun, at: wallClock)) }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    VStack(spacing: Space.s) {
                        Figure(sign: sunSign).frame(height: 208).id(sunSign).transition(.opacity)
                        Text(sunSign.name).font(.largeTitle.bold()).contentTransition(.opacity)
                    }
                    .frame(maxWidth: .infinity)
                    .animation(.easeInOut(duration: 0.3), value: sunSign)
                    .accessibilityElement(children: .combine)
                }
                .listRowBackground(Color.clear)
                Section {
                    DatePicker("Born", selection: $wallClock, in: Sky.range.lowerBound...Date.now, displayedComponents: .date)
                    Toggle("I know the time", isOn: $timeKnown).tint(.accentColor)
                    if timeKnown { DatePicker("Time", selection: $wallClock, displayedComponents: .hourAndMinute) }
                    NavigationLink { PlaceSearch(place: $place) } label: { LabeledContent("Place", value: place?.name ?? "Choose") }
                } footer: {
                    Text(timeKnown ? "Stays on this device." : "No time, no rising sign. Stays on this device.")
                }
                .listRowBackground(Color.card)
                .environment(\.timeZone, .gmt) // the picker edits a wall clock, see Birth
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .background { NightSky(seed: 7).ignoresSafeArea() }
            .navigationTitle("").inlineTitle()
            .toolbar { if existing != nil { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } } }
            .safeAreaInset(edge: .bottom) {
                Button {
                    guard let place else { return }
                    save(Birth(wallClock: wallClock, timeKnown: timeKnown, place: place.name, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone))
                    dismiss()
                } label: { Text(existing == nil ? "See my chart" : "Save").font(.headline).frame(maxWidth: .infinity, minHeight: 32) }
                    .buttonStyle(.glassProminent).controlSize(.large).foregroundStyle(place == nil ? Color.secondary : .night)
                    .disabled(place == nil)
                    .padding(.horizontal, Space.l).padding(.bottom, Space.s)
            }
        }
    }
}

struct Place: Hashable {
    var name: String, latitude: Double, longitude: Double, timeZone: String
}

struct PlaceSearch: View {
    @Binding var place: Place?
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var results: [Place] = []
    @State private var message = "Common name? Add the state or country."

    var body: some View {
        List(results, id: \.self) { found in
            Button(found.name) { place = found; dismiss() }.tint(.primary).listRowBackground(Color.card)
        }
        .overlay { if results.isEmpty { Text(message).foregroundStyle(.secondary).multilineTextAlignment(.center).padding() } }
        .searchable(text: $query, prompt: "Town or city")
        .scrollContentBackground(.hidden)
        .background { NightSky(seed: 9).ignoresSafeArea() }
        .navigationTitle("Born in").inlineTitle()
        .task(id: query) {
            guard query.count > 1 else { results = []; return }
            try? await Task.sleep(for: .milliseconds(350))
            if Task.isCancelled { return }
            let request = MKLocalSearch.Request()
            request.naturalLanguageQuery = query
            request.resultTypes = .address
            do {
                let items = try await MKLocalSearch(request: request).start().mapItems
                if Task.isCancelled { return }
                results = items.compactMap { item in
                    guard let zone = item.timeZone else { return nil }
                    let at = item.location.coordinate
                    let name = item.addressRepresentations?.cityWithContext ?? item.name ?? query
                    return Place(name: name, latitude: at.latitude, longitude: at.longitude, timeZone: zone.identifier)
                }
                message = "No town by that name."
            } catch {
                if Task.isCancelled { return }
                results = []
                message = (error as? MKError)?.code == .placemarkNotFound ? "No town by that name." : "Couldn't reach Maps. Check your connection and try again."
            }
        }
    }
}
