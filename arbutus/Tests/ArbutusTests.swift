import Foundation
import UIKit
import FoundationModels
import SwiftData
import Testing
@testable import Arbutus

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
    let sun = LightMeter.lux(aperture: 1.8, seconds: 1 / 30000, iso: 50)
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

@Test func commonNamesAndLongestMatchCount() {
    #expect(Poison.warning(for: "Foxglove")?.contains("Deadly") == true)
    #expect(Poison.warning(for: "Golden pothos") != nil)
    #expect(Poison.warning(for: "Peace lily")?.contains("Deadly") == false)
    #expect(Poison.warning(for: "Easter lily")?.contains("cats") == true)
    #expect(Poison.warning(for: "Water lily") == nil)
    #expect(Poison.warning(for: "Western hemlock") == nil)
}

@Test func safetyCatchesPetsAndFoodButNotPests() {
    for q in ["Will it hurt my puppy?", "Can I put it in a salad?", "Is it safe to touch?", "My kitten licked it"] {
        #expect(Botanist.safetyAnswer(q, plant: "Monstera") != nil, "\(q)")
    }
    for q in ["What's eating the leaves?", "Something is eating my plant", "Is it safe to repot now?",
              "How do I care for my bird of paradise?", "When do the baby leaves open?"] {
        #expect(Botanist.safetyAnswer(q, plant: "Monstera") == nil, "\(q)")
    }
}

@MainActor @Test func aPlantSurvivesSavingWateringAndDeleting() throws {
    let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID()).store")
    let container = try ModelContainer(for: SavedPlant.self, configurations: ModelConfiguration(url: url))
    let context = container.mainContext
    let care = try Care(GeneratedContent(json: #"{"scientificName":"Yucca","light":"a","water":"b","soil":"c","commonProblem":"d","ideas":[]}"#))
    let plant = SavedPlant(name: "Yucca", care: care, scientificName: "Yucca elephantipes", photo: Data([1]))
    context.insert(plant)
    plant.watered()
    plant.watered()
    plant.potWidth = 15
    plant.entries.append(Entry(note: Chore.feed.rawValue, photo: nil))
    try context.save()
    #expect(plant.waterEvery == 14)
    #expect(plant.entries.count == 2)  // one "Watered" a day, one "Fed"
    #expect(plant.next(.feed) == Schedule.day(30, after: .now))
    #expect(plant.next(.repot) == nil)
    #expect(plant.waterPerDrink?.value == 420)
    context.delete(plant)
    try context.save()
    #expect(try context.fetchCount(FetchDescriptor<Entry>()) == 0)
}

/// Given the 16-bit wide-colour images iPhones draw by default, the model invents plants that aren't there.
@MainActor @Test func photosGoToTheModelAsEightBit() {
    let wide = UIGraphicsImageRendererFormat()
    wide.preferredRange = .extended
    let shot = UIGraphicsImageRenderer(size: CGSize(width: 8, height: 8), format: wide).image { $0.fill(CGRect(x: 0, y: 0, width: 8, height: 8)) }
    #expect(shot.tidied.cgImage?.bitsPerComponent == 8)
}

@Test func dracaenaAsksAboutYucca() {
    #expect(Confusion.choices("Dracaena", ["Yucca", "Aloe"]).map(\.name) == ["Yucca", "Dracaena"])
    #expect(Confusion.choices("Dracaena", ["Aloe"]).isEmpty)
    #expect(Confusion.choices("Monstera", ["Yucca", "Dracaena"]).isEmpty)
}

@Test func libraryShipsWithPhotosAndWarnsAboutPoison() {
    #expect(Example.all.count >= 50)
    #expect(Example.all.allSatisfy { $0.photo != nil })
    for name in ["Foxglove", "Oleander", "Sago palm", "Peace lily"] {
        #expect(Poison.warning(for: Example.all.first { $0.name == name }?.scientific ?? "") != nil, "\(name)")
    }
}

@Test func scansOfLibraryPlantsUseTheWrittenCare() {
    #expect(Example.known("snake plant")?.scientific == "Dracaena trifasciata")
    #expect(Example.known("Aloe", "Aloe vera")?.name == "Aloe vera")
    #expect(Example.known("Dracaena", "Dracaena") == nil)
}
