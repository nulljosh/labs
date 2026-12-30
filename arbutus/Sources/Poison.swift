import Foundation

/// A fixed list, because a language model must never be the one saying a plant is safe.
/// Matched on genus. A plant that isn't listed is unknown, not safe.
enum Poison {
    static func warning(for names: String...) -> String? {
        for name in names {
            let words = name.lowercased().replacingOccurrences(of: "’", with: "'")
                .split { !$0.isLetter && $0 != "'" }.map(String.init)
            // The longest common name wins, so "peace lily" beats "lily". Otherwise the first word is the genus.
            let phrase = " \(words.joined(separator: " ")) "
            let genus = common.filter { phrase.contains(" \($0.key) ") }.max { $0.key.count < $1.key.count }?.value ?? words.first ?? ""
            if let hit = list.first(where: { $0.genera.contains(genus) }) { return hit.warning }
        }
        return nil
    }

    /// The model's scientific name is often vague or wrong, so common names count too.
    static let common: [String: String] = [
        "foxglove": "digitalis", "oleander": "nerium", "monkshood": "aconitum", "hemlock": "conium", "nightshade": "atropa",
        "western hemlock": "tsuga", "eastern hemlock": "tsuga", "yew": "taxus", "castor bean": "ricinus",
        "lily of the valley": "convallaria", "angel's trumpet": "brugmansia", "jimsonweed": "datura", "larkspur": "delphinium",
        "death cap": "amanita", "lily": "lilium", "daylily": "hemerocallis", "water lily": "nymphaea", "canna lily": "canna",
        "sago palm": "cycas", "azalea": "rhododendron", "poison ivy": "toxicodendron", "poison oak": "toxicodendron",
        "giant hogweed": "heracleum", "nettle": "urtica", "monstera": "monstera", "pothos": "epipremnum",
        "philodendron": "philodendron", "peace lily": "spathiphyllum", "calla lily": "zantedeschia", "dumb cane": "dieffenbachia",
        "zz plant": "zamioculcas", "rubber plant": "ficus", "poinsettia": "euphorbia", "english ivy": "hedera",
        "snake plant": "sansevieria", "aloe": "aloe", "yucca": "yucca", "dracaena": "dracaena", "jade plant": "crassula",
        "daffodil": "narcissus", "tulip": "tulipa", "lavender": "lavandula", "geranium": "pelargonium",
    ]

    static let list: [(warning: String, genera: Set<String>)] = [
        ("Deadly to people and pets if eaten. Wear gloves.",
         ["digitalis", "nerium", "aconitum", "conium", "cicuta", "atropa", "taxus", "ricinus", "abrus",
          "colchicum", "convallaria", "amanita", "galerina", "datura", "brugmansia", "delphinium", "veratrum"]),
        ("Deadly to cats, even the pollen. Keep it out of the house if you have one.",
         ["lilium", "hemerocallis"]),
        ("Deadly to dogs and cats if eaten. Harmful to people too.",
         ["cycas", "zamia", "rhododendron", "azalea"]),
        ("Sap or leaves can burn or blister skin. Don't touch.",
         ["toxicodendron", "heracleum", "urtica"]),
        ("Harmful to cats and dogs if chewed, and irritates people's mouths and skin.",
         ["monstera", "epipremnum", "philodendron", "dieffenbachia", "spathiphyllum", "zamioculcas",
          "alocasia", "colocasia", "caladium", "anthurium", "syngonium", "aglaonema", "scindapsus",
          "zantedeschia", "ficus", "euphorbia", "hedera", "schefflera", "heptapleurum"]),
        ("Harmful to cats and dogs if eaten.",
         ["dracaena", "sansevieria", "aloe", "kalanchoe", "crassula", "narcissus", "tulipa", "hyacinthus",
          "cyclamen", "hippeastrum", "amaryllis", "begonia", "hydrangea", "lantana", "wisteria",
          "lavandula", "yucca", "pelargonium", "allium", "asparagus", "solanum", "iris", "chrysanthemum"]),
    ]
}
