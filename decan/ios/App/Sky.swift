import Foundation

// Where everything is, as degrees along the zodiac. All of it runs on the phone.
// Planets: JPL's approximate Keplerian elements (Standish), good from 1800 to 2050.
// Moon: the largest terms of the series in Meeus, Astronomical Algorithms, ch. 47.
// ponytail: no nutation, light time or delta T. Together under 0.05 degrees; use VSOP87 if that ever shows.

nonisolated enum Planet: Int, CaseIterable, Identifiable, Sendable {
    case sun, moon, mercury, venus, mars, jupiter, saturn, uranus, neptune, pluto
    var id: Int { rawValue }
    var name: String { ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"][rawValue] }
    /// "the Sun", "the Moon", "Mars"
    var spoken: String { rawValue < 2 ? "the \(name)" : name }
    /// U+FE0E keeps the symbol as text, never an emoji.
    var glyph: String { ["☉", "☽", "☿", "♀", "♂", "♃", "♄", "♅", "♆", "♇"][rawValue] + "\u{FE0E}" }
}

nonisolated enum Sign: Int, CaseIterable, Sendable {
    case aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces
    init(longitude: Double) { self = Sign(rawValue: Int(Sky.wrap(longitude) / 30) % 12)! }
    var name: String { "\(self)".capitalized }
    var glyph: String { ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"][rawValue] + "\u{FE0E}" }
}

nonisolated enum Aspect: Double, CaseIterable, Sendable {
    case conjunction = 0, sextile = 60, square = 90, trine = 120, opposition = 180
    /// Reads between two names: "Mars opposite your Moon".
    var name: String {
        switch self {
        case .conjunction: "conjunct"
        case .opposition: "opposite"
        default: "\(self)"
        }
    }
}

nonisolated enum Sky {
    static let range = Date(timeIntervalSince1970: -5_364_662_400)...Date(timeIntervalSince1970: 2_524_607_999) // 1800 to 2049

    static func wrap(_ d: Double) -> Double { let r = d.truncatingRemainder(dividingBy: 360); return r < 0 ? r + 360 : r }
    /// Shortest way round from b to a, -180 to 180.
    static func gap(_ a: Double, _ b: Double) -> Double { let d = wrap(a - b); return d > 180 ? d - 360 : d }
    static func julian(_ date: Date) -> Double { date.timeIntervalSince1970 / 86400 + 2440587.5 }

    static func longitude(_ body: Planet, at date: Date) -> Double {
        let t = (julian(date) - 2451545) / 36525
        if body == .moon { return moon(t) }
        let earth = heliocentric(earthElements, t)
        // The Sun sits at the origin.
        let p = body == .sun ? (x: 0, y: 0) : heliocentric(elements[body]!, t)
        let j2000 = atan2(p.y - earth.y, p.x - earth.x) * 180 / .pi
        return wrap(j2000 + 1.396971 * t + 0.000309 * t * t) // precession, to the equinox of date
    }

    static func isRetrograde(_ body: Planet, at date: Date) -> Bool {
        gap(longitude(body, at: date + 43200), longitude(body, at: date - 43200)) < 0
    }

    static func ascendant(at date: Date, latitude: Double, longitude: Double) -> Double {
        let (s, e) = (siderealTime(date, longitude) * .pi / 180, obliquity(date) * .pi / 180)
        return wrap(atan2(cos(s), -(sin(s) * cos(e) + tan(latitude * .pi / 180) * sin(e))) * 180 / .pi)
    }

    static func midheaven(at date: Date, longitude: Double) -> Double {
        let (s, e) = (siderealTime(date, longitude) * .pi / 180, obliquity(date) * .pi / 180)
        return wrap(atan2(sin(s), cos(s) * cos(e)) * 180 / .pi)
    }

    static func siderealTime(_ date: Date, _ longitude: Double) -> Double {
        wrap(280.46061837 + 360.98564736629 * (julian(date) - 2451545) + longitude)
    }
    static func obliquity(_ date: Date) -> Double { 23.439291 - 0.0130042 * (julian(date) - 2451545) / 36525 }

    /// The aspect between two longitudes, and how far off exact it is.
    static func aspect(_ a: Double, _ b: Double, orb: Double) -> (Aspect, Double)? {
        let apart = abs(gap(a, b))
        return Aspect.allCases.map { ($0, abs(apart - $0.rawValue)) }.first { $0.1 <= orb }
    }

    // MARK: Planets

    // a, e, I, L, longitude of perihelion, longitude of node, then the change in each per century.
    private static let earthElements: [Double] = [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]
    private static let elements: [Planet: [Double]] = [
        .mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
        .venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
        .mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
        .jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
        .saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
        .uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
        .neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
        .pluto: [39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482],
    ]

    private static func heliocentric(_ el: [Double], _ t: Double) -> (x: Double, y: Double) {
        let v = (0..<6).map { el[$0] + el[$0 + 6] * t }
        let (a, e, r) = (v[0], v[1], Double.pi / 180)
        let (incl, peri, node) = (v[2] * r, (v[4] - v[5]) * r, v[5] * r)
        let m = gap(v[3], v[4]) * r
        var E = m + e * sin(m)
        for _ in 0..<8 { E -= (E - e * sin(E) - m) / (1 - e * cos(E)) }
        let (x, y) = (a * (cos(E) - e), a * (1 - e * e).squareRoot() * sin(E))
        return (x: (cos(peri) * cos(node) - sin(peri) * sin(node) * cos(incl)) * x + (-sin(peri) * cos(node) - cos(peri) * sin(node) * cos(incl)) * y,
                y: (cos(peri) * sin(node) + sin(peri) * cos(node) * cos(incl)) * x + (-sin(peri) * sin(node) + cos(peri) * cos(node) * cos(incl)) * y)
    }

    // MARK: Moon

    // Multiples of D, M, M', F, then the size in millionths of a degree.
    private static let moonTerms: [[Double]] = [
        [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116],
        [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758],
        [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
        [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
        [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861],
    ]

    private static func moon(_ t: Double) -> Double {
        let args = [297.8501921 + 445267.1114034 * t - 0.0018819 * t * t, 357.5291092 + 35999.0502909 * t,
                    134.9633964 + 477198.8675055 * t + 0.0087414 * t * t, 93.2720950 + 483202.0175233 * t - 0.0036539 * t * t]
        let sum = moonTerms.reduce(0) { sum, k in
            sum + k[4] * sin((k[0] * args[0] + k[1] * args[1] + k[2] * args[2] + k[3] * args[3]) * .pi / 180)
        }
        return wrap(218.3164477 + 481267.88123421 * t - 0.0015786 * t * t + sum / 1_000_000)
    }
}

nonisolated struct MoonPhase {
    let angle: Double // 0 new, 180 full
    init(at date: Date) { angle = Sky.wrap(Sky.longitude(.moon, at: date) - Sky.longitude(.sun, at: date)) }
    private var index: Int { Int((angle + 22.5) / 45) % 8 }
    var name: String { ["New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Last quarter", "Waning crescent"][index] }
    var symbol: String { "moonphase." + ["new.moon", "waxing.crescent", "first.quarter", "waxing.gibbous", "full.moon", "waning.gibbous", "last.quarter", "waning.crescent"][index] }
    var lit: Double { (1 - cos(angle * .pi / 180)) / 2 }
}
