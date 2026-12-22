---
name: reelflow
description: ReelFlow - Chrome MV3 side panel (MIT, bản dựng từ đặc tả) for AI workflow and Motion Studio: projects, generate queue, workflow engine, motion timeline, provider content driver for 5 hosts, static preview, node tests.
---

# ReelFlow - AI Workflow Studio (MIT, bản dựng từ đặc tả)

Extension Chrome MV3 (ban dựng sạch từ đặc tả hành vi, đổi tên khỏi sản phẩm gốc) gồm:
- **Side panel** 5 tab: Projects (modal Create new project + checkbox Motion project), Generate (provider/model/ratio/resolution/quantity/prompt/ref images/queue), Workflow (node tuan tu prompt -> generator -> output, Run all/Stop), Motion Studio (Source video, Final video, timeline SOURCE/AUDIO/SUB/FLOW, Speech agent ChatGPT/Gemini, cac toggle), History.
- **Background service worker**: message bus `reelflow:*`, state `reelflow_state_v1` trong `chrome.storage.local`, hang doi tuan tu co retry 1 lan, tab provider orchestration.
- **Content driver** cho 5 host: flow.google.com, chatgpt.com, grok.com, gemini.google.com, muse.ai (fill prompt + click submit + detect state), selector nam trong `rules/providers.json`.
- **Core thuan ESM**: `sidepanel/workflow-engine.js` (validate, topoSort, runWorkflow co retry/abort), `motion/motion-model.js` (splitFrames, buildMotionPlan, validateMotionPlan), `shared/storage.js`, `shared/protocol.js`, `shared/i18n.js`.
- **Preview tinh**: `preview/index.html` mo bang trinh duyet de xem UI day du khong can tai extension.

## Dung ngay

1. Load extension: `chrome://extensions` -> bat Developer mode -> Load unpacked -> chon `skills/reelflow` (co `manifest.json`).
2. Mo side panel: bam icon ReelFlow tren thanh cong cu.
3. Xem UI tinh: mo `skills/reelflow/preview/index.html`.

## Kiem

- `node --test tests/` (27 test: workflow engine, motion model, manifest/brand, provider driver, storage/protocol).
- `node scripts/check.mjs` (syntax 18 JS/MJS, parse 3 JSON, brand/CJK/size 28 tep).

## An toan va phong sach

- Khong dependency npm, khong goi mang ngoai; chi thao tac DOM tren trang provider khi nguoi dung bam chay.
- Khong xin `<all_urls>`: chi 5 host provider.
- Whitelabel 7 lop: xem `AUDIT-7-LAYER.md` (0 hit brand, 0 CJK, overlap n-gram 0.93%, license MIT + NOTICE bản dựng từ đặc tả).
