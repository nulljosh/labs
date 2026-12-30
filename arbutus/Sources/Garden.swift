import FoundationModels
import Foundation
import SwiftData
import UserNotifications

@Model
final class SavedPlant {
    var name: String
    var scientificName: String
    @Attribute(.externalStorage) var photo: Data?
    var light: String
    var water: String
    var soil: String
    var commonProblem: String
    var ideas: [String]
    var room = ""
    var potWidth = 0
    var notes = ""
    var waterEvery: Int
    var lastWatered: Date
    var due: Date
    @Relationship(deleteRule: .cascade, inverse: \Entry.plant) var entries: [Entry] = []

    convenience init(example: Example, photo: Data?) {
        let care = try! Care(example.careContent)
        self.init(name: example.name, care: care, scientificName: example.scientific, photo: photo)
        waterEvery = example.waterEvery
        due = Schedule.day(example.waterEvery, after: lastWatered)
    }

    init(name: String, care: Care, scientificName: String, photo: Data?) {
        self.name = name
        self.scientificName = scientificName
        self.photo = photo
        light = care.light
        water = care.water
        soil = care.soil
        commonProblem = care.commonProblem
        ideas = care.ideas
        let days = Watering.days(for: scientificName, name)
        waterEvery = days
        lastWatered = .now
        due = Schedule.day(days, after: .now)
    }

    var isDue: Bool { due <= .now }

    func watered(on date: Date = .now) {
        waterEvery = Schedule.interval(waterEvery, wateredOn: date, due: due)
        lastWatered = date
        due = Schedule.day(waterEvery, after: date)
        if !entries.contains(where: { $0.note == "Watered" && Schedule.calendar.isDate($0.date, inSameDayAs: date) }) {
            entries.append(Entry(note: "Watered", photo: nil))
        }
    }

    /// The soil was still wet, so wait two days and stretch the schedule by one.
    func stillDamp(on date: Date = .now) {
        waterEvery = min(waterEvery + 1, 60)
        due = Schedule.day(2, after: date)
    }
}

/// Jobs that start counting once you've logged one in the journal.
enum Chore: String, CaseIterable {
    case feed = "Fed", repot = "Repotted"
    var every: Int { self == .feed ? 30 : 365 }
    var title: String { self == .feed ? "Feed" : "Check the pot" }
}

extension SavedPlant {
    func next(_ chore: Chore) -> Date? {
        entries.filter { $0.note == chore.rawValue }.map(\.date).max().map { Schedule.day(chore.every, after: $0) }
    }

    /// About a quarter of the soil, for a pot as tall as it is wide: roughly width cubed over eight.
    var waterPerDrink: Measurement<UnitVolume>? {
        guard potWidth > 0 else { return nil }
        let ml = pow(Double(potWidth), 3) / 8
        return ml < 1000 ? Measurement(value: (ml / 10).rounded() * 10, unit: .milliliters)
                         : Measurement(value: (ml / 100).rounded() / 10, unit: .liters)
    }
}

@Model
final class Entry {
    var date = Date.now
    var note: String
    @Attribute(.externalStorage) var photo: Data?
    var plant: SavedPlant?

    init(note: String, photo: Data?) {
        self.note = note
        self.photo = photo
    }
}

enum Schedule {
    static let calendar = Calendar.current

    static func day(_ days: Int, after date: Date) -> Date {
        calendar.date(byAdding: .day, value: days, to: calendar.startOfDay(for: date))!
    }

    /// Watering two or more days early means it dries out faster than planned.
    /// Watering late changes nothing: people forget, plants don't.
    static func interval(_ current: Int, wateredOn date: Date, due: Date) -> Int {
        let early = calendar.dateComponents([.day], from: calendar.startOfDay(for: date), to: due).day ?? 0
        // Same-day repeat taps land a full interval early and must not count.
        return early >= 2 && early < current ? max(current - 1, 1) : current
    }

    /// One reminder a day naming every thirsty plant, instead of one per plant: iOS keeps only 64.
    static func reminders(_ plants: [(name: String, due: Date)], from now: Date, days: Int = 30) -> [(at: Date, body: String)] {
        (0..<days).compactMap { offset in
            let start = day(offset, after: now)
            let at = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: start)!
            let thirsty = plants.filter { $0.due <= start }.map(\.name)
            guard at > now, !thirsty.isEmpty else { return nil }
            return (at, thirsty.formatted(.list(type: .and)))
        }
    }

    @MainActor static func sync(_ plants: [SavedPlant]) async {
#if DEBUG
        guard UserDefaults.standard.string(forKey: "demo") == nil else { return }  // made-up plants must not notify
#endif
        let now = Date.now
        var planned = reminders(plants.map { ($0.name, $0.due) }, from: now).map { (at: $0.at, title: "Time to water", body: $0.body) }
        for plant in plants {
            for chore in Chore.allCases {
                guard let day = plant.next(chore), let at = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: day), at > now
                else { continue }
                planned.append((at, chore.title, plant.name))
            }
        }
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        guard !planned.isEmpty, (try? await center.requestAuthorization(options: [.alert, .sound])) == true else { return }
        for r in planned.sorted(by: { $0.at < $1.at }).prefix(60) {  // iOS keeps only 64
            let content = UNMutableNotificationContent()
            content.title = r.title
            content.body = r.body
            content.sound = .default
            let when = calendar.dateComponents([.year, .month, .day, .hour], from: r.at)
            try? await center.add(UNNotificationRequest(
                identifier: "\(r.title) \(r.body) \(r.at.ISO8601Format())", content: content,
                trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false)))
        }
    }
}

func csv(_ plants: [SavedPlant]) -> String {
    let rows = [["Name", "Scientific name", "Room", "Water every (days)", "Next water", "Light", "Water", "Soil", "Notes"]]
        + plants.map { [$0.name, $0.scientificName, $0.room, "\($0.waterEvery)", $0.due.formatted(.iso8601.year().month().day()),
                        $0.light, $0.water, $0.soil, $0.notes] }
    return rows.map { $0.map { "\"" + $0.replacingOccurrences(of: "\"", with: "\"\"") + "\"" }.joined(separator: ",") }
        .joined(separator: "\n")
}
