import SwiftUI

// Fieldbook on the wrist: every field, a page each, and one a day at the top.

private let accent = Color(red: 0.55, green: 0.75, blue: 1)

@main
struct FieldbookWatchApp: App {
    var body: some Scene { WindowGroup { Shelf() } }
}

private var today: Field {
    allFields[(Calendar.current.ordinality(of: .day, in: .era, for: .now) ?? 0) % allFields.count]
}

/// The domains in the order the book has them.
private let domains: [String] = allFields.reduce(into: []) { names, field in
    if names.last != field.domain && !names.contains(field.domain) { names.append(field.domain) }
}

private struct Shelf: View {
    var body: some View {
        NavigationStack {
            List {
                Section("Today") { Entry(field: today) }
                Section("All \(allFields.count) fields") {
                    ForEach(domains, id: \.self) { domain in
                        NavigationLink(domain) {
                            List(allFields.filter { $0.domain == domain }) { Entry(field: $0) }
                                .navigationTitle(domain)
                        }
                    }
                }
            }
            .navigationTitle("Fieldbook")
        }
    }
}

private struct Entry: View {
    let field: Field

    var body: some View {
        NavigationLink { Page(field: field) } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(field.name).font(.headline).foregroundStyle(accent)
                Text(field.studies).font(.caption2)
            }
        }
    }
}

private struct Page: View {
    let field: Field

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 10) {
                Text(field.name).font(.headline).foregroundStyle(accent)
                Text(field.studies)
                Text("Big ideas").font(.headline)
                ForEach(field.ideas, id: \.self) { Text("• \($0)") }
                Text("Worth knowing").font(.headline)
                Text(field.gap)
                Text("More").font(.headline)
                Text(field.body)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
