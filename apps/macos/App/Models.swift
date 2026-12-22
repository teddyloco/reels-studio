import Foundation

enum JobStatus: String {
    case queued, running, done, failed, canceled
    var finished: Bool { self == .done || self == .failed || self == .canceled }
    init(engine: String) {
        switch engine {
        case "queued": self = .queued
        case "running": self = .running
        case "done": self = .done
        case "canceled": self = .canceled
        default: self = .failed
        }
    }
}

struct EngineJob: Decodable {
    var id: String
    var status: String
    var progress_pct: Double?
    var summary: String?
    var output_file: String?
    var error_user: String?
}

struct JobItem: Identifiable {
    let id: String
    var name: String
    var folder: String
    var status: JobStatus = .queued
    var progress: Double = 0
    var line = ""
    var output: URL?
}

struct EngineProject: Decodable {
    var id: String
    var title: String
    var source_path: String?
}

struct ProjectList: Decodable {
    var default_project_id: String
    var projects: [EngineProject]
}

struct Project: Identifiable, Hashable {
    let id: String
    var title: String
    var folder: String
    var url: URL
}

struct Template: Decodable, Identifiable, Hashable {
    var id: String
    var name: String
    var category: String
    var has_price: Bool
}

struct TemplateList: Decodable { var templates: [Template] }

struct Voice: Decodable, Identifiable, Hashable { var id: String }

struct CreatorOptions: Decodable {
    var voices: [Voice]
    var tts_available: Bool
}

struct SceneInfo: Codable, Identifiable, Equatable {
    var index: Int
    var kind: String
    var text: String
    var start: Double
    var end: Double
    var id: Int { index }
    var label: String { kind == "title" ? "Mở đầu" : kind == "cta" ? "Kết" : "Ý \(index)" }
}

/// Tệp `*.reel.json` engine ghi cạnh MP4.
struct Reel: Codable {
    var file: String
    var template: String
    var title: String
    var points: [String]
    var cta: String
    var price: String
    var duration: Double
    var voice: String?
    var scenes: [SceneInfo]
}

struct RenderRequest {
    var template: String
    var title: String
    var points: [String]
    var cta: String = ""
    var price: String = ""
    var voice: String = ""
    var duration: Double = 12

    func json(folder: String) -> [String: Any] {
        var body: [String: Any] = ["action": "template-render", "folder": folder, "template": template,
                                   "title": title, "points": points, "duration": duration]
        if !cta.isEmpty { body["cta"] = cta }
        if !price.isEmpty { body["price"] = price }
        if !voice.isEmpty { body["voice"] = voice }
        return body
    }
}

struct CreateForm {
    var title = ""
    var points = ""
    var cta = ""
    var price = ""
    var template = "elevated-editorial"
    var voice = ""
    var projectID = ""
    var jobID: String?
}

struct BatchRow: Identifiable {
    let id: Int
    var request: RenderRequest
    var problem: String?
    var jobID: String?
}

struct JobAccepted: Decodable { var job_id: String; var stream_url: String }
struct ProjectCreated: Decodable { var project: EngineProject }
struct Mixed: Decodable { var file: String }
struct Ignored: Decodable {}
