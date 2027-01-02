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

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    DatePicker("Date", selection: $wallClock, in: Sky.range.lowerBound...Date.now, displayedComponents: .date)
                    Toggle("I know the time", isOn: $timeKnown)
                    if timeKnown { DatePicker("Time", selection: $wallClock, displayedComponents: .hourAndMinute) }
                } footer: {
                    Text(timeKnown ? "Use the time on the birth certificate if you have it." : "Without a time there's no rising sign or houses, and the Moon may be a few degrees off.")
                }
                .environment(\.timeZone, .gmt) // the picker edits a wall clock, see Birth
                Section {
                    NavigationLink { PlaceSearch(place: $place) } label: {
                        LabeledContent("Born in", value: place?.name ?? "Choose")
                    }
                } footer: {
                    Text("Your birth details stay on this device. Apple Maps looks up the town.")
                }
            }
            .formStyle(.grouped)
            .navigationTitle(existing == nil ? "When were you born?" : "Birth details")
            .toolbar {
                if existing != nil { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") {
                        guard let place else { return }
                        save(Birth(wallClock: wallClock, timeKnown: timeKnown, place: place.name, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone))
                        dismiss()
                    }
                    .disabled(place == nil)
                }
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
    @State private var message = "Type the town you were born in. If there's more than one, add the state or country."

    var body: some View {
        List(results, id: \.self) { found in
            Button(found.name) { place = found; dismiss() }.tint(.primary)
        }
        .overlay { if results.isEmpty { Text(message).foregroundStyle(.secondary).multilineTextAlignment(.center).padding() } }
        .searchable(text: $query, prompt: "Town or city")
        .navigationTitle("Born in")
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
