import FoundationModels
import SwiftData
import SwiftUI

struct PlantView: View {
    @Bindable var plant: SavedPlant
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var doctor = false
    @State private var asking = false
    @State private var deleting = false
    @State private var doomed = false

    // Held so typing in a field doesn't reload the picture behind it.
    @State private var photo: UIImage?

    init(plant: SavedPlant) {
        self.plant = plant
        _photo = State(initialValue: plant.photo.flatMap(UIImage.init(data:)))
    }

    var body: some View {
        List {
            if photo != nil { PhotoGap() }
            Group {
            Section {
                if photo != nil { Text(plant.name).font(.title.bold()) }
                if !plant.scientificName.isEmpty { Text(plant.scientificName).italic().foregroundStyle(.secondary) }
                LabeledContent("Next water") {
                    Text(dueText(plant.due)).fontWeight(plant.isDue ? .semibold : .regular).foregroundStyle(plant.isDue ? .primary : .secondary)
                }
                Button("Watered", systemImage: "drop.fill") { withAnimation(.snappy(duration: 0.2)) { plant.watered() } }
                if plant.isDue {
                    Button("Soil is still damp", systemImage: "clock.arrow.circlepath") { withAnimation(.snappy(duration: 0.2)) { plant.stillDamp() } }
                }
                Stepper("Every ^[\(plant.waterEvery) day](inflect: true)", value: $plant.waterEvery, in: 1...60)
                if let amount = plant.waterPerDrink {
                    LabeledContent("Each time") { Text("About \(amount.formatted(.measurement(width: .abbreviated, usage: .asProvided)))") }
                }
                ForEach(Chore.allCases, id: \.self) { chore in
                    if let day = plant.next(chore) { LabeledContent(chore.title) { Text(dueText(day)) } }
                }
            }
            Section {
                Button("Plant doctor", systemImage: "stethoscope") { doctor = true }
                Button("Ask a question", systemImage: "bubble.left") { asking = true }
            }
            PoisonSection(names: [plant.name, plant.scientificName])
            CareSection(light: plant.light, water: plant.water, soil: plant.soil, problem: plant.commonProblem, ideas: plant.ideas)
            Section {
                PhotoMenu { add("", $0) } label: { Label("Add a photo", systemImage: "camera") }
                Menu("Log care", systemImage: "checklist") {
                    ForEach(Chore.allCases.map(\.rawValue) + ["Pruned"], id: \.self) { what in
                        Button(what) { plant.entries.append(Entry(note: what, photo: nil)) }
                    }
                }
                ForEach(plant.entries.sorted { $0.date > $1.date }) { EntryRow(entry: $0) }
                    .onDelete { rows in
                        let sorted = plant.entries.sorted { $0.date > $1.date }
                        for i in rows { context.delete(sorted[i]) }
                    }
            } header: { Caption("Journal") }
            Section {
                TextField("Name", text: $plant.name)
                TextField("Room", text: $plant.room)
                Picker("Pot width", selection: $plant.potWidth) {
                    Text("Not set").tag(0)
                    ForEach([8, 10, 12, 15, 18, 20, 25, 30, 40, 50], id: \.self) { Text("\($0) cm").tag($0) }
                }
                TextField("Notes", text: $plant.notes, axis: .vertical)
            } header: { Caption("Yours") }
            Button("Delete plant", role: .destructive) { deleting = true }
            }
            .glassRows(photo != nil)
        }
        .modifier(PhotoBackdrop(photo: photo, label: "Photo of \(plant.name)"))
        .navigationTitle(photo == nil ? plant.name : "")
        .navigationBarTitleDisplayMode(.inline)
        .sensoryFeedback(.success, trigger: plant.lastWatered)
        // Delete once the screen is gone, so nothing draws a deleted plant.
        .onDisappear { if doomed { context.delete(plant) } }
        .onChange(of: plant.waterEvery) { old, new in
            // The stepper moves the next date; the buttons have already set theirs.
            if plant.due == Schedule.day(old, after: plant.lastWatered) { plant.due = Schedule.day(new, after: plant.lastWatered) }
        }
        .sheet(isPresented: $doctor) { DoctorView(name: plant.name) { plant.entries.append(Entry(note: $0, photo: nil)) } }
        .sheet(isPresented: $asking) { AskView(plant: plant) }
        .confirmationDialog("Delete \(plant.name) and its journal?", isPresented: $deleting, titleVisibility: .visible) {
            Button("Delete", role: .destructive) { doomed = true; dismiss() }
        }
    }

