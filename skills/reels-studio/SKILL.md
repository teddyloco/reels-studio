---
name: reels-studio
description: Open-source MIT AI-agent video studio v4.3 (Node.js >= 20 ESM, zero deps, CLI + MCP stdio): 43 plugins, 126 CLI, 110 MCP tools, hard-gated edit-flow, 21 Craft Guides, Style Profile, 6 Builder Kits, Filmstrip/Audio-Levels/Keep-Windows/Speed-Ramp, 18-Platform Compressor, Ad Variants, Viral Lab, Omni-Assemble, 132 Explainer Video styles, Code-Cinema & VieNeu 48kHz TTS.
---

# Reels Studio v4.3 (kế thừa Reels Studio v3.3) — Xưởng Dựng Video & Code-Cinema AI-Native (MIT)

Studio Node.js >= 20 + FFmpeg (**43 plugin, 126 CLI, 110 MCP**, 0 dep ngoài, 0 watermark, 0 paywall) cho **6 AI Host (Claude Code, Codex, Antigravity, Cursor, OpenCode, VS Code) + CLI**. Mặc định xuất JSON 1 dòng (`--pretty` để đọc).

## 0. Giao Thức AI Co-Pilot & Quy Trình Khóa Cổng (BẮT BUỘC)
- **Bước 0:** Chạy `node bin/reels-studio.mjs doctor --smoke --pretty` (`reels_studio_doctor`, gồm phép thử thật FFmpeg/FFprobe & `Node >= 22.19`). Thiếu gói nào thì giải thích tiếng Việt (**thiếu gì · dung lượng · nguồn chính thức**), xin phép 1 câu rồi cài (cấm hỏi mật khẩu trong chat).
- **Kho tri thức nạp theo yêu cầu (`reels guide` / `reels_guide`):** Đọc `reels guide show workflow`, `reels guide show editing`, `reels guide show ad-creative`, `reels guide show design-pool` hoặc `reels guide ls` (21 cẩm nang) thay vì đoán quy chuẩn.
- **Edit-Flow khóa cổng (`reels edit-flow` / `reels_edit_flow`):** `filmstrip` + `audio-levels` + `style-profile get` → `start-brief` → `submit-brief` (`edit`/`ad`) → `submit-plan` → `[approve]` → `assemble` / `keep-windows` → `review-join` → **Chặng 5** (`check` `-14 LUFS`, `TP <= -1.5 dBTP`, `compress-target`, bàn giao). Hỗ trợ `checkpoint`/`restore`/`undo`/`redo`.

## 1. Mũi Nhọn v4.3 (Agent Workflow, Builder Kits, Delivery & Ads)
- **Craft Library & Style Profile:** `reels guide ls|show|search [topic]` (21 cẩm nang + `design-pool`) · `reels style-profile get|set|reset|init-workspace|analyze-ref|export-md`.
- **6 Vai Trò Builder (`builder-kit`):** `reels builder-kit ls|plan <product-managers|developers|designers|founders|vibe-coders|growth-marketers> [--out-dir DIR]`.
- **Thị Giác/Thính Giác Agent & Cắt Theo Văn Bản:** `reels filmstrip <video> --out strip.jpg --dedup` · `reels audio-levels <media>` · `reels keep-windows <video> --windows "0.5-4,7-11" --policy keep|cut [--transcript file]` · `reels review-join <video> --at 3.5 --out-dir ./j` · `reels speed-ramp <video> --segments "0-2:1,2-6:4" --keep-pitch`.
- **18 Nền Tảng, Nén Đúng Trần MB & Biến Thể Quảng Cáo:** `reels platform-limits [github|discord|gmail|whatsapp|appstore-iphone|...]` · `reels compress-target <video> --platform github --out out.mp4` (`mp4|webm|mov`, auto 2-pass) · `reels ad-variants --brand X --offer Y --out-dir ./ads --count 5` (5 cấu trúc collage khác hẳn nhau + `variants-board.html` + kiểm vùng an toàn 14%/25%).

## 2. Code-Cinema, 28 Mẫu Restyle, 3D & Quy Tắc Bất Biến
- **Code-Cinema & fframes:** `reels fframes`, `reels code-video`, `reels code-card`, `reels ffmpeg-viral` (12 filtergraphs + `xfade-chain`).
- **Explainer Video (132 mẫu):** `reels explainer-video ls|search|show` → `reels motion-render <demo.html> --webgl --serve-root skills/explainer-video --query "aspect=16:9&capture=1"`.
- **Quickstart, 28 Mẫu & TTS 0 Rè:** `reels quick`, `reels prompts` (34 mẫu), `reels template ls|render|restyle` (28 mẫu, gồm 3 mẫu StoryDeck: `desk-journal`, `swiss-poster`, `glass-deck` + 4 nhân vật `--cast`), `doc-video`, `autoclip-vn`, VieNeu/Gemini 48kHz (`TP <= -1.5 dBTP`), `reels studio --port 7717`.
- **3D, Gemini Parallax & Bảo mật:** `director3d`, `papercraft`, `nano-banana-parallax` (`/nano` 4K 2.5D Gemini), `map-route`, `footage-edit`, `tonal-auto`, `fx`, `vault`, `secret-scan . --fail-on-hit`. Cấm ghi đè nguồn/symlink (`E-reels-studio-005`), cấm `watermark: true` & secret qua argv (`E-reels-studio-003`).
