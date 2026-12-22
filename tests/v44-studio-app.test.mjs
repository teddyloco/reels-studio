// API cho app native: dựng mẫu qua /api/jobs, huỷ diệt cả cây tiến trình, engine tự thoát.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { listDescendants } from '../engine/core/job-runtime.mjs';
import { createKernel } from '../engine/core/kernel.mjs';
import { parseRenderRequest, sceneList } from '../engine/core/studio-app.mjs';
import { createStudioServer } from '../engine/modules/workbench.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('Studio API cho app native', () => {
  let dir;
  let studio;
  let base;
  let headers;

  const api = async (route, body) => {
    const res = await fetch(`${base}${route}`, body === undefined
      ? { headers }
      : { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, json: await res.json() };
  };
  const waitFor = async (id, done, timeoutMs = 180_000) => {
    const until = Date.now() + timeoutMs;
    for (;;) {
      const { json } = await api(`/api/jobs/${id}`);
      if (done(json.job)) return json.job;
      assert.ok(Date.now() < until, `job ${id} quá hạn ở trạng thái ${json.job.status}: ${json.job.summary}`);
      await sleep(100);
    }
  };
  const startRender = async (duration, extra = {}) => {
    const { status, json } = await api('/api/jobs', {
      ...extra,
      action: 'template-render',
      template: 'elevated-editorial',
      title: 'Pha cà phê phin tại nhà',
      points: ['Tráng phin bằng nước nóng', 'Ủ bột trước khi châm thêm nước'],
      cta: 'Lưu lại để làm thử',
      duration,
    });
    assert.equal(status, 202);
    return json.job_id;
  };

  before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-app-'));
    studio = await createStudioServer({ projectDir: dir, port: 0, kernel: await createKernel() });
    base = `http://${studio.host}:${studio.port}`;
    headers = { Authorization: `Bearer ${studio.token}` };
  });
  after(async () => {
    await studio.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('danh sách mẫu và kiểm đầu vào', async () => {
    const { json } = await api('/api/templates');
    assert.ok(json.templates.length >= 20);
    assert.ok(!json.templates.some((t) => t.id === 'glb-showcase'));
    const bad = await api('/api/jobs', { action: 'template-render', template: 'elevated-editorial' });
    assert.equal(bad.status, 400);
    assert.throws(() => parseRenderRequest({ template: 'x', title: 'a' }));
    assert.deepEqual(parseRenderRequest({ template: 'comic-hype', title: 'a', points: ['b;c'] }).points, ['b, c']);
    const scenes = sceneList({ title: 'a', points: ['b'], cta: 'c', duration: 9 });
    assert.deepEqual(scenes.map((s) => [s.kind, s.start, s.end]), [['title', 0, 3], ['point', 3, 6], ['cta', 6, 9]]);
  });

  test('dựng mẫu ra MP4 1080x1920 kèm tệp cảnh', async () => {
    const job = await waitFor(await startRender(4), (j) => ['done', 'error'].includes(j.status));
    assert.equal(job.status, 'done', `${job.error} ${job.stderr_tail}`);
    const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(dir, job.output_file)], { encoding: 'utf8' });
    assert.equal(probe.stdout.trim().replace(/,$/, ''), '1080,1920');
    const reel = JSON.parse(fs.readFileSync(path.join(dir, job.result.sidecar), 'utf8'));
    assert.equal(reel.scenes.length, 4);
    // Bỏ tên tệp: mã việc ngẫu nhiên có thể chứa "6k", làm bài kiểm đỏ oan.
    assert.doesNotMatch(JSON.stringify({ ...reel, file: undefined }), /%|\d+\s*(đ|k)\b/);
  });

  test('dựng vào thư mục dự án con rồi trộn nhạc trong thư mục đó', async () => {
    assert.equal((await api('/api/jobs', { action: 'template-render', template: 'comic-hype', title: 'a', folder: '../x' })).status, 400);
    const job = await waitFor(await startRender(4, { folder: 'du-an-1' }), (j) => ['done', 'error'].includes(j.status));
    assert.equal(job.status, 'done', `${job.error} ${job.stderr_tail}`);
    const wav = path.join(dir, 'tone.wav');
    assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=d=1', wav]).status, 0);
    const res = await fetch(`${base}/api/sound/mix?video=${job.output_file}&mode=music&gain=0.5&folder=du-an-1`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'audio/wav' }, body: fs.readFileSync(wav),
    });
    const mixed = await res.json();
    assert.equal(res.status, 200, JSON.stringify(mixed));
    assert.ok(fs.existsSync(path.join(dir, 'du-an-1', mixed.file)));
  });

  test('huỷ job đang dựng trong 3 giây, không sót tiến trình, job sau vẫn chạy', async () => {
    const id = await startRender(30);
    const until = Date.now() + 30_000;
    while (listDescendants(process.pid).length === 0) {
      assert.ok(Date.now() < until, 'không thấy tiến trình dựng');
      await sleep(50);
    }
    await sleep(1500);
    const started = Date.now();
    const cancel = await api(`/api/tasks/${id}/cancel`, {});
    assert.equal(cancel.status, 200);
    assert.equal((await api(`/api/jobs/${id}`)).json.job.status, 'canceled');
    while (listDescendants(process.pid).length > 0) {
      assert.ok(Date.now() - started < 3000, 'còn tiến trình con sau 3 giây');
      await sleep(100);
    }
    const next = await waitFor(await startRender(4), (j) => ['done', 'error'].includes(j.status));
    assert.equal(next.status, 'done', `${next.error} ${next.stderr_tail}`);
    assert.ok(!fs.existsSync(path.join(dir, `video-${id}.mp4`)));
  });

  test('CLI studio tự thoát khi tiến trình cha không còn', async () => {
    const child = spawn(process.execPath, [path.join(REPO_ROOT, 'bin/reels-studio.mjs'), 'studio', '--project', dir, '--port', '0'], {
      env: { ...process.env, REELS_STUDIO_PARENT_PID: '999999' },
      stdio: 'ignore',
    });
    const code = await Promise.race([
      new Promise((r) => child.once('exit', r)),
      sleep(15_000).then(() => 'timeout'),
    ]);
    if (code === 'timeout') child.kill('SIGKILL');
    assert.notEqual(code, 'timeout');
  });

  test('SIGTERM giữa lúc dựng: engine thoát 0, job ghi là interrupted', { skip: process.platform === 'win32' }, async () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-term-'));
    const child = spawn(process.execPath, [path.join(REPO_ROOT, 'bin/reels-studio.mjs'), 'studio', '--project', project, '--port', '0'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    const exited = new Promise((r) => child.once('exit', (code, signal) => r({ code, signal })));
    try {
      const boot = JSON.parse(await new Promise((r) => {
        let out = '';
        child.stdout.on('data', (d) => { out += d; if (out.includes('\n')) r(out.split('\n')[0]); });
      }));
      const auth = { Authorization: `Bearer ${new URL(boot.url).searchParams.get('token')}`, 'Content-Type': 'application/json' };
      const ids = [];
      for (let i = 0; i < 2; i += 1) {
        const res = await fetch(`http://${boot.host}:${boot.port}/api/jobs`, {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ action: 'template-render', template: 'elevated-editorial', title: 'a', points: ['b'], duration: 30 }),
        });
        ids.push((await res.json()).job_id);
      }
      const until = Date.now() + 30_000;
      while (listDescendants(child.pid).length === 0) {
        assert.ok(Date.now() < until, 'không thấy tiến trình dựng');
        await sleep(50);
      }
      await sleep(1000);
      child.kill('SIGTERM');
      const end = await Promise.race([exited, sleep(15_000).then(() => 'timeout')]);
      assert.deepEqual(end, { code: 0, signal: null }, stderr);
      assert.doesNotMatch(stderr, /already closed/);
      const again = await createStudioServer({ projectDir: project, port: 0 });
      const states = ids.map((id) => again.db.getRenderTask(id).state);
      await again.close();
      assert.deepEqual(states, ['interrupted', 'interrupted']);
    } finally {
      child.kill('SIGKILL');
      fs.rmSync(project, { recursive: true, force: true });
    }
  });

});
