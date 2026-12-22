# MIT License — Reels Studio Explainer Starter
"""Build single-stroke Vietnamese handwriting glyph skeleton JSON from a TTF font."""

import argparse
import json
import math
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

GLYPH_SCALE_H = 180
CANVAS_H = 290
CANVAS_W = 300
BASELINE_Y = 196

ASCII_CHARS = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "abcdefghijklmnopqrstuvwxyz"
    "0123456789"
    " .,!?;:'\"-+*/=()[]%<>:&@#→"
)

VI_CHARS = (
    "áàảãạăắằẳẵặâấầẩẫậ"
    "ÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬ"
    "đĐ"
    "éèẻẽẹêếềểễệ"
    "ÉÈẺẼẸÊẾỀỂỄỆ"
    "íìỉĩịÍÌỈĨỊ"
    "óòỏõọôốồổỗộơớờởỡợ"
    "ÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢ"
    "úùủũụưứừửữự"
    "ÚÙỦŨỤƯỨỪỬỮỰ"
    "ýỳỷỹỵÝỲỶỸỴ"
)


def zhang_suen_thinning(binary: np.ndarray) -> np.ndarray:
    img = binary.astype(np.uint8).copy()
    h, w = img.shape
    changed = True
    while changed:
        changed = False
        for step in (0, 1):
            to_clear = []
            for y in range(1, h - 1):
                row = img[y]
                if not np.any(row[1:-1]):
                    continue
                for x in range(1, w - 1):
                    if img[y, x] == 0:
                        continue
                    p2 = img[y - 1, x]
                    p3 = img[y - 1, x + 1]
                    p4 = img[y, x + 1]
                    p5 = img[y + 1, x + 1]
                    p6 = img[y + 1, x]
                    p7 = img[y + 1, x - 1]
                    p8 = img[y, x - 1]
                    p9 = img[y - 1, x - 1]
                    b = int(p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9)
                    if b < 2 or b > 6:
                        continue
                    seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
                    a = sum(1 for k in range(8) if seq[k] == 0 and seq[k + 1] == 1)
                    if a != 1:
                        continue
                    if step == 0:
                        if p2 * p4 * p6 != 0 or p4 * p6 * p8 != 0:
                            continue
                    else:
                        if p2 * p4 * p8 != 0 or p2 * p6 * p8 != 0:
                            continue
                    to_clear.append((y, x))
            if to_clear:
                for cy, cx in to_clear:
                    img[cy, cx] = 0
                changed = True
    return img


