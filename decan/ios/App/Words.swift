// Every word of the readings. Written here, not generated.
nonisolated enum Words {
    static func sun(_ s: Sign) -> String {
        [.aries: "You start things. Waiting is the hard part, and most of what you're proud of began before you felt ready.",
         .taurus: "You build slowly and keep what you build. People lean on your steadiness, sometimes more than they say.",
         .gemini: "You need to know a little about everything. Talking is how you find out what you think.",
         .cancer: "You remember how things felt. You look after people by noticing, and you need somewhere safe to come back to.",
         .leo: "You bring the warmth into a room. You give a lot, and being thanked for it matters more than you let on.",
         .virgo: "You see what's slightly off and you fix it. Go as easy on yourself as you do on everyone else.",
         .libra: "You hear both sides before they've finished talking. Fairness comes naturally. Choosing takes longer.",
         .scorpio: "You go all the way in or not at all. You can tell when someone is holding back, because you do it too.",
         .sagittarius: "You want the bigger view. A plan with no open end feels like a locked door.",
         .capricorn: "You take the long road on purpose. You were probably the responsible one early, and you get lighter with age.",
         .aquarius: "You stand a step outside the group and see how it works. Your odd ideas tend to look normal a few years later.",
         .pisces: "You take in the mood of every room. Time alone isn't a luxury for you, it's how you get yourself back."][s]!
    }
    static func moon(_ s: Sign) -> String {
        [.aries: "Feelings arrive fast and leave fast. Moving helps more than talking.",
         .taurus: "You settle with good food, soft things and nothing changing for a while.",
         .gemini: "You talk your feelings through, sometimes before you've felt them.",
         .cancer: "You feel the tide of things. Home and old friends put you right.",
         .leo: "You want to be someone's favourite. Affection, said out loud, goes a long way.",
         .virgo: "You calm down by being useful. A tidy drawer can save an evening.",
         .libra: "An argument in the next room ruins your day. Peace is a real need for you.",
         .scorpio: "You feel things deeply and tell almost nobody. Trust comes slowly, then completely.",
         .sagittarius: "You cheer up by leaving the house. Heavy moods lift with distance.",
         .capricorn: "You handle it first and feel it later. Let someone help before it's an emergency.",
         .aquarius: "You step back to look at your feelings. That isn't the same as not having any.",
         .pisces: "You cry at films and feel better. Other people's moods get in, so check whose it is."][s]!
    }
    static func rising(_ s: Sign) -> String {
        [.aries: "People meet someone direct who walks quickly.", .taurus: "People meet someone calm who won't be rushed.",
         .gemini: "People meet someone curious with a question ready.", .cancer: "People meet someone gentle who is checking if it's safe.",
         .leo: "People notice when you come in, even when you'd rather they didn't.", .virgo: "People meet someone careful who has read the instructions.",
         .libra: "People meet someone easy to like.", .scorpio: "People meet someone watchful, and wonder what you've noticed.",
         .sagittarius: "People meet someone open who is halfway into a story.", .capricorn: "People meet someone serious. The jokes come later, and they're good.",
         .aquarius: "People meet someone friendly and a little hard to place.", .pisces: "People meet someone soft-edged who seems to be listening to something else."][s]!
    }

    /// What each planet covers, to follow "your Moon, which covers".
    static func covers(_ b: Planet) -> String {
        ["who you are and what you're proud of", "your moods and what feels like home", "how you think and talk", "love, taste and money",
         "drive and temper", "luck and growth", "work, limits and time", "change and the need to be free", "dreams and blind spots",
         "power and what you can't leave alone"][b.rawValue]
    }
    /// How a sign does things, to follow "In Taurus it's".
    static func manner(_ s: Sign) -> String {
        ["fast and likes to go first", "slow, steady and hard to move", "quick, and in two places at once", "private, and goes by feel",
         "warm, generous and out in front", "careful and exact", "even-handed, and better with company", "deep, and all or nothing",
         "wide open, hopeful and restless", "patient, with a plan", "independent, and a little ahead of everyone", "soft, and runs on instinct"][s.rawValue]
    }
    /// What a passing planet brings.
    static func brings(_ b: Planet) -> String {
        ["puts a light on things", "stirs up a passing mood", "brings messages and second thoughts", "makes things sweeter", "brings heat and hurry",
         "opens a door", "asks for patience", "shakes things loose", "blurs the edges", "digs up what was buried"][b.rawValue]
    }
    static func tone(_ a: Aspect) -> String {
        switch a {
        case .conjunction: "It's sitting right on"
        case .sextile: "It offers a hand to"
        case .square: "It rubs against"
        case .trine: "It flows easily with"
        case .opposition: "It pulls against"
        }
    }

    static func placement(_ b: Planet, _ s: Sign) -> String {
        switch b {
        case .sun: sun(s)
        case .moon: moon(s)
        default: "\(b.name) covers \(covers(b)). In \(s.name) it's \(manner(s))."
        }
    }
    static func transit(_ l: Chart.Link) -> String {
        let passing = l.a.spoken.prefix(1).uppercased() + l.a.spoken.dropFirst()
        return "\(passing) \(brings(l.a)). \(tone(l.aspect)) your \(l.b.name), which covers \(covers(l.b))."
    }
}
