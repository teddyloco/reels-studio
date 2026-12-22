import SwiftUI

struct CreateView: View {
    @EnvironmentObject var model: AppModel
    @State private var search = ""
    @State private var error: String?

    private var title: String { model.form.title }
    private var points: String { model.form.points }
    private var cta: String { model.form.cta }
    private var price: String { model.form.price }
    private var template: String { model.form.template }
    private var voice: String { model.form.voice }
    private var projectID: String { model.form.projectID }
    private var jobID: String? { model.form.jobID }

    private var job: JobItem? { model.jobs.first { $0.id == jobID } }
    private var busy: Bool { job.map { !$0.status.finished } ?? false }
    private var selected: Template? { model.templates.first { $0.id == template } }
    private var lines: [String] {
        points.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    }
    private var blocker: String? {
        if title.trimmingCharacters(in: .whitespaces).isEmpty { return "Nhập tiêu đề để tiếp tục." }
        if lines.count > 5 { return "Tối đa 5 ý." }
        if selected == nil { return "Chọn một mẫu để tiếp tục." }
        if model.projects.isEmpty { return "Tạo một dự án trước." }
        return nil
    }

    var body: some View {
        VStack(spacing: 0) {
            ScreenHeader(title: "Tạo video") {}
            if let error { ErrorBanner(message: error, retry: submit) }
            HStack(alignment: .top, spacing: 0) {
                form.frame(width: 420)
                Divider()
                grid
            }
        }
        .onAppear { if !model.projects.contains(where: { $0.id == projectID }) { model.form.projectID = model.current?.id ?? "" } }
        .onChange(of: job?.status) { _, status in
            if status == .failed { error = "Tạo video không thành công. \(job?.line ?? "")" }
        }
    }

    private var form: some View {
        VStack(spacing: 0) {
            Form {
                TextField("Tiêu đề", text: $model.form.title, prompt: Text("Ví dụ: Cách pha cà phê phin tại nhà"))
                    .accessibilityIdentifier("create.title")
                VStack(alignment: .leading) {
                    Text("Các ý chính")
                    TextEditor(text: $model.form.points).font(.bodyText).frame(height: 96)
                        .accessibilityLabel("Các ý chính").accessibilityIdentifier("create.points")
                    Text("Mỗi dòng một ý. Mỗi ý thành một cảnh.").font(.captionText).foregroundStyle(Palette.textSecondary)
                }
                TextField("Lời kêu gọi", text: $model.form.cta, prompt: Text("Ví dụ: Lưu lại để thử cuối tuần"))
                    .accessibilityIdentifier("create.cta")
                if selected?.has_price == true {
                    TextField("Giá", text: $model.form.price, prompt: Text("Nhập giá của bạn"))
                }
                Picker("Dự án", selection: $model.form.projectID) {
                    ForEach(model.projects) { Text($0.title).tag($0.id) }
                }
                VoicePicker(voice: $model.form.voice)
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .disabled(busy)

            VStack(spacing: 8) {
                if busy, let job {
                    JobProgress(job: job)
                    Button("Huỷ") { Task { await model.cancel(job.id) } }.accessibilityIdentifier("create.cancel")
                    Text("Bạn có thể sang màn hình khác, việc vẫn chạy trong hàng đợi.").font(.captionText)
                } else {
                    Button(action: submit) { Text("Tạo video").frame(maxWidth: .infinity) }
                        .buttonStyle(PrimaryButtonStyle())
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(blocker != nil)
                        .accessibilityIdentifier("create.submit")
                    Text(blocker ?? (job?.status == .canceled ? "Đã huỷ." : " "))
                        .font(.captionText).foregroundStyle(Palette.textSecondary)
                }
            }
            .padding(16)
        }
    }

    private var grid: some View {
        let matches = model.templates.filter { search.isEmpty || $0.name.localizedCaseInsensitiveContains(search) }
        return VStack(spacing: 0) {
            TextField("Tìm mẫu", text: $search).textFieldStyle(.roundedBorder).padding(16)
            ScrollView {
                if matches.isEmpty && !search.isEmpty {
                    Text("Không có mẫu nào khớp “\(search)”.").foregroundStyle(Palette.textSecondary)
                }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 180, maximum: 220), spacing: 16)], spacing: 16) {
                    ForEach(matches) { item in
                        Button { model.form.template = item.id } label: {
                            VStack(spacing: 8) {
                                Palette.surfaceAlt
                                    .aspectRatio(9.0 / 16.0, contentMode: .fit)
                                    .overlay { Text(item.name).font(.cardTitle).multilineTextAlignment(.center).lineLimit(4).minimumScaleFactor(0.8).padding(8) }
                                    .clipShape(RoundedRectangle(cornerRadius: 8))
                                    .overlay(RoundedRectangle(cornerRadius: 8)
                                        .strokeBorder(template == item.id ? Palette.accent : .clear, lineWidth: 2))
                                HStack(spacing: 4) {
                                    if template == item.id { Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.accent) }
                                    Text(item.name).font(.captionText).lineLimit(2)
                                }
                            }
                        }
                        .buttonStyle(.plain)
                        .disabled(busy)
                        .accessibilityLabel("Mẫu \(item.name)")
                        .accessibilityAddTraits(template == item.id ? .isSelected : [])
                        .accessibilityIdentifier("template.\(item.id)")
                    }
                }
                .padding([.horizontal, .bottom], 16)
            }
        }
    }

    private func submit() {
        guard blocker == nil, !busy, let project = model.projects.first(where: { $0.id == projectID }) ?? model.current else { return }
        error = nil
        let request = RenderRequest(template: template, title: title.trimmingCharacters(in: .whitespaces), points: lines,
                                    cta: cta, price: selected?.has_price == true ? price : "",
                                    voice: model.ttsAvailable ? voice : "")
        Task {
            do { model.form.jobID = try await model.render(request, in: project, openWhenDone: true) }
            catch { self.error = "Tạo video không thành công. \(error.localizedDescription)" }
        }
    }
}

struct VoicePicker: View {
    @EnvironmentObject var model: AppModel
    @Binding var voice: String
    @State private var error: String?

    var body: some View {
        Section("Giọng đọc") {
            Picker("Giọng", selection: $voice) {
                Text("Không đọc lời").tag("")
                ForEach(model.voices) { Text($0.id).tag($0.id) }
            }
            .disabled(!model.ttsAvailable)
            Button {
                Task {
                    do { try await model.previewVoice(voice) } catch { self.error = "Không phát được giọng thử." }
                }
            } label: { Label("Nghe thử", systemImage: "play.circle") }
                .disabled(!model.ttsAvailable || voice.isEmpty)
                .accessibilityIdentifier("create.previewVoice")
            if !model.ttsAvailable {
                Label("Máy này chưa cài bộ giọng đọc. Video vẫn tạo được nhưng không có lời đọc.", systemImage: "speaker.slash")
                    .font(.captionText).foregroundStyle(Palette.warning)
            }
            if let error { Text(error).font(.captionText).foregroundStyle(Palette.danger) }
        }
    }
}

struct JobProgress: View {
    let job: JobItem
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                ProgressView(value: job.progress).tint(Palette.highlight)
                Text("\(Int(job.progress * 100))%").font(.mono)
            }
            HStack {
                StatusBadge(status: job.status)
                Text(job.line).font(.captionText).lineLimit(1)
            }
        }
        .accessibilityIdentifier("job.progress")
    }
}
