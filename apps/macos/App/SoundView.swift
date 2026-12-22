import SwiftUI
import UniformTypeIdentifiers

struct SoundView: View {
    @EnvironmentObject var model: AppModel
    @State private var mode = "music"
    @State private var volume = 50.0
    @State private var offset = 0.0
    @State private var picking = false
    @State private var mixing = false
    @State private var saved: URL?
    @State private var error: String?

    var body: some View {
        VStack(spacing: 0) {
            ScreenHeader(title: "Âm thanh") {}
            if let error { ErrorBanner(message: error, retry: mix) }
            if model.videos.isEmpty {
                EmptyState(icon: "waveform", title: "Chưa có video để trộn", message: "Tạo một video trước, rồi quay lại thêm nhạc nền.") {
                    Button("Tạo video") { model.screen = .create }.buttonStyle(PrimaryButtonStyle())
                }
            } else {
                HStack(spacing: 0) {
                    VStack {
                        Picker("Video", selection: Binding(get: { model.video }, set: { model.show($0) })) {
                            ForEach(model.videos, id: \.self) { Text($0.lastPathComponent).tag(Optional($0)) }
                        }
                        .frame(width: 320)
                        PortraitPlayer()
                    }
                    Divider()
                    panel.frame(width: 360).background(Palette.surface)
                }
            }
        }
        .onAppear { model.refreshVideos() }
        .fileImporter(isPresented: $picking, allowedContentTypes: [.wav]) { result in
            if case .success(let url) = result { model.soundFile = url }
        }
    }

    private var panel: some View {
        Form {
            VStack(spacing: 8) {
                if let file = model.soundFile {
                    HStack {
                        Text(file.lastPathComponent).font(.mono).lineLimit(1)
                        Button { model.soundFile = nil } label: { Image(systemName: "xmark") }.accessibilityLabel("Bỏ tệp âm thanh")
                    }
                } else {
                    Text("Thả tệp WAV vào đây")
                }
                Button("Chọn tệp…") { picking = true }.accessibilityIdentifier("sound.pickFile")
            }
            .frame(maxWidth: .infinity, minHeight: 96)
            .background(Palette.surfaceAlt, in: RoundedRectangle(cornerRadius: 8))
            // Tự vẽ: bộ chọn phân đoạn mặc định để chữ trắng trên xanh nhạt ở chế độ tối.
            LabeledContent("Kiểu") {
                HStack(spacing: 4) {
                    modeButton("Nhạc nền", "music")
                    modeButton("Hiệu ứng", "fx")
                }
            }
            HStack {
                Slider(value: $volume, in: 0...100) { Text("Âm lượng") }
                Text("\(Int(volume))").font(.mono).frame(width: 32)
            }
            if mode == "fx" {
                Stepper("Bắt đầu tại \(Int(offset)) giây", value: $offset, in: 0...600)
            }
            if mixing {
                HStack { ProgressView().controlSize(.small); Text("Đang trộn…") }
            } else {
                Button(action: mix) { Text("Trộn âm thanh").frame(maxWidth: .infinity) }
                    .buttonStyle(PrimaryButtonStyle())
                    .keyboardShortcut(.return, modifiers: .command)
                    .disabled(model.video == nil || model.soundFile == nil)
                    .accessibilityIdentifier("sound.mix")
            }
            if let saved {
                Text("Đã lưu bản trộn mới: \(saved.lastPathComponent).").font(.captionText)
                Button("Mở ở Bàn dựng") { model.openVideo(saved) }
                Button("Hiện trong Finder") { NSWorkspace.shared.activateFileViewerSelecting([saved]) }
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
    }

    private func modeButton(_ title: String, _ value: String) -> some View {
        Button { mode = value } label: {
            Text(title)
                .padding(.horizontal, 12)
                .frame(height: 24)
                .foregroundStyle(mode == value ? Color.white : Palette.text)
                .background(mode == value ? Palette.accentFill : Palette.surfaceAlt, in: RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(mode == value ? .isSelected : [])
    }

    private func mix() {
        guard !mixing, let video = model.video, let wav = model.soundFile else { return }
        mixing = true
        error = nil
        saved = nil
        Task {
            defer { mixing = false }
            do {
                let access = wav.startAccessingSecurityScopedResource()
                defer { if access { wav.stopAccessingSecurityScopedResource() } }
                let output = try await model.mix(video: video, wav: wav, mode: mode, gain: volume / 100, at: offset)
                saved = output
                model.show(output)
            } catch {
                self.error = "Trộn không thành công. \(error.localizedDescription)"
            }
        }
    }
}
