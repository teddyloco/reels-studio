import SwiftUI
import AVFoundation

struct ProjectsView: View {
    @EnvironmentObject var model: AppModel
    @State private var selected: Project?
    @State private var deleting: Project?

    var body: some View {
        VStack(spacing: 0) {
            ScreenHeader(title: "Dự án") {
                Button("Dự án mới") { model.showNewProject = true }
                    .buttonStyle(PrimaryButtonStyle())
                    .accessibilityIdentifier("projects.new")
            }
            if model.projects.isEmpty {
                EmptyState(icon: "square.grid.2x2", title: "Chưa có dự án nào", message: "Tạo dự án đầu tiên để bắt đầu dựng video.") {
                    Button("Tạo dự án đầu tiên") { model.showNewProject = true }
                }
            } else {
                ScrollView {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 220, maximum: 280), spacing: 20)], spacing: 20) {
                        ForEach(model.projects) { card($0) }
                    }
                    .padding(24)
                }
            }
        }
        .sheet(isPresented: $model.showNewProject) { NewProjectSheet() }
        .confirmationDialog("Xoá dự án “\(deleting?.title ?? "")”?",
                            isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } })) {
            Button("Xoá", role: .destructive) {
                if let project = deleting { Task { await model.delete(project) } }
            }
            Button("Huỷ", role: .cancel) {}
        } message: {
            Text("Thư mục dự án và các video bên trong sẽ được chuyển vào Thùng rác.")
        }
        .onDeleteCommand { deleting = selected }
    }

    private func card(_ project: Project) -> some View {
        let videos = model.videos(in: project.url)
        return VStack(alignment: .leading, spacing: 8) {
            Cover(url: videos.first)
                .aspectRatio(4.0 / 5.0, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: 8))
            Text(project.title).font(.cardTitle).lineLimit(1)
            Text("\(videos.count) video").font(.captionText).foregroundStyle(Palette.textSecondary)
        }
        .padding(12)
        .background(Palette.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12)
            .strokeBorder(selected == project ? Palette.accent : Palette.border, lineWidth: selected == project ? 2 : 1))
        .contentShape(Rectangle())
        .onTapGesture(count: 2) { model.open(project) }
        .simultaneousGesture(TapGesture().onEnded { selected = project })
        .contextMenu {
            Button("Mở") { model.open(project) }
            Button("Hiện trong Finder") { NSWorkspace.shared.activateFileViewerSelecting([project.url]) }
            Button("Xoá…", role: .destructive) { deleting = project }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(project.title), \(videos.count) video")
        .accessibilityIdentifier("project.\(project.title)")
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { model.open(project) }
    }
}

/// Khung hình của video, cắt giữa.
struct Cover: View {
    let url: URL?
    var time: Double = 1
    @State private var image: NSImage?

    var body: some View {
        Palette.surfaceAlt
            .overlay {
                if let image {
                    Image(nsImage: image).resizable().scaledToFill()
                } else {
                    Image(systemName: "film").foregroundStyle(Palette.textSecondary)
                }
            }
            .clipped()
            .task(id: "\(url?.path ?? "")@\(time)") {
                image = nil
                guard let url else { return }
                let generator = AVAssetImageGenerator(asset: AVURLAsset(url: url))
                generator.appliesPreferredTrackTransform = true
                generator.maximumSize = CGSize(width: 560, height: 560)
                if let frame = try? await generator.image(at: CMTime(seconds: time, preferredTimescale: 600)).image {
                    image = NSImage(cgImage: frame, size: .zero)
                }
            }
    }
}

struct NewProjectSheet: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Dự án mới").font(.cardTitle)
            TextField("Tên dự án", text: $name).accessibilityIdentifier("projects.name").onSubmit(create)
            HStack {
                Spacer()
                Button("Huỷ", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
                Button("Tạo", action: create)
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)
                    .accessibilityIdentifier("projects.create")
            }
        }
        .padding(24)
        .frame(width: 420)
    }

    private func create() {
        let title = name.trimmingCharacters(in: .whitespaces)
        guard !title.isEmpty else { return }
        dismiss()
        Task { await model.createProject(title) }
    }
}
