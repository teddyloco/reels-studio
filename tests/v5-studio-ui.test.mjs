import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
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
