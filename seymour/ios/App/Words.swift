// Every word of the readings. Written here, not generated. Few words: the pictures do the work.
nonisolated enum Words {
    static func sun(_ s: Sign) -> String {
        ["You go first.", "You build, then you keep.", "You think out loud.", "You remember how it felt.", "You warm the room.", "You spot the loose thread.",
         "You hear both sides.", "All in, or not at all.", "You need the long view.", "You take the long road.", "You were early.", "You feel the whole room."][s.rawValue]
    }
    static func moon(_ s: Sign) -> String {
        ["Quick to spark, quick to cool.", "Good food fixes most things.", "You talk it through.", "Home puts you right.", "You like being the favourite.", "A tidy drawer helps.",
         "You need the peace kept.", "You feel it all and say little.", "Leave the house, feel better.", "Cope first, feel later.", "You step back to feel.", "You cry at films. It helps."][s.rawValue]
    }
    static func rising(_ s: Sign) -> String {
        ["You walk in fast.", "You won't be rushed.", "You have a question ready.", "You check it's safe first.", "You get noticed.", "You read the instructions.",
         "You're easy to like.", "You're watching closely.", "You're already mid-story.", "Serious first, then funny.", "You're hard to place.", "You're half somewhere else."][s.rawValue]
    }

    /// "A patient mind."
    static func placement(_ p: Planet, _ s: Sign) -> String {
        if p == .sun { return sun(s) }
        if p == .moon { return moon(s) }
        let how = ["bold", "steady", "quick", "tender", "generous", "exact", "fair", "deep", "restless", "patient", "original", "gentle"][s.rawValue]
        let what = ["", "", "mind", "heart", "fire", "kind of luck", "teacher", "rebel", "dreamer", "will"][p.rawValue]
        return "\("aeiou".contains(how.first!) ? "An" : "A") \(how) \(what)."
    }

    /// Three words for a passing planet (a) touching a birth planet (b): "Mind meets dreams".
    static func headline(_ l: Chart.Link) -> String {
        let passing = ["Light", "Mood", "Mind", "Love", "Drive", "Luck", "Work", "Change", "Fog", "Power"][l.a.rawValue]
        if l.a == l.b {
            if l.isBirthday { return "Happy birthday" }
            switch l.aspect {
            case .conjunction: return "\(passing) comes home"
            case .sextile: return "\(passing) finds a way"
            case .square: return "\(passing) hits a wall"
            case .trine: return "\(passing) runs smooth"
            case .opposition: return "\(passing) looks back"
            }
        }
        let natal = ["you", "mood", "mind", "love", "drive", "luck", "work", "change", "dreams", "power"][l.b.rawValue]
        return "\(passing) \(verb(l.aspect)) \(natal)"
    }
    static func verb(_ a: Aspect) -> String {
        switch a {
        case .conjunction: "meets"
        case .sextile: "helps"
        case .square: "tests"
        case .trine: "lifts"
        case .opposition: "pulls"
        }
    }
}
