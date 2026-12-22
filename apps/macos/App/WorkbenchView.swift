import SwiftUI
import AVKit

/// Trình phát không nhận con trỏ bàn phím, để không giành nó của ô sửa chữ bên cạnh.
/// Space vẫn phát/dừng nhờ bộ bắt phím ở AppDelegate.
final class PassivePlayerView: AVPlayerView {
    override var acceptsFirstResponder: Bool { false }
}

/// AVPlayerView chuẩn của AVKit.
struct PlayerView: NSViewRepresentable {
    let player: AVPlayer
    func makeNSView(context: Context) -> AVPlayerView {
        let view = PassivePlayerView()
        view.controlsStyle = .inline
        view.videoGravity = .resizeAspect
        view.player = player
        // Live Text trên khung hình đang dừng tự giành con trỏ của ô sửa chữ, nên tắt.
        view.allowsVideoFrameAnalysis = false
        view.setAccessibilityIdentifier("workbench.player")
        return view
    }
    func updateNSView(_ view: AVPlayerView, context: Context) {
        if view.player !== player { view.player = player }
    }
}

/// Khung 9:16 kèm dòng cho VoiceOver và test biết video có phát được không.
struct PortraitPlayer: View {
    @EnvironmentObject var model: AppModel
    @State private var info = "Đang tải video"

    var body: some View {
        VStack(spacing: 4) {
            PlayerView(player: model.player)
                .aspectRatio(9.0 / 16.0, contentMode: .fit)
                .background(Palette.surfaceAlt)
                .clipShape(RoundedRectangle(cornerRadius: 12))
            Text(info).font(.mono).foregroundStyle(Palette.textSecondary).accessibilityIdentifier("player.info")
        }
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .task(id: model.video) { await describe() }
    }

    private func describe() async {
        info = "Đang tải video"
        guard let url = model.video else { return }
        let asset = AVURLAsset(url: url)
        do {
            guard try await asset.load(.isPlayable), let track = try await asset.loadTracks(withMediaType: .video).first else {
                info = "Không phát được video này."
                return
            }
            let size = try await track.load(.naturalSize)
            let duration = try await asset.load(.duration).seconds
            info = "\(Int(size.width))x\(Int(size.height)) · \(String(format: "%.1f", duration)) giây"
        } catch {
            info = "Không phát được video này."
        }
    }
}

struct WorkbenchView: View {
    @EnvironmentObject var model: AppModel
    @State private var selected = 0

    private var draft: Reel? { model.draft }
    private var jobID: String? { model.draftJobID }
    private var job: JobItem? { model.jobs.first { $0.id == jobID } }
    private var busy: Bool { job.map { !$0.status.finished } ?? false }
    private var changed: Bool {
        guard let draft, let reel = model.reel else { return false }
        return draft.scenes != reel.scenes || (draft.voice ?? "") != (reel.voice ?? "")
    }

    var body: some View {
        VStack(spacing: 0) {
            ScreenHeader(title: model.current?.title ?? "Bàn dựng") {
                Picker("Video", selection: Binding(get: { model.video }, set: { model.show($0) })) {
                    ForEach(model.videos, id: \.self) { Text($0.lastPathComponent).tag(Optional($0)) }
                    if let video = model.video, !model.videos.contains(video) { Text(video.lastPathComponent).tag(Optional(video)) }
                }
                .frame(width: 320)
                .accessibilityIdentifier("workbench.videoPicker")
                Button("Hiện trong Finder") {
                    if let video = model.video { NSWorkspace.shared.activateFileViewerSelecting([video]) }
                }
                .disabled(model.video == nil)
                Button("Dựng lại", action: rerender)
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(!changed || busy)
                    .accessibilityIdentifier("workbench.render")
            }
            if job?.status == .failed {
                ErrorBanner(message: "Dựng lại không thành công. \(job?.line ?? "")", retry: rerender)
            }
            if model.video == nil {
                EmptyState(icon: "film", title: "Chưa có video để dựng", message: "Tạo video từ mẫu hoặc mở một tệp MP4 có sẵn.") {
                    Button("Tạo video") { model.screen = .create }.buttonStyle(PrimaryButtonStyle())
                }
            } else {
                HStack(spacing: 0) {
                    VStack(spacing: 0) {
                        PortraitPlayer()
                        if busy, let job {
                            HStack {
                                JobProgress(job: job)
                                Button("Huỷ") { Task { await model.cancel(job.id) } }
                            }
                            .padding(12).background(Palette.surface)
                        }
                        Divider()
                        strip.frame(height: 148)
                    }
                    Divider()
                    inspector.frame(width: 300).background(Palette.surface).disabled(busy)
                }
            }
        }
        .onAppear { model.refreshVideos() }
        .onChange(of: model.video) { _, _ in
            if selected >= (draft?.scenes.count ?? 0) { selected = 0 }
        }
        .onReceive(NotificationCenter.default.publisher(for: .rerender)) { _ in rerender() }
    }

