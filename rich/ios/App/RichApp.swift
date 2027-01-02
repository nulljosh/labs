import SwiftUI

@main
struct RichApp: App {
    @State private var notebook = Notebook()

    var body: some Scene {
        WindowGroup {
            TabView {
                TodayView().tabItem { Label("Today", systemImage: "calendar") }
                TopicsView().tabItem { Label("Tips", systemImage: "square.grid.2x2") }
                CoinsView().tabItem { Label("Coins", systemImage: "dollarsign.circle") }
            }
            .environment(notebook)
        }
    }
}
