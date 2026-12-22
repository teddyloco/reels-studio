import SwiftUI
import UniformTypeIdentifiers

enum BatchParser {
    /// JSON: mảng {title, points[], cta, template}. CSV: tiêu đề, các ý (ngăn bằng |), lời kêu gọi, mẫu.
    static func parse(_ text: String, templates: [Template]) throws -> [BatchRow] {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        var records: [(String, [String], String, String)] = []
        if trimmed.hasPrefix("[") || trimmed.hasPrefix("{") {
            let json = try JSONSerialization.jsonObject(with: Data(trimmed.utf8))
            guard let list = (json as? [[String: Any]]) ?? ((json as? [String: Any])?["rows"] as? [[String: Any]]) else {
                throw EngineError(message: "JSON cần là một mảng các video.")
            }
            records = list.map { ($0["title"] as? String ?? "", $0["points"] as? [String] ?? [],
                                  $0["cta"] as? String ?? "", $0["template"] as? String ?? "") }
        } else {
            var rows = csv(trimmed)
            if let head = rows.first?.first?.lowercased(), ["tiêu đề", "title"].contains(head) { rows.removeFirst() }
            records = rows.map { f in
                (f[safe: 0] ?? "", (f[safe: 1] ?? "").split(separator: "|").map(String.init), f[safe: 2] ?? "", f[safe: 3] ?? "")
            }
        }
        return records.enumerated().map { i, record in
            let (title, points, cta, template) = record
            let id = template.trimmingCharacters(in: .whitespaces).isEmpty ? "elevated-editorial" : template.trimmingCharacters(in: .whitespaces)
            var row = BatchRow(id: i + 1, request: RenderRequest(template: id, title: title.trimmingCharacters(in: .whitespaces),
                                                                  points: points, cta: cta))
            if row.request.title.isEmpty { row.problem = "Thiếu tiêu đề" }
            else if !templates.contains(where: { $0.id == id }) { row.problem = "Không có mẫu này" }
            else if points.count > 5 { row.problem = "Quá 5 ý" }
            return row
        }
    }

    static func csv(_ text: String) -> [[String]] {
        var rows: [[String]] = [], row: [String] = [], field = "", quoted = false
        var chars = text.replacingOccurrences(of: "\r\n", with: "\n").makeIterator()
        var pending = chars.next()
        while let c = pending {
            pending = chars.next()
            if quoted {
                if c != "\"" { field.append(c) }
                else if pending == "\"" { field.append("\""); pending = chars.next() }
                else { quoted = false }
            } else if c == "\"" { quoted = true }
            else if c == "," { row.append(field); field = "" }
            else if c == "\n" { row.append(field); rows.append(row); row = []; field = "" }
            else { field.append(c) }
        }
        row.append(field)
        rows.append(row)
        return rows.filter { $0.contains { !$0.trimmingCharacters(in: .whitespaces).isEmpty } }
    }
}

struct BatchView: View {
    @EnvironmentObject var model: AppModel
    @State private var picking = false
    @State private var selection = Set<Int>()

    private var rows: [BatchRow] { model.batchRows }
    private func job(_ row: BatchRow) -> JobItem? { model.jobs.first { $0.id == row.jobID } }
    private var ready: [BatchRow] { rows.filter { $0.problem == nil && $0.jobID == nil } }
    private func templateName(_ id: String) -> String { model.templates.first { $0.id == id }?.name ?? id }

