import SwiftUI

/// The first screen anyone sees, and the same form again behind Edit.
struct NumbersView: View {
    @State var plan: Plan
    let isFirstRun: Bool
    let save: (Plan) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                if isFirstRun {
                    Section {
                        VStack(alignment: .leading, spacing: 8) {
                            Image("Coin").resizable().frame(width: 64, height: 64).accessibilityHidden(true)
                            Text("When will you be rich?").font(.largeTitle.bold())
                            Text("Put in your numbers to get a date. Then see what brings it closer.")
                                .foregroundStyle(.secondary)
                        }
                        .listRowBackground(Color.clear)
                    }
                }
                Section("Each month") {
                    MoneyField("You make, after tax", value: $plan.income)
                    MoneyField("You spend", value: $plan.spending)
                }
                Section("Right now") {
                    MoneyField("You have saved", value: $plan.savings)
                    MoneyField("You owe", value: $plan.debt)
                    if plan.debt > 0 {
                        Stepper("Debt interest: \(plan.debtRate.formatted())%", value: $plan.debtRate, in: 0...40, step: 0.5)
                    }
                }
                if !isFirstRun {
                    Section {
                        MoneyField("Your own number", value: $plan.ownTarget)
                        Stepper("Growth: \(plan.growth.formatted())% a year", value: $plan.growth, in: 0...10, step: 0.5)
                    } header: {
                        Text("What rich means")
                    } footer: {
                        Text("Leave your number empty to use 25 years of spending. That is a common rule of thumb for living off your savings. Growth is after inflation.")
                    }
                }
                Section {
                    if isFirstRun {
                        Button { save(plan) } label: {
                            Text("Show my date").font(.headline)
                                // White on the dark-mode green is too faint to read.
                                .foregroundStyle(plan.isReady ? Color(.systemBackground) : .secondary).frame(maxWidth: .infinity, minHeight: 36)
                        }
                        .buttonStyle(.borderedProminent)
                        .buttonBorderShape(.capsule)
                        .disabled(!plan.isReady)
                        .listRowBackground(Color.clear)
                        .listRowInsets(EdgeInsets())
                    }
                } footer: {
                    Text("Your numbers stay on this device. No account, no tracking.")
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle(isFirstRun ? "" : "Your numbers")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                DoneKey()
                if !isFirstRun {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") { save(plan); dismiss() }.disabled(!plan.isReady)
                    }
                }
            }
        }
    }
}

struct MoveEditor: View {
    @State var move: Move
    let spending: Double
    let save: (Move) -> Void
    @Environment(\.dismiss) private var dismiss
    private var tooBig: Bool { move.kind == .spendLess && move.amount >= spending }

    var body: some View {
        NavigationStack {
            Form {
                TextField("What would you do?", text: $move.title)
                Picker("It helps you", selection: $move.kind) {
                    Text("Spend less").tag(Move.Kind.spendLess)
                    Text("Make more").tag(Move.Kind.earnMore)
                }
                .pickerStyle(.segmented)
                Section {
                    MoneyField("Each month", value: $move.amount)
                } footer: {
                    if tooBig { Text("That's as much as you spend now. Try a smaller amount.") }
                }
            }
            .navigationTitle("Change")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                DoneKey()
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { save(move); dismiss() }
                        .disabled(move.amount <= 0 || tooBig || move.title.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
        .presentationDetents([.medium, .large])
    }
}

/// The number pad has no return key, so give it a way to go away.
struct DoneKey: ToolbarContent {
    var body: some ToolbarContent {
        ToolbarItemGroup(placement: .keyboard) {
            Spacer()
            Button("Done") {
                UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
            }
        }
    }
}

/// Whole amounts only, kept up to date on every key so Save never misses the last edit.
struct MoneyField: View {
    let label: String
    @Binding var value: Double

    init(_ label: String, value: Binding<Double>) {
        self.label = label
        _value = value
    }

    var body: some View {
        LabeledContent(label) {
            TextField(0.0.money, text: Binding(
                get: { value == 0 ? "" : value.money },
                set: { text in value = text.compactMap(\.wholeNumberValue).prefix(10).reduce(0) { $0 * 10 + Double($1) } }
            ))
            .keyboardType(.numberPad)
            .multilineTextAlignment(.trailing)
            .monospacedDigit()
            .accessibilityLabel(label)
        }
    }
}

#Preview("First run") { NumbersView(plan: Plan(), isFirstRun: true) { _ in } }
#Preview("Edit") { NumbersView(plan: Plan(income: 4800, spending: 3600, debt: 4000), isFirstRun: false) { _ in } }
