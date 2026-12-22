// Đổi độ phân giải màn hình ảo của runner để đủ chỗ cho cửa sổ 1512x982.
import CoreGraphics

let display = CGMainDisplayID()
print("Hiện tại: \(CGDisplayPixelsWide(display))x\(CGDisplayPixelsHigh(display))")
let modes = (CGDisplayCopyAllDisplayModes(display, nil) as? [CGDisplayMode]) ?? []
print("Có: " + modes.map { "\($0.width)x\($0.height)" }.joined(separator: " "))
let fit = modes.filter { $0.width >= 1600 && $0.height >= 1050 }.min { $0.width * $0.height < $1.width * $1.height }
if let fit {
    var config: CGDisplayConfigRef?
    CGBeginDisplayConfiguration(&config)
    CGConfigureDisplayWithDisplayMode(config, display, fit, nil)
    CGCompleteDisplayConfiguration(config, .permanently)
}
print("Sau khi đổi: \(CGDisplayPixelsWide(display))x\(CGDisplayPixelsHigh(display))")
