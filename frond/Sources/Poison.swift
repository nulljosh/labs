import Foundation

/// A fixed list, because a language model must never be the one saying a plant is safe.
/// Matched on genus. A plant that isn't listed is unknown, not safe.
enum Poison {
    static func warning(for scientificNames: String...) -> String? {
        for name in scientificNames {
            let genus = name.lowercased().split { !$0.isLetter }.first.map(String.init) ?? ""
            if let hit = list.first(where: { $0.genera.contains(genus) }) { return hit.warning }
        }
        return nil
    }

    static let list: [(warning: String, genera: Set<String>)] = [
        ("Deadly to people and pets if eaten. Wear gloves.",
         ["digitalis", "nerium", "aconitum", "conium", "cicuta", "atropa", "taxus", "ricinus", "abrus",
          "colchicum", "convallaria", "datura", "brugmansia", "delphinium", "veratrum"]),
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
