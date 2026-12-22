import SwiftUI
import AppKit

/// Bảng màu của DESIGN.md, tự đổi theo sáng/tối.
enum Palette {
    private static func ns(_ light: UInt32, _ dark: UInt32) -> NSColor {
        NSColor(name: nil) { appearance in
            let v = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light
            return NSColor(srgbRed: CGFloat((v >> 16) & 0xff) / 255, green: CGFloat((v >> 8) & 0xff) / 255,
                           blue: CGFloat(v & 0xff) / 255, alpha: 1)
        }
    }
    static let bg = Color(nsColor: ns(0xf4f4ef, 0x0e1116))
    static let surface = Color(nsColor: ns(0xffffff, 0x181c23))
    static let surfaceAlt = Color(nsColor: ns(0xe9e9e2, 0x222730))
    static let border = Color(nsColor: ns(0xd9d9d0, 0x2e343e))
    static let text = Color(nsColor: ns(0x0e1116, 0xf4f4ef))
    static let textSecondary = Color(nsColor: ns(0x4a5058, 0xa9afb8))
    static let accent = Color(nsColor: ns(0x1f6f3d, 0x6fcf8e))
    static let accentFill = Color(nsColor: ns(0x1f6f3d, 0x1f6f3d))
    static let highlight = Color(nsColor: ns(0xa8ff3e, 0xa8ff3e))
    static let ink = Color(nsColor: ns(0x0e1116, 0x0e1116))
    static let danger = Color(nsColor: ns(0xb3261e, 0xff8a80))
    static let warning = Color(nsColor: ns(0x8a5a00, 0xf2c14e))
}

extension Font {
    static let display = Font.custom("Bricolage Grotesque", size: 28, relativeTo: .largeTitle).weight(.bold)
    static let cardTitle = Font.custom("Bricolage Grotesque", size: 18, relativeTo: .title2).weight(.semibold)
    static let bodyText = Font.custom("Be Vietnam Pro", size: 13, relativeTo: .body)
    static let bodyStrong = Font.custom("BeVietnamPro-SemiBold", size: 13, relativeTo: .body)
    static let captionText = Font.custom("Be Vietnam Pro", size: 11, relativeTo: .caption)
    static let mono = Font.custom("JetBrains Mono", size: 12, relativeTo: .body).weight(.medium)
}

struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.bodyStrong)
            .padding(.horizontal, 16)
            .frame(height: 32)
            .foregroundStyle(enabled ? Palette.ink : Palette.textSecondary)
            .background(enabled ? Palette.highlight : Palette.surfaceAlt, in: RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(Palette.ink.opacity(enabled ? 0.2 : 0)))
            .opacity(configuration.isPressed ? 0.85 : 1)
    }
}

struct StatusBadge: View {
    let status: JobStatus
    var body: some View {
        let (label, icon, fill, ink): (String, String, Color, Color) = {
            switch status {
            case .queued: return ("Đang chờ", "clock", Palette.surfaceAlt, Palette.textSecondary)
            case .running: return ("Đang dựng", "arrow.triangle.2.circlepath", Palette.highlight, Palette.ink)
            case .done: return ("Xong", "checkmark", Palette.accentFill, .white)
            case .failed: return ("Lỗi", "exclamationmark.triangle", Palette.surface, Palette.danger)
            case .canceled: return ("Đã huỷ", "xmark", Palette.surfaceAlt, Palette.textSecondary)
            }
        }()
        Label(label, systemImage: icon)
            .font(.captionText)
            .foregroundStyle(ink)
            .padding(.horizontal, 8)
            .frame(height: 20)
            .background(fill, in: Capsule())
            .overlay(Capsule().strokeBorder(status == .failed ? Palette.danger : .clear))
    }
}

struct ErrorBanner: View {
    let message: String
    var retry: (() -> Void)?
    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "exclamationmark.triangle").foregroundStyle(Palette.danger)
            Text(message).font(.bodyText).lineLimit(3)
            Spacer()
            if let retry { Button("Thử lại", action: retry) }
        }
        .padding(12)
        .background(Palette.surface)
        .overlay(alignment: .leading) { Palette.danger.frame(width: 3) }
    }
}

struct EmptyState<Actions: View>: View {
    let icon: String
    let title: String
    let message: String
    @ViewBuilder var actions: Actions
    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: icon).font(.system(size: 40)).foregroundStyle(Palette.textSecondary)
            Text(title).font(.cardTitle)
            Text(message).font(.bodyText).foregroundStyle(Palette.textSecondary).multilineTextAlignment(.center)
            actions
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
