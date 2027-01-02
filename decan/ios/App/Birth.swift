import Foundation

nonisolated struct Birth: Codable, Equatable {
    /// What the clock on the wall said, stored as if it were UTC. `moment` is the real instant.
    var wallClock: Date
    var timeKnown: Bool
    var place: String
    var latitude: Double
    var longitude: Double
    var timeZone: String

    var moment: Date {
        var utc = Calendar(identifier: .gregorian); utc.timeZone = .gmt
        var local = Calendar(identifier: .gregorian); local.timeZone = TimeZone(identifier: timeZone) ?? .gmt
        var parts = utc.dateComponents([.year, .month, .day, .hour, .minute], from: wallClock)
        if !timeKnown { (parts.hour, parts.minute) = (12, 0) } // noon is never more than half a day out
        return local.date(from: parts) ?? wallClock
    }
}

nonisolated struct Chart {
    let places: [Planet: Double]
    /// Both nil when the birth time is unknown: they move a degree every four minutes.
    let ascendant: Double?
    let midheaven: Double?
    let retrograde: Set<Planet>

    init(_ birth: Birth) {
        let m = birth.moment
        places = Dictionary(uniqueKeysWithValues: Planet.allCases.map { ($0, Sky.longitude($0, at: m)) })
        retrograde = Set(Planet.allCases.filter { Sky.isRetrograde($0, at: m) })
        ascendant = birth.timeKnown ? Sky.ascendant(at: m, latitude: birth.latitude, longitude: birth.longitude) : nil
        midheaven = birth.timeKnown ? Sky.midheaven(at: m, longitude: birth.longitude) : nil
    }

    func sign(_ body: Planet) -> Sign { Sign(longitude: places[body]!) }

    /// Whole sign houses: the rising sign is the first house.
    func house(_ longitude: Double) -> Int? {
        ascendant.map { (Sign(longitude: longitude).rawValue - Sign(longitude: $0).rawValue + 12) % 12 + 1 }
    }

    struct Link: Identifiable {
        let a: Planet, b: Planet, aspect: Aspect, off: Double
        var id: Int { a.rawValue * 10 + b.rawValue }
        /// The Sun is back where it was, which happens once a year.
        var isBirthday: Bool { a == .sun && b == .sun && aspect == .conjunction && off < 0.6 }
    }

    /// Aspects inside the birth chart, closest first.
    var aspects: [Link] {
        Planet.allCases.flatMap { a in
            Planet.allCases.filter { $0.rawValue > a.rawValue }.compactMap { b in
                Sky.aspect(places[a]!, places[b]!, orb: 6).map { Link(a: a, b: b, aspect: $0.0, off: $0.1) }
            }
        }.sorted { $0.off < $1.off }
    }

    /// Today's planets (a) against the birth chart (b), closest first. Uranus, Neptune and Pluto
    /// sit in the same place for everyone your age, so they wait behind the personal ones.
    func transits(on date: Date) -> [Link] {
        Planet.allCases.flatMap { a -> [Link] in
            let now = Sky.longitude(a, at: date)
            let orb = a == .moon ? 3.0 : a.rawValue <= Planet.mars.rawValue ? 2 : 1
            return Planet.allCases.compactMap { b in
                Sky.aspect(now, places[b]!, orb: orb).map { Link(a: a, b: b, aspect: $0.0, off: $0.1) }
            }
        }.sorted { rank($0) < rank($1) }
    }
    private func rank(_ l: Link) -> Double { l.isBirthday ? -1 : l.off + (l.b.rawValue >= Planet.uranus.rawValue ? 1 : 0) }

    /// Aspects one planet makes in the birth chart, with that planet always first.
    func aspects(of p: Planet) -> [Link] {
        aspects.filter { $0.a == p || $0.b == p }.map { $0.a == p ? $0 : Link(a: p, b: $0.a, aspect: $0.aspect, off: $0.off) }
    }
}
