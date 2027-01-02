import XCTest

/// Uses the app the way a new person would and takes a picture at every stop.
@MainActor final class WalkTests: XCTestCase {
    private let app = XCUIApplication()

    private func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func type(_ text: String, into label: String) {
        let field = app.textFields[label]
        XCTAssertTrue(field.waitForExistence(timeout: 10), label)
        field.tap()
        field.typeText(text)
    }

    func testFirstRunToFinishedMoves() throws {
        continueAfterFailure = false
        app.launch()

        let show = app.buttons["Show my date"]
        XCTAssertTrue(show.waitForExistence(timeout: 30))
        XCTAssertFalse(show.isEnabled, "needs income and spending first")
        snap("walk-1-first-run")
        type("4800", into: "You make, after tax")
        type("3600", into: "You spend")
        type("15000", into: "You have saved")
        type("4000", into: "You owe")
        snap("walk-2-filled-in")
        app.buttons["Done"].tap()
        for _ in 0..<4 where !show.isHittable { app.swipeUp() }
        show.tap()

        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'rich in'")).firstMatch.waitForExistence(timeout: 10))
        snap("walk-3-date")

        let roommate = app.buttons.containing(NSPredicate(format: "label CONTAINS 'Get a roommate'")).firstMatch
        for _ in 0..<4 where !roommate.isHittable { app.swipeUp() }
        roommate.tap()
        XCTAssertTrue(roommate.isSelected)
        snap("walk-4-trying")

        let add = app.buttons["Add your own"]
        for _ in 0..<4 where !add.isHittable { app.swipeUp() }
        add.tap()
        type("Move home", into: "What would you do?")
        type("2000", into: "Each month")
        snap("walk-5-add-your-own")
        app.buttons["Save"].tap()

        let done = app.buttons["I've done these"]
        for _ in 0..<5 where !done.isHittable { app.swipeUp() }
        snap("walk-6-scrolled")   // the title should be the date by now
        done.tap()
        XCTAssertFalse(done.waitForExistence(timeout: 2))
        XCTAssertFalse(roommate.exists, "a finished move leaves the list")

        app.buttons["Edit"].tap()
        let spend = app.textFields["You spend"]
        XCTAssertTrue(spend.waitForExistence(timeout: 10))
        XCTAssertTrue((spend.value as? String ?? "").contains("3,000"), "3,600 less the roommate's 600")
        snap("walk-7-edit")
        app.buttons["Cancel"].tap()

        // Saved for next time.
        app.terminate()
        app.launch()
        XCTAssertTrue(app.buttons["Edit"].waitForExistence(timeout: 20))
        snap("walk-8-reopened")
    }

    func testAccessibilityAudit() throws {
        // Contrast is left out: it flags Apple's own grey placeholder and disabled button. Ours are listed in BRAND.md.
        let checks: XCUIAccessibilityAuditType = [.dynamicType, .hitRegion, .sufficientElementDescription, .textClipped]
        app.launchArguments = ["-book", "<>"]   // an empty book, so this starts at the first screen whatever ran before
        app.launch()
        XCTAssertTrue(app.buttons["Show my date"].waitForExistence(timeout: 20))
        try app.performAccessibilityAudit(for: checks)
        type("4800", into: "You make, after tax")
        type("3600", into: "You spend")
        app.buttons["Done"].tap()
        app.buttons["Show my date"].tap()
        XCTAssertTrue(app.buttons["Edit"].waitForExistence(timeout: 10))
        try app.performAccessibilityAudit(for: checks)
    }
}
