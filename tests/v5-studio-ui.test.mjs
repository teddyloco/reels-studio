import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createStudioServer } from '../engine/modules/workbench.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'engine/web/studio.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'engine/web/studio.css'), 'utf8');

test('studio UI: mọi nút điều hướng trỏ tới một màn có thật', () => {
  const screens = new Set([...html.matchAll(/id="screen-([a-z]+)"/g)].map((m) => m[1]));
  const targets = [...html.matchAll(/data-(?:nav|jump)="([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(targets.length > 20);
  for (const target of targets) assert.ok(target === 'create' || screens.has(target), `Không có màn "${target}"`);
});

test('studio UI: giữ thương hiệu, không màu tím, không phông Inter, không gọi phông từ mạng', () => {
  for (const source of [html, css]) {
    assert.doesNotMatch(source, /#4f46e5|#6d6af8|#7c3aed|#a78bfa|rgba?\(\s*(79,\s*70,\s*229|129,\s*140,\s*248|99,\s*102,\s*241|109,\s*106,\s*248|124,\s*58,\s*237)/i);
    assert.doesNotMatch(source, /["']Inter["']/);
    assert.doesNotMatch(source, /fonts\.(googleapis|gstatic)\.com/);
  }
});

test('studio UI: máy chủ phục vụ CSS và phông, cần token và chặn tên tệp lạ', async () => {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-ui-'));
  const studio = await createStudioServer({ projectDir, port: 0 });
  const base = `http://${studio.host}:${studio.port}`;
  const headers = { Authorization: `Bearer ${studio.token}` };
  try {
    const sheet = await fetch(`${base}/assets/studio.css`, { headers });
    assert.equal(sheet.status, 200);
    assert.match(sheet.headers.get('content-type'), /text\/css/);
    const fonts = [...new Set([...html.matchAll(/\/assets\/fonts\/[a-z0-9-]+\.woff2/g)].map((m) => m[0]))];
    assert.ok(fonts.length >= 6);
    for (const font of fonts) {
      const res = await fetch(base + font, { headers });
      assert.equal(res.status, 200, font);
      assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0, 4).toString(), 'wOF2');
    }
    for (const bad of ['OFL-jetbrainsmono.txt', '..%2Fstudio.html', 'khong-co.woff2']) {
      assert.equal((await fetch(`${base}/assets/fonts/${bad}`, { headers })).status, 404, bad);
    }
    assert.equal((await fetch(`${base}/assets/studio.css`)).status, 401);
  } finally {
    await studio.close();
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('studio UI: tải cấu hình creator hỏng thì nút tải lại nằm ngoài fieldset bị khóa và "Thử lại" nạp lại được', () => {
  const setup = html.slice(html.indexOf('async function setupCreator()'), html.indexOf("const sound = key =>"));
  const failure = setup.slice(setup.indexOf('if (!config) {'), setup.indexOf('for (const [index, item]'));
  // Nút phải gắn cạnh #cr-status, và #cr-status nằm sau </fieldset>.
  assert.match(failure, /el\('status'\)\.after\(again\)/);
  assert.doesNotMatch(failure, /el\('(styles|fields)'\)\.(append|prepend)/);
  assert.ok(html.indexOf('id="cr-status"') > html.indexOf('</fieldset>', html.indexOf('<fieldset id="cr-fields"')));
  assert.match(failure, /setupCreator\.started = false/);
  assert.match(html, /closest\('\[data-retry\]'\)\) \{[^}]*setupCreator\(\)/);
});

// Chạy đúng đoạn mã đo chất lượng và theo dõi tác vụ của trang, với DOM và máy chủ giả tối thiểu.
function loadQcAndTasks() {
  const cut = (from, to) => {
    const start = html.indexOf(from);
    const end = html.indexOf(to, start);
    assert.ok(start > 0 && end > start, `Không tìm thấy đoạn "${from}"`);
    return html.slice(start, end);
  };
  const nodes = new Map();
  const node = (id) => {
    if (!nodes.has(id)) nodes.set(id, { id, dataset: {}, style: {}, classList: { toggle() {} }, addEventListener() {}, textContent: '', hidden: true });
    return nodes.get(id);
  };
  const ctx = vm.createContext({ document: { getElementById: node }, setTimeout: () => 1, showToast: (text) => { ctx.toast = text; }, authHeaders: {} });
  vm.runInContext([
    "let cachedMedia = [{ name: 'a.mp4', size_bytes: 10 }]; let activeVideoName = 'a.mp4'; let callAction; function loadState() {}",
    cut('    const qcResults = new Map();', '    /* ===== Renderers ===== */'),
    cut('    let activeTaskIdForCancel = null;', "    document.getElementById('btn-env-recheck')"),
  ].join('\n'), ctx);
  const seen = (...tasks) => { ctx.tasks = tasks; vm.runInContext('renderUnifiedStatusBar(tasks)', ctx); };
  const measure = async (during) => {
    ctx.during = during;
    vm.runInContext("callAction = async () => { during(); return { result: { verdict: 'READY', findings: [], metrics: { loudness: { input_i: '-14.2' } } } }; }", ctx);
    await node('btn-run-qc').onclick();
    return node('qc-summary').textContent;
  };
  return { ctx, node, seen, measure };
}
const task = (id, job_type, state, second, error_user = null) => ({ id, job_type, state, error_user, created_at: `2026-01-01T00:00:0${second}Z`, updated_at: `2026-01-01T00:00:0${second}Z` });

test('studio UI: nạp lại giữa lúc đo vẫn giữ kết quả chất lượng; việc ghi video xen vào thì báo đo lại', async () => {
  const { ctx, node, seen, measure } = loadQcAndTasks();
  const good = await measure(() => { seen(task('q', 'check', 'running', 1)); seen(task('q', 'check', 'done', 1)); });
  assert.match(good, /Đạt · 0 điểm cần xem · Âm lượng -14\.2 LUFS/);

  const bg = task('b', 'compress-target', 'running', 1);
  assert.match(await measure(() => { seen(task('q2', 'check', 'running', 2), bg); seen(task('q2', 'check', 'done', 2), bg); }), /-14\.2 LUFS/);

  const mixed = await measure(() => seen(task('b', 'compress-target', 'done', 1)));
  assert.match(mixed, /đo lại/);
  assert.match(ctx.toast, /đo lại/);

  assert.match(await measure(() => {}), /-14\.2 LUFS/);
  vm.runInContext("cachedMedia = [{ name: 'a.mp4', size_bytes: 11 }]; renderQcSummary()", ctx);
  assert.match(node('qc-summary').textContent, /Chưa kiểm tra/);
});

test('studio UI: thẻ lỗi chỉ hiện với việc của lần mở này và ẩn đi khi việc mới bắt đầu', () => {
  const { node, seen } = loadQcAndTasks();
  const card = node('env-fix-card');
  seen(task('old', 'autoclip-vn', 'failed', 1, 'Lỗi cũ'));
  assert.equal(card.hidden, true);
  seen(task('a', 'autoclip-vn', 'running', 2));
  seen(task('a', 'autoclip-vn', 'failed', 2, 'Tệp hỏng'));
  assert.equal(card.hidden, false);
  assert.equal(node('env-fix-desc').textContent, 'Tệp hỏng');
  seen(task('b', 'autoclip-vn', 'running', 3), task('a', 'autoclip-vn', 'failed', 2, 'Tệp hỏng'));
  assert.equal(card.hidden, true);
});

test('studio UI: tiến độ và thông báo khi tạo video nằm cùng khối dính với nút, không bị thanh tab che', () => {
  const start = html.indexOf('<div class="cr-dock">');
  const dock = html.slice(start, html.indexOf('</form>', start));
  for (const id of ['cr-progress', 'cr-status', 'cr-create']) assert.ok(dock.includes(`id="${id}"`), `Thiếu #${id} trong khối dính`);
  assert.match(css, /\.cr-dock\{[^}]*position:sticky/);
  assert.match(css, /\.cr-dock\{[^}]*var\(--tabbar-h\)/);
  // Nút nằm ngoài #cr-fields nên phải khóa cùng lúc, nếu không sẽ gửi trùng việc.
  assert.match(html, /fields\.disabled = el\('submit'\)\.disabled = on/);
  assert.equal(html.match(/fields\.disabled = /g).length, 1);
});

test('studio UI: mở lại màn Âm thanh khi đang chờ không nạp trình soạn nhạc hai lần, lỗi mạng không bị báo là chưa cài', async () => {
  const start = html.indexOf('    async function openWalzer(frame) {');
  const code = html.slice(start, html.indexOf("    document.addEventListener('click'", start));
  const nodes = { 'sound-skel': {}, 'sound-empty': {} };
  let calls = 0;
  let reply;
  const ctx = vm.createContext({
    document: { getElementById: (id) => nodes[id] },
    authHeaders: {},
    emptyState: (icon, title) => title,
    fetch: () => { calls += 1; return new Promise((resolve, reject) => { reply = { resolve, reject }; }); },
  });
  vm.runInContext(code, ctx);
  const frame = { attrs: 0, hasAttribute() { return this.attrs > 0; }, set src(_) { this.attrs += 1; } };

  let first = ctx.openWalzer(frame);
  await ctx.openWalzer(frame);
  assert.equal(calls, 1);
  reply.reject(new Error('mất mạng'));
  await first;
  assert.match(nodes['sound-empty'].innerHTML, /Chưa mở được/);

  first = ctx.openWalzer(frame);
  reply.resolve({ status: 404 });
  await first;
  assert.match(nodes['sound-empty'].innerHTML, /Chưa cài/);

  first = ctx.openWalzer(frame);
  reply.resolve({ status: 200 });
  await first;
  assert.equal(frame.attrs, 1);
});
