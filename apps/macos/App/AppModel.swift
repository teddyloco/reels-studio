import SwiftUI
import AVKit

enum Screen: String, CaseIterable, Identifiable {
    case projects, workbench, create, batch, sound
    var id: String { rawValue }
    var title: String {
        switch self {
        case .projects: return "Dự án"
        case .workbench: return "Bàn dựng"
        case .create: return "Tạo video"
        case .batch: return "Hàng loạt"
        case .sound: return "Âm thanh"
        }
    }
    var icon: String {
        switch self {
        case .projects: return "square.grid.2x2"
        case .workbench: return "film"
        case .create: return "wand.and.stars"
        case .batch: return "list.bullet.rectangle"
        case .sound: return "waveform"
        }
    }
}

enum EngineState: Equatable {
    case starting, ready, stopped(String)
}

@MainActor
final class AppModel: ObservableObject {
    @Published var screen: Screen = .projects
    @Published var engineState: EngineState = .starting
    @Published var projects: [Project] = []
    @Published var current: Project?
    @Published var templates: [Template] = []
    @Published var voices: [Voice] = []
    @Published var ttsAvailable = false
    @Published var jobs: [JobItem] = []
    @Published var videos: [URL] = []
    @Published var video: URL?
    @Published var reel: Reel?
    @Published var player = AVPlayer()
    @Published var notice: String?
    @Published var showJobs = false
    @Published var showNewProject = false
    @Published var batchText = ""
    // Nội dung đang làm dở nằm ở đây để đổi màn hình không mất.
    @Published var form = CreateForm()
    @Published var batchRows: [BatchRow] = []
    @Published var batchError: String?
    @Published var draft: Reel?
    @Published var draftJobID: String?
    @Published var soundFile: URL?

    let library: URL
    private var engine: Engine?

    private struct Watch {
        let id: String
        let stream: String
        let engine: Engine
        let onDone: ((JobItem) -> Void)?
    }
    private var watchQueue: [Watch] = []
    private var watching = false

    init() {
        let env = ProcessInfo.processInfo.environment
        library = env["REELS_LIBRARY"].map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Movies/Reels Studio")
    }

    // MARK: - Engine

    func startEngine() async {
        engineState = .starting
        engine?.stop()
        let engine = Engine()
        self.engine = engine
        do {
            try FileManager.default.createDirectory(at: library, withIntermediateDirectories: true)
            try await engine.start(library: library, extraEnvironment: Keychain.environment()) { [weak self] in
                Task { @MainActor in self?.engineState = .stopped("Engine đã dừng.") }
            }
            engineState = .ready
            try await reload()
        } catch {
            engineState = .stopped(error.localizedDescription)
        }
    }

    func shutdown() { engine?.stop() }

    private func api() throws -> Engine {
        guard let engine, engineState == .ready else { throw EngineError(message: "Engine chưa sẵn sàng.") }
        return engine
    }

    func reload() async throws {
        let api = try api()
        let list: ProjectList = try await api.get("/api/projects")
        projects = list.projects.compactMap { p in
            guard p.id != list.default_project_id, let path = p.source_path else { return nil }
            let url = URL(fileURLWithPath: path)
            return Project(id: p.id, title: p.title, folder: url.lastPathComponent, url: url)
        }
        let t: TemplateList = try await api.get("/api/templates")
        templates = t.templates
        try await refreshVoices()
        if let current, !projects.contains(current) { self.current = nil }
        if current == nil { current = projects.first }
        refreshVideos()
    }

    func refreshVoices() async throws {
        let options: CreatorOptions = try await api().get("/api/creator")
        voices = options.voices
        ttsAvailable = options.tts_available
    }

    // MARK: - Dự án

    func createProject(_ title: String) async {
        do {
            let folder = "du-an-" + UUID().uuidString.prefix(8).lowercased()
            let url = library.appendingPathComponent(folder)
            try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            let made: ProjectCreated = try await api().send("/api/projects", json: ["title": title, "source_path": url.path])
            try await reload()
            current = projects.first { $0.id == made.project.id }
            refreshVideos()
        } catch { notice = error.localizedDescription }
    }

