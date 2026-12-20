# Playbook Sản Xuất Explainer Studio (3 Giám Đốc · GPT Image · Voice 48kHz · Remotion 30fps)

Tài liệu kỹ thuật chi tiết của `skills/explainer-studio/` trong `reels-studio`, kết hợp hệ thống viết tay tiếng Việt `<InkSketchOverlay>` (221 glyph skeleton đủ dấu thanh & chấm nặng dựa trên font `Mali-Medium.ttf` theo SIL OFL-1.1) với bộ công cụ sản xuất điện ảnh của `reels-studio` (`vi-script`, `director`, `voice-direct`, `tts`, `local-asr.py`, mastering `-14 LUFS`, `check`) và cầu nối **OpenAI-compatible Images API** (`scripts/art-director-gpt-image.mjs`).

---

## 1. Kiến Trúc 4 Tầng Giám Đốc (Insight-First)

Video giải thích nhìn sắc nét và chạm đúng người xem phụ thuộc vào trình tự bất biến: **Content Insight → Script Director → Giám đốc Hình ảnh (Visual Bible) → Voice 48kHz → Remotion Motion**. Tuyệt đối không viết prompt sinh ảnh trước khi khóa Insight và Script.

### Vai 0 · Giám Đốc Content Insight (ICP & Ẩn Dụ Đời Sống)
- **Đúng 1 chân dung ICP duy nhất:** Chốt rõ người xem là ai, nỗi đau thật lúc họ làm việc là gì, và niềm tin sai nào cần tháo gỡ.
- **Ẩn dụ con người & công việc thực tế, cấm mặc định máy móc:** Khi làm nội dung về AI Agent cho kinh doanh, khắc họa AI Agent như **đội ngũ nhân sự số chia theo từng phòng ban thật** (CSKH, Bán hàng, Kế toán, Nội dung, Điều phối) đặt trong không gian văn phòng/studio ấm áp có con người. Tránh mặc định biến chủ đề kinh doanh thành khối kim loại đen, bánh răng, mạch điện hay robot sáo rỗng.

### Vai 1 · Giám Đốc Kịch Bản (Script Director)
- **Định vị khán giả & nỗi đau:** Bám sát hồ sơ ICP từ Vai 0, dùng ngôn ngữ đời sống tiếng Việt tự nhiên, không trộn 2 ICP trong cùng 1 video.
- **Mở bài không rào đón (Hook 3s <= 12 từ):** Đánh thẳng vào nghịch lý hoặc kết quả đo được. Tuyệt đối tránh kiểu "01. Định nghĩa", "Trong kỷ nguyên số ngày nay...", hay văn phong giáo trình.
- **5 Nhịp giữ chân chuẩn 45-55s:**
  1. `Hook (0-7s)`: Cú đánh thị giác + câu đánh thẳng vào nỗi đau thật.
  2. `Phá hiểu nhầm (7-16s)`: So sánh ranh giới cũ và mới bằng không gian/tình huống cụ thể.
  3. `Cấu trúc phòng ban / giải pháp (16-28s)`: Giải phẫu từng vai trò vận hành kết hợp nét bút viết tay `<InkSketchOverlay>`.
  4. `Chạy trên việc thật (28-37s)`: Luồng phối hợp liên phòng ban có mốc giờ và bước bàn giao rõ ràng.
  5. `Kết đọng & CTA (37-48s)`: Trao quyền làm chủ và lời mời gọn nhẹ.
- **Cổng kiểm tra bắt buộc:**
  ```bash
  node bin/reels-studio.mjs vi-script --text @script/narration.txt --target-sec 54 --wpm 205 --max-hook-words 12 --pretty
  ```
  Nếu điểm `vi-script` dưới `80` hoặc còn cụm rào đón/sáo rỗng kiểu AI -> sửa kịch bản trước khi thu tiếng và trước khi lên prompt ảnh. (Có thể kết hợp thêm bộ kiểm định chống AI slop ngoài nếu môi trường của bạn đã cài đặt.)

