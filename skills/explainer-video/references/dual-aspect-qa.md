# Dual-Aspect Layout & Readcheck Acceptance Gate

Every video built with `explainer-video` must pass the automated QA gate before final delivery.

## 1. Safe-Area Coordinates
`ExplainerStage` exposes `st.W`, `st.H`, `st.isPortrait`, and `st.safe`:

| Aspect | Resolution | `st.safe.left .. right` | `st.safe.top .. bottom` | Primary Layout Pattern |
| --- | :---: | :---: | :---: | --- |
| **`16:9`** | `1920 × 1080` | `96 .. 1824` (`w: 1728`) | `72 .. 988` (`h: 916`) | 2-column spread, panoramic chart/map, bottom caption & chapter rail |
| **`9:16`** | `1080 × 1920` | `72 .. 1008` (`w: 936`) | `140 .. 1700` (`h: 1560`) | Vertical stack (header → focal visual card → metric chips → caption above bottom 220px Shorts UI zone) |

## 2. Readcheck Acceptance Criteria
The upstream `core/render/readcheck.mjs` script is **not** bundled (it needs the `playwright-core` npm package), but its four criteria stay the reference:

1. **Zero JS Runtime Errors**: no uncaught exception and no missing ES module import.
2. **Frame Boundary Clearance**: every non-decorative text box (`alpha >= 0.45`) projected through the active camera matrix must stay at least `14px` inside the canvas edges.
3. **Zero Text Collisions**: pairwise intersection over minimum box area must not exceed `32%` (excluding intentional angled `stamp` overlays).
4. **Non-Blank & Non-Static Motion**: grayscale standard deviation (`minPixelStd >= 4.5`) and frame-to-frame motion difference (`maxMotionDiff >= 1.2`).

`ExplainerStage` still registers every label drawn via `st.drawText` / `st.drawParagraph` / `st.drawChip` in `window.__EXPLAINER_READCHECK__(t)`.

## 3. Reels Studio Verification Loop
1. Render both aspects:
   `reels motion-render styles/<id>/demo/index.html --out out-16x9.mp4 --width 1920 --height 1080 --fps 30 --webgl --serve-root skills/explainer-video --query "aspect=16:9&capture=1" --duration <seconds>`
   (repeat with `--width 1080 --height 1920 --query "aspect=9:16&capture=1"`).
2. Run `reels check out-16x9.mp4` (black/freeze/silence/LUFS/dimensions → `ready | look | not_ready`).
3. Inspect frames with `reels filmstrip out-16x9.mp4 --out strip.jpg --dedup` and fix any clipped label or collision before delivery.
