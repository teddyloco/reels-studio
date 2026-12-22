# Mở index.html trong Chromium, seek tới từng mốc và trả về chữ người xem thật sự thấy
# (opacity > 0.5, nằm trọn trong khung 1080x1920) cùng chữ vẽ lên canvas bằng fillText.
# Dùng: visible-text.py <jobs.json>  với jobs = [{"dir": ..., "times": [0..1]}]; in ra JSON.
import importlib.util, json, mimetypes, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

HOOK = """
window.__drawn = [];
const P = CanvasRenderingContext2D.prototype, fill = P.fillText, clear = P.clearRect;
P.clearRect = function (...a) { window.__drawn = []; return clear.apply(this, a); };
P.fillText = function (s, x, y, ...rest) {
  const m = this.measureText(String(s));
  if (this.globalAlpha > 0.5 && x >= 0 && x + m.width <= this.canvas.width && y > 0 && y <= this.canvas.height) window.__drawn.push(String(s));
  return fill.call(this, s, x, y, ...rest);
};
"""

READ = """
() => {
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (!n.textContent.trim() || el.closest('.sr-only,script,style')) continue;
    let opacity = 1, box = { l: 0, t: 0, r: 1080, b: 1920 }, hidden = false;
    for (let a = el; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      opacity *= Number(s.opacity);
      if (s.display === 'none' || s.visibility === 'hidden') hidden = true;
      if (s.overflow !== 'visible' && a !== document.body && a !== document.documentElement) {
        const r = a.getBoundingClientRect();
        box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom) };
      }
    }
    if (hidden || opacity <= 0.5) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const inside = [...range.getClientRects()].every((r) => r.left >= box.l - 2 && r.top >= box.t - 2 && r.right <= box.r + 2 && r.bottom <= box.b + 2);
    if (inside) out.push(n.textContent);
  }
  return { dom: out.join(' \\n '), canvas: (window.__drawn || []).join(' ') };
}
"""


def renderer_chromium():
    """Cùng trình duyệt với bộ dựng video (REELS_CHROMIUM_BIN, bản Playwright hoặc Chrome hệ thống)."""
    sys.dont_write_bytecode = True
    script = Path(__file__).resolve().parents[2] / "scripts" / "render-html-motion.py"
    spec = importlib.util.spec_from_file_location("render_html_motion", script)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.find_chromium_executable()


def main():
    jobs = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=renderer_chromium(),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        for job in jobs:
            root = Path(job["dir"]).resolve()
            page = browser.new_page(viewport={"width": 1080, "height": 1920})

            def serve(route, request):
                file = root / request.url.split("?")[0].rsplit("/", 1)[-1]
                if not file.is_file():
                    return route.fulfill(status=404, body="")
                kind = "text/javascript" if file.suffix in (".js", ".mjs") else mimetypes.guess_type(file.name)[0]
                return route.fulfill(body=file.read_bytes(), content_type=kind or "application/octet-stream")

            page.route("http://reels.test/**", serve)
            page.add_init_script(HOOK)
            page.goto("http://reels.test/index.html?static=1")
            page.wait_for_function("window.ready === true", timeout=30000)
            dur = page.evaluate("window.__duration")
            frames = []
            for at in job["times"]:
                page.evaluate("(t) => window.seek(t)", dur * at)
                frames.append(page.evaluate(READ))
            results.append(frames)
            page.close()
        browser.close()
    print(json.dumps(results, ensure_ascii=False))


main()
