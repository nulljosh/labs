import SwiftUI

/// A page-a-day calendar. Tear off a page and the next day's tip is under it.
struct TodayView: View {
    @State private var today = Date.now
    @State private var ahead = 0
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var date: Date { Calendar.current.date(byAdding: .day, value: ahead, to: today) ?? today }
    private var tip: Tip { Tip.on(date) }

    var body: some View {
        NavigationStack {
            ScrollViewReader { scroll in
                ScrollView {
                    ZStack(alignment: .top) {
                        TipPage(tip: tip, date: date)
                            .id(ahead)
                            .zIndex(Double(-ahead))   // the torn page falls in front of the next one
                            .transition(.asymmetric(insertion: .identity, removal: reduceMotion ? .opacity : .tear))
                    }
                    .padding(16)
                    .frame(maxWidth: 560)
                    .frame(maxWidth: .infinity)
                    .id("top")
                }
                .background(Color.page)
                .safeAreaInset(edge: .bottom) {
                    TipBar(tip: tip) {
                        withAnimation(.easeIn(duration: reduceMotion ? 0.2 : 0.45)) { ahead += 1 }
                        scroll.scrollTo("top", anchor: .top)   // large text scrolls, and the next page starts at its top
                        AccessibilityNotification.Announcement(tip.title).post()
                    }
                }
            }
            .navigationTitle("Rich")
            .inlineTitle()
            .toolbar {
                ToolbarItem(placement: .navigation) {
                    if ahead > 0 {
                        Button("Back to today", systemImage: "calendar") { withAnimation(.easeInOut(duration: 0.2)) { ahead = 0 } }
                    } else {
                        ReminderButton()
                    }
                }
                ToolbarItem(placement: .primaryAction) {
                    ShareLink(item: "\(tip.title). \(tip.line)\n\nhttps://rich.jaybulb.com")
                }
            }
            .onChange(of: scenePhase) {
                guard scenePhase == .active, !Calendar.current.isDateInToday(today) else { return }
                today = .now
                ahead = 0
            }
        }
    }
}

extension AnyTransition {
    static var tear: AnyTransition { .modifier(active: Torn(amount: 1), identity: Torn(amount: 0)) }

    private struct Torn: ViewModifier {
        let amount: Double
        func body(content: Content) -> some View {
            content
                .rotationEffect(.degrees(14 * amount), anchor: .topLeading)
                .offset(y: 700 * amount)
                .opacity(1 - amount * 0.6)
        }
    }
}

/// The calendar page itself: one picture, one title, one line. Trying the tip puts the coin on the page.
struct TipPage: View {
    let tip: Tip
    var date: Date?
    @Environment(Notebook.self) private var notebook
    @Environment(\.dynamicTypeSize) private var textSize
    @ScaledMetric(relativeTo: .largeTitle) private var picture = 88

    var body: some View {
        VStack(spacing: 0) {
            Group {
                if let date {
                    Text(date, format: .dateTime.month(.wide).day())
                } else {
                    Text(tip.topic.name)
                }
            }
            .font(.title.bold())
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .padding(.top, 56)
            .padding([.horizontal, .bottom], 16)
            .frame(maxWidth: .infinity)
            .background(CalendarBand())

            VStack(spacing: 16) {
                Image(systemName: tip.symbol)
                    .font(.system(size: min(picture, 140), weight: .medium))
                    .foregroundStyle(Color.accentColor)
                    .frame(height: min(picture, 140) * 1.4)
                    .accessibilityHidden(true)
                Text(tip.title).font(.title.bold()).accessibilityAddTraits(.isHeader)
                Text(tip.line).font(.title3).foregroundStyle(.secondary)
                if let say = tip.say {
                    Text("\u{201C}\(say)\u{201D}")
                        .font(.title3.weight(.medium))
                        .padding(16)
                        .frame(maxWidth: .infinity)
                        .background(Color.field, in: .rect(cornerRadius: 20))
                        .accessibilityLabel("Say: \(say)")
                }
            }
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)   // never cut a tip short
            .frame(maxWidth: .infinity, minHeight: 360)
            .padding(24)
            .overlay(alignment: .topTrailing) {
                if notebook.tried.contains(tip.id) {
                    Image("Coin").resizable().frame(width: 72, height: 72)
                        .offset(x: -16, y: textSize.isAccessibilitySize ? 8 : -18)   // never over a big date
                        .accessibilityLabel("Tried")
                        .transition(.scale(scale: 1.8).combined(with: .opacity))
                }
            }
        }
        .background(Color.card)
        .clipShape(.rect(cornerRadius: 28))
    }
}

