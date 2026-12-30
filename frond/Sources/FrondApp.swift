import SwiftData
import SwiftUI

@main
struct FrondApp: App {
#if DEBUG
    @State private var demo = Demo()
#endif
    var body: some Scene {
#if DEBUG
        WindowGroup {
            if let demo { demo.tint(Color("AccentColor")) } else { GardenView().tint(Color("AccentColor")).modelContainer(for: SavedPlant.self) }
        }
#else
        WindowGroup { GardenView().tint(Color("AccentColor")) }.modelContainer(for: SavedPlant.self)
#endif
    }
}

struct GardenView: View {
    @Query(sort: \SavedPlant.due) private var plants: [SavedPlant]
    @State private var scan: Scan?
    @State private var naming = false
    @State private var typed = ""
    @State private var search = ""

    private var shown: [SavedPlant] {
        search.isEmpty ? plants : plants.filter { "\($0.name) \($0.scientificName) \($0.room)".localizedStandardContains(search) }
    }

    var body: some View {
        NavigationStack {
            List {
                section("Thirsty", shown.filter(\.isDue))
                section(plants.contains(where: \.isDue) ? "Doing fine" : "", shown.filter { !$0.isDue })
            }
            .overlay {
                if plants.isEmpty {
                    ContentUnavailableView {
                        Label("No plants yet", systemImage: "leaf")
                    } description: {
                        Text("Take a photo of any plant. Frond tells you what it is and how to look after it. The photo stays on your device.")
                    } actions: { addMenu.buttonStyle(.borderedProminent) }
                } else if shown.isEmpty { ContentUnavailableView.search(text: search) }
            }
            .navigationTitle("Frond")
            .navigationDestination(for: SavedPlant.self) { PlantView(plant: $0) }
            .modifier(SearchWhenUseful(text: $search, on: !plants.isEmpty))
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Menu("More", systemImage: "ellipsis") {
                        NavigationLink { LightView() } label: { Label("Light meter", systemImage: "sun.max") }
                        if !plants.isEmpty {
                            ShareLink(item: csv(plants), preview: SharePreview("Plant list")) { Label("Export list", systemImage: "square.and.arrow.up") }
                        }
                    }
                }
                ToolbarItem(placement: .topBarTrailing) { addMenu }
            }
        }
        .sheet(item: $scan) { ScanView(scan: $0) }
        .alert("Which plant?", isPresented: $naming) {
            TextField("Plant name", text: $typed)
            Button("Look it up") {
                let name = typed.trimmingCharacters(in: .whitespacesAndNewlines)
                if !name.isEmpty { scan = Scan(name: name) }
                typed = ""
            }
            Button("Cancel", role: .cancel) {}
        }
        .task(id: plants.map { "\($0.name)\($0.due)\($0.entries.count)" }) { await Schedule.sync(plants) }
    }

    private var addMenu: some View {
        PhotoMenu { scan = Scan(photo: $0) } extra: {
            Button("Type a name", systemImage: "character.cursor.ibeam") { naming = true }
        } label: { Label("Scan a plant", systemImage: "camera.viewfinder") }
    }

    @ViewBuilder private func section(_ title: String, _ plants: [SavedPlant]) -> some View {
        if !plants.isEmpty {
            Section(title) {
                ForEach(plants) { plant in
                    NavigationLink(value: plant) { PlantRow(plant: plant) }
                        .swipeActions(edge: .leading) {
                            Button("Watered", systemImage: "drop.fill") { withAnimation { plant.watered() } }.tint(.blue)
                        }
                }
            }
        }
    }
}

private struct SearchWhenUseful: ViewModifier {
    @Binding var text: String
    let on: Bool
    func body(content: Content) -> some View {
        if on { content.searchable(text: $text, prompt: "Name or room") } else { content }
    }
}

private struct PlantRow: View {
    let plant: SavedPlant
    var body: some View {
        HStack(spacing: 12) {
            Group {
                if let data = plant.photo, let image = UIImage(data: data) {
                    Image(uiImage: image).resizable().scaledToFill()
                } else {
                    Image(systemName: "leaf").frame(maxWidth: .infinity, maxHeight: .infinity).background(.fill.tertiary)
                }
            }
            .frame(width: 64, height: 64).clipShape(.rect(cornerRadius: 12)).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(plant.name).font(.headline)
                if !plant.room.isEmpty { Text(plant.room).font(.subheadline).foregroundStyle(.secondary) }
                HStack(spacing: 4) {
                    Image(systemName: plant.isDue ? "drop.fill" : "drop").accessibilityHidden(true)
                    Text(dueText(plant.due))
                }
                .font(.subheadline).foregroundStyle(plant.isDue ? .blue : .secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
