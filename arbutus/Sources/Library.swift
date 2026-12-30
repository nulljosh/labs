import FoundationModels
import SwiftData
import SwiftUI

/// A plant that ships with the app. Text is written by hand, photos are CC0 from iNaturalist.
struct Example: Codable, Identifiable, Hashable {
    let name, scientific, light, water, soil, problem, image: String
    var id: String { scientific }

    var waterText: String {
        switch water {
        case "d": "Water only when the soil has dried out fully."
        case "m": "Keep the soil evenly moist, never soggy."
        default: "Water when the top inch of soil is dry."
        }
    }

    var waterEvery: Int { water == "d" ? 14 : water == "m" ? 4 : 7 }

    var photo: UIImage? { Bundle.main.url(forResource: image, withExtension: "jpg").flatMap { UIImage(contentsOfFile: $0.path) } }

    static let all: [Example] = Bundle.main.url(forResource: "Library", withExtension: "json")
        .flatMap { try? JSONDecoder().decode([Example].self, from: Data(contentsOf: $0)) } ?? []

    /// The written care in the shape the model answers in.
    var careContent: GeneratedContent {
        GeneratedContent(properties: [
            "scientificName": scientific, "light": light, "water": waterText,
            "soil": soil, "commonProblem": problem, "ideas": [String](),
        ])
    }

    /// A scan of a plant we ship gets the written care, not the model's. Whole names only: "Dracaena" is three plants.
    static func known(_ name: String, _ scientific: String? = nil) -> Example? {
        func same(_ a: String, _ b: String) -> Bool { a.localizedCaseInsensitiveCompare(b) == .orderedSame }
        return all.first { same($0.name, name) || same($0.scientific, name) }
            ?? all.first { same($0.scientific, scientific ?? "") }
    }

    func matches(_ search: String) -> Bool { search.isEmpty || "\(name) \(scientific)".localizedStandardContains(search) }
}

struct ExampleRow: View {
    let example: Example
    @Environment(\.dynamicTypeSize) private var textSize

    var body: some View {
        let layout = textSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8)) : AnyLayout(HStackLayout(spacing: 12))
        layout {
            Thumbnail(example: example)
            VStack(alignment: .leading, spacing: 2) {
                Text(example.name).font(.headline)
                Text(example.scientific).font(.subheadline).italic().foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Decoded once at thumbnail size, so scrolling the library stays smooth.
private struct Thumbnail: View {
    let example: Example
    @State private var image: UIImage?

    var body: some View {
        Group {
            if let image { Image(uiImage: image).resizable().scaledToFill() } else { Rectangle().fill(.fill.tertiary) }
        }
        .frame(width: 64, height: 64).clipShape(.rect(cornerRadius: 12)).accessibilityHidden(true)
        .task { if image == nil { image = await example.photo?.byPreparingThumbnail(ofSize: CGSize(width: 240, height: 240)) } }
    }
}

struct ExampleView: View {
    let example: Example
    @Environment(\.modelContext) private var context
    @State private var photo: UIImage?
    @State private var added = false

    var body: some View {
        List {
            if photo != nil { PhotoGap() }
            Group {
                Section {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(example.name).font(.title.bold())
                        Text(example.scientific).italic().foregroundStyle(.secondary)
                    }
                    Button(added ? "Added to my plants" : "Add to my plants", systemImage: added ? "checkmark" : "plus") { add() }
                        .disabled(added)
                }
                PoisonSection(names: [example.name, example.scientific], guessed: false)
                CareSection(light: example.light, water: example.waterText, soil: example.soil, problem: example.problem, ideas: [])
            }
            .glassRows(photo != nil)
        }
        .modifier(PhotoBackdrop(photo: photo, label: "Photo of \(example.name)"))
        .navigationBarTitleDisplayMode(.inline)
        .sensoryFeedback(.success, trigger: added)
        .onAppear { if photo == nil { photo = example.photo } }
    }

    private func add() {
        context.insert(SavedPlant(example: example, photo: photo?.jpegData(compressionQuality: 0.8)))
        added = true
    }
}
