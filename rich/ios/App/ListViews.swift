import SwiftUI

/// Eight big tiles. Search finds any tip.
struct TopicsView: View {
    @State private var search = ""
    @ScaledMetric(relativeTo: .largeTitle) private var picture = 40

    private var found: [Tip] {
        Tip.all.filter { "\($0.title) \($0.line) \($0.topic.name)".localizedStandardContains(search) }
    }

    var body: some View {
        NavigationStack {
            Group {
                if search.isEmpty {
                    ScrollView {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 12)], spacing: 12) {
                            ForEach(Tip.Topic.allCases) { topic in
                                NavigationLink(value: topic) {
                                    VStack(spacing: 12) {
                                        Image(systemName: topic.symbol)
                                            .font(.system(size: min(picture, 72), weight: .medium))
                                            .foregroundStyle(Color.accentColor)
                                            .frame(height: min(picture, 72) * 1.2)
                                            .accessibilityHidden(true)
                                        Text(topic.name).font(.headline).foregroundStyle(Color.primary)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                    .multilineTextAlignment(.center)
                                    .frame(maxWidth: .infinity, minHeight: 128)
                                    .padding(8)
                                    .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 20))
                                }
                            }
                        }
                        .padding(16)
                    }
                    .background(Color(.systemGroupedBackground))
                } else {
                    List(found) { TipRow(tip: $0) }
                        .overlay { if found.isEmpty { ContentUnavailableView.search(text: search) } }
                }
            }
            .navigationTitle("Tips")
            .navigationBarTitleDisplayMode(.inline)
            .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always))
            .navigationDestination(for: Tip.Topic.self) { topic in
                List(Tip.all.filter { $0.topic == topic }) { TipRow(tip: $0) }.navigationTitle(topic.name)
            }
            .navigationDestination(for: Tip.self) { TipDetail(tip: $0) }
        }
    }
}

struct TipRow: View {
    let tip: Tip
    @Environment(Notebook.self) private var notebook
    @ScaledMetric(relativeTo: .headline) private var column = 32

    var body: some View {
        NavigationLink(value: tip) {
            HStack(spacing: 16) {
                Image(systemName: tip.symbol).font(.title2).foregroundStyle(Color.accentColor)
                    .frame(width: min(column, 64)).accessibilityHidden(true)
                Text(tip.title).font(.headline)
                Spacer(minLength: 0)
                if notebook.tried.contains(tip.id) {
                    Image("Coin").resizable().frame(width: 28, height: 28).accessibilityLabel("Tried")
                }
            }
            .padding(.vertical, 8)
        }
    }
}

struct TipDetail: View {
    let tip: Tip

    var body: some View {
        ScrollView {
            TipPage(tip: tip)
                .padding(16)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
        }
        .background(Color(.systemGroupedBackground))
        .safeAreaInset(edge: .bottom) { TipBar(tip: tip) }
        .toolbar { ShareLink(item: "\(tip.title). \(tip.line)\n\nhttps://rich.jaybulb.com") }
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// A coin for every tip tried, and the tips put aside for later.
struct CoinsView: View {
    @Environment(Notebook.self) private var notebook
    private let columns = [GridItem(.adaptive(minimum: 44), spacing: 8)]

    var body: some View {
        NavigationStack {
            List {
                if !notebook.tried.isEmpty {
                    Section {
                        LazyVGrid(columns: columns, spacing: 8) {
                            ForEach(notebook.tried, id: \.self) { _ in Image("Coin").resizable().scaledToFit() }
                        }
                        .padding(.vertical, 8)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel("\(notebook.tried.count) coins")
                    }
                }
                if !notebook.saved.isEmpty {
                    Section("Saved") { ForEach(notebook.tips(notebook.saved)) { TipRow(tip: $0) } }
                }
                if !notebook.tried.isEmpty {
                    Section("Tried") { ForEach(notebook.tips(notebook.tried)) { TipRow(tip: $0) } }
                }
                Section {} footer: { Text("Ideas, not financial advice. [Privacy](https://rich.jaybulb.com/privacy)") }
            }
            .overlay {
                if notebook.tried.isEmpty && notebook.saved.isEmpty {
                    ContentUnavailableView {
                        Label { Text("No coins yet") } icon: { Image("Coin").resizable().frame(width: 96, height: 96) }
                    } description: {
                        Text("Try a tip to get one.")
                    }
                }
            }
            .navigationTitle(notebook.tried.isEmpty ? "Coins" : "Coins: \(notebook.tried.count)")
            .navigationDestination(for: Tip.self) { TipDetail(tip: $0) }
        }
    }
}

#Preview("Topics") { TopicsView().environment(Notebook()) }
#Preview("Coins") { CoinsView().environment(Notebook()) }
