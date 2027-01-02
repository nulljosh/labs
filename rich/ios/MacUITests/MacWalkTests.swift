import XCTest

/// The iPhone walk, in the Mac window.
@MainActor final class MacWalkTests: XCTestCase {
    private let app = XCUIApplication()

    private func snap(_ name: String) {
        Thread.sleep(forTimeInterval: 1)
        let shot = XCTAttachment(screenshot: app.windows.firstMatch.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testWalk() throws {
        continueAfterFailure = false
        app.launchArguments = ["-saved", "()", "-tried", "()", "-ApplePersistenceIgnoreState", "YES"]
        app.launch()
        let tried = app.buttons["Tried it"]
        XCTAssertTrue(tried.waitForExistence(timeout: 30))
        snap("mac-1-today")
        tried.click()
        snap("mac-2-tried")
        app.buttons["Next tip"].click()
        XCTAssertTrue(app.buttons["Back to today"].waitForExistence(timeout: 5))
        snap("mac-3-next-page")
        app.buttons["Save"].firstMatch.click()
        app.staticTexts["Deals"].firstMatch.click()
        let tip = app.buttons["Ask for the cash price"]   // a row is a button on the Mac
        XCTAssertTrue(tip.waitForExistence(timeout: 5))
        snap("mac-4-deals")
        tip.click()
        XCTAssertTrue(app.staticTexts["Cards cost the shop a fee. Split the saving."].waitForExistence(timeout: 5))
        snap("mac-5-tip")
        app.staticTexts["Coins"].firstMatch.click()
        XCTAssertTrue(app.staticTexts["Saved"].waitForExistence(timeout: 5))
        snap("mac-6-coins")
    }
}
