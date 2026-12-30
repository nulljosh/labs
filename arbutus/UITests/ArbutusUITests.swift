import XCTest

/// Real taps and the real model, in a throwaway store. Simulator only: on a Mac, UI tests ask for your password.
final class ArbutusUITests: XCTestCase {
    @MainActor private func launch() -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-demo", "empty"]
        app.launch()
        app.buttons["Scan a plant"].firstMatch.tap()
        return app
    }

    @MainActor func testWelcomeShowsOnce() {
        let app = XCUIApplication()
        app.launchArguments = ["-demo", "welcome"]
        app.launch()
        app.buttons["Continue"].tap()
        XCTAssert(app.staticTexts["Plant library"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["Continue"].exists)
    }

    @MainActor func testNameSaveWaterDelete() {
        let app = launch()
        app.buttons["Type a name"].tap()
        let field = app.alerts.textFields.firstMatch
        XCTAssert(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("Monstera")
        app.alerts.buttons["Look it up"].tap()

        let save = app.buttons["Save"]
        XCTAssert(save.waitForExistence(timeout: 10))
        expectation(for: NSPredicate(format: "enabled == true"), evaluatedWith: save)
        waitForExpectations(timeout: 90)
        XCTAssert(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'cats and dogs'")).firstMatch.exists)
        save.tap()

        // The row reads as one element for VoiceOver, so match its start.
        let row = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Monstera' AND NOT label CONTAINS 'deliciosa'")).firstMatch
        XCTAssert(row.waitForExistence(timeout: 5))
        row.tap()
        app.buttons["Watered"].tap()
        let delete = app.buttons["Delete plant"]
        for _ in 0..<12 where !(delete.exists && delete.isHittable) { app.swipeUp() }
        delete.tap()
        app.buttons["Delete"].firstMatch.tap()
        XCTAssert(row.waitForNonExistence(timeout: 5))
    }

    @MainActor func testChooseAPhotoOpensTheScan() {
        let app = launch()
        app.buttons["Choose a photo"].tap()
        let photo = app.images.matching(identifier: "PXGGridLayout-Info").firstMatch
        XCTAssert(photo.waitForExistence(timeout: 30))
        photo.tap()
        XCTAssert(app.buttons["Close"].waitForExistence(timeout: 30))
    }
}
