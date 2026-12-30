import SwiftUI

@main
struct MillstreamWatchApp: App {
    var body: some Scene { WindowGroup { WalkThrough() } }
}

/// The home assessment on the wrist: walk the house, answer yes or no, see what needs attention.
struct WalkThrough: View {
    /// One character per answered question: y, n, or s for skipped.
    @AppStorage("answers") private var answers = ""
    private let questions = AssessmentData.questions

    private var concerns: [AssessQuestion] {
        zip(questions, answers).compactMap { q, a in a == q.bad.first ? q : nil }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 8) {
                    if answers.count < questions.count {
                        question(questions[answers.count])
                    } else {
                        results
                    }
                }
            }
            .navigationTitle(answers.count < questions.count ? "\(answers.count + 1) of \(questions.count)" : "Results")
        }
    }

    @ViewBuilder private func question(_ q: AssessQuestion) -> some View {
        Text(q.text).font(.headline).frame(maxWidth: .infinity, alignment: .leading)
        HStack {
            Button("Yes") { answers += "y" }
            Button("No") { answers += "n" }
        }
        Button("Skip") { answers += "s" }.foregroundStyle(.secondary)
        if !answers.isEmpty {
            Button("Back") { answers.removeLast() }.foregroundStyle(.secondary)
        }
    }

    @ViewBuilder private var results: some View {
        Text("\(concerns.count)").font(.system(size: 48, weight: .bold, design: .rounded))
        Text(concerns.count == 1 ? "thing to look at" : "things to look at").foregroundStyle(.secondary)
        ForEach(concerns) { q in
            VStack(alignment: .leading, spacing: 4) {
                Text(q.text).font(.footnote)
                Text(q.chapter).font(.caption2).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(8)
            .background(.quaternary, in: RoundedRectangle(cornerRadius: 10))
        }
        Button("Start again") { answers = "" }
    }
}
