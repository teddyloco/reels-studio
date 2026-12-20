// Reels Studio v4.2 - StoryDeck Video Content Benchmark (MIT)
// Benchmarks 3 worlds x 5 casts deterministic offline 9:16 HTML, 10 scene kinds (pacing, captions, SFX sync,
// XSS escaping, 9:16 safe-zone CSS), and the 4-style 'story-deck' restyle pack from a single Vietnamese brief.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildStoryDeckHtml,
  buildStoryDeckSfxCues,
  normalizeDeckScenes,
  parseDeckCaption,
  STORY_DECK_CAST,
  STORY_DECK_KINDS,
  STORY_DECK_WORLDS,
} from '../engine/core/story-deck-engine.mjs';
import { RESTYLE_PACKS } from '../engine/modules/templates.mjs';
import { UI_MICRO_SFX_TYPES } from '../engine/modules/tonal-sfx.mjs';
import { buildDeckSfxPlan } from '../skills/viral-story-deck/scripts/render-deck.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const BIN_PATH = path.join(REPO_ROOT, 'bin', 'reels-studio.mjs');

const HAN_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/;
const EXTERNAL_CDN_RE = /https?:\/\/|fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/i;
const VALID_SFX_IDS = new Set(UI_MICRO_SFX_TYPES.map((s) => s.id));

let TMP_ROOT = '';

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function runCli(args) {
  const res = spawnSync(process.execPath, [BIN_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 60_000,
  });
  let json = null;
  try {
    json = JSON.parse(res.stdout);
  } catch {}
  return { ...res, json };
}

function extractEmbeddedPayload(html) {
  const m = html.match(/const D = (\{[\s\S]*?\});\nwindow\.ready = false;/);
  assert.ok(m, 'Missing embedded StoryDeck payload D');
  return JSON.parse(m[1]);
}

