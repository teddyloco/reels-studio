---
name: explainer-video
description: "Dựng video giải thích & 3D/Canvas hoàn toàn bằng code (0 chi phí AI video) theo 132 mẫu phong cách kênh YouTube nổi tiếng (Vox, Kurzgesagt, Fern, 3Blue1Brown, Johnny Harris, LEMMiNO…) ngay trong Reels Studio: chọn mẫu, sửa demo HTML, render 16:9/9:16 bằng reels motion-render --webgl."
license: MIT
---

# Explainer Video (Kho 132 Mẫu Code-Cinema · MIT)

Bộ 132 mẫu dựng video giải thích bằng **Three.js + Canvas thuần** (0 API AI, 0 token), làm sạch từ upstream `doorlessai/explainer-video` (MIT — xem `NOTICE`). Mỗi mẫu gồm `STYLE.md` (đặc tả bố cục, màu, camera, nhịp) + `style.json` + `demo/index.html` chạy được ngay.

## 1. Chọn mẫu
- Tra nhanh: `reels explainer-video ls` · `search "<từ khoá>"` · `show <id>` · `stats`.
- Hoặc đọc [references/style-catalog.md](references/style-catalog.md) (132 mẫu, 8 nhóm) rồi mở `styles/<id>/STYLE.md` + `demo/index.html`.

## 2. Quy trình 5 bước
0. Đọc [references/director-playbook.md](references/director-playbook.md) và [references/retention-hooks.md](references/retention-hooks.md).
1. Chốt mẫu + tỉ lệ `16:9` (1920×1080) hoặc `9:16` (1080×1920); dựng cảnh theo `st.isPortrait` và `st.safe`.
2. Viết scene HTML: sao `styles/<id>/demo/index.html` làm mốc chất lượng; dùng `core/runtime/stage.js`, `motion.js`, `primitives.js`, `physical-world.js`, `cinema.js`, `shaders.js`; tất định (cấm `Math.random()`/`Date.now()`, dùng `createRng`/`noise2D`); mọi chữ vẽ qua `st.drawText`/`st.drawChip` để vào readcheck registry.
3. Render: `reels motion-render <html> --out out.mp4 --width 1920 --height 1080 --fps 30 --webgl --serve-root skills/explainer-video --query "aspect=16:9&capture=1" --duration <giây>` (thêm `--audio voice.wav` nếu có; `9:16` đổi `--width 1080 --height 1920`, query `aspect=9:16`).
4. QA: `reels check out.mp4` + `reels filmstrip out.mp4 --out strip.jpg --dedup`; tiêu chí vùng an toàn ở [references/dual-aspect-qa.md](references/dual-aspect-qa.md); sửa cảnh lỗi rồi render lại.
5. Âm thanh: `reels tts` / `reels voice-direct` (VieNeu/Gemini 48kHz) → `reels audio-enhance` → `reels deliver` đạt `-14 LUFS`, `TP <= -1.5 dBTP`; xem [references/audio-tts-guide.md](references/audio-tts-guide.md).

## 3. Gói đi kèm
- `styles/` — 132 mẫu (`STYLE.md`, `style.json`, `demo/index.html`) + `styles/INDEX.md`.
- `core/runtime/` — runtime `ExplainerStage` (đã thêm `window.seek` để `motion-render` chạy).
- `vendor/three/` — Three.js r170 module + 4 jsm (`RoundedBoxGeometry`, `RoomEnvironment`, `MarchingCubes`, `BufferGeometryUtils`).
- `references/` — director-playbook, retention-hooks, dual-aspect-qa, audio-tts-guide, style-catalog.

## 4. Luật cứng
- Không bịa số liệu; mọi con số trên hình phải có nguồn thật.
- Không dùng `Math.random()`/`Date.now()`; không chèn quảng cáo, affiliate hay tham số UTM.
- Demo import `/core/runtime/...` và `/vendor/three/...` nên phải phục vụ với `--serve-root skills/explainer-video`.
