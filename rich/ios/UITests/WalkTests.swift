import XCTest

/// Uses the app the way a new person would and takes a picture at every stop.
@MainActor final class WalkTests: XCTestCase {
    private let app = XCUIApplication()

    private func snap(_ name: String) {
        Thread.sleep(forTimeInterval: 1)
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testWalk() throws {
        continueAfterFailure = false
        // Empty lists, whatever ran before.
        app.launchArguments = ["-saved", "()", "-tried", "()"]
        app.launch()

        let tried = app.buttons["Tried it"]
        XCTAssertTrue(tried.waitForExistence(timeout: 30))
        let title = app.scrollViews.staticTexts.element(boundBy: 1).label
        snap("1-today")
        tried.tap()
        XCTAssertTrue(tried.isSelected)
        snap("2-tried")
        app.buttons["Next tip"].tap()
        XCTAssertTrue(app.buttons["Back to today"].waitForExistence(timeout: 5))
        Thread.sleep(forTimeInterval: 1)
        XCTAssertFalse(app.staticTexts[title].exists, "the next page is a different tip")
        XCTAssertFalse(tried.isSelected)
        snap("3-next-page")
        app.buttons["Save"].tap()
        XCTAssertTrue(app.buttons["Saved"].waitForExistence(timeout: 5))

        app.tabBars.buttons["Tips"].tap()
        snap("4-topics")
        app.buttons["Deals"].tap()
        XCTAssertTrue(app.staticTexts["Ask one more question"].waitForExistence(timeout: 5))
        snap("5-deals")
        app.staticTexts["Ask for the cash price"].tap()
        XCTAssertTrue(app.staticTexts["Cards cost the shop a fee. Split the saving."].waitForExistence(timeout: 5))
        snap("6-tip")
        app.navigationBars.buttons.firstMatch.tap()
        app.navigationBars.buttons.firstMatch.tap()
        let search = app.searchFields.firstMatch   // always on show, so nobody has to find it
        XCTAssertTrue(search.waitForExistence(timeout: 5))
        search.tap()
        search.typeText("scam")
        XCTAssertTrue(app.staticTexts["Run from \"guaranteed\""].waitForExistence(timeout: 5))
        snap("7-search")
        app.terminate()

        // Everything was saved for next time.
        app.launchArguments = []
        app.launch()
        app.tabBars.buttons["Coins"].tap()
        XCTAssertTrue(app.staticTexts["Saved"].waitForExistence(timeout: 10))
        snap("8-coins")
    }

    func testLargeText() throws {
        app.launchArguments = ["-tried", "()", "-saved", "()", "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"]
        app.launch()
        for tab in ["Today", "Tips", "Coins"] {
            XCTAssertTrue(app.tabBars.buttons[tab].waitForExistence(timeout: 30))
            app.tabBars.buttons[tab].tap()
            snap("large-\(tab)")
        }
        app.tabBars.buttons["Today"].tap()
        app.buttons["Tried it"].tap()
        snap("large-tried")
    }

    func testAccessibilityAudit() throws {
        // Contrast is left out: it flags Apple's own greys. Ours are listed in BRAND.md.
        let checks: XCUIAccessibilityAuditType = [.dynamicType, .hitRegion, .sufficientElementDescription, .textClipped]
        app.launch()
        XCTAssertTrue(app.buttons["Tried it"].waitForExistence(timeout: 30))
        for tab in ["Today", "Tips", "Coins"] {
            app.tabBars.buttons[tab].tap()
            try app.performAccessibilityAudit(for: checks) { issue in
                issue.element?.elementType == .searchField   // Apple's own search bar, which we can't change
            }
        }
    }
}
