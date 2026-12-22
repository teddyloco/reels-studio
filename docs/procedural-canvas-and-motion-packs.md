# Procedural Canvas Video, Motion Skills & 3D Hub (Reels Studio Companion · MIT)

> **Cập nhật 2026-12-15:** Đã hợp nhất trọn bộ kỹ năng dựng video lập trình (Canvas/Motion/3D) về chung một mái nhà **`reels-studio/skills/`** ("1 Xưởng Video Duy Nhất") sau khi kiểm toán sạch bản quyền & bảo mật (0 key/secret, 0 telemetry, 0 CJK, 0 đường dẫn máy cục bộ, 100% MIT).

## 1. Procedural Single-File Canvas Video (`skills/canvas-video-animate/`)
- **Kiến trúc:** Vẽ từng khung hình bằng mã thuần trên 1 `<canvas>` trong 1 tệp `index.html` duy nhất (seeded RNG tất định), kèm nhạc tổng hợp/beat-map, chụp từng khung bằng Chromium headless rồi ghép MP4 bằng FFmpeg.
- **7 phong cách dựng sẵn:** Cut Paper, Crosshatch Ink, Riso Print, Sketchbook, Manim-style Math, Pixel Art, Isometric Line Art.
- **Quy trình 3 cổng duyệt nhanh:** `Story Check (bảng nhịp)` → `Look Check (2–4 khung mẫu)` → `Storyboard + Review đo thông số` (tránh render lại tốn thời gian).
- **Lưu ý đặt tên:** Giữ tên chuẩn `canvas-video-animate` để không trùng với kỹ năng chuyển động giao diện web (`animate`).

## 2. Bộ 5 Motion Video Skills Tích Hợp Sẵn (`skills/iart-*/`)
Mỗi skill giữ `SKILL.md <= 4.096 bytes` để tải nhẹ context và lưu trọn sổ tay kỹ thuật gốc tại `PLAYBOOK.md` + `references/` + `scripts/`:
1. `skills/iart-repo-launch-video/` — Đọc `README`/manifest/code thật của kho GitHub để dựng video ra mắt 15–30 giây + GIF README (không bịa số liệu).
2. `skills/iart-talking-head-b-roll/` — Phiên âm lời nói theo từng từ (`scripts/transcribe.mjs`) và phủ lớp motion graphic b-roll có nền trong suốt (`scripts/render.mjs`, kiểm định bằng `scripts/timing.test.mjs`).
3. `skills/iart-chart-animation/` — Biến CSV/JSON thành bar-chart race, đường tăng trưởng và bộ đếm số liệu chuyển động đúng nhịp đọc.
4. `skills/iart-animated-infographic/` — Chuyển dữ liệu thống kê thành infographic chuyển động ngắn gọn cho Reels/Shorts.
5. `skills/iart-javascript-animation/` — Dựng phim ngắn 100% tính toán pixel trên HTML Canvas không cần kho asset ngoài, kèm `asset-audit.mjs` & `layout-check.mjs`.

## 3. Cầu Nối 3D WebGL Mỏng (`skills/threejs-3d-director/`)
- Điều phối 6 bộ 3D MIT/Apache-2.0 (`img2threejs`, `open-3d-skills`, `inkworks`, `claude-shorts-skills`, `3dviz-pro-max`, `threeui`) cài ngoài tại `~/.agents/packs/` (không nhồi file nặng vào kho Git `reels-studio`) và nối thẳng vào `reels motion-render index.html --webgl --fps 30`.

## 4. Editorial Explainer Studio (`skills/explainer-studio/`)
- Bộ dựng video giải thích tiếng Việt `30fps` theo mô hình **3 Giám đốc**:
  1. **Giám đốc Kịch bản:** Chấm điểm qua `reels vi-script` + `reels director brief`.
  2. **Giám đốc Hình ảnh + GPT Image (`scripts/art-director-gpt-image.mjs`):** Tự biên dịch 7-Part Studio Brief tích hợp sẵn có Continuity Lock và Safe Negative Space Zone, sinh ảnh `1536x1024` / `1024x1536` qua OpenAI Images API (`OPENAI_API_KEY` / `OPENAI_BASE_URL`, mặc định `gpt-image-1`) và fail-closed khi bị chặn quyền hoặc sai đường dẫn.
  3. **Giám đốc Giọng đọc 48kHz (`scripts/voice-bridge-reels.mjs`):** Nối `reels voice-direct` + `reels tts` (`vieneu` v3 Turbo hoặc `gemini` 48kHz) + `local-asr.py` (`faster-whisper` align đúng chính tả kịch bản) + master tuyến tính `-14.0 LUFS` (`TP <= -1.5 dBTP`).
