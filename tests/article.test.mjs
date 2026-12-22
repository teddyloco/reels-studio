// `quick --article`: hợp đồng bài → ảnh + video, chữ trên hình chỉ lấy từ bài.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ARTICLE_LIMITS, buildArticleHtml, parseArticleMarkdown, validateArticle } from '../engine/modules/article.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLE = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples', 'article.json'), 'utf8'));
const cli = (args) => JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'bin', 'reels-studio.mjs'), ...args, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));

/** Chữ người xem thấy: bỏ style, script, thẻ. */
const visible = (html) => html.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean);

test('chữ trên trang dựng hình đúng bằng chữ trong bài, không thêm gì', () => {
  const full = validateArticle({ ...SAMPLE, subtitle: 'Dòng phụ' });
  assert.deepEqual(visible(buildArticleHtml(full)), [full.title, 'Dòng phụ', ...full.points, full.cta]);
  const bare = validateArticle({ title: 'Chỉ tiêu đề', points: ['Ý một; vẫn là một ý', 'Ý hai'] });
  assert.deepEqual(visible(buildArticleHtml(bare)), [bare.title, ...bare.points]);
});

test('bài sai hợp đồng bị từ chối, không tự cắt hay tự điền', () => {
  const bad = (patch, re) => assert.throws(() => validateArticle({ ...SAMPLE, ...patch }), re);
  bad({ title: '' }, /title/);
  bad({ title: 'x'.repeat(ARTICLE_LIMITS.title + 1) }, /tối đa/);
  bad({ points: ['một'] }, /points/);
  bad({ points: Array(7).fill('ý') }, /points/);
  bad({ points: 'ý một;ý hai' }, /points/);
  bad({ price: '100k' }, /không được hỗ trợ/);
  bad({ accent: 'red;}body{' }, /accent/);
  bad({ schema: 'reels.article.v2' }, /schema/);
});

test('markdown: tiêu đề, gạch đầu dòng, CTA; văn xuôi không lên hình', () => {
  const md = '---\ntags: x\n---\n# Tiêu đề **đậm**\n\nĐoạn văn không lên hình.\n\n- Ý [một](https://example.com)\n2. Ý hai\n\n**CTA:** Lưu lại\n';
  assert.deepEqual(validateArticle(parseArticleMarkdown(md)), validateArticle({ title: 'Tiêu đề đậm', points: ['Ý một', 'Ý hai'], cta: 'Lưu lại' }));
  assert.throws(() => parseArticleMarkdown('Chỉ có văn xuôi'), /Markdown cần/);
});

test('markdown: ý xuống dòng được nối, không mất vế điều kiện', () => {
  const md = '# Đổi trả\n\n- Hoàn tiền trong 7 ngày\n  chỉ khi còn nguyên tem\n- Đổi size tại quán\nnếu còn hàng\n\n```\n- không lên hình\n```\n- CTA: Hỏi shop\n';
  assert.deepEqual(parseArticleMarkdown(md), { title: 'Đổi trả', points: ['Hoàn tiền trong 7 ngày chỉ khi còn nguyên tem', 'Đổi size tại quán nếu còn hàng'], cta: 'Hỏi shop' });
  assert.throws(() => parseArticleMarkdown('# T\n- Một\n  - Con\n- Hai'), /thụt lề/);
  assert.throws(() => parseArticleMarkdown('# T\n- Một\n\n  chỉ khi còn tem\n- Hai'), /thụt lề/);
  assert.throws(() => parseArticleMarkdown('# T\n- Một\n- Hai\n\nCTA: A\n\nCTA: B'), /một dòng "CTA:"/);
  assert.throws(() => validateArticle({ ...SAMPLE, title: '\u200b' }), /title/);
  assert.throws(() => validateArticle({ ...SAMPLE, title: '\u00ad' }), /title/);
  const hidden = '# T\n- Một <!-- giá vốn -->\n<!-- ghi chú\n- nội bộ -->\n- Hai\n---\nNguồn: nháp\n\nCTA: Mua\n<!-- x -->\n***\ny';
  assert.deepEqual(parseArticleMarkdown(hidden), { title: 'T', points: ['Một', 'Hai'], cta: 'Mua' });
  assert.throws(() => parseArticleMarkdown('# T\n- Một\n\t- Con\n- Hai'), /thụt lề/);
  assert.throws(() => parseArticleMarkdown('# T\n- Một\n- Hai\nCTA:\nGọi ngay'), /để trống/);
});

test('thư mục đang có lượt dựng khác hoặc đích là liên kết thì từ chối ngay, giữ kết quả cũ', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'article-'));
  const run = () => cli(['quick', '--article', 'examples/article.json', '--out-dir', out]);
  try {
    fs.writeFileSync(path.join(out, 'ket-qua.json'), 'cũ');
    fs.writeFileSync(path.join(out, '.article.lock'), String(process.pid));
    assert.throws(run);
    fs.rmSync(path.join(out, '.article.lock'));
    fs.symlinkSync(path.join(out, 'noi-khac.png'), path.join(out, 'anh.png'));
    assert.throws(run);
    assert.equal(fs.readFileSync(path.join(out, 'ket-qua.json'), 'utf8'), 'cũ');
    assert.equal(fs.existsSync(path.join(out, 'video.mp4')), false);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('quick --article không nhận thêm nội dung ngoài bài', () => {
  for (const flag of ['--price', '--subtitle']) {
    assert.throws(() => cli(['quick', '--article', 'examples/article.json', flag, '99k', '--out-dir', 'x']));
  }
});

test('dựng thật: ảnh + video 1080x1920 qua cổng kiểm', { timeout: 300_000 }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'article-'));
  try {
    const res = cli(['quick', '--article', path.join(ROOT, 'examples', 'article.json'), '--out-dir', out]);
    assert.equal(res.check.verdict, 'ready');
    assert.ok(Math.abs(res.check.lufs + 14) <= 0.5, `LUFS ${res.check.lufs}`);
    const saved = JSON.parse(fs.readFileSync(path.join(out, 'ket-qua.json'), 'utf8'));
    assert.equal(saved.schema, 'reels.article.result.v1');
    const size = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(out, 'anh.png')], { encoding: 'utf8' });
    assert.equal(size.trim(), '1080,1920');
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