    @ViewBuilder private var strip: some View {
        if let draft {
            ScrollView(.horizontal) {
                HStack(spacing: 12) {
                    ForEach(draft.scenes) { scene in
                        Button {
                            selected = scene.index
                            // Lấy giữa cảnh: đầu cảnh còn đang chuyển động.
                            model.player.seek(to: CMTime(seconds: scene.start + 0.05, preferredTimescale: 600))
                        } label: {
                            VStack(spacing: 4) {
                                Cover(url: model.video, time: (scene.start + scene.end) / 2)
                                    .frame(width: 56, height: 100)
                                    .clipShape(RoundedRectangle(cornerRadius: 6))
                                    .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(Palette.border))
                                    .overlay(RoundedRectangle(cornerRadius: 6)
                                        .strokeBorder(selected == scene.index ? Palette.accent : .clear, lineWidth: 2))
                                Text(scene.label).font(.captionText)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Cảnh \(scene.label)")
                        .accessibilityIdentifier("scene.\(scene.index)")
                    }
                }
                .padding(16)
            }
        } else {
            Text("Video này không có dữ liệu cảnh nên chỉ xem được.").foregroundStyle(Palette.textSecondary)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var inspector: some View {
        Form {
            if let scenes = draft?.scenes, scenes.indices.contains(selected) {
                Section("Chữ") {
                    TextEditor(text: Binding(get: { draft?.scenes[safe: selected]?.text ?? "" },
                                             set: { if model.draft?.scenes.indices.contains(selected) == true { model.draft?.scenes[selected].text = $0 } }))
                        .font(.bodyText)
                        .frame(height: 64)
                        .accessibilityLabel("Nội dung cảnh")
                        .accessibilityIdentifier("workbench.sceneText")
                }
                VoicePicker(voice: Binding(get: { draft?.voice ?? "" }, set: { model.draft?.voice = $0.isEmpty ? nil : $0 }))
            }
            Section("Nhạc") {
                Text("Thêm nhạc nền cho video này.").font(.captionText)
                Button("Mở Âm thanh") { model.screen = .sound }
            }
            if changed {
                Text("Có thay đổi chưa dựng. Nhấn ⌘R để dựng lại.").font(.captionText)
                Button("Bỏ thay đổi") { model.draft = model.reel }
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
    }

    private func rerender() {
        guard changed, !busy, let draft, let video = model.video, let project = model.project(containing: video) ?? model.current else { return }
        let text = draft.scenes.map { $0.text.replacingOccurrences(of: "\n", with: " ") }
        let hasCTA = draft.scenes.last?.kind == "cta"
        let request = RenderRequest(template: draft.template, title: text.first ?? draft.title,
                                    points: Array(text.dropFirst().dropLast(hasCTA ? 1 : 0)),
                                    cta: hasCTA ? text.last ?? "" : "", price: draft.price,
                                    voice: model.ttsAvailable ? draft.voice ?? "" : "", duration: draft.duration)
        Task {
            do { model.draftJobID = try await model.render(request, in: project, openWhenDone: true) }
            catch { model.notice = error.localizedDescription }
        }
    }
}

extension Array {
    subscript(safe index: Int) -> Element? { indices.contains(index) ? self[index] : nil }
}
