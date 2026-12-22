# Đề bài: app macOS native "Reels Studio"

Build, test, chụp màn hình chạy trên GitHub runner `macos-26`, không chạy trên máy cá nhân.
Làm lần lượt L1→L5, mỗi lát 1 commit, gom 1 PR. Chưa gộp PR khi chưa duyệt.

## Mục tiêu
App macOS native "Reels Studio" tại `apps/macos/`. App là vỏ SwiftUI; toàn bộ dựng video vẫn do engine Node hiện có làm, gọi qua API cục bộ. Không viết lại engine.

## Cách nối engine (`engine/modules/workbench.mjs`)
- Khởi động: `node bin/reels-studio.mjs studio --project <thư mục dự án> --port 0`. Dòng stdout đầu tiên là JSON `{ok, host, port, url, project}`; app đọc port từ đó. Bind `127.0.0.1`. Tắt app thì gửi SIGTERM.
- API dùng: `GET /api/info`, `GET /api/state`, `GET|POST|DELETE /api/projects`, `GET /api/projects/:id/clips`, `GET /api/creator`, `POST /api/jobs` (`create-reel`, `preview-voice`…) trả `job_id` + `stream_url`, `GET /api/jobs/:id/stream` (SSE, sự kiện `job`), `POST /api/tasks/:id/cancel`, `GET /api/media/:name`, `POST /api/sound/mix`.
- Thiếu API nào thì thêm nhỏ nhất có thể vào engine, kèm test Node.

## Màn hình (≤5 mục thanh bên)
1. Dự án: lưới thẻ có ảnh bìa, tạo/xoá, mở bằng nhấp đúp.
2. Bàn dựng: giữa là khung xem video dọc 9:16 (AVPlayer), dưới là dải cảnh có ảnh thu nhỏ, phải là bảng thuộc tính của cảnh đang chọn (chữ, giọng, nhạc, phụ đề).
3. Tạo video: nhập chủ đề/kịch bản → chọn mẫu, giọng (có nút nghe thử) → Tạo. Tạo xong mở thẳng Bàn dựng.
4. Hàng loạt: nhập CSV/JSON nhiều dòng → xếp vào hàng đợi; bảng hiện trạng thái từng video, mở/hiện trong Finder khi xong.
5. Âm thanh: trộn giọng + nhạc nền (dùng `/api/sound/*`).

- Thanh trạng thái dưới cùng: hàng đợi (đang chạy/đang chờ), nhấp mở danh sách việc.
- Chuẩn Mac: menu bar đủ (File, Edit, View, Window, Help), phím tắt ⌘N ⌘O ⌘R (dựng) ⌘. (huỷ) Space (phát), kéo thả file vào cửa sổ, nhớ kích thước cửa sổ, Dark Mode theo hệ thống, VoiceOver đọc được nút chính.

## Thiết kế
Màu: nền `#f4f4ef`, thẻ `#ffffff`, chữ `#0e1116`, nhấn `#1f6f3d`, điểm sáng `#a8ff3e` (chỉ dùng cho trạng thái/nút chính); bản tối tự suy từ bảng này. Chữ: Bricolage Grotesque (tiêu đề), Be Vietnam Pro (nội dung), JetBrains Mono (số liệu), font OFL nhúng vào app. Cấm màu tím, cấm font Inter.

## Đóng gói
File `.dmg` chứa app kèm Node arm64 và ffmpeg (bản LGPL) trong `Contents/Resources`; máy người dùng không cần cài gì. Ký tạm (ad-hoc, `codesign --sign -`). Không mua bất cứ thứ gì: không Apple Developer ID, không công chứng, không chứng chỉ ký mã Windows, không dịch vụ trả phí. Bản cài phát miễn phí qua GitHub Releases. Hướng dẫn cài cho macOS 15+ và Windows nằm ở [README.md](README.md), được chép vào `.dmg` và `.zip` (không ghi cách chuột phải → Mở vì không còn dùng được).

