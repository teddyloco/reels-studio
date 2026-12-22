import Foundation

/// Nơi để engine và công cụ: trong app đóng gói là Contents/Resources,
/// khi phát triển/test thì lấy từ biến môi trường.
struct Runtime {
    var repo: URL
    var node: URL
    var environment: [String: String]

    static func resolve(_ env: [String: String] = ProcessInfo.processInfo.environment) -> Runtime? {
        var child = env
        var repo = env["REELS_REPO_DIR"].map { URL(fileURLWithPath: $0) }
        var node = env["REELS_NODE_BIN"].map { URL(fileURLWithPath: $0) }
        if let resources = Bundle.main.resourceURL {
            let runtime = resources.appendingPathComponent("runtime")
            let bundled = runtime.appendingPathComponent("bin/node")
            if FileManager.default.isExecutableFile(atPath: bundled.path) {
                node = bundled
                repo = resources.appendingPathComponent("engine-root")
                // Chỉ dùng công cụ trong app và của hệ điều hành.
                child["PATH"] = [runtime.appendingPathComponent("bin").path,
                                 runtime.appendingPathComponent("python/bin").path,
                                 "/usr/bin", "/bin", "/usr/sbin", "/sbin"].joined(separator: ":")
                child["REELS_CHROMIUM_BIN"] = runtime.appendingPathComponent("chromium/headless_shell").path
                child["PYTHONDONTWRITEBYTECODE"] = "1"
            }
        }
        guard let repo, let node else { return nil }
        return Runtime(repo: repo, node: node, environment: child)
    }
}

struct EngineError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

/// Một tiến trình `reels studio` và API cục bộ của nó.
final class Engine: @unchecked Sendable {
    let process = Process()
    let token = UUID().uuidString.replacingOccurrences(of: "-", with: "")
    private(set) var base = URL(string: "http://127.0.0.1")!
    // Luồng SSE giữ kết nối suốt thời gian chờ, nên tách khỏi phiên gửi lệnh:
    // hàng đợi dài không được làm lệnh huỷ phải xếp hàng.
    private let session = Engine.makeSession(connections: 8)
    private let streams = Engine.makeSession(connections: 4)

    private static func makeSession(connections: Int) -> URLSession {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 600
        config.httpMaximumConnectionsPerHost = connections
        return URLSession(configuration: config)
    }

    func start(library: URL, extraEnvironment: [String: String], onExit: @escaping @Sendable () -> Void) async throws {
        guard let runtime = Runtime.resolve() else {
            throw EngineError(message: "Không tìm thấy Node và mã engine trong app.")
        }
        var env = runtime.environment.merging(extraEnvironment) { _, new in new }
        env["REELS_STUDIO_TOKEN"] = token
        env["REELS_STUDIO_PARENT_PID"] = String(ProcessInfo.processInfo.processIdentifier)
        process.executableURL = runtime.node
        process.arguments = [runtime.repo.appendingPathComponent("bin/reels-studio.mjs").path,
                             "studio", "--project", library.path, "--port", "0"]
        process.environment = env
        process.currentDirectoryURL = library
        let out = Pipe()
        let err = Pipe()
        process.standardOutput = out
        process.standardError = err
        err.fileHandleForReading.readabilityHandler = { handle in
            if handle.availableData.isEmpty { handle.readabilityHandler = nil }
        }
        process.terminationHandler = { _ in onExit() }
        try process.run()

        let handle = out.fileHandleForReading
        let line: String = await Task.detached {
            var data = Data()
            while !data.contains(0x0a) {
                let chunk = handle.availableData
                if chunk.isEmpty { break }
                data.append(chunk)
            }
            return String(decoding: data.prefix(while: { $0 != 0x0a }), as: UTF8.self)
        }.value
        handle.readabilityHandler = { handle in
            if handle.availableData.isEmpty { handle.readabilityHandler = nil }
        }
        guard let info = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any],
              let port = info["port"] as? Int else {
            throw EngineError(message: line.isEmpty ? "Engine dừng ngay khi khởi động." : line)
        }
        base = URL(string: "http://127.0.0.1:\(port)")!
    }

    /// SIGTERM rồi chờ engine dọn tiến trình con.
    func stop() {
        guard process.isRunning else { return }
        process.terminationHandler = nil
        process.terminate()
        let deadline = Date().addingTimeInterval(3)
        while process.isRunning && Date() < deadline { usleep(30_000) }
        if process.isRunning { kill(process.processIdentifier, SIGKILL) }
    }

    private func request(_ path: String, method: String = "GET") -> URLRequest {
        var request = URLRequest(url: URL(string: path, relativeTo: base)!)
        request.httpMethod = method
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        return request
    }

    private func decode<T: Decodable>(_ data: Data, _ response: URLResponse) throws -> T {
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let body = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            let message = (body?["error"] as? [String: Any])?["message"] as? String
            throw EngineError(message: message ?? "Engine trả lỗi HTTP \(status).")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    func get<T: Decodable>(_ path: String) async throws -> T {
        let (data, response) = try await session.data(for: request(path))
        return try decode(data, response)
    }

    func send<T: Decodable>(_ path: String, method: String = "POST", json: [String: Any] = [:]) async throws -> T {
        var r = request(path, method: method)
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.httpBody = try JSONSerialization.data(withJSONObject: json)
        let (data, response) = try await session.data(for: r)
        return try decode(data, response)
    }

    func upload<T: Decodable>(_ path: String, file: URL, type: String) async throws -> T {
        var r = request(path, method: "POST")
        r.setValue(type, forHTTPHeaderField: "Content-Type")
        let (data, response) = try await session.upload(for: r, fromFile: file)
        return try decode(data, response)
    }

    /// Luồng SSE `job` của một việc.
    func events(_ path: String) -> AsyncThrowingStream<EngineJob, Error> {
        let request = self.request(path)
        let session = self.streams
        return AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    let (bytes, _) = try await session.bytes(for: request)
                    for try await line in bytes.lines where line.hasPrefix("data: ") {
                        let job = try JSONDecoder().decode(EngineJob.self, from: Data(line.dropFirst(6).utf8))
                        continuation.yield(job)
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}