function parseCssBlock(html, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]+)\\}`, 'g');
  const props = {};
  let m;
  while ((m = re.exec(html)) !== null) {
    for (const decl of m[1].split(';')) {
      const idx = decl.indexOf(':');
      if (idx === -1) continue;
      const k = decl.slice(0, idx).trim();
      const v = decl.slice(idx + 1).trim();
      if (k) props[k] = v;
    }
  }
  return props;
}

function px(val) {
  const m = String(val ?? '').match(/^(-?\d+(?:\.\d+)?)px$/);
  return m ? Number(m[1]) : NaN;
}

function buildFullTenKindBenchmarkData() {
  return {
    kicker: 'BENCHMARK THỰC CHIẾN · PHỄU BÁN HÀNG MỘT MÌNH',
    title: '10 khối nội dung giữ chân người xem 9:16 từ giây đầu tiên đến lúc để lại bình luận nhận quà mà không cần đốt ngân sách quảng cáo',
    subtitle: 'Bộ khung 10 cảnh thực chiến cho người kinh doanh độc lập và chủ thương hiệu nhỏ',
    cast: 'fox',
    duration: 31,
    scenes: [
      {
        id: 'bm-01-hook',
        kind: 'hook-headline',
        duration: 2.8,
        tab: 'Mở đầu',
        kicker: 'BÀI HỌC THỰC CHIẾN · SỐ 10',
        headline: 'Đăng đều 30 video mỗi tháng nhưng vẫn dưới 500 lượt xem và không có nổi một tin nhắn hỏi mua hàng?',
        sub: 'Thường không phải thuật toán bóp tương tác, mà 3 giây đầu đang mở bài quá chậm và thiếu điểm chạm rõ ràng.',
        stat: '3 giây quyết định',
        caption: 'Không phải thuật toán bóp, mà [*3 giây đầu*] đang [*mở bài quá chậm*] và *thiếu điểm chạm*!',
      },
      {
        id: 'bm-02-myth',
        kind: 'myth-vs-fact',
        duration: 3.0,
        tab: 'Ngộ nhận',
        mythTag: 'NGỘ NHẬN PHỔ BIẾN',
        mythText: 'Phải quay bằng máy ảnh đắt tiền, dựng hiệu ứng thật cầu kỳ thì người xem mới ở lại đến cuối.',
        factTag: 'THỰC TẾ ĐO ĐƯỢC',
        factText: 'Người xem dừng lại vì câu mở trúng nỗi đau thật và nhịp đổi khung hình đều mỗi 2,5 đến 3,5 giây.',
        stamp: 'SỰ THẬT',
        caption: 'Hiệu ứng đẹp không cứu được [*kịch bản nhạt*], chỉ [nỗi đau thật] mới *giữ người xem*!',
      },
      {
        id: 'bm-03-gauge',
        kind: 'meter-gauge',
        duration: 2.8,
        tab: 'Tỷ lệ',
        label: 'TỶ LỆ NGƯỜI XEM LƯỚT QUA TRONG 3 GIÂY ĐẦU TIÊN',
        value: 100,
        unit: '%',
        note: 'Kiểm thử biên độ cực đại 100% và kiểm chứng góc vẽ đồng hồ đo không bị tràn khung 9:16.',
        caption: 'Đặt câu mở trúng đích giúp kéo [*tỷ lệ giữ chân*] tăng rõ ngay từ [giây thứ 3].',
      },
      {
        id: 'bm-04-steps',
        kind: 'step-cards',
        duration: 3.6,
        tab: 'Quy trình',
        title: 'Khung 4 bước viết kịch bản gọn (test biên 6 mục -> cắt gọn 4)',
        steps: [
          { no: '01', title: 'Chốt đúng 1 nỗi đau cụ thể của khách', desc: 'Nêu tình huống đời thật trong 12 chữ đầu tiên, tránh chào hỏi vòng vo.' },
          { no: '02', title: 'Đưa bằng chứng hoặc con số đo thật', desc: 'Một ảnh đối chiếu hoặc một phép tính rõ luôn mạnh hơn lời hứa chung chung.' },
          { no: '03', title: 'Tách giải pháp thành 3 ý dễ làm ngay', desc: 'Mỗi ý đúng 1 hành động để người xem đọc lướt vẫn hiểu và làm theo được.' },
          { no: '04', title: 'Gắn 1 lời kêu gọi duy nhất ở cuối thẻ', desc: 'Chỉ chọn 1 hành động: lưu lại hoặc bình luận từ khóa, không chia đôi chú ý.' },
          { no: '05', title: 'Mục dự phòng 5 kiểm thử giới hạn tối đa', desc: 'Kiểm tra engine cắt gọn tối đa 4 thẻ bước để không tràn khung 9:16.' },
          { no: '06', title: 'Mục dự phòng 6 kiểm thử giới hạn tối đa', desc: 'Đảm bảo cả DOM lẫn số lượng SFX đều khóa trần tại 4.' },
        ],
        caption: 'Đi gọn [*4 bước lõi*] từ [nỗi đau] đến [*1 lời kêu gọi*] *rõ ràng*!',
      },
      {
        id: 'bm-05-funnel',
        kind: 'funnel-bars',
        duration: 3.4,
        tab: 'Phễu xem',
        title: '1.000 lượt hiển thị đi qua phễu nội dung (test biên 7 thanh -> cắt gọn 5)',
        bars: [
          { label: '1. Dừng lại sau 3 giây đầu', val: 100, text: '1.000' },
          { label: '2. Xem qua điểm chứng minh', val: 64, text: '640' },
          { label: '3. Xem trọn đến giây cuối', val: 38, text: '380' },
          { label: '4. Lưu video hoặc bình luận', val: 14, text: '140' },
          { label: '5. Nhắn tin hỏi đúng giải pháp', val: 6, text: '60' },
          { label: '6. Thanh dự phòng ngoài trần 5', val: 3, text: '30' },
          { label: '7. Thanh dự phòng ngoài trần 5', val: 1, text: '10' },
        ],
        caption: 'Mỗi chặng giữ thêm [10%], cuối phễu tự động [*nhân đôi tin nhắn*] *hỏi mua*!',
      },
      {
        id: 'bm-06-quote',
        kind: 'quote-stamp',
        duration: 2.9,
        tab: 'Nguyên lý',
        quote: 'Một câu mở rõ ràng đánh thẳng vào vấn đề đang kẹt luôn thắng mười câu khẩu hiệu sáo rỗng.',
        author: 'Sổ Tay Biên Tập Thực Chiến',
        stamp: 'CHỐT Ý',
        caption: '[*Một câu mở rõ*] luôn thắng *mười câu sáo rỗng*.',
      },
      {
        id: 'bm-07-timeline',
        kind: 'timeline-arc',
        duration: 3.2,
        tab: 'Nhịp 30s',
        title: 'Đường cong nhịp độ 30 giây chuẩn (test biên 6 mốc -> cắt gọn 4)',
        nodes: [
          { time: '00:00', label: 'Móc câu nỗi đau' },
          { time: '00:08', label: 'Bóc ngộ nhận' },
          { time: '00:18', label: 'Khung 3 bước' },
          { time: '00:27', label: 'Chốt CTA 1 ý' },
          { time: '00:30', label: 'Mốc dư 5' },
          { time: '00:31', label: 'Mốc dư 6' },
        ],
        caption: 'Đổi trạng thái đều [mỗi 3 giây] để [*nhịp xem liền mạch*] đến *cuối video*.',
      },
      {
        id: 'bm-08-ba',
        kind: 'before-after-card',
        duration: 3.0,
        tab: 'Đối chiếu',
        beforeLabel: 'KỊCH BẢN CŨ',
        beforeVal: '18%',
        beforeSub: 'Chào hỏi 5 giây đầu, giải thích dài dòng, không có thẻ tóm tắt hay điểm neo tiến độ.',
        afterLabel: 'SAU KHI SỬA',
        afterVal: '54%',
        afterSub: 'Vào thẳng vấn đề từ giây 0, phụ đề nhấn từ khóa và đổi thẻ trực quan đúng nhịp.',
        delta: 'Tăng gấp 3 tỷ lệ xem hết',
        caption: 'Đổi cấu trúc thẻ giúp [*tỷ lệ xem hết*] nhảy từ [18%] lên *54%*!',
      },
      {
        id: 'bm-09-check',
        kind: 'checklist-ticket',
        duration: 3.5,
        tab: 'Rà soát',
        ticketNo: 'PHIẾU #10',
        title: '5 chốt rà trước khi xuất bản (test biên 7 dòng -> cắt gọn 5)',
        items: [
          'Cảnh đầu dưới 3,5 giây và chứa đúng 1 nỗi đau cụ thể',
          'Mọi cảnh đều nằm trong nhịp 2,2 đến 4,0 giây không đứng hình',
          'Phụ đề nhấn tối đa 2 cụm từ khóa mỗi câu, không che nút dưới',
          'Âm thanh sạch -14 LUFS và micro-SFX đi trước hình 2 khung',
          'Kết video chỉ yêu cầu đúng 1 hành động lưu hoặc bình luận từ khóa',
          'Mục dư thứ 6 kiểm chứng trần 5 dòng',
          'Mục dư thứ 7 kiểm chứng trần 5 SFX',
        ],
        caption: 'Tích đủ [*5 chốt rà*] là yên tâm [*xuất bản sạch*] *0 lỗi*!',
      },
      {
        id: 'bm-10-cta',
        kind: 'cta-postcard',
        duration: 2.8,
        tab: 'Nhận mẫu',
        kicker: 'BƯU THIẾP THỰC HÀNH',
        headline: 'Lưu lại để rà kịch bản tối nay',
        body: 'Bình luận đúng 1 từ khóa bên dưới nếu bạn muốn nhận trọn bộ khung 10 thẻ này để áp dụng ngay.',
        badge: 'TỪ KHÓA: KHUNG10',
        author: 'Reels Studio · StoryDeck MIT',
        nextLabel: 'Số tiếp: Cách tách 1 bài viết dài thành 4 video 9:16 khác phong cách',
        caption: 'Lưu lại và bình luận [*KHUNG10*] để *áp dụng ngay tối nay*!',
      },
    ],
  };
}

before(() => {
  TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-story-deck-benchmark-'));
});

after(() => {
  if (TMP_ROOT && fs.existsSync(TMP_ROOT)) {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  }
});

describe('Reels Studio v4.2 — StoryDeck Video Content Benchmark (Worlds x Casts x 10 Kinds x Restyle)', () => {
  test('1. Matrix 3 worlds x 5 casts (15 combinations) generates deterministic 9:16 offline HTML with 0 CDN & valid pacing', () => {
    const worldIds = Object.keys(STORY_DECK_WORLDS);
    const castIds = STORY_DECK_CAST.map((c) => c.id);
    assert.deepEqual(worldIds, ['desk-journal', 'swiss-poster', 'glass-deck']);
    assert.deepEqual(castIds, ['cat', 'fox', 'owl', 'kiko', 'none']);

    const worldSignatures = {
      'desk-journal': { bodyClass: 'world-desk', bg: '#FBF6EC', chrome: 'tab-chip', capStyle: '.ctok.hi .hl' },
      'swiss-poster': { bodyClass: 'world-swiss', bg: '#F2EFE9', chrome: 'sw-bars', capStyle: '#chrome-bot' },
      'glass-deck': { bodyClass: 'world-glass', bg: '#0B191C', chrome: 'orb-arc', capStyle: 'ghost-card' },
    };

    const hashesByCell = new Set();
    let totalCells = 0;

    for (const worldId of worldIds) {
      const sig = worldSignatures[worldId];
      for (const castId of castIds) {
        totalCells += 1;
        const html1 = buildStoryDeckHtml(worldId, { cast: castId });
        const html2 = buildStoryDeckHtml(worldId, { cast: castId });

        // Exact determinism
        assert.equal(html1, html2, `Non-deterministic HTML for ${worldId}/${castId}`);
        hashesByCell.add(sha256(html1));

        // 9:16 canvas dimensions
        assert.ok(html1.includes('width=1080,height=1920'), `${worldId}/${castId} missing 9:16 viewport`);
        assert.ok(html1.includes('width: 1080px; height: 1920px;'), `${worldId}/${castId} missing 1080x1920 stage CSS`);

        // Strictly offline: 0 external CDN, 0 <script src="http">, 0 font CDN
        assert.equal(EXTERNAL_CDN_RE.test(html1), false, `${worldId}/${castId} leaked external URL/CDN`);
        assert.equal(/<script[^>]+src\s*=/i.test(html1), false, `${worldId}/${castId} must not include external script src`);
        assert.equal(/<link[^>]+href\s*=/i.test(html1), false, `${worldId}/${castId} must not include external link href`);
        assert.equal(/@import\b/i.test(html1), false, `${worldId}/${castId} must not use CSS @import`);
        assert.equal(HAN_RE.test(html1), false, `${worldId}/${castId} contains CJK characters`);

        // World signatures & distinct chrome
        assert.ok(html1.includes(sig.bodyClass), `${worldId} missing ${sig.bodyClass}`);
        assert.ok(html1.includes(sig.bg), `${worldId} missing palette bg ${sig.bg}`);
        assert.ok(html1.includes(sig.chrome), `${worldId} missing chrome ${sig.chrome}`);
        assert.ok(html1.includes(sig.capStyle), `${worldId} missing style signature ${sig.capStyle}`);

        // Script integrity & runtime hooks
        const scripts = [...html1.matchAll(/<script>([\s\S]*?)<\/script>/g)];
        assert.equal(scripts.length, 1, `${worldId}/${castId} must contain exactly 1 inline <script>`);
        assert.doesNotThrow(() => new Function(scripts[0][1]), `${worldId}/${castId} script syntax error`);
        assert.ok(html1.includes('window.seek ='));
        assert.ok(html1.includes('window.__hfSeek ='));
        assert.ok(html1.includes('window.__duration ='));
        assert.ok(html1.includes('window.DURATION ='));
        assert.ok(html1.includes('window.__sfxCues ='));

        // Embedded payload & default pacing contract
        const D = extractEmbeddedPayload(html1);
        assert.equal(D.world, worldId);
        assert.equal(D.cast, castId);
        assert.equal(D.dur, 18);
        assert.equal(D.scenes.length, 6);
        assert.ok(D.scenes[0].duration <= 3.5, `${worldId} default hook scene > 3.5s`);
        for (const sc of D.scenes) {
          assert.ok(sc.duration >= 2.2 && sc.duration <= 4.0, `${worldId} scene ${sc.id} duration ${sc.duration} out of 2.2..4.0s`);
        }
      }
    }

    assert.equal(totalCells, 15);
    assert.equal(hashesByCell.size, 15, 'All 15 (world x cast) combinations must produce distinct HTML output');
  });

  test('2. All 10 scene kinds with practical Vietnamese copy & extreme boundaries pass pacing & 100% caption token parsing', () => {
    // Dedicated caption token parser benchmark (multi [*...*], [...], *...*, punctuation, arrays, empty)
    const complexCap = 'Không phải thuật toán bóp, mà [*3 giây đầu*] đang [*mở bài quá chậm*] và [thiếu điểm chạm] *rõ ràng*!';
    const parsed = parseDeckCaption(complexCap);
    const doubleHighlights = parsed.filter((t) => t.em && t.hi);
    const boxOnly = parsed.filter((t) => !t.em && t.hi);
    const italicOnly = parsed.filter((t) => t.em && !t.hi);
    assert.deepEqual(doubleHighlights.map((t) => t.text), ['3 giây đầu', 'mở bài quá chậm']);
    assert.deepEqual(boxOnly.map((t) => t.text), ['thiếu điểm chạm']);
    assert.deepEqual(italicOnly.map((t) => t.text), ['rõ ràng']);
    assert.equal(parsed[parsed.length - 1].text, '!');
    assert.deepEqual(parseDeckCaption('   '), []);
    assert.deepEqual(
      parseDeckCaption(['Chốt', { text: '1 việc lõi', box: true }, { text: 'ngay', em: true }]),
      [
        { text: 'Chốt', em: false, hi: false },
        { text: '1 việc lõi', em: false, hi: true },
        { text: 'ngay', em: true, hi: false },
      ],
    );

    const benchData = buildFullTenKindBenchmarkData();
    assert.equal(benchData.scenes.length, 10);
    assert.deepEqual(
      benchData.scenes.map((s) => s.kind),
      [...STORY_DECK_KINDS],
      'Benchmark deck must cover all 10 STORY_DECK_KINDS',
    );
    assert.ok(benchData.scenes[0].headline.length >= 90, 'Hook headline must test long Vietnamese boundary');

    for (const worldId of Object.keys(STORY_DECK_WORLDS)) {
      const { scenes, duration } = normalizeDeckScenes(worldId, benchData.scenes, benchData.duration);
      assert.equal(scenes.length, 10);
      assert.equal(duration, 31);
      assert.equal(scenes[0].kind, 'hook-headline');
      assert.ok(scenes[0].duration <= 3.5, `${worldId} hook duration ${scenes[0].duration} exceeds 3.5s`);

      let prevEnd = 0;
      for (const sc of scenes) {
        assert.ok(STORY_DECK_KINDS.includes(sc.kind));
        assert.ok(sc.duration >= 2.2 && sc.duration <= 4.0, `${worldId} scene ${sc.kind} duration ${sc.duration} outside 2.2..4.0s`);
        assert.ok(Math.abs(sc.start - prevEnd) <= 1e-4, `${worldId} scene ${sc.id} gap/overlap at ${sc.start} vs ${prevEnd}`);
        assert.ok(sc.end > sc.start);
        assert.ok(Array.isArray(sc.captionTokens) && sc.captionTokens.length >= 4, `${worldId} scene ${sc.id} missing parsed caption tokens`);
        assert.ok(sc.captionTokens.some((t) => t.em || t.hi), `${worldId} scene ${sc.id} missing emphasis/highlight tokens`);
        prevEnd = sc.end;
      }
      assert.ok(Math.abs(prevEnd - duration) <= 1e-4);

      const html = buildStoryDeckHtml(worldId, benchData);
      assert.equal(EXTERNAL_CDN_RE.test(html), false);
      assert.equal(HAN_RE.test(html), false);
      const D = extractEmbeddedPayload(html);
      assert.deepEqual(D.scenes.map((s) => s.kind), [...STORY_DECK_KINDS]);
      assert.ok(html.includes('KHUNG10'), `${worldId} missing CTA keyword in HTML`);
      assert.ok(html.includes('30 video mỗi tháng'), `${worldId} missing Vietnamese hook copy in HTML`);
    }
  });

  test('3. SFX cue count, UI_MICRO_SFX_TYPES compliance, and frame sync (frame >= 0, 2-frame lead) across 24/30/60 fps', () => {
    const benchData = buildFullTenKindBenchmarkData();
    // Expected cues for 10 kinds with capped lists:
    // hook(1) + myth(2) + gauge(2) + steps(1+4=5) + funnel(1) + quote(2) + timeline(2) + ba(2) + checklist(5) + cta(2) = 24
    const EXPECTED_CUES = 24;

    for (const worldId of Object.keys(STORY_DECK_WORLDS)) {
      for (const fps of [24, 30, 60]) {
        const cues = buildStoryDeckSfxCues(worldId, benchData, fps);
        assert.equal(cues.length, EXPECTED_CUES, `${worldId}@${fps}fps expected ${EXPECTED_CUES} cues, got ${cues.length}`);

        let prevT = -1;
        for (const c of cues) {
          assert.ok(VALID_SFX_IDS.has(c.sfx), `Unknown SFX "${c.sfx}" not in UI_MICRO_SFX_TYPES`);
          assert.ok(Number.isFinite(c.t) && c.t >= 0, `Negative or invalid SFX timestamp: ${c.t}`);
          assert.ok(c.t <= benchData.duration, `SFX timestamp ${c.t} exceeds duration ${benchData.duration}`);
          const frame = Math.round(c.t * fps);
          assert.ok(frame >= 0 && frame <= Math.ceil(benchData.duration * fps), `Invalid SFX frame ${frame} at ${fps}fps`);
          assert.ok(c.t >= prevT, `SFX cues not sorted: ${c.t} < ${prevT}`);
          assert.ok(c.gain_db >= -20 && c.gain_db <= -6, `SFX gain_db ${c.gain_db} out of safe mix headroom (-20..-6 dB)`);
          prevT = c.t;
        }

        // Verify 2-frame lead anticipation on scene 2 (myth-vs-fact starts at 2.8s) and scene 10 (cta-postcard starts at 28.2s)
        const leadSec = 2 / fps;
        const mythCue = cues.find((c) => c.sfx === 'ui-slide-in' && c.reason === 'Myth card');
        assert.ok(mythCue, 'Missing Myth card ui-slide-in cue');
        assert.ok(Math.abs(mythCue.t - (2.8 - leadSec)) <= 0.002, `Myth cue lead mismatch at ${fps}fps: ${mythCue.t} vs ${(2.8 - leadSec).toFixed(3)}`);

        const ctaCue = cues.find((c) => c.sfx === 'ui-whoosh-soft' && c.reason === 'Closing postcard');
        assert.ok(ctaCue, 'Missing Closing postcard ui-whoosh-soft cue');
        assert.ok(Math.abs(ctaCue.t - (28.2 - leadSec)) <= 0.002, `CTA cue lead mismatch at ${fps}fps: ${ctaCue.t} vs ${(28.2 - leadSec).toFixed(3)}`);

        // buildDeckSfxPlan helper parity
        const plan = buildDeckSfxPlan(worldId, benchData, fps);
        assert.equal(plan.count, EXPECTED_CUES);
        assert.equal(plan.fps, fps);
        assert.ok(plan.unique_sfx.length >= 10);
      }
    }
  });

  test('4. XSS, script-breakout, CSS-accent injection, and unsafe avatarImage sanitization across all 3 worlds', () => {
    const xssTitle = 'Tiêu đề </script><script>alert("xss")</script> & <img src=x onerror="alert(1)"> \'test\'';
    const xssSnippet = '<svg onload=alert(1)></script><script>window.__pwn=1</script>';
    const maliciousData = {
      title: xssTitle,
      kicker: `KICKER ${xssSnippet}`,
      accent: '#111111; } </style><script>alert(2)</script>',
      avatarImage: 'javascript:alert(3)" onerror="alert(4)',
      duration: 12,
      scenes: [
        {
          id: 'xss-1',
          kind: 'hook-headline',
          duration: 3.0,
          tab: '<b>Mở</b>',
          kicker: xssSnippet,
          headline: xssTitle,
          sub: '<iframe src="http://evil.test"></iframe>',
          stat: '100% <safe> & "ok"',
          caption: 'Kiểm thử [*<script>alert(1)</script>*] và [a & b] *<img src=x>*',
        },
        {
          id: 'xss-2',
          kind: 'checklist-ticket',
          duration: 3.0,
          tab: 'Rà',
          ticketNo: '#1"><script>',
          title: xssSnippet,
          items: [xssTitle, '<a href="javascript:alert(1)">click</a>'],
          caption: 'Chặn [*XSS*] & *HTML injection*',
        },
        {
          id: 'xss-3',
          kind: 'cta-postcard',
          duration: 3.0,
          tab: 'Chốt',
          headline: xssTitle,
          body: xssSnippet,
          badge: '"<script>x</script>"',
          author: 'A & B <C>',
          nextLabel: '</script><script>evil()</script>',
          caption: 'An toàn [*100%*]',
        },
      ],
    };

    for (const worldId of Object.keys(STORY_DECK_WORLDS)) {
      const html = buildStoryDeckHtml(worldId, maliciousData);

      // Strictly 1 script block (no </script> breakout possible)
      const openScripts = html.match(/<script(?:\s|>)/gi) || [];
      const closeScripts = html.match(/<\/script>/gi) || [];
      assert.equal(openScripts.length, 1, `${worldId} allowed extra <script> tag injection`);
      assert.equal(closeScripts.length, 1, `${worldId} allowed </script> tag breakout`);

      // Zero raw unescaped XSS vectors in HTML
      assert.equal(html.includes('<script>alert'), false, `${worldId} contains raw <script>alert`);
      assert.equal(html.includes('<img src=x onerror='), false, `${worldId} contains raw <img onerror>`);
      assert.equal(html.includes('<svg onload=alert'), false, `${worldId} contains raw <svg onload>`);
      assert.equal(html.includes('<iframe src='), false, `${worldId} contains raw <iframe>`);
      assert.equal(html.includes('javascript:alert(3)'), false, `${worldId} leaked malicious avatarImage`);
      assert.equal(html.includes('</style><script>'), false, `${worldId} leaked CSS accent breakout`);

      // Escaped entities present in <title> and .sr-only, and \u003c in embedded JSON
      assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'), `${worldId} missing HTML-escaped title/sr-only`);
      assert.ok(html.includes('\\u003c/script\\u003e\\u003cscript\\u003e'), `${worldId} missing JSON Unicode escape for </script>`);

      // Embedded script remains syntactically valid & sanitized values enforced
      const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
      assert.ok(scriptMatch);
      assert.doesNotThrow(() => new Function(scriptMatch[1]));

      const D = extractEmbeddedPayload(html);
      assert.equal(D.avatarImage, '', `${worldId} must strip unsafe avatarImage`);
      assert.equal(D.palette.accent, STORY_DECK_WORLDS[worldId].palette.accent, `${worldId} must reject invalid accent CSS`);

      // Verify runtime eh() helper inside generated script escapes &, <, >, "
      const ehMatch = scriptMatch[1].match(/function eh\(s\)\s*\{[\s\S]*?\n\}/);
      assert.ok(ehMatch, `${worldId} missing runtime eh() escaper`);
      const ehFn = new Function(`${ehMatch[0]}; return eh;`)();
      assert.equal(ehFn('<script>"a&b"</script>'), '&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
    }
  });

  test('5. 9:16 Safe Zone CSS geometry audit: top >= 192px, sides >= 64px, bottom HUD clearance >= 420px (0 overlap)', () => {
    const CANVAS_W = 1080;
    const CANVAS_H = 1920;
    const MIN_TOP_SAFE = 192; // >= 10% top safe margin
    const MIN_SIDE_SAFE = 64; // >= ~6% side margins
    const MAX_CONTENT_BOTTOM = 1500; // leaves >= 420px (>= 21.8%) bottom HUD safe zone for TikTok/Reels/Shorts

    for (const worldId of Object.keys(STORY_DECK_WORLDS)) {
      const html = buildStoryDeckHtml(worldId);

      const stage = parseCssBlock(html, '#stage');
      assert.equal(px(stage.width), CANVAS_W, `${worldId} #stage width must be 1080px`);
      assert.equal(px(stage.height), CANVAS_H, `${worldId} #stage height must be 1920px`);

      const deck = parseCssBlock(html, '#deck-stage');
      const cap = parseCssBlock(html, '#cap-zone');
      const deckTop = px(deck.top);
      const deckH = px(deck.height);
      const deckBot = deckTop + deckH;
      const capTop = px(cap.top);
      const capH = px(cap.height);
      const capBot = capTop + capH;

      // Top & side safe zones
      assert.ok(deckTop >= MIN_TOP_SAFE, `${worldId} #deck-stage top ${deckTop} < ${MIN_TOP_SAFE}`);
      assert.ok(px(deck.left) >= MIN_SIDE_SAFE && px(deck.right) >= MIN_SIDE_SAFE, `${worldId} #deck-stage side margin < ${MIN_SIDE_SAFE}`);
      assert.ok(capTop >= MIN_TOP_SAFE, `${worldId} #cap-zone top ${capTop} < ${MIN_TOP_SAFE}`);
      assert.ok(px(cap.left) >= MIN_SIDE_SAFE && px(cap.right) >= MIN_SIDE_SAFE, `${worldId} #cap-zone side margin < ${MIN_SIDE_SAFE}`);

      // Bottom HUD safe zone
      assert.ok(deckBot <= MAX_CONTENT_BOTTOM, `${worldId} #deck-stage bottom ${deckBot} intrudes into bottom HUD safe zone`);
      assert.ok(capBot <= MAX_CONTENT_BOTTOM, `${worldId} #cap-zone bottom ${capBot} intrudes into bottom HUD safe zone`);

      // Non-overlapping deck vs caption vertically (gap >= 30px)
      const verticalGap = capTop >= deckBot ? capTop - deckBot : deckTop - capBot;
      assert.ok(verticalGap >= 30, `${worldId} #deck-stage and #cap-zone overlap or gap too tight (${verticalGap}px)`);

      // World-specific chrome safe zone checks
      if (worldId === 'desk-journal' || worldId === 'glass-deck') {
        const chromeTop = parseCssBlock(html, '#chrome-top');
        assert.ok(px(chromeTop.top) >= MIN_TOP_SAFE, `${worldId} #chrome-top top < ${MIN_TOP_SAFE}`);
        assert.ok(px(chromeTop.left) >= MIN_SIDE_SAFE && px(chromeTop.right) >= MIN_SIDE_SAFE);
      } else if (worldId === 'swiss-poster') {
        const chromeBot = parseCssBlock(html, '#chrome-bot');
        const mascot = parseCssBlock(html, '#mascot-dock');
        assert.ok(px(chromeBot.top) >= deckBot + 30, 'swiss-poster #chrome-bot too close to #deck-stage');
        assert.ok(px(chromeBot.top) <= 1440, 'swiss-poster #chrome-bot too low for bottom safe zone');
        assert.ok(px(chromeBot.left) >= MIN_SIDE_SAFE && px(chromeBot.right) >= MIN_SIDE_SAFE);
        // Horizontal clearance between top-left #cap-zone and top-right #mascot-dock
        const capRightEdge = CANVAS_W - px(cap.right);
        const mascotLeftEdge = CANVAS_W - px(mascot.right) - px(mascot.width);
        assert.ok(mascotLeftEdge - capRightEdge >= 20, `swiss-poster cap/mascot horizontal overlap: ${capRightEdge} vs ${mascotLeftEdge}`);
      }
    }
  });

  test('6. Multi-style restyle pack "story-deck" renders 4 distinct styles (palette/layout/caption) + offline gallery.html', () => {
    assert.deepEqual(
      [...RESTYLE_PACKS['story-deck']],
      ['desk-journal', 'swiss-poster', 'glass-deck', 'papercut-reel'],
    );

    const outDir = path.join(TMP_ROOT, 'restyle-story-deck-benchmark');
    const title = '3 bước chốt đơn không cần giảm giá sâu';
    const subtitle = 'Dành cho chủ shop và người kinh doanh một mình';
    const kicker = 'BENCHMARK PHỄU BÁN HÀNG';
    const points = [
      'Mở đầu bằng nỗi đau thật trong 3 giây',
      'Chứng minh bằng số liệu cụ thể không nói chung chung',
      'Chốt 1 lời kêu gọi rõ hành động nhận quà',
    ];

    const res = runCli([
      'template', 'restyle',
      '--pack', 'story-deck',
      '--title', title,
      '--subtitle', subtitle,
      '--kicker', kicker,
      '--points', points.join(';'),
      '--duration', '16',
      '--out-dir', outDir,
      '--json',
    ]);

    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.equal(res.json.ok, true);
    assert.equal(res.json.pack, 'story-deck');
    assert.equal(res.json.count, 4);
    assert.equal(res.json.zero_watermark, true);
    assert.equal(res.json.zero_paywall, true);

    const manifestPath = path.join(outDir, 'restyle-manifest.json');
    const galleryPath = path.join(outDir, 'gallery.html');
    assert.ok(fs.existsSync(manifestPath), 'Missing restyle-manifest.json');
    assert.ok(fs.existsSync(galleryPath), 'Missing gallery.html');

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.pack, 'story-deck');
    assert.deepEqual(
      manifest.styles.map((s) => s.template),
      ['desk-journal', 'swiss-poster', 'glass-deck', 'papercut-reel'],
    );

    const galleryHtml = fs.readFileSync(galleryPath, 'utf8');
    assert.equal(EXTERNAL_CDN_RE.test(galleryHtml), false, 'gallery.html must have 0 external CDN URLs');
    assert.equal(HAN_RE.test(galleryHtml), false, 'gallery.html must have 0 CJK');
    assert.ok(galleryHtml.includes(title), 'gallery.html missing Vietnamese brief title');

    const expectedStyleMarkers = {
      'desk-journal': { palette: '#FBF6EC', layout: 'tab-chip', captionEngine: '.ctok.hi .hl' },
      'swiss-poster': { palette: '#F2EFE9', layout: 'sw-bars', captionEngine: 'translateY(' },
      'glass-deck': { palette: '#0B191C', layout: 'orb-arc', captionEngine: 'background: rgba(7,20,23,0.72)' },
      'papercut-reel': { palette: '#F5EFE6', layout: 'paper-layer', captionEngine: 'c-badge' },
    };

    const htmlHashes = new Set();
    const palettesFound = new Set();

    for (const [tplId, markers] of Object.entries(expectedStyleMarkers)) {
      const htmlPath = path.join(outDir, tplId, 'index.html');
      const dataPath = path.join(outDir, tplId, 'template-data.json');
      assert.ok(fs.existsSync(htmlPath), `Missing ${tplId}/index.html`);
      assert.ok(fs.existsSync(dataPath), `Missing ${tplId}/template-data.json`);
      const parsedData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      assert.equal(parsedData.id, tplId);
      assert.ok(galleryHtml.includes(`${tplId}/index.html`), `gallery.html missing link to ${tplId}/index.html`);

      const html = fs.readFileSync(htmlPath, 'utf8');
      assert.equal(EXTERNAL_CDN_RE.test(html), false, `${tplId} restyle HTML leaked external URL`);
      assert.equal(HAN_RE.test(html), false, `${tplId} restyle HTML contains CJK`);
      assert.ok(html.includes(title), `${tplId} restyle HTML missing brief title`);
      for (const pt of points) {
        assert.ok(html.includes(pt), `${tplId} restyle HTML missing brief point: ${pt}`);
      }

      assert.ok(html.includes(markers.palette), `${tplId} missing distinct palette ${markers.palette}`);
      assert.ok(html.includes(markers.layout), `${tplId} missing distinct layout marker ${markers.layout}`);
      assert.ok(html.includes(markers.captionEngine), `${tplId} missing distinct caption engine marker ${markers.captionEngine}`);

      palettesFound.add(markers.palette);
      htmlHashes.add(sha256(html));
    }

    assert.equal(palettesFound.size, 4, 'All 4 styles must have distinct palettes');
    assert.equal(htmlHashes.size, 4, 'All 4 styles must generate distinct HTML documents');
  });
});