### Vai 2 · Giám Đốc Hình Ảnh & GPT Image (Art Director)
- **Nguyên tắc chống đồ họa thô & chống ẩn dụ máy móc:** Không dùng sticker clipart rời, không khung viền vàng quanh màn hình, không khối kim loại/bánh răng lạnh lẽo cho chủ đề kinh doanh/nhân sự số. Ưu tiên ảnh biên tập ánh sáng tự nhiên ấm áp (**Warm Daylight Editorial Photography** kiểu Kinfolk/Monocle) hoặc **Cắt Giấy Thủ Công (Papercraft 3D Collage)**, có con người, bàn làm việc gỗ, kính studio và không gian phòng ban sống động.
- **Full-Bleed Editorial Storytelling:** Mỗi cảnh là 1 tấm ảnh kích thước gốc (`1536x1024` cho 16:9 hoặc `1024x1536` cho 9:16 / 4:5) sinh bằng **GPT Image** (`gpt-image-1` hoặc model tương thích) qua biến môi trường chuẩn `OPENAI_API_KEY` (và tùy chọn `OPENAI_BASE_URL`, mặc định `https://api.openai.com/v1`).
- **Continuity Lock (Khóa nhất quán 5 cảnh):**
  - Chung hệ máy quay & ống kính (ví dụ Leica SL3 50mm f/1.4 hoặc Hasselblad X2D medium format editorial photography).
  - Chung thế giới & nhân vật xuyên suốt 5 cảnh (cùng phong cách kiến trúc văn phòng, gỗ sồi/óc chó, tường vữa kem ấm, ánh sáng tự nhiên).
  - Cẩn trọng ngôn từ hướng khung hình: ghi rõ `Horizontal widescreen 16:9 landscape` và tránh từ `"vertical"` trong prompt ảnh ngang để model không lật sang ảnh dọc 9:16.
- **Safe Negative Space Zone:** Mỗi cảnh trong `art-director-plan.json` phải chỉ định trước khoảng trống tĩnh (ví dụ 45% bên trái tối mịn ở Cảnh 1 để đặt tiêu đề lớn; hoặc vùng bên phải thoáng sạch ở Cảnh 3 để đặt danh sách 4 khối + `<InkSketchOverlay>`).
- **Zero Garbled Text Rule:** Mặc định `art-director-gpt-image.mjs` khóa chặt `ZERO TEXT / ZERO LETTERS / ZERO NUMBERS / ZERO LOGOS / ZERO WATERMARKS` để 100% chữ tiếng Việt do React/Remotion vẽ vector sắc nét ở 30fps.
- **An toàn đường dẫn & mạng:** Mọi `out_file` trong `--manifest` bắt buộc nằm gọn bên trong `--out-dir` (cấm path traversal & ghi đè symlink); URL ảnh trả về phải dùng `https:` công khai (chặn IP nội bộ/loopback/metadata).
- **Cổng soi mắt 6 tiêu chí (Art Director Eye Audit):**
  1. Chất liệu và ánh sáng có chiều sâu vật lý, không bóng nhựa CGI.
  2. Không chữ rác, không ký tự méo, không watermark/logo lạ.
  3. Vùng negative space đúng hướng, đủ tương phản cho typography.
  4. Phong cách ánh sáng & màu sắc đồng bộ giữa cả 5 tấm.
  5. Không chứa màu tím AI slop (`#6366F1`, `#8B5CF6`).
  6. Bố cục phục vụ thông điệp cảnh đó, không chi tiết thừa gây nhiễu.

### Vai 3 · Giám Đốc Giọng Đọc & Âm Thanh 48kHz (`voice-bridge-reels.mjs`)
- **Chính sách giọng nói bất biến:** Chỉ dùng **VieNeu-TTS v3 Turbo 48kHz** (`reels tts --provider vieneu`) hoặc **Gemini 48kHz TTS** (`reels tts --provider gemini` với `GEMINI_API_KEY`). Cấm dùng macOS `say` hay `espeak` trong sản phẩm bàn giao.
- **Lệnh hợp nhất 4 chặng:**
  ```bash
  node skills/explainer-studio/scripts/voice-bridge-reels.mjs \
    --text @script/narration.txt \
    --out public/audio/narration_raw.wav \
    --subtitles-out public/audio/subtitles.json \
    --timings-out script/scene-timings.json \
    --master-out public/audio/voice-master-preview.wav \
    --emotion storyteller \
    --voice "Thanh Bình" \
    --fps 30 --pretty
  ```
  (Nếu cần nhạc nền hoặc SFX: tự tạo bằng bộ tổng hợp DSP tích hợp của `reels-studio` hoặc truyền `--bgm <file-nhac-ban-quyen-cua-ban.mp3>`.)