def connected_components(skel: np.ndarray) -> list[list[tuple[int, int]]]:
    h, w = skel.shape
    visited = np.zeros_like(skel, dtype=bool)
    comps: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if skel[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                pts = []
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if dy == 0 and dx == 0:
                                continue
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and skel[ny, nx] and not visited[ny, nx]:
                                visited[ny, nx] = True
                                q.append((ny, nx))
                comps.append(pts)
    return comps


def douglas_peucker(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    if len(pts) <= 2:
        return pts
    x1, y1 = pts[0]
    x2, y2 = pts[-1]
    dx = x2 - x1
    dy = y2 - y1
    denom = math.hypot(dx, dy)
    max_d = -1.0
    idx = 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        if denom < 1e-6:
            d = math.hypot(px - x1, py - y1)
        else:
            d = abs(dy * px - dx * py + x2 * y1 - y2 * x1) / denom
        if d > max_d:
            max_d = d
            idx = i
    if max_d > eps:
        left = douglas_peucker(pts[: idx + 1], eps)
        right = douglas_peucker(pts[idx:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def trace_component(pts: list[tuple[int, int]]) -> list[list[tuple[int, int]]]:
    pt_set = set(pts)
    adj: dict[tuple[int, int], list[tuple[int, int]]] = {p: [] for p in pt_set}
    for y, x in pt_set:
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                # Suppress redundant diagonal shortcut when an orthogonal bridge exists
                if dy != 0 and dx != 0 and ((y + dy, x) in pt_set or (y, x + dx) in pt_set):
                    continue
                nb = (y + dy, x + dx)
                if nb in pt_set:
                    adj[(y, x)].append(nb)

    used_edges: set[tuple[tuple[int, int], tuple[int, int]]] = set()
    strokes: list[list[tuple[int, int]]] = []

    def edge_key(a: tuple[int, int], b: tuple[int, int]) -> tuple[tuple[int, int], tuple[int, int]]:
        return (a, b) if a < b else (b, a)

    # Prefer endpoints first (top-left biased), then remaining junctions
    ordered = sorted(pt_set, key=lambda p: (len(adj[p]) != 1, p[0] + 0.5 * p[1]))
    for start in ordered:
        for nb in sorted(adj[start], key=lambda p: (p[0], p[1])):
            ek = edge_key(start, nb)
            if ek in used_edges:
                continue
            path = [start]
            cur = start
            nxt = nb
            while nxt is not None:
                used_edges.add(edge_key(cur, nxt))
                path.append(nxt)
                prev_dx = nxt[1] - cur[1]
                prev_dy = nxt[0] - cur[0]
                cur = nxt
                candidates = [c for c in adj[cur] if edge_key(cur, c) not in used_edges]
                if not candidates:
                    nxt = None
                else:
                    nxt = max(
                        candidates,
                        key=lambda c: (c[1] - cur[1]) * prev_dx + (c[0] - cur[0]) * prev_dy,
                    )
            if len(path) >= 2:
                strokes.append(path)
    if not strokes and pts:
        ys = [p[0] for p in pts]
        xs = [p[1] for p in pts]
        cy = int(round(sum(ys) / len(ys)))
        cx = int(round(sum(xs) / len(xs)))
        r = 3
        strokes.append([(cy, cx - r), (cy - r, cx), (cy, cx + r), (cy + r, cx), (cy, cx - r)])
    return strokes


def extract_char_strokes(ch: str, font: ImageFont.FreeTypeFont) -> tuple[float, list[list[list[float]]]]:
    adv = float(font.getlength(ch)) / GLYPH_SCALE_H
    if ch == " ":
        return max(adv, 0.28), []

    canvas = Image.new("L", (CANVAS_W, CANVAS_H), 0)
    draw = ImageDraw.Draw(canvas)
    draw.text((40, BASELINE_Y), ch, fill=255, font=font, anchor="ls")
    arr = np.asarray(canvas) > 128
    if not np.any(arr):
        return max(adv, 0.28), []

    # Connected components BEFORE thinning so tiny dots ('.', 'ị', 'ộ') never vanish in thinning
    raw_comps = connected_components(arr)
    skel = zhang_suen_thinning(arr)

    comp_items = []
    for rc in raw_comps:
        ys = [p[0] for p in rc]
        xs = [p[1] for p in rc]
        min_y, max_y = min(ys), max(ys)
        mean_x = sum(xs) / len(xs)
        is_mark = len(rc) < 600 and (min_y < BASELINE_Y - GLYPH_SCALE_H * 0.65 or max_y > BASELINE_Y + 6 or ch in ".:;!?")
        sub_pts = [p for p in rc if skel[p[0], p[1]]]
        if not sub_pts:
            # Tiny dot preserved directly from raw component centroid
            cy = int(round(sum(ys) / len(ys)))
            cx = int(round(mean_x))
            sub_pts = [(cy, cx)]
        comp_items.append((1 if is_mark else 0, mean_x, min_y, sub_pts))
    comp_items.sort(key=lambda it: (it[0], it[1], it[2]))

    norm_strokes: list[list[list[float]]] = []
    for _, _, _, comp in comp_items:
        for raw_path in trace_component(comp):
            xy = [(float(x - 40) / GLYPH_SCALE_H, float(y - BASELINE_Y) / GLYPH_SCALE_H) for y, x in raw_path]
            simp = douglas_peucker(xy, 0.012)
            if len(simp) >= 2:
                norm_strokes.append([[round(px, 4), round(py, 4)] for px, py in simp])
            elif len(simp) == 1:
                px, py = simp[0]
                norm_strokes.append([[round(px, 4), round(py, 4)], [round(px + 0.025, 4), round(py + 0.025, 4)]])

    return round(max(adv, 0.2), 4), norm_strokes


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Vietnamese stroke-glyphs JSON.")
    parser.add_argument("font_path", type=Path)
    parser.add_argument("out_json", type=Path)
    args = parser.parse_args()

    font = ImageFont.truetype(str(args.font_path), GLYPH_SCALE_H)
    chars = list(dict.fromkeys(ASCII_CHARS + VI_CHARS))
    glyphs: dict[str, dict] = {}
    for ch in chars:
        adv, strokes = extract_char_strokes(ch, font)
        glyphs[ch] = {"adv": adv, "strokes": strokes}

    payload = {
        "version": 1,
        "font": args.font_path.stem,
        "count": len(glyphs),
        "glyphs": glyphs,
    }
    args.out_json.parent.mkdir(parents=True, exist_ok=True)
    args.out_json.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[glyphs] built {len(glyphs)} Vietnamese glyphs -> {args.out_json}")


if __name__ == "__main__":
    main()
