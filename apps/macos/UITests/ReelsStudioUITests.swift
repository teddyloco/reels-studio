import AppKit
import XCTest

/// Chạy app thật với engine thật. Đường dẫn công cụ lấy từ biến môi trường của CI (TEST_RUNNER_*).
final class ReelsStudioUITests: XCTestCase {
    private let env = ProcessInfo.processInfo.environment
    private var library: URL!
    private var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        library = FileManager.default.temporaryDirectory.appendingPathComponent("reels-ui-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: library, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        app?.terminate()
        try? FileManager.default.removeItem(at: library)
    }

    private func launch(_ extra: [String: String] = [:]) {
        // REELS_APP_PATH: chạy đúng app lấy ra từ .dmg, không đưa công cụ nào của runner vào.
        let packaged = env["REELS_APP_PATH"]
        app = packaged.map { XCUIApplication(url: URL(fileURLWithPath: $0)) } ?? XCUIApplication()
        var child = ["REELS_LIBRARY": library.path]
        for key in packaged != nil ? [] : ["REELS_REPO_DIR", "REELS_NODE_BIN", "PATH", "REELS_CHROMIUM_BIN"] {
            if let value = env[key == "PATH" ? "REELS_TOOL_PATH" : key] { child[key] = value }
        }
        child.merge(extra) { _, new in new }
        app.launchEnvironment = child
        app.launchArguments = ["-ApplePersistenceIgnoreState", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["status.engine"].waitForExistence(timeout: 60), "engine không sẵn sàng")
    }

    private func element(_ id: String) -> XCUIElement { app.descendants(matching: .any)[id].firstMatch }

