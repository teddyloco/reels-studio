# Bài đã viết xong → ảnh và video 9:16 (`reels.article.v1`)

Đường gọi ổn định cho công cụ khác (ví dụ một xưởng nội dung). Đầu vào là bài, đầu ra là 1 ảnh PNG, 1 video MP4 1080x1920 và `ket-qua.json`.

```bash
node bin/reels-studio.mjs quick --article examples/article.json --out-dir out/bai-mau --json
```

Cần Node 20+, FFmpeg và Python Playwright (`bash scripts/cloud-setup.sh`).

## Đầu vào

`--article` nhận tệp `.json`, tệp `.md`, hoặc chuỗi JSON viết thẳng.

| Trường | Bắt buộc | Giới hạn |
|---|---|---|
| `schema` | không | `"reels.article.v1"` |
| `id` | không | 80 ký tự; trả lại nguyên trong kết quả |
| `title` | có | 90 ký tự |
| `points` | có | 2 đến 6 ý, mỗi ý 90 ký tự |
| `subtitle` | không | 120 ký tự |
| `cta` | không | 70 ký tự |
| `accent` | không | màu `#RRGGBB` |

Tệp `.md`: dòng `# Tiêu đề`, các dòng gạch đầu dòng là `points`, dòng `CTA: ...` là `cta`. Dòng viết liền ngay dưới một ý hoặc CTA được nối vào câu đó. Đoạn văn khác bị bỏ qua, nên câu nào cần lên hình phải nằm ở một trong ba chỗ đó. Gạch đầu dòng thụt lề, đoạn thụt lề sau một ý, hoặc hai dòng CTA thì báo lỗi.

Luật nội dung:

- Chữ trên hình chỉ lấy từ bài. Công cụ không thêm giá, phần trăm, thông số hay cam kết. Trường để trống thì phần đó ẩn.
- Không tự cắt chữ: quá giới hạn thì báo lỗi để bên gọi viết lại.
- Trường lạ bị từ chối.
- Video có nhạc nền tự tổng hợp, không có giọng đọc.

`--duration` từ 6 đến 30 giây, mặc định 12.

## Đầu ra trong `--out-dir`

- `anh.png`: khung cuối, hiện đủ mọi ý.
- `video.mp4`: H.264, 30 khung/giây, AAC, khoảng -14 LUFS.
- `ket-qua.json`:

```json
{
  "schema": "reels.article.result.v1",
  "id": "bai-mau",
  "ok": true,
  "image": { "file": "anh.png", "width": 1080, "height": 1920, "sha256": "…" },
  "video": { "file": "video.mp4", "width": 1080, "height": 1920, "duration_sec": 12, "sha256": "…" },
  "text": { "title": "…", "subtitle": "", "points": ["…"], "cta": "…" },
  "check": { "verdict": "ready", "lufs": -14.05, "black_frames": 0, "frozen_segments": 0 }
}
```

`ok: true` nghĩa là đã tạo đủ tệp. Trước khi đăng, bên gọi phải xem `check.verdict`: chỉ `ready` là đạt; `look` cần người xem lại; `not_ready` là hỏng.

Bên gọi luôn xem mã thoát. Lỗi thì mã khác 0 và in JSON lỗi. Đã bắt đầu dựng mà lỗi thì `ket-qua.json` cũ bị xoá; lỗi đầu vào thì thư mục giữ nguyên như trước. Mỗi bài dùng một `--out-dir` riêng: hai lượt cùng lúc trên một thư mục thì lượt sau bị từ chối.

## Dựng hàng loạt

`quick` đã được phép trong `batch`, nên một manifest là đủ:

```json
{ "jobs": [
  { "id": "bai-01", "command": "quick", "args": ["--article", "{\"title\":\"…\",\"points\":[\"…\",\"…\"]}", "--out-dir", "out/bai-01"] }
] }
```
