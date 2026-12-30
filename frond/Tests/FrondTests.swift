import Foundation
import Testing
@testable import Frond

private let cal = Schedule.calendar
private let monday = cal.date(from: DateComponents(year: 2026, month: 6, day: 1, hour: 8))!

@Test func scheduleLearnsFromEarlyWateringOnly() {
    let due = Schedule.day(7, after: monday)
    #expect(Schedule.interval(7, wateredOn: Schedule.day(4, after: monday), due: due) == 6)
    #expect(Schedule.interval(7, wateredOn: Schedule.day(6, after: monday), due: due) == 7)
    #expect(Schedule.interval(7, wateredOn: Schedule.day(12, after: monday), due: due) == 7)
    #expect(Schedule.interval(7, wateredOn: monday, due: due) == 7)
}

@Test func remindersGroupByDayAndNagUntilWatered() {
    let r = Schedule.reminders([("Fern", Schedule.day(0, after: monday)), ("Aloe", Schedule.day(2, after: monday))], from: monday, days: 3)
    #expect(r.map(\.body) == ["Fern", "Fern", "Fern and Aloe"])
    #expect(cal.component(.hour, from: r[0].at) == 9)
    #expect(Schedule.reminders([("Fern", monday)], from: monday.addingTimeInterval(7200), days: 1).isEmpty)
}

@Test func poisonMatchesGenusAndNeverSaysSafe() {
    #expect(Poison.warning(for: "Lilium longiflorum")?.contains("cats") == true)
    #expect(Poison.warning(for: "", "Monstera deliciosa") != nil)
    #expect(Poison.warning(for: "Chlorophytum comosum") == nil)
    let all = Poison.list.flatMap(\.genera)
    #expect(all.count == Set(all).count)
}

@Test func brighterExposureMeansMoreLux() {
    let dim = LightMeter.lux(aperture: 1.8, seconds: 1 / 30, iso: 800)
    let sun = LightMeter.lux(aperture: 1.8, seconds: 1 / 4000, iso: 50)
    #expect(LightMeter.verdict(dim).title == "Low light")
    #expect(LightMeter.verdict(sun).title == "Direct sun")
    #expect(LightMeter.lux(aperture: 1.8, seconds: 0, iso: 50) == 0)
}

@Test func wateringComesFromTheTable() {
    #expect(Watering.days(for: "Yucca elephantipes", "Yucca") == 14)
    #expect(Watering.days(for: "Opuntia", "Cactus") == 14)
    #expect(Watering.days(for: "Nephrolepis exaltata", "Boston fern") == 4)
    #expect(Watering.days(for: "", "Glorbax vine") == 7)
}

@Test func safetyQuestionsNeverReachTheModel() {
    #expect(Botanist.safetyAnswer("Can my cat chew on it?", plant: "Monstera deliciosa")?.contains("cats") == true)
    #expect(Botanist.safetyAnswer("How do I brew tea from it?", plant: "Chlorophytum")?.contains("can't tell you it's safe") == true)
    #expect(Botanist.safetyAnswer("Why are the leaves going yellow?", plant: "Monstera") == nil)
}