/// Save, try, tear. Pinned to the bottom so they are always under a thumb.
struct TipBar: View {
    let tip: Tip
    var tear: (() -> Void)?
    @Environment(Notebook.self) private var notebook
    @Environment(\.dynamicTypeSize) private var textSize
    @ScaledMetric(relativeTo: .headline) private var round = 52

    var body: some View {
        let isTried = notebook.tried.contains(tip.id), isSaved = notebook.saved.contains(tip.id)
        HStack(spacing: 12) {
            circle(isSaved ? "Saved" : "Save", isSaved ? "bookmark.fill" : "bookmark") { notebook.toggleSaved(tip) }
            Button {
                withAnimation(.easeOut(duration: 0.2)) { notebook.toggleTried(tip) }
            } label: {
                Group {
                    if !textSize.isAccessibilitySize {
                        Label("Tried it", systemImage: isTried ? "checkmark.circle.fill" : "circle")
                    } else if isTried {   // no room for both at the biggest sizes
                        Image(systemName: "checkmark")
                    } else {
                        Text("Tried it").lineLimit(1).minimumScaleFactor(0.7)
                    }
                }
                    // White on the dark-mode green is too faint to read.
                    .foregroundStyle(Color.onAccent)
                    .frame(maxWidth: .infinity, minHeight: 40)
            }
            .buttonStyle(.borderedProminent)
            .buttonBorderShape(.capsule)
            .accessibilityLabel("Tried it")
            .accessibilityAddTraits(isTried ? .isSelected : [])
            if let tear { circle("Next tip", "arrow.down", action: tear).keyboardShortcut(.downArrow) }
        }
        .font(.headline)
        .frame(maxWidth: 528)
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity)
        .background(Color.page)
        .sensoryFeedback(.success, trigger: isTried) { _, now in now }
    }

    private func circle(_ label: String, _ symbol: String, action: @escaping () -> Void) -> some View {
        Button(label, systemImage: symbol, action: action)
            .labelStyle(.iconOnly)
            .buttonStyle(.plain)
            .foregroundStyle(Color.accentColor)
            .frame(width: min(round, 80), height: min(round, 80))
            .background(Color.card, in: .circle)
            .contentShape(.circle)
            .help(label)
    }
}

/// The top of a wall calendar, the same one as the icon: green binding, two rings.
struct CalendarBand: View {
    var body: some View {
        LinearGradient(colors: [Color("BandTop"), Color("BandBottom")], startPoint: .top, endPoint: .bottom)
            .overlay(alignment: .top) {
                HStack {
                    Spacer(); ring; Spacer(); Spacer(); ring; Spacer()
                }
            }
            .accessibilityHidden(true)
    }

    private var ring: some View {
        Circle().fill(.black.opacity(0.4)).frame(width: 24, height: 24).padding(.top, 20)
            .overlay(alignment: .top) {
                UnevenRoundedRectangle(bottomLeadingRadius: 6, bottomTrailingRadius: 6)
                    .fill(LinearGradient(colors: [.white, Color(white: 0.6)], startPoint: .leading, endPoint: .trailing))
                    .frame(width: 12, height: 36)
            }
    }
}

#Preview { TodayView().environment(Notebook()) }