## Khoá và secret
Bản cài (`.dmg`, `.zip`) không chứa khoá hay secret nào. Tính năng cần khoá thì người dùng tự nhập trong màn Cài đặt: Mac lưu Keychain, Windows lưu trong thư mục người dùng. CI quét `.dmg`/`.zip` trước khi phát hành, thấy chuỗi giống khoá thì báo lỗi.

## Ngoài phạm vi
Tự đăng YouTube/Facebook, lip-sync, LLM chạy máy, sửa logic dựng của engine, bản Intel, Mac App Store.

## Chia lát
- L1: khung app + chạy/tắt engine + màn Dự án + mở video bằng AVPlayer.
- L2: Tạo video + hàng đợi qua SSE + huỷ việc.
- L3: Bàn dựng (dải cảnh + bảng thuộc tính) + Âm thanh.
- L4: Hàng loạt.
- L5: đóng gói `.dmg` kèm Node + ffmpeg.
- L6: gói `.zip` cho Windows gồm Node + ffmpeg (LGPL) chạy được ngay + `Reels Studio.cmd` bật engine và mở giao diện web cục bộ `http://127.0.0.1:7717` (app SwiftUI không chạy trên Windows). Build và chạy thử trên runner `windows-latest`.

## Tiêu chí đạt
1. `xcodebuild test` trên runner `macos-26` exit 0; workflow mới `.github/workflows/macos.yml`, giữ nguyên CI cũ xanh.
2. Test giao diện (XCUITest) chạy engine thật: tạo 1 video từ mẫu sẵn → hàng đợi về `done` → AVPlayer phát được file MP4 1080x1920.
3. Huỷ một việc đang chạy → trạng thái `canceled` trong ≤3 giây, engine không bị treo.
4. Tắt app → không còn tiến trình `node` hay `ffmpeg` sót (test kiểm bằng `pgrep`).
5. Ảnh chụp màn hình 5 màn × sáng/tối × 2 cỡ cửa sổ (1280x800, 1512x982) đính kèm artifact CI.
6. `.dmg` mở trên máy sạch (không cài Node/ffmpeg từ Homebrew trong PATH) vẫn tạo được video.
7. Không có `#6366f1`/màu tím hay font `Inter` trong mã (grep trong CI).
8. Trên `windows-latest`: chạy `Reels Studio.cmd` → `/api/info` trả lời và tạo được 1 video MP4.

Video và ảnh chụp do app/CI tạo ra không được chứa số liệu bịa (giá, %, thông số, cam kết).

## Những điểm đề bài đụng engine thật (đã kiểm trong mã)
| Điểm | Thực tế | Cách xử lý |
|---|---|---|
| ffmpeg LGPL | Engine gọi `libx264` (bản LGPL không có) | Trong app, `ffmpeg` là lớp đệm đổi `libx264` sang `h264_videotoolbox` của macOS rồi gọi ffmpeg LGPL. Engine giữ nguyên. |
| Máy sạch | Mẫu sẵn render bằng Python + Playwright + Chromium | Đóng gói thêm Python, Playwright, Chromium headless vào app. |
| Giọng đọc | `create-reel`, `preview-voice` cần VieNeu (mô hình lớn) | Không đóng gói. Máy có VieNeu thì dùng được; không có thì app báo rõ, video mẫu không có giọng. |
| `create-reel` | Xuất 720x1280 | Luồng "Tạo video" dùng mẫu 1080x1920; thêm action `template-render` vào `/api/jobs`. |
| Huỷ việc | Huỷ hiện chỉ đổi trạng thái, tiến trình con vẫn chạy | Thêm việc diệt cả nhóm tiến trình con của job. |
| App bị ép tắt | Engine không tự thoát | Engine thoát khi tiến trình cha mất. |
| Số liệu mẫu | Mẫu có sẵn dữ liệu giả | Luôn dựng ở chế độ `--content-only`. |

## Ngoại lệ đã ghi nhận trong bản đầu
- Bàn dựng chưa có nhóm "Phụ đề": engine chưa có tuỳ chọn phụ đề cho video dựng từ mẫu, nên app ẩn hẳn thay vì để công tắc giả.
