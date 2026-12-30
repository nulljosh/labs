import SwiftData
import SwiftUI

struct Scan: Identifiable {
    let id = UUID()
    var photo: UIImage?
    var name: String?
}

/// Names the plant, then writes its care. Tapping a lookalike or typing a name redoes the care.
struct ScanView: View {
    let scan: Scan
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var found: Identification.PartiallyGenerated?
    @State private var name: String?
    @State private var care: Care.PartiallyGenerated?
    @State private var finished: Care?
    @State private var problem: String?
    @State private var renaming = false
    @State private var typed = ""
    @State private var settled = false
    @State private var photos: [UIImage]

    init(scan: Scan) {
        self.scan = scan
        _photos = State(initialValue: scan.photo.map { [$0] } ?? [])
    }

    private var corrected: Bool { name != nil && name != found?.commonName }
    private var known: Example? { name.flatMap { Example.known($0, corrected ? nil : found?.scientificName) } }
    private var scientific: String {
        let name = (corrected ? nil : found?.scientificName) ?? care?.scientificName ?? ""
        return name.lowercased() == "unknown" ? "" : name
    }

    var body: some View {
        NavigationStack {
            List {
                if scan.photo != nil { PhotoGap() }
                Group {
                if let problem, name == nil {
                    Label(problem, systemImage: "exclamationmark.triangle")
                    Button("Type its name instead") { renaming = true }
                } else if found?.photoShowsPlant == false, !corrected {
                    Text("No plant in this photo. Get closer, with a leaf or flower in focus.")
                    Button("Type its name instead") { renaming = true }
                } else {
                    nameSection
                    if name != nil { careSections }
                }
                }
                .glassRows(scan.photo != nil)
            }
            .modifier(PhotoBackdrop(photo: scan.photo, label: "Your photo"))
            .navigationTitle(scan.photo != nil ? "" : name ?? "Looking")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save", action: save).disabled(finished == nil) }
            }
            .alert("What is it?", isPresented: $renaming) {
                TextField("Plant name", text: $typed)
                Button("Use this") {
                    let new = typed.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !new.isEmpty { name = new }
                }
                Button("Cancel", role: .cancel) {}
            }
        }
        .task(id: photos.count) { await identify() }
        .task(id: name) { await writeCare() }
    }

    @ViewBuilder private var nameSection: some View {
        Section {
            if let shown = name ?? found?.commonName {
                VStack(alignment: .leading, spacing: 4) {
                    Text(shown).font(.title.bold())
                    if !scientific.isEmpty { Text(scientific).italic().foregroundStyle(.secondary) }
                    if !corrected { Text("A best guess. Check the other names below.").font(.subheadline).foregroundStyle(.secondary) }
                }
            } else {
                HStack(spacing: 12) { ProgressView(); Text("Looking at your plant") }
            }
            if let seen = found?.visibleFeatures { Text(seen).font(.subheadline).foregroundStyle(.secondary) }
            if photos.count > 1 { Text("From \(photos.count) photos").font(.subheadline).foregroundStyle(.secondary) }
        }
        if let name, !corrected, !settled, case let choices = Confusion.choices(name, found?.lookalikes ?? []), !choices.isEmpty {
            Section {
                ForEach(choices, id: \.name) { choice in
                    Button { self.name = choice.name; settled = true } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(choice.name).font(.headline)
                            Text(choice.tell).font(.subheadline).foregroundStyle(Color(.label))
                        }
                    }
                }
            } header: { Caption("These get mixed up. Which is yours?") }
        }
        if name != nil {
            Section {
                ForEach((found?.lookalikes ?? []).filter { other in other.localizedCaseInsensitiveCompare(name ?? "") != .orderedSame && (corrected || settled || !Confusion.choices(name ?? "", found?.lookalikes ?? []).contains { $0.name == other }) }, id: \.self) { other in
                    Button(other) { name = other }
                }
                if let known, !photos.isEmpty {
                    NavigationLink { ExampleView(example: known) } label: { Label("Compare with our photo", systemImage: "photo.on.rectangle") }
                }
                Button("Type the name", systemImage: "pencil") { typed = name ?? ""; renaming = true }
                if !photos.isEmpty, photos.count < 3 {
                    PhotoMenu { photos.append($0); found = nil; name = nil; problem = nil; settled = false } label: {
                        Label("Add another photo", systemImage: "camera")
                    }
                }
            } header: { Caption("Not right?") }
        }
    }

    @ViewBuilder private var careSections: some View {
        PoisonSection(names: [name ?? "", scientific, care?.scientificName ?? ""], others: found?.lookalikes ?? [],
                      ready: finished != nil || problem != nil)
        CareSection(light: care?.light, water: care?.water, soil: care?.soil, problem: care?.commonProblem, ideas: care?.ideas ?? [])
        if let problem {
            Label(problem, systemImage: "exclamationmark.triangle")
        } else if finished == nil {
            ProgressView().frame(maxWidth: .infinity)
        }
    }

    private func identify() async {
        if let typed = scan.name { name = typed; return }
        if let blocked = Botanist.unavailable { problem = blocked; return }
        let images = photos.compactMap(\.cgImage)
        guard !images.isEmpty, found == nil else { return }
        do {
            for try await part in Botanist.identify(images) { withAnimation(.snappy(duration: 0.2)) { found = part.content } }
            if name == nil, found?.photoShowsPlant != false { name = found?.commonName }
        } catch is CancellationError {
        } catch { problem = Botanist.explain(error) }
    }

    private func writeCare() async {
        care = nil
        finished = nil
        guard let name else { return }
        if let known {
            problem = nil
            care = try? Care.PartiallyGenerated(known.careContent)
            finished = try? Care(known.careContent)
            return
        }
        problem = Botanist.unavailable
        guard problem == nil else { return }
        do {
            let full = corrected || found?.scientificName == nil ? name : "\(name) (\(found?.scientificName ?? ""))"
            let stream = Botanist.care(for: full)
            for try await part in stream {
                try Task.checkCancellation()
                withAnimation(.snappy(duration: 0.2)) { care = part.content }
            }
            let whole = try await stream.collect().content
            try Task.checkCancellation()
            finished = whole
        } catch is CancellationError {
        } catch { if !Task.isCancelled { problem = Botanist.explain(error) } }
    }

    private func save() {
        guard let finished, let name else { return }
        let photo = scan.photo?.jpegData(compressionQuality: 0.8)
        context.insert(known.map { SavedPlant(example: $0, photo: photo) }
                       ?? SavedPlant(name: name, care: finished, scientificName: scientific, photo: photo))
        dismiss()
    }
}

