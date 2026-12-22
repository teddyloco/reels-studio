import SwiftUI
import UniformTypeIdentifiers

struct ShellView: View {
    @EnvironmentObject var model: AppModel
    @State private var dropping = false

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                sidebar
                Divider()
                VStack(spacing: 0) {
                    if let notice = model.notice {
                        ErrorBanner(message: notice, retry: nil)
                            .onTapGesture { model.notice = nil }
                    }
                    content.frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .background(Palette.bg)
            }
            Divider()
            StatusBar()
        }
        .font(.bodyText)
        .foregroundStyle(Palette.text)
        .dropDestination(for: URL.self) { urls, _ in
            guard let url = urls.first(where: \.isFileURL) else { return false }
            model.accept(url)
            return true
        } isTargeted: { dropping = $0 }
        .overlay {
            if dropping {
                ZStack {
                    Palette.surfaceAlt.opacity(0.9)
                    RoundedRectangle(cornerRadius: 12).strokeBorder(Palette.accent, style: StrokeStyle(lineWidth: 2, dash: [8])).padding(16)
                    Text("Thả để mở").font(.cardTitle)
                }
                .allowsHitTesting(false)
            }
        }
    }

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(Screen.allCases) { screen in
                Button { model.screen = screen } label: {
                    Label(screen.title, systemImage: screen.icon)
                        .font(model.screen == screen ? .bodyStrong : .bodyText)
                        .foregroundStyle(model.screen == screen ? Color.white : Palette.text)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, 12)
                        .frame(height: 32)
                        .background(model.screen == screen ? Palette.accentFill : .clear, in: RoundedRectangle(cornerRadius: 8))
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("nav.\(screen.rawValue)")
                .accessibilityAddTraits(model.screen == screen ? .isSelected : [])
            }
            Spacer()
        }
        .padding(8)
        .frame(width: 200)
        .background(Palette.bg)
    }

    @ViewBuilder private var content: some View {
        switch model.engineState {
        case .starting:
            VStack(spacing: 12) { ProgressView(); Text("Đang khởi động engine…") }
        case .stopped(let message):
            EmptyState(icon: "exclamationmark.triangle", title: "Không khởi động được engine", message: message) {
                Button("Khởi động lại") { Task { await model.startEngine() } }.buttonStyle(PrimaryButtonStyle())
                Button("Sao chép lỗi") {
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(message, forType: .string)
                }
            }
        case .ready:
            switch model.screen {
            case .projects: ProjectsView()
            case .workbench: WorkbenchView()
            case .create: CreateView()
            case .batch: BatchView()
            case .sound: SoundView()
            }
        }
    }
}

struct ScreenHeader<Actions: View>: View {
    let title: String
    @ViewBuilder var actions: Actions
    var body: some View {
        HStack(spacing: 12) {
            Text(title).font(.display).lineLimit(1).accessibilityAddTraits(.isHeader)
            Spacer()
            actions
        }
        .padding(.horizontal, 24)
        .frame(height: 56)
    }
}

struct StatusBar: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        HStack(spacing: 12) {
            switch model.engineState {
            case .starting:
                ProgressView().controlSize(.small)
                Text("Đang khởi động engine…")
            case .ready:
                Image(systemName: "checkmark.circle").foregroundStyle(Palette.accent)
                Text("Engine sẵn sàng").accessibilityIdentifier("status.engine")
            case .stopped:
                Image(systemName: "exclamationmark.triangle").foregroundStyle(Palette.danger)
                Text("Engine đã dừng")
                Button("Khởi động lại") { Task { await model.startEngine() } }.controlSize(.small)
            }
            if let job = model.runningJobs.first {
                ProgressView(value: job.progress).tint(Palette.highlight).frame(width: 160)
                Text("\(Int(job.progress * 100))%").font(.mono)
                Text(job.name).lineLimit(1)
            }
            Spacer()
            Button { model.showJobs.toggle() } label: {
                Text(model.runningJobs.isEmpty && model.queuedJobs.isEmpty
                     ? "Không có việc nào"
                     : "\(model.runningJobs.count) đang dựng · \(model.queuedJobs.count) đang chờ")
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("status.queue")
            .popover(isPresented: $model.showJobs, arrowEdge: .top) { JobList() }
        }
        .font(.captionText)
        .padding(.horizontal, 12)
        .frame(height: 28)
        .background(Palette.bg)
    }
}

struct JobList: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("Danh sách việc").font(.cardTitle)
                if model.jobs.isEmpty {
                    Text("Chưa có việc nào trong hàng đợi.").foregroundStyle(Palette.textSecondary)
                }
                ForEach(model.jobs.reversed()) { job in
                    HStack(spacing: 8) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(job.name).lineLimit(1)
                            if job.status == .running { ProgressView(value: job.progress).tint(Palette.highlight) }
                            Text(job.line).font(.captionText).foregroundStyle(Palette.textSecondary).lineLimit(1)
                        }
                        Spacer()
                        StatusBadge(status: job.status)
                        if !job.status.finished {
                            Button("Huỷ") { Task { await model.cancel(job.id) } }.accessibilityLabel("Huỷ việc \(job.name)")
                        } else if let output = job.output, output.pathExtension == "mp4" {
                            Button("Mở") { model.openVideo(output); model.showJobs = false }
                        }
                    }
                }
            }
            .font(.bodyText)
            .padding(16)
        }
        .frame(width: 380)
        .frame(minHeight: 100, maxHeight: 420)
    }
}
