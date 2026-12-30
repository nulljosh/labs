import CoreGraphics
import FoundationModels

@Generable
struct Identification {
    @Guide(description: "Leaf shape, veins, flowers and stem seen in the photo, one sentence")
    var visibleFeatures: String
    var photoShowsPlant: Bool
    var commonName: String
    var scientificName: String
    @Guide(description: "Common names of other plants it could be", .count(3))
    var lookalikes: [String]
}

@Generable
struct Care {
    var scientificName: String
    @Guide(description: "One short sentence")
    var light: String
    @Guide(description: "One short sentence, how to tell it needs water")
    var water: String
    @Guide(description: "One short sentence")
    var soil: String
    @Guide(description: "One common problem and its fix")
    var commonProblem: String
    @Guide(description: "Things to do with it: display, propagate, prune, craft. Never eating or medicine", .count(3))
    var ideas: [String]
}

typealias Reply<T: Generable> = LanguageModelSession.ResponseStream<T>

/// Everything runs on Apple's on-device model. Photos never leave the phone.
enum Botanist {
    static let steady = GenerationOptions(samplingMode: .greedy)

    static func identify(_ images: [CGImage]) -> Reply<Identification> {
        LanguageModelSession {
            "You are a botanist who identifies plants from photos."
        }
        .streamResponse(generating: Identification.self, options: steady) {
            images.count > 1 ? "Identify the main plant. These photos all show the same plant." : "Identify the main plant in this photo."
            images.map { Attachment($0) }
        }
    }

    static func care(for name: String) -> Reply<Care> {
        LanguageModelSession {
            "You are a gardener who gives short, practical plant care advice in plain words."
        }
        .streamResponse(to: "How do I look after this plant: \(name)", generating: Care.self, options: steady)
    }

    static func chat() -> LanguageModelSession {
        LanguageModelSession {
            """
            You are a gardening assistant. The user has a plant and asks about it. Answer the question directly \
            in two or three plain sentences. \
            Never say a plant is safe to eat, use as medicine, or safe for pets or children. \
            If the question is not about plants, say you only help with plants.
            """
        }
    }

    /// Safety questions never reach the model.
    static func safetyAnswer(_ question: String, plant names: String...) -> String? {
        let asked = question.replacingOccurrences(of: aboutPests, with: "", options: [.regularExpression, .caseInsensitive])
        guard asked.range(of: risky, options: [.regularExpression, .caseInsensitive]) != nil else { return nil }
        let warning = names.lazy.compactMap { Poison.warning(for: $0) }.first
        return (warning ?? "I can't tell you it's safe. It isn't on our short list of poisonous plants, and that list is far from complete.")
            + " If someone has eaten some, call poison control or a vet now."
    }

    /// "What's eating my leaves?" is a pest question.
    static let aboutPests = #"(what('?s| is)|something('?s| is)?|(bugs?|pests?|insects?|snails?|slugs?)( are| is)?) eating|eats? (bugs|insects|flies)"#
    static let risky = #"\b(cats?|kittens?|dogs?|pupp(y|ies)|pets?|rabbits?|birds?(?! of paradise)|parrots?|hamsters?|kids?|child(ren)?|toddlers?|baby(?! (plants?|leaf|leaves))|eat(s|ing|en|able)?|edible|tea|salad|soup|recipe|cook(ed|ing)?|swallow(s|ed)?|lick(s|ed|ing)?|chew(s|ed|ing)?|smok(e|ing)|safe to (eat|touch|handle|have)|safe (for|around)|toxic|poison(s|ous|ed|ing)?|medicin(e|al)|rash)\b"#

    static var unavailable: String? {
        switch SystemLanguageModel.default.availability {
        case .available: nil
        case .unavailable(.appleIntelligenceNotEnabled): "Turn on Apple Intelligence in Settings to name plants."
        case .unavailable(.modelNotReady): "Apple Intelligence is still downloading. Try again in a while."
        case .unavailable: "This device doesn't have Apple Intelligence, which Arbutus needs to name plants."
        }
    }

    static func explain(_ error: Error) -> String {
        switch error as? LanguageModelError {
        case .guardrailViolation, .refusal: "Apple's model wouldn't answer that one. Try another photo or wording."
        case .contextSizeExceeded: "That got too long. Start again."
        case .rateLimited: "Too many requests. Try again shortly."
        default: error.localizedDescription
        }
    }
}