- **Cách căn phụ đề & phân cảnh chính xác:**
  - `local-asr.py` (`faster-whisper`) đo đúng giây bắt đầu/kết thúc từng từ nói thật từ file WAV 48kHz.
  - Thuật toán monotonic alignment ánh xạ ngược mốc giây đó vào câu chữ sạch dấu của `script/narration.txt` (không dùng text sai dấu từ ASR).
  - Tự động chia khối theo từng đoạn kịch bản thành `scene-timings.json` (tính theo `30fps`, không khe hở) và chia từng câu ngắn <= 10 từ thành `subtitles.json`.
- **Chuẩn phát thanh cuối cùng:** Pass 1 đo `ebur128`, Pass 2 áp `pure_linear_gain` + limiter `192kHz alimiter` giữ chuẩn `-14.0 ± 0.5 LUFS`, trần `TP <= -1.5 dBTP`, kiểm `48000 Hz stereo`.

---

## 2. Hướng Dẫn Kỹ Thuật Remotion 30fps (Cắt Giấy Papercraft & Editorial)

- **Thành phần chuẩn trong `assets/remotion-starter/src/`:**
  - `components/PaperCraftPrimitives.tsx` + `design/paperTokens.ts` (**Mặc định khuyên dùng — phong cách Cắt Giấy Thủ Công Stop-Motion**):
    - `PaperBackdropPlate`: Trình chiếu ảnh diorama cắt giấy kèm đẩy máy tuyến tính liên tục (`0` đứng hình) và lớp scrim giấy kem/espresso.
    - `TornPaperCard`: Thẻ giấy xé mép (`clip-path` deckle edge) với hiệu ứng đặt tay xuống bàn (`spring`), `WashiTape` băng dính giấy, `BrassPin` đinh ghim đồng và rung vi mô stop-motion `10fps`.
    - `RubberStamp`: Con dấu mực nghiêng đóng xuống giấy với độ nảy lò xo.
    - `PaperGrainOverlay`: Lớp hạt giấy stop-motion `10fps` tối ưu GPU (dùng radial fiber pattern thay cho `<feTurbulence>` CPU để giữ tốc độ render nhanh).
    - `TornPaperSubtitle`: Thanh phụ đề giấy xé dán băng dính hai đầu, highlight từng từ theo mốc Whisper.
  - `EditorialPlate` & `CinematicSubtitle`: Phương án ảnh biên tập điện ảnh sáng ấm khi không dùng cắt giấy.
  - `InkSketchOverlay`: Động cơ vẽ nét bút chì/mực theo từng stroke với bộ 221 glyph tiếng Việt (`stroke-glyphs-vn.json`, dẫn xuất từ `Mali-Medium.ttf` theo SIL OFL-1.1 — xem `public/fonts/OFL.txt`), bảo toàn toàn bộ dấu chấm nặng (`ộ`, `ậ`, `ụ`, `ị`). Nếu chỉnh font viết tay khác, chạy lại:
    ```bash
    python3 scripts/build-stroke-glyphs.py fonts/TenFont.ttf public/fonts/stroke-glyphs-vn.json
    ```
  - `BrandWatermark`: Nhãn góc phải tinh gọn, mặc định `Reels Studio`, hỗ trợ truyền SVG ấn ký thương hiệu tùy biến qua prop `mark`.
- **Kỷ luật Typography tiếng Việt:** Mọi display heading có dấu mũ + dấu thanh chồng tầng bắt buộc dùng `lineHeight >= 1.24` và `paddingBottom >= 10` để dấu không bị cắt.

---

## 3. Nghiệm Thu Bắt Buộc Trước Khi Bàn Giao

1. `npm run typecheck` trong thư mục dự án Remotion -> `0` lỗi TypeScript.
2. Render MP4 ở `30fps`, `crf 18`, ghép master âm thanh tuyến tính `-14 LUFS` / `TP <= -1.5 dBTP`.
3. Chạy 2 cổng tự động:
   - `node skills/explainer-studio/scripts/qa-render.mjs output/final.mp4 --fps 30`
   - `node bin/reels-studio.mjs check output/final.mp4 --size 1920x1080 --fps 30 --lufs -14 --pretty`
4. Trích xuất ít nhất 8 khung hình bằng FFmpeg (`f00..f07.png`) và mở kiểm tra trực tiếp từng tấm bằng mắt: kiểm dấu tiếng Việt, độ tương phản chữ trên ảnh nền, tọa độ mũi tên viết tay `<InkSketchOverlay>`, và không trùng chồng vùng an toàn.
