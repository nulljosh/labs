import SwiftUI

#if os(iOS)
/// Eight big tiles. Search finds any tip.
struct TopicsView: View {
    @State private var search = ""
    @ScaledMetric(relativeTo: .largeTitle) private var picture = 40
    @Environment(\.dynamicTypeSize) private var textSize
    @Environment(\.horizontalSizeClass) private var width

    /// Two on a phone, four on an iPad, and half that once the words get big.
    private var columns: Int { (width == .regular ? 4 : 2) / (textSize.isAccessibilitySize ? 2 : 1) }

    private var found: [Tip] { Tip.matching(search) }

    var body: some View {
        NavigationStack {
            Group {
                if search.isEmpty {
                    ScrollView {
                        Grid(horizontalSpacing: 12, verticalSpacing: 12) {
                            ForEach(Array(stride(from: 0, to: Tip.Topic.allCases.count, by: columns)), id: \.self) { start in
                                GridRow {
                                    ForEach(Tip.Topic.allCases[start..<start + columns]) { tile($0) }
                                }
                            }
                        }
                        .padding(16)
                    }
                    .background(Color.page)
                } else {
                    List(found) { TipRow(tip: $0) }
                        .overlay { if found.isEmpty { ContentUnavailableView.search(text: search) } }
                }
            }
            .navigationTitle("Tips")
            .inlineTitle()
            .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always))
            .navigationDestination(for: Tip.Topic.self) { topic in
                List(Tip.all.filter { $0.topic == topic }) { TipRow(tip: $0) }.navigationTitle(topic.name)
            }
            .navigationDestination(for: Tip.self) { TipDetail(tip: $0) }
        }
    }

    private func tile(_ topic: Tip.Topic) -> some View {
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
            .frame(maxWidth: .infinity, minHeight: 128, maxHeight: .infinity)
            .padding(8)
            .background(Color.card, in: .rect(cornerRadius: 20))
        }
    }
}
#endif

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
        .background(Color.page)
        .safeAreaInset(edge: .bottom) { TipBar(tip: tip) }
        .toolbar { ShareLink(item: "\(tip.title). \(tip.line)\n\nhttps://rich.jaybulb.com") }
        .inlineTitle()
    }
}

/// A coin for every tip tried, and the tips put aside for later.
struct CoinsView: View {
    @Environment(Notebook.self) private var notebook
    private let columns = [GridItem(.adaptive(minimum: 44), spacing: 8)]
    private let smallPrint = Text("Ideas, not financial advice. [Privacy](https://rich.jaybulb.com/privacy)")
    private var isEmpty: Bool { notebook.tried.isEmpty && notebook.saved.isEmpty }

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
                if !isEmpty { Section {} footer: { smallPrint } }
            }
            .overlay {
                if isEmpty {
                    ContentUnavailableView {
                        Label { Text("No coins yet") } icon: { Image("Coin").resizable().frame(width: 96, height: 96) }
                    } description: {
                        Text("Try a tip to get one.")
                    } actions: {
                        smallPrint.font(.footnote).foregroundStyle(.secondary)
                    }
                }
            }
            .navigationTitle(notebook.tried.isEmpty ? "Coins" : "Coins: \(notebook.tried.count)")
            .navigationDestination(for: Tip.self) { TipDetail(tip: $0) }
        }
    }
}

#Preview("Coins") { CoinsView().environment(Notebook()) }
