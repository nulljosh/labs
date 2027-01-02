import SwiftUI

@main
struct RichApp: App {
    @State private var notebook = Notebook()

    var body: some Scene {
        #if os(macOS)
        Window("Rich", id: "main") { MacView().environment(notebook) }
            .defaultSize(width: 900, height: 720)
        #else
        WindowGroup {
            TabView {
                TodayView().tabItem { Label("Today", systemImage: "calendar") }
                TopicsView().tabItem { Label("Tips", systemImage: "square.grid.2x2") }
                CoinsView().tabItem { Label("Coins", systemImage: "dollarsign.circle") }
            }
            .environment(notebook)
        }
        #endif
    }
}
