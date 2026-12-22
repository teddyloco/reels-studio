# Reels Studio — hướng dẫn cho Claude Code (máy cá nhân và cloud / Projects)

Xưởng dựng video 9:16 mã nguồn mở: Node.js ESM (0 dependency npm) + FFmpeg + Python/Playwright. Đây là repo **công khai**: không commit secret, đường dẫn máy cá nhân, dữ liệu khách, video nguồn.

## Môi trường
- Claude cloud: Setup script của environment là `curl -fsSL https://raw.githubusercontent.com/teddyloco/reels-studio/main/scripts/cloud-setup.sh | bash`.
- Thiếu `ffmpeg` hoặc `playwright` trong phiên: chạy `bash scripts/cloud-setup.sh`, rồi `node bin/reels-studio.mjs doctor --json`.
- Claude cloud dùng Chrome có sẵn: đặt `REELS_CHROMIUM_BIN=/usr/bin/google-chrome`.

## Bản đồ mã
- `engine/core/` nhân, `engine/modules/` mỗi file một plugin (lệnh CLI + công cụ MCP), `engine/web/studio.html` giao diện.
- `skills/` skill kèm theo, `scripts/` cầu nối Python, `tests/` bộ kiểm Node.
- Thêm mô-đun: khai báo trong `BUILTIN_MODULE_FILES` của `engine/core/kernel.mjs`.

## Kiểm thử
- Chạy đúng file test chạm tới thay đổi: `node --test tests/<file>.test.mjs`.
- Cả bộ (khoảng 7 phút, tuần tự): để GitHub Actions chạy trên PR, đã chia 4 máy song song.
- Test mới thêm vào `tests/` phải có trong script `test` của `package.json`.

## Dựng hàng loạt
Một manifest JSON, mỗi job là một lệnh `reels` (lệnh được phép: `BATCH_ALLOWED_COMMANDS` trong `engine/modules/batch.mjs`):

```json
{ "jobs": [
  { "id": "cafe-01", "command": "quick", "args": ["Cà phê sáng ở quán mới", "--goal", "fnb", "--duration", "12", "--out-dir", "out/cafe-01", "--render"] }
] }
```

```bash
node bin/reels-studio.mjs batch --manifest batch.json --dry-run
node bin/reels-studio.mjs batch --manifest batch.json --concurrency 4              # một máy
node bin/reels-studio.mjs batch --manifest batch.json --concurrency 4 --shard 1/3  # máy 1 trong 3 máy
```

`batch` luôn thoát mã 0 khi chạy hết manifest; việc hỏng nằm ở trường `ok` và `failed_count` của JSON.

Phiên Claude cloud (4 vCPU) chỉ dựng thử 1–3 video. Lô lớn chạy ở kho render riêng tư. Không gắn runner tự quản vào repo này: PR từ fork có thể chạy mã trên máy đó.