    private func wait(_ element: XCUIElement, _ timeout: TimeInterval = 20, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element.waitForExistence(timeout: timeout), "không thấy \(element)", file: file, line: line)
    }

    private func go(_ screen: String) { element("nav.\(screen)").click() }

    private func type(_ id: String, _ text: String) {
        let field = element(id)
        wait(field)
        field.click()
        field.typeText(text)
    }

    private func createProject(_ name: String) {
        element("projects.new").click()
        type("projects.name", name)
        element("projects.create").click()
        wait(element("project.\(name)"))
    }

    /// Điền nội dung mẫu (không giá, không phần trăm, không cam kết).
    private func fillVideoForm(title: String = "Cách pha cà phê phin tại nhà") {
        go("create")
        type("create.title", title)
        type("create.points", "Tráng phin bằng nước nóng\nCho cà phê vào và nén nhẹ\nRót nước rồi chờ cà phê nhỏ giọt")
        type("create.cta", "Lưu lại để thử cuối tuần")
    }

    private func mp4Files() -> [String] {
        let all = FileManager.default.enumerator(at: library, includingPropertiesForKeys: nil)?.allObjects as? [URL] ?? []
        return all.filter { $0.lastPathComponent.hasPrefix("video-") && $0.pathExtension == "mp4" }.map(\.path)
    }

    private func pids(_ pattern: String) throws -> [String] {
        let process = Process()
        let pipe = Pipe()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/pgrep")
        process.arguments = ["-f", pattern]
        process.standardOutput = pipe
        try process.run()
        process.waitUntilExit()
        return String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
            .split(separator: "\n").map(String.init)
    }

    /// Tiêu chí 2: tạo video từ mẫu → done → AVPlayer mở được MP4 1080x1920.
    func testCreateVideoAndPlay() throws {
        launch()
        createProject("Quán nhỏ")
        fillVideoForm()
        element("create.submit").click()
        let info = element("player.info")
        XCTAssertTrue(info.waitForExistence(timeout: 420), "không sang Bàn dựng")
        let playable = NSPredicate(format: "value BEGINSWITH '1080x1920' OR label BEGINSWITH '1080x1920'")
        expectation(for: playable, evaluatedWith: info)
        waitForExpectations(timeout: 30)
        XCTAssertEqual(mp4Files().count, 1)
        wait(element("scene.4"))
    }

    /// Tiêu chí 3 và 4: huỷ trong 3 giây, engine vẫn nhận việc; tắt app không sót tiến trình.
    func testCancelThenQuitLeavesNothing() throws {
        launch()
        createProject("Huỷ thử")
        fillVideoForm()
        element("create.submit").click()
        // Đợi tiến trình dựng thật sự chạy.
        let deadline = Date().addingTimeInterval(60)
        while try pids("render-html-motion.py").isEmpty && Date() < deadline { usleep(200_000) }
        XCTAssertFalse(try pids("render-html-motion.py").isEmpty, "không thấy tiến trình dựng")

        let started = Date()
        element("create.cancel").click()
        wait(element("create.submit"), 3)
        while try !pids("render-html-motion.py").isEmpty && Date().timeIntervalSince(started) < 3 { usleep(100_000) }
        XCTAssertTrue(try pids("render-html-motion.py").isEmpty, "tiến trình dựng còn sống sau 3 giây")

        // Engine không treo: việc mới vẫn chạy; tắt app khi đang dựng.
        element("create.submit").click()
        let again = Date().addingTimeInterval(60)
        while try pids("render-html-motion.py").isEmpty && Date() < again { usleep(200_000) }
        XCTAssertFalse(try pids("render-html-motion.py").isEmpty)
        app.typeKey("q", modifierFlags: .command)
        XCTAssertTrue(app.wait(for: .notRunning, timeout: 10))
        sleep(3)
        for pattern in ["reels-studio.mjs", "render-html-motion.py", "ffmpeg"] {
            XCTAssertEqual(try pids(pattern), [], "còn sót tiến trình \(pattern)")
        }
    }

    /// Hàng loạt: dán CSV → xếp hàng → cả hai dòng xong.
    func testBatch() throws {
        launch()
        createProject("Hàng loạt")
        go("batch")
        type("batch.text", "Cách ủ cà phê,Đong cà phê|Thêm nước,Lưu lại,comic-hype\nCách pha trà,Tráng ấm|Ủ trà,Lưu lại,comic-hype")
        element("batch.read").click()
        element("batch.enqueue").click()
        let deadline = Date().addingTimeInterval(600)
        while mp4Files().count < 2 && Date() < deadline { sleep(2) }
        XCTAssertEqual(mp4Files().count, 2)
    }

    /// Mở dự án và dựng một video để các bài kiểm phím tắt có dữ liệu.
    private func makeVideo(_ project: String) {
        launch(["REELS_FOCUS_LOG": library.appendingPathComponent("focus.log").path])
        createProject(project)
        fillVideoForm()
        element("create.submit").click()
        XCTAssertTrue(element("player.info").waitForExistence(timeout: 420), "không sang Bàn dựng")
    }

    /// Phím tắt: ⌘1–5, ⌘N, ⌘O, ⌘J, Space, ⌘R, ⌘.
    func testShortcuts() throws {
        makeVideo("Phím tắt")
        // ⌘R dựng lại sau khi sửa chữ của cảnh.
        app.typeKey("2", modifierFlags: .command)
        let text = element("workbench.sceneText")
        wait(text)
        text.click()
        sleep(1)
        // XCUITest không nhận ra con trỏ trong TextEditor của SwiftUI dù ô đã được chọn, nên gõ qua app.
        // Chữ không vào ô thì không có thay đổi và ⌘R không dựng, bài kiểm vẫn đỏ ở dưới.
        app.typeText(" mới")
        sleep(1)
        // Ảnh và giá trị ô chữ sau khi gõ, để phân biệt "chữ không vào ô" với "⌘R không chạy".
        if let out = env["REELS_SHOTS_DIR"] {
            try FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
            try app.windows.firstMatch.screenshot().pngRepresentation
                .write(to: URL(fileURLWithPath: out).appendingPathComponent("debug-typed.png"))
        }
        let typed = text.value as? String ?? ""
        let focus = (try? String(contentsOf: library.appendingPathComponent("focus.log"), encoding: .utf8)) ?? ""
        let owners = focus.split(separator: "\n").suffix(8).joined(separator: " > ")
        XCTAssertTrue(typed.contains("mới"), "chữ không vào ô cảnh, giá trị: \(typed); con trỏ lần lượt ở: \(owners)")
        XCTAssertTrue(element("workbench.render").isEnabled, "đã sửa chữ mà nút Dựng lại vẫn tắt")
        app.typeKey("r", modifierFlags: .command)
        let deadline = Date().addingTimeInterval(420)
        while mp4Files().count < 2 && Date() < deadline { sleep(2) }
        XCTAssertEqual(mp4Files().count, 2, "⌘R không dựng lại")

        for (key, id) in [("1", "projects.new"), ("3", "create.title"), ("4", "batch.text"), ("5", "sound.pickFile"), ("2", "player.info")] {
            app.typeKey(key, modifierFlags: .command)
            wait(element(id), 10)
        }

        // Space phát rồi dừng: thanh thời gian đổi khi đang phát, đứng yên khi đã dừng.
        // AVPlayerView không lộ mã trợ năng ra ngoài nên chụp cả cửa sổ (ngoài trình phát không có gì chuyển động).
        let player = app.windows.firstMatch
        sleep(2)
        let still = player.screenshot().pngRepresentation
        app.typeKey(" ", modifierFlags: [])
        sleep(3)
        XCTAssertNotEqual(player.screenshot().pngRepresentation, still, "Space không phát video")
        app.typeKey(" ", modifierFlags: [])
        sleep(2)
        let paused = player.screenshot().pngRepresentation
        sleep(2)
        XCTAssertEqual(player.screenshot().pngRepresentation, paused, "Space không dừng video")

        app.typeKey("n", modifierFlags: .command)
        wait(element("projects.name"), 10)
        app.typeKey(.escape, modifierFlags: [])

        app.typeKey("o", modifierFlags: .command)
        XCTAssertTrue(app.dialogs.firstMatch.waitForExistence(timeout: 10), "⌘O không mở hộp chọn tệp")
        app.typeKey(.escape, modifierFlags: [])

        app.typeKey("j", modifierFlags: .command)
        XCTAssertTrue(app.popovers.firstMatch.waitForExistence(timeout: 10), "⌘J không mở danh sách việc")
        // Đóng bảng việc.
        app.typeKey(.escape, modifierFlags: [])
        XCTAssertTrue(app.popovers.firstMatch.waitForNonExistence(timeout: 10), "Esc không đóng danh sách việc")

        // ⌘. huỷ việc đang chạy.
        app.typeKey("3", modifierFlags: .command)
        fillVideoForm(title: "Cách rửa phin")
        element("create.submit").click()
        let started = Date().addingTimeInterval(60)
        while try pids("render-html-motion.py").isEmpty && Date() < started { usleep(200_000) }
        XCTAssertFalse(try pids("render-html-motion.py").isEmpty, "không thấy tiến trình dựng")
        app.typeKey(".", modifierFlags: .command)
        wait(element("create.submit"), 5)
    }

    /// Cài đặt: khoá nhập vào được lưu Keychain, còn sau khi mở lại và tới được engine.
    func testSettingsKeepsKey() throws {
        let extra = ["REELS_KEYCHAIN": "1"]
        func open() {
            app.typeKey(",", modifierFlags: .command)
            wait(element("settings.model"), 10)
        }
        func replace(_ id: String, _ text: String) {
            element(id).click()
            app.typeKey("a", modifierFlags: .command)
            app.typeKey(.delete, modifierFlags: [])
            if !text.isEmpty { element(id).typeText(text) }
        }
        launch(extra)
        open()
        replace("settings.model", "mo-hinh-thu")
        replace("settings.key", "khoa-thu-khong-that")
        element("settings.save").click()
        wait(element("settings.saved"), 30)
        app.terminate()

        launch(extra)
        open()
        XCTAssertEqual(element("settings.model").value as? String, "mo-hinh-thu")
        XCTAssertFalse((element("settings.key").value as? String ?? "").isEmpty, "khoá không còn sau khi mở lại")
        var seen = ""
        for pid in try pids("reels-studio.mjs studio") {
            let ps = Process()
            let pipe = Pipe()
            ps.executableURL = URL(fileURLWithPath: "/bin/ps")
            ps.arguments = ["eww", "-p", pid, "-o", "command="]
            ps.standardOutput = pipe
            try ps.run()
            seen += String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
            ps.waitUntilExit()
        }
        XCTAssertTrue(seen.contains("OPENAI_MODEL=mo-hinh-thu"), "engine không nhận được cài đặt")

        // Dọn: để trống và lưu là xoá khỏi Keychain.
        replace("settings.model", "")
        replace("settings.key", "")
        element("settings.save").click()
        wait(element("settings.saved"), 30)
    }

    /// Kéo tệp CSV từ Finder thả vào cửa sổ app → màn Hàng loạt đọc được danh sách.
    func testDropFileFromFinder() throws {
        let folder = library.appendingPathComponent("keo-tha")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let name = "danh-sach.csv"
        let file = folder.appendingPathComponent(name)
        try "Cách ủ cà phê,Đong cà phê|Thêm nước,Lưu lại,comic-hype\n".write(to: file, atomically: true, encoding: .utf8)

        launch(["REELS_WINDOW": "1120x720"])
        NSWorkspace.shared.activateFileViewerSelecting([file])
        let finder = XCUIApplication(bundleIdentifier: "com.apple.finder")
        let window = finder.windows[folder.lastPathComponent]
        XCTAssertTrue(window.waitForExistence(timeout: 20), "Finder không mở thư mục")
        let item = window.descendants(matching: .any)
            .matching(NSPredicate(format: "value == %@ OR label == %@ OR title == %@", name, name, name)).firstMatch
        XCTAssertTrue(item.waitForExistence(timeout: 20), "không thấy tệp trong Finder")

        // Đẩy cửa sổ Finder xuống dưới để chừa phần trên của app làm chỗ thả.
        let bar = window.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0)).withOffset(CGVector(dx: 0, dy: 12))
        bar.press(forDuration: 0.5, thenDragTo: bar.withOffset(CGVector(dx: 300, dy: 600)))

        let target = app.windows.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: 0.2))
        item.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(forDuration: 1, thenDragTo: target)
        app.activate()
        wait(element("batch.summary"), 20)
    }

    /// Tiêu chí 5: 5 màn × sáng/tối × 2 cỡ cửa sổ.
    func testScreenshots() throws {
        guard let out = env["REELS_SHOTS_DIR"] else { throw XCTSkip("chưa đặt REELS_SHOTS_DIR") }
        try FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)

        // Lần đầu dựng dữ liệu thật để các màn có nội dung.
        launch()
        createProject("Quán nhỏ")
        fillVideoForm()
        element("create.submit").click()
        XCTAssertTrue(element("player.info").waitForExistence(timeout: 420))
        app.terminate()

        for appearance in ["light", "dark"] {
            for size in ["1280x800", "1512x982"] {
                launch(["REELS_APPEARANCE": appearance, "REELS_WINDOW": size])
                for (i, screen) in ["projects", "workbench", "create", "batch", "sound"].enumerated() {
                    go(screen)
                    if screen == "create" { fillVideoForm() }
                    if screen == "batch" {
                        type("batch.text", "Cách ủ cà phê,Đong cà phê|Thêm nước,Lưu lại,comic-hype")
                        element("batch.read").click()
                    }
                    sleep(2)
                    let png = app.windows.firstMatch.screenshot().pngRepresentation
                    try png.write(to: URL(fileURLWithPath: out).appendingPathComponent("\(appearance)-\(size)-\(i + 1)-\(screen).png"))
                }
                app.terminate()
            }
        }
    }
}
