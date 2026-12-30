import SwiftUI

/// The values in brand/tokens.css, for SwiftUI.
enum Space { static let s1: CGFloat = 4, s2: CGFloat = 8, s4: CGFloat = 16, s6: CGFloat = 24 }

/// Colours from compasscard.ca.
extension Color {
    static let compassDeep = Color(red: 0, green: 93 / 255, blue: 170 / 255)
    static let compassYellow = Color(red: 252 / 255, green: 240 / 255, blue: 66 / 255)
    static let low = Color(red: 184 / 255, green: 84 / 255, blue: 0)
}