    var body: some View {
        VStack(spacing: 0) {
            ScreenHeader(title: "Hàng loạt") {
                Button("Nhập tệp…") { picking = true }.accessibilityIdentifier("batch.import")
                Button("Xoá danh sách") { model.batchRows = []; model.batchText = ""; model.batchError = nil }.disabled(rows.isEmpty && model.batchText.isEmpty)
                Button("Xếp vào hàng đợi") { model.submitBatch(ready) }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(ready.isEmpty || model.current == nil)
                    .accessibilityIdentifier("batch.enqueue")
            }
            if let error = model.batchError { ErrorBanner(message: error, retry: nil) }
            VStack(alignment: .leading, spacing: 8) {
                Text("Dán danh sách vào đây hoặc thả tệp CSV/JSON")
                TextEditor(text: $model.batchText)
                    .font(.mono)
                    .frame(height: 130)
                    .accessibilityLabel("Danh sách CSV hoặc JSON")
                    .accessibilityIdentifier("batch.text")
                HStack {
                    Text("Cột: tiêu đề, các ý (ngăn bằng dấu |), lời kêu gọi, mẫu.").font(.captionText)
                    Spacer()
                    if model.current == nil { Text("Tạo một dự án trước.").font(.captionText).foregroundStyle(Palette.warning) }
                    Button("Đọc danh sách") { model.readBatch() }.accessibilityIdentifier("batch.read")
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 12)
            if rows.isEmpty {
                EmptyState(icon: "list.bullet.rectangle", title: "Chưa có danh sách",
                           message: "Dán CSV/JSON ở trên hoặc thả tệp vào cửa sổ. Mỗi dòng là một video.") {}
            } else {
                summary
                table
            }
        }
        .fileImporter(isPresented: $picking, allowedContentTypes: [.commaSeparatedText, .json]) { result in
            if case .success(let url) = result {
                let access = url.startAccessingSecurityScopedResource()
                defer { if access { url.stopAccessingSecurityScopedResource() } }
                model.accept(url)
            }
        }
    }

    private var summary: some View {
        let done = rows.filter { job($0)?.status == .done }.count
        let failed = rows.filter { job($0)?.status == .failed }.count
        let bad = rows.filter { $0.problem != nil }.count
        return Text("\(rows.count) dòng · \(done) xong · \(failed) lỗi" + (bad > 0 ? " · \(bad) dòng chưa hợp lệ và sẽ bị bỏ qua" : ""))
            .font(.captionText)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 24)
            .accessibilityIdentifier("batch.summary")
    }

    private var table: some View {
        Table(rows, selection: $selection) {
            TableColumn("#") { Text("\($0.id)").font(.mono) }.width(40)
            TableColumn("Tiêu đề") { Text($0.request.title).lineLimit(1) }
            TableColumn("Mẫu") { Text(templateName($0.request.template)).lineLimit(1) }.width(180)
            TableColumn("Trạng thái") { row in
                if let problem = row.problem { Text(problem).foregroundStyle(Palette.danger) }
                else if let job = job(row) { StatusBadge(status: job.status).help(job.line) }
                else { Text("Chưa xếp").font(.captionText).foregroundStyle(Palette.textSecondary).padding(.horizontal, 8).frame(height: 20).background(Palette.surfaceAlt, in: Capsule()) }
            }.width(130)
            TableColumn("Tiến độ") { row in
                if let job = job(row), job.status == .running {
                    HStack { ProgressView(value: job.progress).tint(Palette.highlight); Text("\(Int(job.progress * 100))%").font(.mono) }
                }
            }.width(160)
            TableColumn("") { row in
                if let job = job(row) {
                    HStack {
                        if !job.status.finished {
                            Button("Huỷ") { Task { await model.cancel(job.id) } }
                        } else if let output = job.output {
                            Button("Mở") { model.openVideo(output) }
                            Button { NSWorkspace.shared.activateFileViewerSelecting([output]) } label: { Image(systemName: "folder") }
                                .accessibilityLabel("Hiện trong Finder")
                        } else {
                            Button("Thử lại") { model.submitBatch([row]) }
                        }
                    }
                }
            }.width(120)
        }
        .tableStyle(.inset(alternatesRowBackgrounds: false))
        .scrollContentBackground(.hidden)
        .background(Palette.surface)
        .padding(.horizontal, 24)
        .padding(.bottom, 12)
    }

}
