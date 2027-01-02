import Foundation
import Testing
@testable import Seymour

/// Apparent longitudes from JPL Horizons (quantity 31, geocentric), fetched 2027-01-01.
private let days = [2415020.5, 2433282.5, 2445000.5, 2451545.0, 2461406.5, 2469000.5]
private let horizons: [(Planet, [Double])] = [
    (.sun, [280.1533, 280.0048, 310.7826, 280.3689, 280.3203, 203.5478]),
    (.moon, [272.4163, 61.4154, 20.2410, 223.3238, 204.6139, 173.5895]),
    (.mercury, [258.9977, 299.4473, 313.3689, 271.8893, 279.9020, 199.8166]),
    (.venus, [306.3744, 316.9795, 295.7698, 241.5658, 233.4902, 157.2187]),
    (.mars, [283.8677, 182.2112, 196.7721, 327.9633, 159.8710, 166.7011]),
    (.jupiter, [241.1359, 306.5053, 219.4216, 25.2531, 146.4422, 53.9772]),
    (.saturn, [267.7167, 169.4374, 202.2475, 40.3956, 8.3321, 269.6047]),
    (.uranus, [250.1392, 92.6827, 243.9893, 314.8092, 62.3022, 159.5568]),
    (.neptune, [85.2187, 197.2660, 266.1541, 303.1930, 1.7181, 50.9208]),
    (.pluto, [75.2514, 137.7984, 206.9306, 251.4548, 304.3516, 334.7362]),
]
private func date(_ jd: Double) -> Date { Date(timeIntervalSince1970: (jd - 2440587.5) * 86400) }

@Test(arguments: Planet.allCases) func matchesNASA(_ body: Planet) {
    for (jd, want) in zip(days, horizons[body.rawValue].1) {
        let off = Sky.gap(Sky.longitude(body, at: date(jd)), want)
        #expect(abs(off) < 0.25, "\(body.name) at \(jd) is off by \(off)")
    }
}

@Test func mercuryRetrograde() {
    // Retrograde 1 to 25 April 2024.
    #expect(Sky.isRetrograde(.mercury, at: date(2460416.5)))
    #expect(!Sky.isRetrograde(.mercury, at: date(2460446.5)))
}

/// The ascendant is the point of the zodiac on the eastern horizon, so check exactly that.
@Test(arguments: [(49.28, -123.12), (-33.87, 151.21), (0.0, 0.0), (64.1, -21.9)]) func ascendantIsRising(_ lat: Double, _ lon: Double) {
    for hour in 0..<24 {
        let d = date(2451545 + Double(hour) / 24)
        let (r, e) = (Double.pi / 180, Sky.obliquity(d) * .pi / 180)
        let l = Sky.ascendant(at: d, latitude: lat, longitude: lon) * r
        let (ra, dec) = (atan2(sin(l) * cos(e), cos(l)), asin(sin(l) * sin(e)))
        let hourAngle = Sky.siderealTime(d, lon) * r - ra
        let altitude = asin(sin(lat * r) * sin(dec) + cos(lat * r) * cos(dec) * cos(hourAngle))
        #expect(abs(altitude) < 1e-6)
        #expect(sin(hourAngle) < 0) // east
    }
}

@Test func wallClockUsesTheBirthplaceZone() {
    // Noon on 1 July 1990 in Vancouver, daylight time: 19:00 UTC.
    var b = Birth(wallClock: Date(timeIntervalSince1970: 646_833_600), timeKnown: true, place: "", latitude: 49.28, longitude: -123.12, timeZone: "America/Vancouver")
    #expect(b.moment.timeIntervalSince(b.wallClock) == 7 * 3600)
    b.wallClock += 6 * 3600
    b.timeKnown = false
    #expect(b.moment.timeIntervalSince1970 == 646_833_600 + 7 * 3600)
    #expect(Chart(b).ascendant == nil)
}

@Test func aspectsAcrossZero() {
    #expect(Sky.aspect(359, 1, orb: 3)?.0 == .conjunction)
    #expect(Sky.aspect(350, 80, orb: 3)?.0 == .square)
    #expect(Sky.aspect(10, 55, orb: 3) == nil)
    #expect(Sign(longitude: -0.001) == .pisces)
}

@Test func moonPhases() {
    #expect(MoonPhase(at: date(2460409.26)).name == "New Moon") // the 8 April 2024 eclipse
    #expect(MoonPhase(at: date(2460394.8)).name == "Full Moon") // 25 March 2024
}

@Test(arguments: [[1.0, 2, 359, 180], [100, 100, 100, 101], [0, 5, 10, 15]]) func crowdedPlanetsGetRoom(_ at: [Double]) {
    let spots = Wheel.spread([.sun: at[0], .moon: at[1], .mercury: at[2], .venus: at[3]]).map(\.1)
    for i in spots.indices {
        let next = i + 1 < spots.count ? spots[i + 1] : spots[0] + 360
        #expect(next - spots[i] > 10.5)
    }
}
