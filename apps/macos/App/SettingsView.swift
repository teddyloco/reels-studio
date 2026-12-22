import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var model: AppModel
    @State private var values: [String: String] = [:]
    @State private var saved = false
    @State private var failed = false

    var body: some View {
        Form {
            Section("Kết nối AI (tuỳ chọn)") {
                TextField("Địa chỉ máy chủ", text: binding("OPENAI_BASE_URL"), prompt: Text("https://…"))
                    .accessibilityIdentifier("settings.baseURL")
                SecureField("Khoá API", text: binding("OPENAI_API_KEY"))
                    .accessibilityIdentifier("settings.key")
                TextField("Tên mô hình", text: binding("OPENAI_MODEL"))
                    .accessibilityIdentifier("settings.model")
                Text("Khoá của bạn lưu trong Keychain trên máy này. App không kèm khoá nào.").font(.captionText)
            }
            HStack {
                if saved { Text("Đã lưu. Engine đã khởi động lại.").font(.captionText).accessibilityIdentifier("settings.saved") }
                if failed { Text("Không lưu được vào Keychain.").font(.captionText).foregroundStyle(Palette.danger) }
                Spacer()
                Button("Lưu") {
                    let results = Keychain.names.map { Keychain.write($0, values[$0] ?? "") }
                    failed = results.contains(false)
                    saved = !failed
                    if saved { Task { await model.startEngine() } }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!model.jobs.allSatisfy { $0.status.finished })
                .accessibilityIdentifier("settings.save")
            }
        }
        .formStyle(.grouped)
        .frame(width: 480, height: 300)
        .onAppear {
            for name in Keychain.names { values[name] = Keychain.read(name) }
        }
    }

    private func binding(_ name: String) -> Binding<String> {
        Binding(get: { values[name] ?? "" }, set: { values[name] = $0; saved = false })
    }
}