- Kế thừa Remotion 4 starter kèm `<EditorialPlate>`, `<CinematicSubtitle>`, và `<InkSketchOverlay>` (bộ 221 glyph nét viết tay tiếng Việt bảo toàn dấu chấm nặng từ font `Mali-Medium.ttf` theo SIL OFL-1.1).

## 5. StoryDeck - Bộ Mẫu & Nhân Vật Nguyên Bản (`skills/viral-story-deck/`)
- Bổ sung 3 template thực thi độc lập #26-#28 (`engine/core/story-deck-engine.mjs`, 100% offline 0 CDN): **`desk-journal`** (Sổ Tay Tạp Chí Sáng, tab kẹp sách trên, phụ đề bút dạ quang), **`swiss-poster`** (Áp Phích Thụy Sĩ, ticker đáy, phụ đề khối đen căn trái), **`glass-deck`** (Bộ Thẻ Kính Tầng Sâu 3D, vòng cung SVG, phụ đề thanh kính nổi) cùng gói so sánh `reels template restyle --pack story-deck`.
- Kèm 4 nhân vật hoạt hình SVG gốc (`--cast cat|fox|owl|kiko|none` — Mochi, Milo, Ollie, Kiko — hoặc ảnh `--avatar`), 10 khối cảnh nguyên bản (`myth-vs-fact`, `meter-gauge`, `funnel-bars`, `timeline-arc`, `checklist-ticket`...), tự xuất `sfx-cues.json` dùng mã `UI_MICRO_SFX_TYPES` và **dự án Remotion 4 TSX đầy đủ** tại `skills/viral-story-deck/remotion-starter/` (`DeskJournalReel`, `SwissPosterReel`, `GlassDeckReel`).
- Kết hợp quy trình xưởng 3 thư mục (`01-nguon-tho` / `02-hoc-nhip` / `03-ban-dung` + `ho-so-phong-cach.md`), `reels doctor --smoke`, `reels style-profile init-workspace|analyze-ref|export-md`, `reels edit-flow assemble --auto-version --edit-table` và `reels remotion-bridge --theme desk-journal|swiss-poster|glass-deck`.

## 6. Explainer Video — 132 Mẫu Code-Cinema (`skills/explainer-video/`)
- Vendored & làm sạch từ [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) (MIT, v4.0.0): **132 mẫu** dựng video giải thích bằng `Three.js` + `Canvas` thuần (0 API AI), theo phong cách Vox, Kurzgesagt, Fern, 3Blue1Brown, Johnny Harris, LEMMiNO, TED-Ed…
- Mỗi mẫu gồm `STYLE.md` (đặc tả bố cục, màu, camera, nhịp 3.5–5 giây), `style.json` (metadata sạch, bỏ toàn bộ trường tiếng Trung) và `demo/index.html` chạy được ngay; bảng tra tại `references/style-catalog.md` và `styles/INDEX.md`.
- Tra cứu bằng Reels Studio: `reels explainer-video ls|search <kw>|show <id>|stats` (MCP `reels_explainer_video`), lọc `--station` và `--aspect 16:9|9:16`.
- Render thật không cần npm: `reels motion-render skills/explainer-video/styles/<id>/demo/index.html --out out.mp4 --width 1920 --height 1080 --fps 30 --webgl --serve-root skills/explainer-video --query "aspect=16:9&capture=1" --duration <giây>` (đổi `1080×1920` + `aspect=9:16` cho dọc); `core/runtime/stage.js` đã thêm `window.seek(t)` để renderer tất định, `vendor/three/` chứa Three.js r170 + 4 jsm.
- Đã làm sạch: 0 CJK, 0 link affiliate/UTM (OpenSpeaker, Renoise AI), bỏ các script upstream phụ thuộc `playwright-core`/`numpy`/`scipy` để giữ luật 0-dep của Reels Studio; giấy phép MIT + NOTICE giữ nguyên tại `skills/explainer-video/{LICENSE,NOTICE}`.

## 7. Ghi chú bản quyền & ranh giới công cụ ngoài
- Mã nguồn Reels Studio và bộ kỹ năng tự phát triển tuân thủ **MIT License**; các skill từ Google LLC (`nano-banana-parallax`, `gemini-omni-flash-api`, `genie-4-live-world`, `remotion`) tuân thủ **Apache-2.0**; font viết tay `Mali-Medium.ttf` kèm bảng nét dẫn xuất `stroke-glyphs-vn.json` trong `skills/explainer-studio/assets/remotion-starter/public/fonts/` tuân thủ **SIL Open Font License 1.1** (xem `OFL.txt` và `NOTICE`).
- Công cụ 3D Previs `CozyClay` (AGPL-3.0) **không được nhúng** vào mã nguồn Reels Studio; nếu cần dựng storyboard camera trước khi đưa sang AI video, chỉ chạy độc lập ngoài máy như Blender.
