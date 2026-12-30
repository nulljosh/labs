/// Fixed advice. Apple's on-device model missed obvious leaf damage and suggested watering
/// a cactus daily, so neither diagnosis nor the schedule comes from it.
enum Watering {
    static func days(for names: String...) -> Int {
        let words = Set(names.joined(separator: " ").lowercased().split { !$0.isLetter }.map(String.init))
        if !words.isDisjoint(with: dry) { return 14 }
        if !words.isDisjoint(with: moist) { return 4 }
        return 7
    }

    static let dry: Set<String> = ["cactus", "succulent", "opuntia", "aloe", "yucca", "dracaena", "sansevieria", "snake",
                                   "crassula", "jade", "echeveria", "zamioculcas", "zz", "haworthia", "kalanchoe", "agave"]
    static let moist: Set<String> = ["fern", "nephrolepis", "adiantum", "spathiphyllum", "calathea", "maranta", "fittonia"]
}

enum Symptom: String, CaseIterable, Identifiable {
    case yellow = "Yellow leaves"
    case brownTips = "Brown, dry tips"
    case spots = "Brown or black spots"
    case drooping = "Drooping or wilting"
    case powder = "White powder"
    case bugs = "Bugs or webbing"
    case leggy = "Long, thin, pale growth"

    var id: Self { self }

    var advice: (cause: String, steps: [String]) {
        switch self {
        case .yellow: ("Most often too much water.",
            ["Feel the soil. If it is wet, stop watering until it dries.", "Check the pot drains.", "One old lower leaf going yellow is normal."])
        case .brownTips: ("Usually dry air, uneven watering or too much fertilizer.",
            ["Water on a steadier schedule.", "Move it away from heaters and drafts.", "Trim the brown part with clean scissors."])
        case .spots: ("Often a fungus or bacteria from wet leaves, or sunburn.",
            ["Remove the worst leaves.", "Keep water off the leaves and give it more air.", "If spots keep spreading, keep it apart from other plants."])
        case .drooping: ("Too dry or too wet. The soil tells you which.",
            ["Dry soil: water until it runs out the bottom.", "Wet soil: let it dry and check for soft, brown roots.", "Keep it out of cold drafts and hot sun."])
        case .powder: ("Likely powdery mildew.",
            ["Remove badly covered leaves.", "Give it more light and air.", "Wipe the rest, or use a fungicide sold for mildew."])
        case .bugs: ("Likely mealybugs, spider mites, aphids or scale.",
            ["Keep it apart from other plants.", "Wipe or rinse the bugs off, including under the leaves.", "Spray with insecticidal soap weekly until they are gone."])
        case .leggy: ("Not enough light.",
            ["Move it closer to a window.", "Turn it every week or so.", "Cut back the stretched stems."])
        }
    }
}

/// Plants the model mixes up, told apart by something you can check yourself.
/// ponytail: only pairs seen to fail; add more as they turn up.
enum Confusion {
    static let pairs = [[
        (name: "Yucca", tell: "Stiff leaves that hold their shape, on a rough, woody trunk."),
        (name: "Dracaena", tell: "Soft leaves that arch and bend, on a smooth cane with ring marks."),
    ]]

    static func choices(_ guess: String, _ others: [String]) -> [(name: String, tell: String)] {
        func has(_ text: String, _ name: String) -> Bool { text.localizedCaseInsensitiveContains(name) }
        return pairs.first { pair in
            pair.contains { has(guess, $0.name) } && pair.allSatisfy { side in ([guess] + others).contains { has($0, side.name) } }
        } ?? []
    }
}
