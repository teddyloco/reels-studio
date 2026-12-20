---
name: explainer-studio
description: "Dựng video giải thích tiếng Việt 30fps đẳng cấp Editorial Documentary bắt đầu từ Content Insight thật (ICP + VoC) rồi mới tới Script Director (reels vi-script), Creative/Art Director GPT Image qua OpenAI-compatible API, Voice Director 48kHz (VieNeu/Gemini + Whisper align + -14 LUFS) và Remotion chuyển động sống động 0 đứng hình."
license: MIT
---

# Explainer Studio (Xưởng Video Giải Thích & Cắt Giấy · MIT)

> **Quy trình độc lập 100% MIT trong Reels Studio:** Đi từ **Content Insight (ICP + VoC)** → **Script Director (`reels vi-script`)** → **Art Director GPT Image** → **Voice 48kHz** → **Remotion 30fps**. Đọc [`PLAYBOOK.md`](./PLAYBOOK.md) trước khi dàn dựng. (Font viết tay `Mali-Medium.ttf` đi kèm theo SIL OFL-1.1 — xem `public/fonts/OFL.txt`.)

## Quy trình 6 khâu Insight-First (Cấm tạo ảnh trước khi chốt Insight & Script)

0. **Giám đốc Content Insight (Xương sống ICP & Ẩn dụ đời sống):**
   - Khóa đúng **1 chân dung khán giả (ICP)** duy nhất + nỗi đau đời sống thật từ VoC.
   - Chốt ẩn dụ gắn với con người và không gian làm việc thực tế (tránh lạm dụng hình khối máy móc, bánh răng hay robot lạnh lẽo).
1. **Giám đốc Kịch bản & Tự Nhiên Hóa Giọng Nói:**
   - Viết brief khán giả, 3 Hook 3 giây (`<= 12 từ`) và 5 nhịp giữ chân (không mở đầu giáo trình, không sáo rỗng AI).
   - Bắt buộc qua `reels vi-script --text @script/narration.txt --target-sec 54 --wpm 205 --max-hook-words 12` (`ready`, `>= 80`) và rà sạch em-dash, chữ Hán, câu mở bài kiểu sách giáo khoa.
2. **Giám đốc Hình ảnh + GPT Image (`scripts/art-director-gpt-image.mjs`):**
   - Lên `art-director-plan.json` **sau khi chốt kịch bản**. Ưu tiên phong cách **Cắt Giấy Thủ Công (Papercraft 3D Collage)** hoặc **Warm Daylight Editorial** có 1 nhân vật xuyên suốt và **Safe Negative Space Zone**.
   - Dùng `OPENAI_API_KEY` (và tùy chọn `OPENAI_BASE_URL` cho mọi endpoint OpenAI-compatible), mặc định `gpt-image-1` (`1536x1024` / `1024x1536`), ép `ZERO TEXT / ZERO LOGOS`. Fail-closed khi gặp `401`/`403`/`429` hoặc đường dẫn/URL không hợp lệ; soi mắt 100% ảnh trước khi render.
3. **Voice & Audio Director 48kHz (`scripts/voice-bridge-reels.mjs`):**
   - Chạy `reels voice-direct` -> `reels tts --provider vieneu --mode v3turbo` (hoặc `reels tts --provider gemini` 48kHz, cấm `say`/`espeak`) + `local-asr.py` (`faster-whisper`) xuất `subtitles.json` + `scene-timings.json` (30fps).
4. **Motion & Papercraft Remotion 30fps (`assets/remotion-starter/`):**
   - Dùng bộ **`PaperCraftPrimitives.tsx` + `paperTokens.ts`** (`TornPaperCard` mép xé, `WashiTape`, `BrassPin`, `RubberStamp`, `PaperGrainOverlay` stop-motion `10fps` tối ưu GPU, `TornPaperSubtitle` highlight từng từ) hoặc `<EditorialPlate>`, kết hợp `<InkSketchOverlay>` 221 glyph tiếng Việt (`Mali-Medium.ttf`, SIL OFL-1.1).
5. **Master & Nghiệm thu (`scripts/qa-render.mjs` + `reels check`):**
   - Master tuyến tính `-14.0 ± 0.5 LUFS`, `TP <= -1.5 dBTP`, `reels check` đạt **`verdict: "ready"`** (`0` đứng hình, `0` khung đen) và soi mắt ít nhất 8 khung QA + 2 ảnh bìa.
