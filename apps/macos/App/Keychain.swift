import Foundation
import Security

/// Khoá người dùng tự nhập, lưu trong Keychain và chỉ đưa vào engine qua biến môi trường.
enum Keychain {
    static let names = ["OPENAI_BASE_URL", "OPENAI_API_KEY", "OPENAI_MODEL"]
    /// Test dùng ngăn riêng (REELS_KEYCHAIN=1) để không đè hay xoá khoá thật của người chạy test.
    private static let service = ProcessInfo.processInfo.environment["REELS_KEYCHAIN"] == "1"
        ? "io.github.teddyloco.reelsstudio.test" : "io.github.teddyloco.reelsstudio"

    private static func query(_ name: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: name]
    }

    static func read(_ name: String) -> String {
        var q = query(name)
        q[kSecReturnData as String] = true
        var result: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return "" }
        return String(decoding: data, as: UTF8.self)
    }

    @discardableResult
    static func write(_ name: String, _ value: String) -> Bool {
        SecItemDelete(query(name) as CFDictionary)
        guard !value.isEmpty else { return true }
        var q = query(name)
        q[kSecValueData as String] = Data(value.utf8)
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }

    static func environment() -> [String: String] {
        var env: [String: String] = [:]
        // Test không đọc Keychain của máy để tránh hộp thoại xin quyền, trừ test màn Cài đặt (REELS_KEYCHAIN=1).
        let process = ProcessInfo.processInfo.environment
        if process["REELS_REPO_DIR"] != nil && process["REELS_KEYCHAIN"] != "1" { return env }
        for name in names {
            let value = read(name)
            if !value.isEmpty { env[name] = value }
        }
        return env
    }
}