struct PoisonSection: View {
    let names: [String]
    var others: [String] = []
    var ready = true
    var guessed = true  // false for library plants: their names aren't a guess

    var body: some View {
        if let warning = names.lazy.compactMap({ Poison.warning(for: $0) }).first {
            Section { Self.alarm(warning, "exclamationmark.triangle.fill") } footer: { if guessed { Caption(Self.fine) } }
        } else if let other = others.first(where: { Poison.warning(for: $0) != nil }) {
            Section { Self.alarm("One of the other possibilities, \(other), is poisonous.", "exclamationmark.triangle") }
                footer: { if guessed { Caption(Self.fine) } }
        } else if ready {
            Section { Label("Not on our list of common poisonous plants. That doesn't mean it's safe.", systemImage: "questionmark.circle") }
                footer: { if guessed { Caption(Self.fine) } }
        }
    }

    static let fine = "The name can be wrong. Never eat a plant because an app named it."

    /// Red on the icon only: red body text is hard to read.
    private static func alarm(_ text: String, _ icon: String) -> some View {
        Label { Text(text) } icon: { Image(systemName: icon).foregroundStyle(.red) }
    }
}

struct CareSection: View {
    let light, water, soil, problem: String?
    let ideas: [String]

    var body: some View {
        Section {
            row("Light", "sun.max", light)
            row("Water", "drop", water)
            row("Soil", "square.stack.3d.down.right", soil)
            row("Watch for", "ladybug", problem)
        } header: { Caption("How to look after it") }
        if !ideas.isEmpty {
            Section { ForEach(ideas, id: \.self) { Text($0) } } header: { Caption("What to do with it") }
        }
    }

    @ViewBuilder private func row(_ title: String, _ icon: String, _ text: String?) -> some View {
        if let text {
            Label {
                VStack(alignment: .leading, spacing: 2) { Text(title).font(.headline); Text(text) }
            } icon: { Image(systemName: icon).foregroundStyle(.tint) }
        }
    }
}