    func delete(_ project: Project) async {
        // Huỷ trước, không thì việc đang chờ sẽ tạo lại thư mục vừa xoá.
        for job in jobs where job.folder == project.folder && !job.status.finished { await cancel(job.id) }
        do {
            let _: Ignored = try await api().send("/api/projects/\(project.id)", method: "DELETE")
            // Chỉ đụng thư mục do app tạo trong thư viện; chuyển vào Thùng rác để còn lấy lại được.
            if project.url.deletingLastPathComponent().standardizedFileURL == library.standardizedFileURL {
                try FileManager.default.trashItem(at: project.url, resultingItemURL: nil)
            }
            if current == project { current = nil; video = nil; reel = nil; player.replaceCurrentItem(with: nil) }
            try await reload()
        } catch { notice = error.localizedDescription }
    }

    func project(containing url: URL) -> Project? {
        let folder = url.deletingLastPathComponent().standardizedFileURL.path
        return projects.first { $0.url.standardizedFileURL.path == folder }
    }

    func open(_ project: Project) {
        video = nil
        current = project
        refreshVideos()
        screen = .workbench
    }

    /// MP4 trong dự án, mới nhất trước.
    func videos(in folder: URL) -> [URL] {
        let keys: [URLResourceKey] = [.contentModificationDateKey]
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: keys)) ?? []
        func date(_ u: URL) -> Date { (try? u.resourceValues(forKeys: Set(keys)).contentModificationDate) ?? .distantPast }
        return files.filter { ["mp4", "mov"].contains($0.pathExtension.lowercased()) }.sorted { date($0) > date($1) }
    }

    func refreshVideos() {
        videos = current.map { videos(in: $0.url) } ?? []
        // Chỉ giữ video đang xem nếu nó thuộc đúng dự án đang mở.
        // Video mở từ ngoài dự án thì vẫn giữ; chỉ bỏ khi nó thuộc một dự án khác.
        if let video, FileManager.default.fileExists(atPath: video.path),
           project(containing: video).map({ $0 == current }) ?? true { return }
        show(videos.first)
    }

    func show(_ url: URL?) {
        video = url
        reel = url.flatMap { url in
            let sidecar = url.deletingPathExtension().appendingPathExtension("reel.json")
            return (try? Data(contentsOf: sidecar)).flatMap { try? JSONDecoder().decode(Reel.self, from: $0) }
        }
        draft = reel
        player.replaceCurrentItem(with: url.map { AVPlayerItem(url: $0) })
    }

    func openVideo(_ url: URL) {
        if let owner = project(containing: url) {
            current = owner
            videos = videos(in: owner.url)
        }
        show(url)
        screen = .workbench
    }

    func togglePlay() {
        if player.timeControlStatus == .paused {
            if let item = player.currentItem, item.currentTime() >= item.duration { player.seek(to: .zero) }
            player.play()
        } else {
            player.pause()
        }
    }

    // MARK: - Hàng đợi

    var runningJobs: [JobItem] { jobs.filter { $0.status == .running } }
    var queuedJobs: [JobItem] { jobs.filter { $0.status == .queued } }

    /// Gửi một việc; trả id ngay, tiến độ cập nhật qua SSE.
    @discardableResult
    func submit(name: String, folder: String, body: [String: Any],
                onDone: ((JobItem) -> Void)? = nil) async throws -> String {
        let engine = try api()
        let accepted: JobAccepted = try await engine.send("/api/jobs", json: body)
        let id = accepted.job_id
        jobs.append(JobItem(id: id, name: name, folder: folder))
        watchQueue.append(Watch(id: id, stream: accepted.stream_url, engine: engine, onDone: onDone))
        watchNext()
        return id
    }

    /// Engine dựng lần lượt theo thứ tự gửi, nên chỉ cần mở một luồng SSE cho việc đứng đầu:
    /// danh sách dài không tốn mỗi việc một kết nối.
    private func watchNext() {
        guard !watching, !watchQueue.isEmpty else { return }
        watching = true
        let watch = watchQueue.removeFirst()
        Task {
            do {
                for try await event in watch.engine.events(watch.stream) {
                    apply(event)
                }
            } catch {
                update(watch.id) { if !$0.status.finished { $0.status = .failed; $0.line = "Mất kết nối với engine." } }
            }
            if let item = jobs.first(where: { $0.id == watch.id }), item.status == .done { watch.onDone?(item) }
            watching = false
            watchNext()
        }
    }

    @discardableResult
    func render(_ request: RenderRequest, in project: Project, openWhenDone: Bool) async throws -> String {
        try await submit(name: request.title, folder: project.folder, body: request.json(folder: project.folder)) { [weak self] item in
            guard let self else { return }
            if openWhenDone, let output = item.output {
                self.current = project
                self.videos = self.videos(in: project.url)
                self.show(output)
                self.screen = .workbench
            } else if self.current == project {
                self.videos = self.videos(in: project.url)
            }
        }
    }

    private func update(_ id: String, _ change: (inout JobItem) -> Void) {
        guard let i = jobs.firstIndex(where: { $0.id == id }) else { return }
        change(&jobs[i])
    }

    private func apply(_ event: EngineJob) {
        update(event.id) { item in
            if item.status == .canceled { return }
            item.status = JobStatus(engine: event.status)
            item.progress = (event.progress_pct ?? 0) / 100
            item.line = event.error_user ?? event.summary ?? ""
            if item.status == .done, let file = event.output_file {
                item.output = library.appendingPathComponent(item.folder).appendingPathComponent(file)
            }
        }
    }

    func cancel(_ id: String) async {
        do {
            let _: Ignored = try await api().send("/api/tasks/\(id)/cancel")
            update(id) { $0.status = .canceled; $0.line = "Đã huỷ." }
        } catch { notice = error.localizedDescription }
    }

    func cancelRunning() async {
        for job in runningJobs.isEmpty ? queuedJobs : runningJobs { await cancel(job.id) }
    }

    // MARK: - Hàng loạt

    func readBatch() {
        // Không đọc đè danh sách đang chạy.
        if batchRows.contains(where: { row in jobs.contains { $0.id == row.jobID && !$0.status.finished } || row.jobID == "pending" }) {
            batchError = "Danh sách trước đang dựng. Đợi xong hoặc huỷ rồi đọc lại."
            return
        }
        do {
            batchRows = try BatchParser.parse(batchText, templates: templates)
            batchError = nil
        } catch {
            batchRows = []
            batchError = "Không đọc được danh sách. \(error.localizedDescription)"
        }
    }

    func submitBatch(_ list: [BatchRow]) {
        guard let project = current else { return }
        // Đánh dấu ngay để bấm hai lần không xếp trùng.
        for row in list { setBatchJob(row.id, "pending") }
        Task {
            for row in list {
                do { setBatchJob(row.id, try await render(row.request, in: project, openWhenDone: false)) }
                catch {
                    setBatchJob(row.id, nil)
                    batchError = error.localizedDescription
                }
            }
        }
    }

    private func setBatchJob(_ id: Int, _ jobID: String?) {
        if let i = batchRows.firstIndex(where: { $0.id == id }) { batchRows[i].jobID = jobID }
    }

    // MARK: - Giọng và âm thanh

    private var previewPlayer: AVPlayer?

    func previewVoice(_ voice: String) async throws {
        try await submit(name: "Nghe thử \(voice)", folder: "", body: ["action": "preview-voice", "voice": voice]) { [weak self] item in
            guard let self, let output = item.output else { return }
            self.previewPlayer = AVPlayer(url: output)
            self.previewPlayer?.play()
        }
    }

    func mix(video: URL, wav: URL, mode: String, gain: Double, at: Double) async throws -> URL {
        guard let project = current, self.project(containing: video) == project else {
            throw EngineError(message: "Chỉ trộn được video nằm trong một dự án.")
        }
        var parts = URLComponents()
        parts.path = "/api/sound/mix"
        parts.queryItems = [.init(name: "folder", value: project.folder), .init(name: "video", value: video.lastPathComponent),
                            .init(name: "mode", value: mode), .init(name: "gain", value: String(gain)),
                            .init(name: "at", value: String(mode == "fx" ? at : 0))]
        let mixed: Mixed = try await api().upload(parts.string!, file: wav, type: "audio/wav")
        videos = videos(in: project.url)
        return project.url.appendingPathComponent(mixed.file)
    }

    // MARK: - Tệp kéo thả / mở

    func accept(_ url: URL) {
        switch url.pathExtension.lowercased() {
        case "mp4", "mov":
            openVideo(url)
        case "csv", "json":
            batchText = (try? String(contentsOf: url, encoding: .utf8)) ?? ""
            screen = .batch
            readBatch()
        case "wav":
            soundFile = url
            screen = .sound
        default:
            notice = "Loại tệp này chưa được hỗ trợ."
        }
    }
}
