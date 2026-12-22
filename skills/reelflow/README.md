# ReelFlow — AI Workflow Studio

Tiện ích mở rộng Chrome Manifest V3 cài cục bộ (bản dựng từ đặc tả v0.1.0), cung cấp Side Panel quản lý dự án, hàng đợi prompt, quy trình dạng nút và bàn dựng Motion Studio cho 5 trang provider: Flow, ChatGPT, Grok, Gemini và Muse.

## Tính năng chính

- **Projects**: tạo mới (dự án thường hoặc Motion project), tìm kiếm, chuyển nhanh và xoá dự án.
- **Generate**: chọn provider, model, tỉ lệ khung, độ phân giải, số lượng `1–4`, nhập prompt, quản lý ảnh tham chiếu, theo dõi hàng đợi 4 trạng thái (`queued` / `running` / `done` / `error`) và nút `Stop`.
- **Workflow**: dựng chuỗi nút `prompt` → `generator` → `output`, thêm/sửa/xoá/kéo thả đổi thứ tự, chạy tuần tự với retry tối đa 1 lần, theo dõi trạng thái + thời gian từng nút và thanh tiến độ tổng.
- **Motion Studio**: quy trình 3 bước (`01 Source video` → `02 Generate motion` → `03 Export video`), cấu hình tỉ lệ/độ phân giải/Speech agent/4 tuỳ chọn hội thoại-phụ đề, tách khung thời gian (`1–8` khung) và xem timeline 4 hàng `SOURCE / AUDIO / SUB / FLOW`.
- **History**: ghi nhật ký mọi lần chạy theo dự án và provider, có nút `Clear`.

## Cài đặt trên Chrome (Load unpacked)

1. Mở trình duyệt Chrome và truy cập `chrome://extensions`.
2. Bật chế độ **Developer mode** ở góc trên bên phải.
3. Nhấn **Load unpacked** và chọn thư mục `reelflow` (thư mục chứa `manifest.json`).
4. Ghim biểu tượng **ReelFlow** lên thanh công cụ và bấm vào biểu tượng để mở Side Panel.

## Xem nhanh bản tĩnh (Preview)

Mở trực tiếp tệp `preview/index.html` bằng trình duyệt qua đường dẫn `file://` (không cần máy chủ web hay npm). Trang preview có sẵn dữ liệu mẫu cho đầy đủ 5 tab, modal tạo dự án và timeline 2 khung `0.0–6.3s` / `6.3–12.6s`.

## Kiểm thử & nghiệm thu

Yêu cầu Node.js >= 20, không cần cài bất kỳ gói npm nào:

```bash
node --test tests/
node scripts/check.mjs
```

## Kiến trúc thư mục

- `manifest.json` — khai báo Chrome MV3, quyền tối thiểu (`storage`, `tabs`, `scripting`, `sidePanel`) và đúng 5 host provider.
- `background.js` — service worker ESM điều phối hàng đợi tuần tự, retry, timeout tab và lưu trạng thái.
- `sidepanel/` — giao diện Side Panel (`index.html`, `sidepanel.css`, `sidepanel.js`, `op-page.js`) và bộ máy workflow thuần ESM (`workflow-engine.js`).
- `motion/motion-model.js` — mô hình tách khung và kiểm tra tính hợp lệ cho Motion Studio (pure ESM).
- `content/` — `provider-driver.js` (content script MV3) và `provider-driver-lib.js` (hàm thao tác DOM thuần để kiểm thử).
- `shared/` — `protocol.js` (mã thông điệp `reelflow:*`), `storage.js` (schema + adapter lưu trữ) và `i18n.js` (song ngữ Vi/En).
- `rules/` — `providers.json` (bộ selector cho 5 provider) và `models.json` (model, tỉ lệ, độ phân giải, giới hạn).
- `preview/` — bản xem tĩnh chạy trực tiếp bằng `file://`.
- `scripts/check.mjs` — cổng kiểm tra cú pháp, JSON, nhãn hiệu sạch, CJK, kích thước tệp và manifest.
- `tests/` — bộ kiểm thử tự động chạy bằng `node:test`.

## Lược đồ trạng thái (`chrome.storage.local`)

Khoá lưu trữ: `reelflow_state_v1`

```json
{
  "version": 1,
  "activeProjectId": "proj-...",
  "settings": { "lang": "vi", "autoSubmit": false, "notes": "" },
  "projects": [
    {
      "id": "proj-...",
      "name": "Untitled",
      "kind": "standard",
      "createdAt": "2026-12-21T00:00:00.000Z",
      "updatedAt": "2026-12-21T00:00:00.000Z",
      "generate": { "provider": "flow", "model": "flow-image-1", "ratio": "16:9", "resolution": "720p", "quantity": 1, "prompt": "", "refImages": [] },
      "workflow": { "nodes": [] },
      "motion": { "duration": 12.6, "frames": 2, "ratio": "9:16", "resolution": "720p", "segments": [] }
    }
  ],
  "history": [
    { "id": "hist-...", "at": "2026-12-21T00:00:00.000Z", "projectId": "proj-...", "provider": "flow", "status": "done", "message": "..." }
  ]
}
```

## Quyền riêng tư & bản dựng từ đặc tả

- Thực thi hoàn toàn cục bộ trên trình duyệt của người dùng; không có lệnh gọi mạng ngoài tới API bên thứ ba, không thu thập telemetry.
- Chỉ thao tác DOM trên tab của 5 provider được cấp phép khi người dùng chủ động nhấn chạy.
- Bản triển khai phòng sạch 100%, phát hành theo giấy phép MIT (xem `LICENSE` và `NOTICE`).
