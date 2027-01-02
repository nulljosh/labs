import SwiftUI
import UserNotifications

/// A bell in the corner: one notification at nine each morning, with that day's tip in it.
struct ReminderButton: View {
    @AppStorage("remind") private var isOn = false
    @State private var isBlocked = false
    @Environment(\.openURL) private var openURL

    var body: some View {
        Button(isOn ? "Turn off the morning tip" : "Send me a tip every morning", systemImage: isOn ? "bell.fill" : "bell") {
            Task {
                if isOn { isOn = false } else if await Reminder.isAllowed() { isOn = true } else { isBlocked = true }
                await Reminder.refresh(isOn: isOn)
            }
        }
        .labelStyle(.iconOnly)
        .task { await Reminder.refresh(isOn: isOn) }   // opening the app tops up the next 30 mornings
        .alert("Notifications are off", isPresented: $isBlocked) {
            Button("Open Settings") { if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) } }
            Button("Not now", role: .cancel) {}
        } message: {
            Text("Turn them on in Settings to get a tip at 9 every morning.")
        }
    }
}

enum Reminder {
    static func isAllowed() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
    }

    static func refresh(isOn: Bool, now: Date = .now) async {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        guard isOn else { return }
        let calendar = Calendar.current
        for day in 0..<30 {
            guard let date = calendar.date(byAdding: .day, value: day, to: now),
                  let nine = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: date), nine > now else { continue }
            let tip = Tip.on(date), content = UNMutableNotificationContent()
            content.title = tip.title
            content.body = tip.line
            content.sound = .default
            let when = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: nine)
            try? await center.add(UNNotificationRequest(identifier: "tip-\(day)", content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false)))
        }
    }
}