    private func add(_ note: String, _ photo: UIImage) {
        plant.entries.append(Entry(note: note, photo: photo.jpegData(compressionQuality: 0.8)))
    }
}

func dueText(_ due: Date) -> String {
    let days = Schedule.calendar.dateComponents([.day], from: Schedule.calendar.startOfDay(for: .now), to: due).day ?? 0
    return switch days {
    case ..<0: "Overdue"
    case 0: "Today"
    case 1: "Tomorrow"
    default: "In \(days) days"
    }
}

private struct EntryRow: View {
    @Bindable var entry: Entry
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            if let data = entry.photo, let image = UIImage(data: data) {
                Image(uiImage: image).resizable().scaledToFill().frame(width: 72, height: 72)
                    .clipShape(.rect(cornerRadius: 10)).accessibilityLabel("Journal photo")
            }
            VStack(alignment: .leading) {
                Text(entry.date, format: .dateTime.day().month().year()).font(.subheadline).foregroundStyle(.secondary)
                TextField("Add a note", text: $entry.note, axis: .vertical)
            }
        }
    }
}

struct DoctorView: View {
    let name: String
    let onSave: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var symptom: Symptom?

    var body: some View {
        NavigationStack {
            List {
                Section("What do you see on \(name)?") {
                    ForEach(Symptom.allCases) { s in
                        Button { symptom = s } label: {
                            HStack {
                                Text(s.rawValue).foregroundStyle(.primary)
                                Spacer()
                                if symptom == s { Image(systemName: "checkmark") }
                            }
                        }
                        .accessibilityAddTraits(symptom == s ? .isSelected : [])
                    }
                }
                if let advice = symptom?.advice {
                    Section("What to do") {
                        Text(advice.cause).font(.headline)
                        ForEach(advice.steps, id: \.self) { Text($0) }
                    }
                }
            }
            .navigationTitle("Plant doctor")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save to journal") {
                        if let symptom { onSave(([symptom.rawValue] + symptom.advice.steps).joined(separator: "\n")) }
                        dismiss()
                    }.disabled(symptom == nil)
                }
            }
        }
    }
}

struct AskView: View {
    let plant: SavedPlant
    @Environment(\.dismiss) private var dismiss
    @State private var session = Botanist.chat()
    @State private var lines: [(mine: Bool, text: String)] = []
    @State private var draft = ""
    @State private var busy = false

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 12) {
                    if lines.isEmpty {
                        ForEach(["Why are the leaves going yellow?", "When should I repot it?", "How do I grow more of it?"], id: \.self) { q in
                            Button(q) { send(q) }.buttonStyle(.bordered)
                        }
                    }
                    ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
                        Text(line.text).padding(12)
                            .background(line.mine ? AnyShapeStyle(.tint.opacity(0.2)) : AnyShapeStyle(.fill.tertiary), in: .rect(cornerRadius: 16))
                            .frame(maxWidth: .infinity, alignment: line.mine ? .trailing : .leading)
                    }
                    if busy { ProgressView() }
                }.padding()
            }
            .defaultScrollAnchor(.bottom, for: .sizeChanges)
            .safeAreaInset(edge: .bottom) {
                HStack {
                    TextField("Ask about \(plant.name)", text: $draft).textFieldStyle(.roundedBorder).onSubmit { send(draft) }
                    Button("Send", systemImage: "arrow.up.circle.fill") { send(draft) }.labelStyle(.iconOnly).font(.title)
                        .disabled(busy || draft.trimmingCharacters(in: .whitespaces).isEmpty)
                }.padding().background(.bar)
            }
            .navigationTitle(plant.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
    }

    private func send(_ question: String) {
        guard !busy, !question.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        draft = ""
        lines.append((true, question))
        if question.localizedCaseInsensitiveContains("yellow") {
            let advice = Symptom.yellow.advice
            lines.append((false, ([advice.cause] + advice.steps).joined(separator: " ")))
            return
        }
        if let answer = Botanist.safetyAnswer(question, plant: plant.scientificName, plant.name) { lines.append((false, answer)); return }
        if let blocked = Botanist.unavailable { lines.append((false, blocked)); return }
        busy = true
        Task {
            defer { busy = false }
            do {
                let about = "My plant is \(plant.name) (\(plant.scientificName)). "
                lines.append((false, try await session.respond(to: about + question).content))
            } catch {
                lines.append((false, Botanist.explain(error)))
                if case .contextSizeExceeded = error as? LanguageModelError { session = Botanist.chat() }
            }
        }
    }
}
