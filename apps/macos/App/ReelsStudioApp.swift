import SwiftUI
import UniformTypeIdentifiers

final class AppDelegate: NSObject, NSApplicationDelegate {
    var onQuit: (() -> Void)?
    private var keyMonitor: Any?
    var onSpace: (() -> Bool)?
    private var focusWatch: NSKeyValueObservation?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let env = ProcessInfo.processInfo.environment
        if let appearance = env["REELS_APPEARANCE"] {
            NSApp.appearance = NSAppearance(named: appearance == "dark" ? .darkAqua : .aqua)
        }
        // Chỉ bật khi test cần biết thành phần nào đang giữ con trỏ bàn phím.
        if let path = env["REELS_FOCUS_LOG"] {
            DispatchQueue.main.async { [weak self] in
                self?.focusWatch = NSApp.windows.first?.observe(\.firstResponder) { window, _ in
                    let line = window.firstResponder.map { String(describing: type(of: $0)) } ?? "nil"
                    let old = (try? String(contentsOfFile: path, encoding: .utf8)) ?? ""
                    try? (old + line + "\n").write(toFile: path, atomically: true, encoding: .utf8)
                }
            }
        }
        // Space phát/dừng, trừ khi đang gõ chữ hoặc đang đứng trên một nút.
        keyMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            let responder = NSApp.keyWindow?.firstResponder
            if event.keyCode == 49, event.modifierFlags.intersection(.deviceIndependentFlagsMask).isEmpty,
               !(responder is NSText), !(responder is NSControl), self?.onSpace?() == true {
                return nil
            }
            return event
        }
        if let size = env["REELS_WINDOW"]?.split(separator: "x").compactMap({ Double($0) }), size.count == 2 {
            DispatchQueue.main.async {
                guard let window = NSApp.windows.first, let screen = window.screen else { return }
                let frame = screen.visibleFrame
                window.setFrame(NSRect(x: frame.minX, y: frame.maxY - size[1], width: size[0], height: size[1]), display: true)
            }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { onQuit?() }
}

@main
struct ReelsStudioApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var model = AppModel()

    var body: some Scene {
        Window("Reels Studio", id: "main") {
            ShellView()
                .environmentObject(model)
                .frame(minWidth: 1120, minHeight: 692)
                .tint(Palette.accent)
                .task {
                    delegate.onQuit = { model.shutdown() }
                    delegate.onSpace = {
                        guard model.screen == .workbench || model.screen == .sound, model.player.currentItem != nil else { return false }
                        model.togglePlay()
                        return true
                    }
                    await model.startEngine()
                }
        }
        .defaultSize(width: 1280, height: 800)
        .commands { AppCommands(model: model) }

        Settings { SettingsView().environmentObject(model).tint(Palette.accent) }
    }
}

struct AppCommands: Commands {
    @ObservedObject var model: AppModel

    var body: some Commands {
        CommandGroup(replacing: .newItem) {
            Button("Dự án mới") { model.screen = .projects; model.showNewProject = true }.keyboardShortcut("n")
            Button("Mở video…") { openPanel([.mpeg4Movie, .quickTimeMovie]) }.keyboardShortcut("o")
            Button("Nhập danh sách hàng loạt…") { openPanel([.commaSeparatedText, .json]) }
            Divider()
            Button("Hiện trong Finder") {
                if let url = model.video ?? model.current?.url { NSWorkspace.shared.activateFileViewerSelecting([url]) }
            }
        }
        SidebarCommands()
        CommandGroup(before: .sidebar) {
            ForEach(Array(Screen.allCases.enumerated()), id: \.element) { i, screen in
                Button(screen.title) { model.screen = screen }.keyboardShortcut(KeyEquivalent(Character("\(i + 1)")))
            }
            Button("Danh sách việc") { model.showJobs.toggle() }.keyboardShortcut("j")
            Divider()
        }
        CommandMenu("Dựng") {
            Button("Dựng lại") { NotificationCenter.default.post(name: .rerender, object: nil) }.keyboardShortcut("r")
            Button("Huỷ việc đang chạy") { Task { await model.cancelRunning() } }.keyboardShortcut(".")
            Button("Phát / Tạm dừng (Space)") { model.togglePlay() }
        }
        CommandGroup(replacing: .help) {
            Link("Hướng dẫn cài", destination: URL(string: "https://github.com/teddyloco/reels-studio/blob/main/apps/macos/README.md")!)
            Link("Trang dự án", destination: URL(string: "https://github.com/teddyloco/reels-studio")!)
        }
    }

    private func openPanel(_ types: [UTType]) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = types
        if panel.runModal() == .OK, let url = panel.url { model.accept(url) }
    }
}

extension Notification.Name {
    static let rerender = Notification.Name("reels.rerender")
}
