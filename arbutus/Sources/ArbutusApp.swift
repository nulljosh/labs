import SwiftData
import SwiftUI

@main
struct ArbutusApp: App {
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
    @AppStorage("hasSeenWelcome") private var hasSeenWelcome = false

    private var shown: [SavedPlant] {
        search.isEmpty ? plants : plants.filter { "\($0.name) \($0.scientificName) \($0.room)".localizedStandardContains(search) }
    }

    var body: some View {
        NavigationStack {
            List {
                section("Thirsty", shown.filter(\.isDue))
                section(plants.contains(where: \.isDue) ? "Doing fine" : "My plants", shown.filter { !$0.isDue })
                let examples = Example.all.filter { $0.matches(search) }
                if !examples.isEmpty {
                    Section("Plant library") {
                        ForEach(examples) { example in NavigationLink(value: example) { ExampleRow(example: example) } }
                    }
                }
            }
            .overlay { if shown.isEmpty, !search.isEmpty, !Example.all.contains(where: { $0.matches(search) }) { ContentUnavailableView.search(text: search) } }
            .searchable(text: $search, prompt: "Find a plant")
            .navigationTitle("Arbutus")
            .navigationDestination(for: SavedPlant.self) { PlantView(plant: $0) }
            .navigationDestination(for: Example.self) { ExampleView(example: $0) }
            .toolbar(removing: .title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .bottomBar) {
                    Menu("More", systemImage: "ellipsis") {
                        NavigationLink { LightView() } label: { Label("Light meter", systemImage: "sun.max") }
                        if !plants.isEmpty {
                            ShareLink(item: csv(plants), preview: SharePreview("Plant list")) { Label("Export list", systemImage: "square.and.arrow.up") }
                        }
                    }
                }
                ToolbarSpacer(.fixed, placement: .bottomBar)
                DefaultToolbarItem(kind: .search, placement: .bottomBar)
                ToolbarSpacer(.fixed, placement: .bottomBar)
                ToolbarItem(placement: .bottomBar) { addMenu.menuStyle(.button).buttonStyle(.glassProminent) }
            }
        }
        .fullScreenCover(isPresented: .constant(!hasSeenWelcome)) { WelcomeView().tint(Color("AccentColor")) }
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
                            Button("Watered", systemImage: "drop.fill") { withAnimation(.snappy(duration: 0.2)) { plant.watered() } }.tint(.blue)
                        }
                }
            }
        }
    }
}

private struct PlantRow: View {
    let plant: SavedPlant
    @Environment(\.dynamicTypeSize) private var textSize

    var body: some View {
        let layout = textSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8)) : AnyLayout(HStackLayout(spacing: 12))
        layout {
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
                        .foregroundStyle(plant.isDue ? .blue : .secondary)
                    Text(dueText(plant.due)).foregroundStyle(plant.isDue ? .primary : .secondary)
                }
                .font(.subheadline)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

private struct WelcomeView: View {
    @AppStorage("hasSeenWelcome") private var hasSeenWelcome = false
    @Environment(\.dynamicTypeSize) private var textSize

    var body: some View {
        VStack(spacing: 16) {
            ScrollView {
                VStack(alignment: .leading, spacing: 48) {
                    Text("\(Text("Welcome to").foregroundStyle(.tint))\nArbutus").font(.largeTitle.bold())
                    VStack(alignment: .leading, spacing: 32) {
                        row("camera.viewfinder", "Scan a plant", "Take a photo to get its name and how to look after it.")
                        row("drop", "Water on time", "Reminders that learn how fast your soil dries.")
                        row("exclamationmark.triangle", "Poison warnings", "Common poisonous plants are flagged, but a name can be wrong.")
                    }
                    Text("Everything stays on your device. No account, no server.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                .frame(maxWidth: 440, alignment: .leading)
                .frame(maxWidth: .infinity)
                .padding(.top, 72)
            }
            .scrollBounceBehavior(.basedOnSize)
            Button { hasSeenWelcome = true } label: {
                Text("Continue").font(.headline).frame(maxWidth: 440, minHeight: 36)
            }
            .buttonStyle(.borderedProminent)
            .buttonBorderShape(.capsule)
            .controlSize(.large)
        }
        .padding(.horizontal, 32)
        .padding(.bottom, 8)
    }

    private func row(_ symbol: String, _ title: String, _ text: String) -> some View {
        let layout = textSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8)) : AnyLayout(HStackLayout(alignment: .top, spacing: 16))
        return layout {
            Image(systemName: symbol).font(.title).foregroundStyle(.tint).frame(minWidth: 44).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline)
                Text(text).foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
