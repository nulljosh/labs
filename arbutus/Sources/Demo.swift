#if DEBUG
import FoundationModels
import SwiftData
import SwiftUI

/// Screenshot and QA entry: `-demo garden|empty|plant|scan|doctor|ask|light|welcome -photos <folder> [-photo <file>] [-dark YES]`.
struct Demo: View {
    let screen: String
    let container: ModelContainer

    init?() {
        guard let screen = UserDefaults.standard.string(forKey: "demo") else { return nil }
        self.screen = screen
        UserDefaults.standard.set(screen != "welcome", forKey: "hasSeenWelcome")
        container = try! ModelContainer(for: SavedPlant.self, configurations: ModelConfiguration(isStoredInMemoryOnly: true))
        if screen != "empty", screen != "welcome" { Self.seed(container.mainContext) }
    }

    static func photo(_ name: String) -> UIImage? {
        guard let folder = UserDefaults.standard.string(forKey: "photos") else { return nil }
        return UIImage(contentsOfFile: "\(folder)/\(name)")?.tidied
    }

    static func seed(_ context: ModelContext) {
        let plants: [(String, String, String, Int, Int, String)] = [
            ("Yucca", "Yucca elephantipes", "Bathroom", 14, 15, "yucca.jpg"),
            ("Monstera", "Monstera deliciosa", "Living room", 7, 3, "Monstera_deliciosa.jpg"),
            ("Snake plant", "Dracaena trifasciata", "Bedroom", 14, 14, "Dracaena_trifasciata.jpg"),
            ("Aloe", "Aloe vera", "Kitchen", 14, 3, "Aloe_vera.jpg"),
            ("Peace lily", "Spathiphyllum", "Office", 5, 1, "Spathiphyllum.jpg"),
        ]
        for (name, scientific, room, every, ago, file) in plants {
            if name == "Yucca", photo(file) == nil { continue }
            let care = try! Care(GeneratedContent(json: """
                {"scientificName":"\(scientific)","light":"Bright, indirect light suits it best.","water":"Water when the top inch of soil is dry.",\
                "soil":"A loose potting mix that drains well.","commonProblem":"Yellow leaves usually mean too much water.",\
                "ideas":["Display it on a stand","Root a cutting in water","Wipe the leaves once a month"]}
                """))
            let plant = SavedPlant(name: name, care: care, scientificName: scientific, photo: photo(file)?.jpegData(compressionQuality: 0.8))
            plant.room = room
            plant.waterEvery = every
            plant.lastWatered = Schedule.day(-ago, after: .now)
            plant.due = Schedule.day(every, after: plant.lastWatered)
            context.insert(plant)
            if name == "Yucca" {
                plant.potWidth = 20
                plant.entries.append(Entry(note: "New leaf coming in.", photo: plant.photo))
                let fed = Entry(note: Chore.feed.rawValue, photo: nil)
                fed.date = Schedule.day(-10, after: .now)
                plant.entries.append(fed)
            }
        }
    }

    var body: some View {
        content.modelContainer(container)
            .preferredColorScheme(UserDefaults.standard.bool(forKey: "dark") ? .dark : .light)
    }

    @ViewBuilder private var content: some View {
        let first = try? container.mainContext.fetch(FetchDescriptor<SavedPlant>(sortBy: [SortDescriptor(\.due)])).first
        let picked = UserDefaults.standard.string(forKey: "photo").flatMap(Self.photo)
        switch screen {
        case "plant": NavigationStack { PlantView(plant: first!) }
        case "scan": ScanView(scan: Scan(photo: picked))
        case "doctor": DoctorView(name: first!.name, onSave: { _ in })
        case "ask": AskView(plant: first!)
        case "light": NavigationStack { LightView() }
        default: GardenView()
        }
    }
}
#endif
