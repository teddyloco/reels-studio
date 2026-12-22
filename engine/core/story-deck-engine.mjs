// Reels Studio v4.2: StoryDeck Original Multi-World Motion Engine (MIT)
// 3 radically distinct visual worlds (desk-journal, swiss-poster, glass-deck)
// 4 original animated SVG mascot hosts (fox, owl, cat, kiko) + none + custom --avatar
// 10 original modular scene blocks, 3 distinct progress anchors, 3 distinct caption engines & transitions
// Exposes window.seek(t), window.__hfSeek(t), window.__duration, window.DURATION, window.__sfxCues
// Zero runtime npm deps, zero external CDN, zero watermark, zero paywall, zero CJK

export const STORY_DECK_CAST = Object.freeze([
  { id: 'cat', name_vi: 'Mochi (Mèo Thủ Lĩnh)', vibe_vi: 'Ấm áp, gần gũi cho F&B, đời sống và chia sẻ thực chiến' },
  { id: 'fox', name_vi: 'Milo (Cáo Cố Vấn)', vibe_vi: 'Sắc sảo, lanh lợi cho năng suất, kinh doanh và marketing' },
  { id: 'owl', name_vi: 'Ollie (Cú Đọc Sách)', vibe_vi: 'Điềm tĩnh, học thuật cho giáo dục, sách và quy trình SOP' },
  { id: 'kiko', name_vi: 'Kiko (Khối Đèn Bàn Retro)', vibe_vi: 'Tối giản hiện đại kiểu Braun cho công nghệ, tài chính và SaaS' },
  { id: 'none', name_vi: 'Chỉ chữ & đồ họa', vibe_vi: 'Không hiện nhân vật, tập trung toàn bộ vào bố cục và số liệu' },
]);

export const STORY_DECK_KINDS = Object.freeze([
  'hook-headline',
  'myth-vs-fact',
  'meter-gauge',
  'step-cards',
  'funnel-bars',
  'quote-stamp',
  'timeline-arc',
  'before-after-card',
  'checklist-ticket',
  'cta-postcard',
]);

export const STORY_DECK_WORLDS = Object.freeze({
  'desk-journal': Object.freeze({
    id: 'desk-journal',
    name: 'Sổ Tay Tạp Chí Sáng (StoryDeck · Desk Journal)',
    vs: 'Warm Ivory Notebook Desk, Top Bookmark Tabs & Highlighter Wipe',
    defaultCast: 'cat',
    palette: {
      bg: '#FBF6EC',
      surface: '#FFFFFF',
      surfaceAlt: '#F3EBD9',
      ink: '#1C1917',
      muted: '#6B5E51',
      border: '#D6CBB8',
      accent: '#D95D39',
      accent2: '#2F6F5E',
      highlight: '#FDE68A',
      accentText: '#FFFFFF',
      danger: '#B91C1C',
      success: '#15803D',
    },
  }),
  'swiss-poster': Object.freeze({
    id: 'swiss-poster',
    name: 'Áp Phích Thụy Sĩ Năng Động (StoryDeck · Swiss Poster)',
    vs: 'Bold Swiss Typographic Grid, Bottom Ticker & Split-Mask Slam',
    defaultCast: 'fox',
    palette: {
      bg: '#F2EFE9',
      surface: '#FFFFFF',
      surfaceAlt: '#E6E1D6',
      ink: '#111111',
      muted: '#4B4B4B',
      border: '#111111',
      accent: '#E63946',
      accent2: '#F4B400',
      highlight: '#111111',
      accentText: '#FFFFFF',
      danger: '#E63946',
      success: '#15803D',
    },
  }),
  'glass-deck': Object.freeze({
    id: 'glass-deck',
    name: 'Bộ Thẻ Kính Tầng Sâu (StoryDeck · Glass Deck)',
    vs: 'Deep Emerald Dusk 3D Stacked Card Deck, Orbital Dial & Glow Pill',
    defaultCast: 'kiko',
    palette: {
      bg: '#0B191C',
      surface: 'rgba(255, 255, 255, 0.085)',
      surfaceAlt: 'rgba(255, 255, 255, 0.14)',
      ink: '#F8F5EE',
      muted: '#A9C2C0',
      border: 'rgba(255, 255, 255, 0.22)',
      accent: '#2EC4B6',
      accent2: '#FF9F68',
      highlight: 'rgba(46, 196, 182, 0.22)',
      accentText: '#071417',
      danger: '#FB7185',
      success: '#34D399',
    },
  }),
});

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonEmbed(val) {
  return JSON.stringify(val)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function parseDeckCaption(input) {
  if (Array.isArray(input)) {
    return input
      .map((tok) => (typeof tok === 'string'
        ? { text: tok, em: false, hi: false }
        : { text: String(tok?.text ?? ''), em: Boolean(tok?.em), hi: Boolean(tok?.hi || tok?.box) }))
      .filter((t) => t.text.length > 0);
  }
  const src = String(input ?? '').trim();
  if (!src) return [];
  const out = [];
  const re = /\[\*([^\]]+)\*\]|\[([^\]]+)\]|\*([^*]+)\*|([^\s[\]*]+)/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m[1] !== undefined) out.push({ text: m[1].trim(), em: true, hi: true });
    else if (m[2] !== undefined) out.push({ text: m[2].trim(), em: false, hi: true });
    else if (m[3] !== undefined) out.push({ text: m[3].trim(), em: true, hi: false });
    else if (m[4] !== undefined) out.push({ text: m[4], em: false, hi: false });
  }
  return out.filter((t) => t.text.length > 0);
}

const DEFAULT_STORIES = Object.freeze({
  'desk-journal': {
    kicker: 'GHI CHÉP KINH DOANH F&B',
    title: '4 lý do khách ghé quán 1 lần rồi không quay lại',
    subtitle: 'Lưu lại sổ tay để rà soát quán cuối tuần này',
    cast: 'cat',
    duration: 18,
    scenes: [
      {
        id: 'dj-1', kind: 'hook-headline', duration: 2.8, tab: 'Mở đầu',
        kicker: 'SỔ TAY CHỦ QUÁN · SỐ 04',
        headline: 'Quán đông ngày khai trương nhưng tháng 3 lại vắng?',
        sub: 'Thường không phải vì đồ uống dở, mà rơi vào đúng 4 điểm mù nhỏ.',
        stat: '4 điểm mù',
        caption: 'Thường không phải vì [*đồ uống dở*] mà vì *4 điểm mù*',
      },
      {
        id: 'dj-2', kind: 'myth-vs-fact', duration: 3.0, tab: 'Ngộ nhận',
        mythTag: 'NHẦM TƯỞNG', mythText: 'Chỉ cần giảm giá mạnh 50% là khách sẽ nhớ và quay lại đều.',
        factTag: 'SỰ THẬT', factText: 'Khách săn giảm giá chỉ quay lại khi lần đầu trải nghiệm mượt và nhớ tên 1 món đinh.',
        stamp: 'SỰ THẬT',
        caption: 'Giảm giá kéo khách tới, [trải nghiệm] mới *giữ khách ở lại*',
      },
      {
        id: 'dj-3', kind: 'meter-gauge', duration: 3.0, tab: 'Con số',
        label: 'TỶ LỆ KHÁCH QUYẾT ĐỊNH TRONG 3 PHÚT ĐẦU',
        value: 74, unit: '%', note: 'Từ cách chào ở cửa, bàn sạch khô đến tốc độ đưa ly nước lọc.',
        caption: '[74%] ấn tượng chốt ngay trong *3 phút đầu tiên*',
      },
      {
        id: 'dj-4', kind: 'funnel-bars', duration: 3.2, tab: 'Rơi rụng',
        title: '100 khách ghé lần đầu đi đâu mất?',
        bars: [
          { label: 'Ghé thử lần 1', val: 100, text: '100 người' },
          { label: 'Đợi món dưới 7 phút', val: 72, text: '72 người' },
          { label: 'Nhớ đúng 1 món đinh', val: 41, text: '41 người' },
          { label: 'Quay lại trong 14 ngày', val: 19, text: '19 người' },
        ],
        caption: 'Mỗi khâu hụt một chút, chỉ còn [19 người] *quay lại*',
      },
      {
        id: 'dj-5', kind: 'checklist-ticket', duration: 3.2, tab: 'Rà soát',
        ticketNo: 'PHIẾU #04', title: '4 việc sửa ngay trong 1 tuần',
        items: [
          'Rút menu còn 1 món đinh nổi bật nhất ở góc trên',
          'Chuẩn hóa lời chào và ly nước lọc trong 60 giây',
          'Đo thời gian ra ly giờ cao điểm dưới 7 phút',
          'Gửi thẻ tích điểm gọn kèm tên món khách vừa uống',
        ],
        caption: 'Sửa gọn [4 điểm nhỏ] này là thấy *khách quen tăng rõ*',
      },
      {
        id: 'dj-6', kind: 'cta-postcard', duration: 2.8, tab: 'Lưu lại',
        kicker: 'BƯU THIẾP CHỦ QUÁN',
        headline: 'Lưu lại rà quán tối nay',
        body: 'Gửi thêm cho người bạn đang chuẩn bị mở tiệm cà phê đầu tiên.',
        badge: 'TỪ KHÓA: QUANMOI',
        author: 'Sổ Tay Vận Hành · Reels Studio',
        nextLabel: 'Số tiếp: Cách đặt giá combo dễ gọi gấp đôi',
        caption: 'Lưu lại và gửi cho bạn [sắp mở quán] *nhé*',
      },
    ],
  },
  'swiss-poster': {
    kicker: 'NĂNG SUẤT THỰC CHIẾN',
    title: '3 thói quen xong việc quan trọng trước 11 giờ trưa',
    subtitle: 'Dành cho người đi làm bận rộn hay bị cắt ngang cả ngày',
    cast: 'fox',
    duration: 18,
    scenes: [
      {
        id: 'sp-1', kind: 'hook-headline', duration: 2.8, tab: 'Mở',
        kicker: 'ISSUE 07 · DEEP WORK',
        headline: 'Bận tối mặt tới 8 giờ tối nhưng việc chính vẫn đứng yên?',
        sub: 'Thử đổi đúng 3 giờ đầu buổi sáng theo cấu trúc 3 chặng gọn.',
        stat: '08:00 - 11:00',
        caption: 'Đừng làm [dài hơn], hãy khóa *3 giờ đầu ngày*',
      },
      {
        id: 'sp-2', kind: 'before-after-card', duration: 3.0, tab: 'Đổi nhịp',
        beforeLabel: 'TRƯỚC ĐÂY', beforeVal: '14 lần', beforeSub: 'Mở tin nhắn & chuyển tab mỗi tiếng, não luôn khởi động lại.',
        afterLabel: 'SAU KHI ĐỔI', afterVal: '2 khung', afterSub: 'Chỉ mở chat lúc 11:15 và 16:30, hoàn tất việc lõi liền mạch.',
        delta: 'Tiết kiệm ~2,5 giờ/ngày',
        caption: 'Cắt từ [14 lần] mở chat xuống còn *đúng 2 khung*',
      },
      {
        id: 'sp-3', kind: 'step-cards', duration: 3.2, tab: '3 bước',
        title: 'Khung 3 bước mỗi sáng',
        steps: [
          { no: '01', title: 'Chốt 1 việc nặng từ tối hôm trước', desc: 'Sáng mở mắt là bắt tay làm, không tốn 40 phút chọn việc.' },
          { no: '02', title: '90 phút không thông báo', desc: 'Úp điện thoại sang phòng khác, tắt huy hiệu đỏ trên màn hình.' },
          { no: '03', title: 'Nghỉ ngắn 10 phút đứng dậy', desc: 'Rời ghế uống nước để nhịp 2 giữ tỉnh táo y như nhịp 1.' },
        ],
        caption: 'Chỉ [1 việc nặng] + *90 phút* không thông báo',
      },
      {
        id: 'sp-4', kind: 'timeline-arc', duration: 3.0, tab: 'Lịch trình',
        title: 'Nhịp sáng chuẩn 180 phút',
        nodes: [
          { time: '08:00', label: 'Nhịp 1 lõi' },
          { time: '09:30', label: 'Nghỉ 10p' },
          { time: '09:40', label: 'Chốt bản nháp' },
          { time: '11:00', label: 'Xong việc chính' },
        ],
        caption: 'Đúng [11:00 trưa] việc quan trọng nhất *đã xong*',
      },
      {
        id: 'sp-5', kind: 'quote-stamp', duration: 3.0, tab: 'Cốt lõi',
        quote: 'Buổi chiều bận rộn đến mấy cũng nhẹ đầu, nếu trước bữa trưa bạn đã đẩy xong một việc tạo giá trị thật.',
        author: 'Nguyên tắc 1-90-11',
        stamp: 'ÁP DỤNG NGAY',
        caption: 'Xong [một việc thật] thì cả buổi chiều *nhẹ tênh*',
      },
      {
        id: 'sp-6', kind: 'cta-postcard', duration: 3.0, tab: 'Chốt',
        kicker: 'THỬ THÁCH 5 NGÀY',
        headline: 'Bắt đầu ngay sáng mai',
        body: 'Lưu video này và viết sẵn 1 việc nặng nhất ra giấy trước khi ngủ.',
        badge: 'TỪ KHÓA: SANGMAI',
        author: 'Cẩm Nang Làm Việc · Reels Studio',
        nextLabel: 'Số tới: Cách họp nhóm 15 phút không lan man',
        caption: 'Lưu lại để [thử ngay] *sáng mai lúc 8 giờ*',
      },
    ],
  },
  'glass-deck': {
    kicker: 'TÀI CHÍNH CÁ NHÂN GỌN',
    title: 'Vì sao lương tăng nhưng cuối tháng vẫn trống ví?',
    subtitle: 'Cách chia 3 giỏ tiền tự động ngay ngày nhận lương',
    cast: 'kiko',
    duration: 18,
    scenes: [
      {
        id: 'gd-1', kind: 'hook-headline', duration: 2.8, tab: 'Mở màn',
        kicker: 'BỘ THẺ TÀI CHÍNH · #02',
        headline: 'Thu nhập tăng 30% nhưng số dư cuối tháng vẫn y nguyên?',
        sub: 'Không phải vì bạn thiếu kỷ luật, mà do thứ tự trích tiền bị ngược.',
        stat: '3 giỏ tiền',
        caption: 'Số dư đứng yên vì [*thứ tự trích tiền*] đang *bị ngược*',
      },
      {
        id: 'gd-2', kind: 'meter-gauge', duration: 3.0, tab: 'Lạm phát lối sống',
        label: 'PHẦN LƯƠNG TĂNG BỊ CHI PHÍ NHỎ NUỐT NGAY',
        value: 68, unit: '%', note: 'Gói đăng ký lẻ, phí giao đồ ăn và nâng cấp thói quen không để ý.',
        caption: '[68%] phần lương tăng trôi qua các *khoản chi nhỏ*',
      },
      {
        id: 'gd-3', kind: 'myth-vs-fact', duration: 3.0, tab: 'Đổi thứ tự',
        mythTag: 'CÁCH CŨ', mythText: 'Tiêu hết cả tháng, còn dư bao nhiêu mới chuyển sang tiết kiệm.',
        factTag: 'CÁCH MỚI', factText: 'Ngày lương về, trích tự động 20% trước rồi mới dùng phần còn lại.',
        stamp: 'TRÍCH TRƯỚC',
        caption: 'Chuyển sang [trích trước] ngay *ngày nhận lương*',
      },
      {
        id: 'gd-4', kind: 'funnel-bars', duration: 3.2, tab: 'Tỷ lệ 3 giỏ',
        title: 'Công thức 3 giỏ dễ giữ nhất',
        bars: [
          { label: 'Giỏ 1 · Thiết yếu cố định', val: 55, text: '55%' },
          { label: 'Giỏ 2 · Tích lũy & dự phòng', val: 25, text: '25%' },
          { label: 'Giỏ 3 · Tận hưởng thoải mái', val: 20, text: '20%' },
        ],
        caption: 'Chỉ cần [3 giỏ rõ ràng]: *55 · 25 · 20*',
      },
      {
        id: 'gd-5', kind: 'before-after-card', duration: 3.0, tab: 'Sau 12 tháng',
        beforeLabel: 'TIÊU RỒI MỚI DƯ', beforeVal: '0 tháng', beforeSub: 'Quỹ dự phòng dễ vỡ mỗi khi có việc đột xuất.',
        afterLabel: 'TRÍCH TỰ ĐỘNG 25%', afterVal: '3 tháng', afterSub: 'Tích gọn quỹ dự phòng an tâm mà không cần ghi sổ từng nghìn.',
        delta: '+3 tháng quỹ an toàn',
        caption: 'Sau 1 năm có gọn [3 tháng] *quỹ dự phòng*',
      },
      {
        id: 'gd-6', kind: 'cta-postcard', duration: 3.0, tab: 'Cài ngay',
        kicker: 'GỢI Ý THỰC HÀNH',
        headline: 'Cài lệnh chuyển định kỳ 2 phút',
        body: 'Lưu thẻ này để thiết lập ngay ngày nhận lương kỳ tới.',
        badge: 'TỪ KHÓA: BAGIO',
        author: 'Tài Chính Tinh Gọn · Reels Studio',
        nextLabel: 'Thẻ kế: 5 khoản phí ẩn nên rà mỗi quý',
        caption: 'Cài lệnh [2 phút] và *quên nó đi cả năm*',
      },
    ],
  },
});

export const STORY_DECK_CATALOG = Object.freeze(
  Object.values(STORY_DECK_WORLDS).map((w) =>
    Object.freeze({
      id: w.id,
      name: w.name,
      category: 'explainer',
      vs: w.vs,
      webgl: false,
      vendor: [],
      defaultData: DEFAULT_STORIES[w.id],
    }),
  ),
);

export function normalizeDeckScenes(worldId, rawScenes, totalDuration) {
  const fallback = DEFAULT_STORIES[worldId]?.scenes || DEFAULT_STORIES['desk-journal'].scenes;
  const list = Array.isArray(rawScenes) && rawScenes.length ? rawScenes : fallback;
  const rawSum = list.reduce((acc, s) => acc + Math.max(0.5, Number(s?.duration) || 3.0), 0);
  const target = Number.isFinite(Number(totalDuration)) && Number(totalDuration) > 0 ? Number(totalDuration) : rawSum;
  const scale = rawSum > 0 ? target / rawSum : 1;
  let cursor = 0;
  const scenes = list.map((s, idx) => {
    const kind = STORY_DECK_KINDS.includes(s?.kind) ? s.kind : 'step-cards';
    const dur = Math.max(0.35, Number(((Number(s?.duration) || 3.0) * scale).toFixed(4)));
    const start = Number(cursor.toFixed(4));
    cursor += dur;
    const end = idx === list.length - 1 ? Number(target.toFixed(4)) : Number(cursor.toFixed(4));
    const capText = String(s?.caption ?? s?.headline ?? s?.title ?? s?.quote ?? '');
    return {
      ...s,
      id: String(s?.id || `card-${idx + 1}`),
      kind,
      index: idx,
      num: String(idx + 1).padStart(2, '0'),
      tab: String(s?.tab || `Chặng ${idx + 1}`),
      start,
      end,
      duration: Number((end - start).toFixed(4)),
      captionText: capText,
      captionTokens: parseDeckCaption(capText),
    };
  });
  return { scenes, duration: Number(target.toFixed(4)) };
}

export function buildStoryDeckSfxCues(worldId, data = {}, fps = 30) {
  const { scenes } = normalizeDeckScenes(worldId, data.scenes, data.duration);
  const lead = 2 / Math.max(15, Number(fps) || 30);
  const cues = [];
  const add = (t, sfx, reason, gainDb = -14) => {
    cues.push({ t: Math.max(0, Number((t - lead).toFixed(3))), sfx, gain_db: gainDb, reason });
  };
  for (const s of scenes) {
    if (s.kind === 'hook-headline') add(s.start, 'ui-pop', 'Hook opener', -12);
    else if (s.kind === 'myth-vs-fact') {
      add(s.start, 'ui-slide-in', 'Myth card', -14);
      add(s.start + s.duration * 0.45, 'ui-card-flip', 'Fact stamp reveal', -12);
    } else if (s.kind === 'meter-gauge') {
      add(s.start, 'ui-chapter-tick', 'Gauge start', -15);
      add(s.start + s.duration * 0.58, 'ui-reticle-lock', 'Gauge target lock', -13);
    } else if (s.kind === 'step-cards') {
      add(s.start, 'ui-chapter-tick', 'Steps start', -15);
      const n = Array.isArray(s.steps) ? s.steps.length : 3;
      for (let i = 0; i < Math.min(4, n); i++) {
        add(s.start + s.duration * (0.2 + i * 0.2), 'ui-pop', `Step ${i + 1}`, -16);
      }
    } else if (s.kind === 'funnel-bars') {
      add(s.start, 'ui-scan-sweep', 'Funnel bars grow', -14);
    } else if (s.kind === 'quote-stamp') {
      add(s.start, 'ui-slide-in', 'Quote card', -14);
      add(s.start + s.duration * 0.52, 'ui-bookmark-snap', 'Stamp seal', -13);
    } else if (s.kind === 'timeline-arc') {
      add(s.start, 'ui-chapter-tick', 'Timeline arc', -15);
      add(s.start + s.duration * 0.65, 'ui-success-bell', 'Final milestone', -14);
    } else if (s.kind === 'before-after-card') {
      add(s.start, 'ui-toggle-off', 'Before state', -15);
      add(s.start + s.duration * 0.46, 'ui-toggle-on', 'After state', -13);
    } else if (s.kind === 'checklist-ticket') {
      const n = Array.isArray(s.items) ? s.items.length : 4;
      for (let i = 0; i < Math.min(5, n); i++) {
        add(s.start + s.duration * (0.18 + i * 0.16), 'ui-hover-tap', `Check item ${i + 1}`, -16);
      }
    } else if (s.kind === 'cta-postcard') {
      add(s.start, 'ui-whoosh-soft', 'Closing postcard', -13);
      add(s.start + s.duration * 0.48, 'ui-follow-chime', 'CTA chime', -12);
    }
  }
  return cues.sort((a, b) => a.t - b.t);
}

export function mapStoryDeckBrief(worldId, brief = {}, points = []) {
  if (!Array.isArray(points) || points.length === 0) return {};
  const title = String(brief.title || DEFAULT_STORIES[worldId]?.title || 'Ý tưởng chính');
  const kicker = String(brief.kicker || DEFAULT_STORIES[worldId]?.kicker || 'STORYDECK · 9:16');
  const subtitle = String(brief.subtitle || DEFAULT_STORIES[worldId]?.subtitle || 'Lưu lại để áp dụng ngay');
  const scenes = [
    {
      id: 'm-hook', kind: 'hook-headline', duration: 3.0, tab: 'Mở đầu',
      kicker, headline: title, sub: subtitle, stat: `${points.length} ý chính`,
      caption: `[*${title.split(/\s+/).slice(0, 4).join(' ')}*]`,
    },
    {
      id: 'm-steps', kind: 'step-cards', duration: Math.max(4.5, points.length * 1.8), tab: 'Trọng tâm',
      title,
      steps: points.slice(0, 4).map((pt, i) => ({
        no: String(i + 1).padStart(2, '0'),
        title: pt,
        desc: `Điểm hành động ${i + 1} trong lộ trình.`,
      })),
      caption: `Gói gọn trong [${points.length} ý chính] *dễ làm*`,
    },
    {
      id: 'm-check', kind: 'checklist-ticket', duration: 3.2, tab: 'Tóm tắt',
      ticketNo: 'PHIẾU TÓM TẮT', title: 'Rà nhanh trước khi áp dụng',
      items: points.slice(0, 5),
      caption: 'Tích đủ [từng mục] là *hoàn tất*',
    },
    {
      id: 'm-cta', kind: 'cta-postcard', duration: 2.8, tab: 'Lưu lại',
      kicker, headline: 'Lưu lại và thực hành ngay', body: subtitle,
      badge: 'REELS STUDIO · MIT', author: kicker, nextLabel: title.slice(0, 42),
      caption: 'Lưu lại để [áp dụng] *ngay hôm nay*',
    },
  ];
  const dur = Number.isFinite(Number(brief.duration)) && Number(brief.duration) > 0 ? Number(brief.duration) : 14;
  return { scenes, duration: dur };
}

export function buildStoryDeckHtml(worldId, data = {}, options = {}) {
  const world = STORY_DECK_WORLDS[worldId] || STORY_DECK_WORLDS['desk-journal'];
  const merged = data?.contentOnly
    ? { ...data }
    : { ...(DEFAULT_STORIES[world.id] || DEFAULT_STORIES['desk-journal']), ...(data || {}) };
  const cast = STORY_DECK_CAST.some((c) => c.id === merged.cast) ? merged.cast : world.defaultCast;
  const customAccent = /^#[0-9a-f]{6}$/i.test(String(merged.accent || '').trim()) ? String(merged.accent).trim() : null;
  const palette = {
    ...world.palette,
    ...(customAccent ? { accent: customAccent } : {}),
  };
  const { scenes, duration } = normalizeDeckScenes(world.id, merged.scenes, merged.duration);
  const sfxCues = buildStoryDeckSfxCues(world.id, { scenes, duration }, 30);
  const extraFontCss = String(options.fontFaceCss || '');
  const safeAvatar = /^data:image\/(?:png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(String(merged.avatarImage || '').trim())
    ? String(merged.avatarImage).trim()
    : '';

  const srItems = scenes.map((s) => {
    const bits = [
      s.tab, s.kicker, s.headline, s.title, s.sub, s.mythText, s.factText,
      s.note, s.quote, s.body, s.captionText,
      ...(Array.isArray(s.steps) ? s.steps.map((x) => `${x.title} ${x.desc || ''}`) : []),
      ...(Array.isArray(s.items) ? s.items : []),
    ].filter(Boolean).join(' · ');
    return `<li>${esc(bits)}</li>`;
  }).join('');

  const payload = safeJsonEmbed({
    world: world.id,
    cast,
    avatarImage: safeAvatar,
    palette,
    dur: duration,
    scenes,
    sfxCues,
    title: merged.title || '',
  });

  const worldCss = world.id === 'desk-journal'
    ? `
#stage {
  background-color: var(--bg);
  background-image:
    linear-gradient(135deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 42%, rgba(217,93,57,0.06) 100%),
    repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(120,96,72,0.095) 54px, rgba(120,96,72,0.095) 56px);
}
#bg-deco {
  position: absolute; inset: 0; pointer-events: none;
  border-left: 3px solid rgba(217,93,57,0.22);
  margin-left: 52px;
  box-shadow: inset 7px 0 0 rgba(217,93,57,0.12);
}
.card-shell {
  background: var(--surface);
  border: 2.5px solid var(--border);
  border-radius: 26px;
  padding: 52px 48px;
  box-shadow: 12px 14px 0 rgba(28,25,23,0.085), 0 22px 46px rgba(28,25,23,0.08);
  position: relative;
}
.card-shell::before {
  content: "";
  position: absolute; top: -18px; left: 50%; margin-left: -90px; width: 180px; height: 34px;
  background: rgba(253, 230, 138, 0.78);
  border: 1px solid rgba(180, 140, 60, 0.25);
  transform: rotate(-1.6deg);
  box-shadow: 0 4px 10px rgba(28,25,23,0.08);
}
#chrome-top { position: absolute; top: 196px; left: 68px; right: 68px; display: flex; gap: 10px; z-index: 35; }
.tab-chip {
  flex: 1; padding: 14px 6px 18px; border-radius: 16px 16px 6px 6px;
  background: var(--surface-alt); border: 2px solid var(--border); border-bottom: 3px solid var(--ink);
  text-align: center; font-size: 18px; font-weight: 800; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.tab-chip.on { background: var(--accent); color: #FFFFFF; border-color: var(--ink); transform: translateY(-10px); box-shadow: 0 10px 20px rgba(217,93,57,0.28); }
.tab-chip.done { background: #FFFFFF; color: var(--ink); }
#mascot-dock {
  position: absolute; top: 300px; right: 86px; width: 154px; height: 154px; z-index: 42;
  border-radius: 50%; background: #FFFFFF; border: 4px solid var(--ink);
  box-shadow: 6px 8px 0 rgba(28,25,23,0.14); overflow: hidden;
}
#deck-stage { position: absolute; top: 382px; left: 74px; right: 74px; height: 860px; z-index: 25; }
#cap-zone { position: absolute; top: 1278px; left: 74px; right: 74px; height: 188px; display: flex; align-items: center; justify-content: center; z-index: 40; }
#cap-line { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 10px 14px; font-size: 50px; font-weight: 700; line-height: 1.32; color: var(--ink); text-align: center; }
.ctok.em { font-family: var(--font-serif); font-style: italic; font-weight: 600; font-size: 56px; color: var(--accent); }
.ctok.hi { position: relative; padding: 0 12px; z-index: 1; }
.ctok.hi .hl { position: absolute; left: 0; right: 0; bottom: 4px; height: 76%; background: var(--highlight); border-radius: 6px; z-index: -1; transform-origin: left center; }
`
    : world.id === 'swiss-poster'
      ? `
#stage {
  background-color: var(--bg);
  background-image: linear-gradient(to right, transparent calc(66% - 1px), rgba(17,17,17,0.12) calc(66% - 1px), rgba(17,17,17,0.12) 66%, transparent 66%);
}
#bg-deco {
  position: absolute; right: -24px; bottom: 390px; font-size: 460px; font-weight: 900;
  line-height: 0.85; color: rgba(17,17,17,0.048); letter-spacing: -0.06em; pointer-events: none; z-index: 5;
}
.card-shell {
  background: var(--surface);
  border: 3.5px solid var(--ink);
  border-radius: 4px;
  padding: 46px 44px;
  box-shadow: 10px 10px 0 var(--ink);
  position: relative;
}
.card-shell::after {
  content: ""; position: absolute; top: 0; left: 0; width: 100%; height: 12px; background: var(--accent);
}
#cap-zone {
  position: absolute; top: 204px; left: 68px; right: 248px; height: 220px;
  display: flex; align-items: center; justify-content: flex-start; z-index: 40;
  border-top: 4px solid var(--ink); padding-top: 18px;
}
#cap-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px 12px; font-size: 50px; font-weight: 900; line-height: 1.18; letter-spacing: -0.03em; color: var(--ink); text-align: left; }
.ctok { display: inline-block; overflow: hidden; vertical-align: bottom; }
.ctok.em { font-family: var(--font-serif); font-style: italic; font-weight: 600; font-size: 56px; color: var(--accent); }
.ctok.hi { background: var(--ink); color: #F2EFE9; padding: 2px 14px 4px; }
#mascot-dock {
  position: absolute; top: 204px; right: 68px; width: 156px; height: 156px; z-index: 42;
  background: var(--accent2); border: 4px solid var(--ink); border-radius: 4px; overflow: hidden;
  box-shadow: 6px 6px 0 var(--ink);
}
#deck-stage { position: absolute; top: 464px; left: 68px; right: 68px; height: 910px; z-index: 25; }
#chrome-bot {
  position: absolute; top: 1418px; left: 68px; right: 68px; z-index: 35;
  border-top: 4px solid var(--ink); padding-top: 18px; display: flex; flex-direction: column; gap: 14px;
}
.sw-bars { display: flex; gap: 10px; height: 14px; }
.sw-seg { flex: 1; background: rgba(17,17,17,0.14); border: 2px solid var(--ink); }
.sw-seg.on { background: var(--accent); }
.sw-seg.done { background: var(--ink); }
.sw-meta { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 24px; font-weight: 800; color: var(--ink); }
`
      : `
#stage {
  background-color: var(--bg);
  background-image:
    radial-gradient(circle at 18% 18%, rgba(46,196,182,0.28) 0%, rgba(46,196,182,0) 46%),
    radial-gradient(circle at 86% 74%, rgba(255,159,104,0.22) 0%, rgba(255,159,104,0) 48%),
    radial-gradient(circle at 50% 48%, #10262B 0%, #081214 78%);
}
#bg-deco { position: absolute; inset: 0; pointer-events: none; z-index: 4; }
.ghost-card {
  position: absolute; left: 96px; right: 96px; top: 430px; height: 780px; border-radius: 40px;
  background: rgba(255,255,255,0.045); border: 1.5px solid rgba(255,255,255,0.12); z-index: 10;
}
.ghost-card.g2 { top: 462px; transform: scale(0.90); opacity: 0.55; }
.ghost-card.g1 { top: 444px; transform: scale(0.95); opacity: 0.78; }
.card-shell {
  background: rgba(18, 39, 44, 0.86);
  border: 2px solid rgba(255,255,255,0.20);
  border-top: 2.5px solid rgba(46,196,182,0.65);
  border-radius: 40px;
  padding: 50px 46px;
  box-shadow: 0 34px 72px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.24);
  position: relative;
}
#chrome-top {
  position: absolute; top: 204px; left: 72px; right: 72px; z-index: 35;
  display: flex; align-items: center; justify-content: space-between;
}
.orb-pill {
  display: inline-flex; align-items: center; gap: 18px; padding: 12px 28px 12px 14px;
  border-radius: 999px; background: rgba(255,255,255,0.08); border: 1.5px solid rgba(255,255,255,0.18);
  font-size: 25px; font-weight: 700; color: var(--ink);
}
#mascot-dock {
  width: 118px; height: 118px; border-radius: 30px; background: rgba(255,255,255,0.1);
  border: 2px solid rgba(46,196,182,0.55); overflow: hidden; box-shadow: 0 14px 32px rgba(0,0,0,0.35);
}
#deck-stage { position: absolute; top: 378px; left: 72px; right: 72px; height: 840px; z-index: 25; }
#cap-zone { position: absolute; top: 1286px; left: 72px; right: 72px; height: 184px; display: flex; align-items: center; justify-content: center; z-index: 40; }
#cap-line {
  display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 10px 13px;
  padding: 20px 30px; border-radius: 28px; background: rgba(7,20,23,0.72); border: 1.5px solid rgba(255,255,255,0.16);
  font-size: 46px; font-weight: 700; line-height: 1.3; color: var(--ink); text-align: center;
}
.ctok.em { font-family: var(--font-serif); font-style: italic; font-weight: 500; font-size: 52px; color: var(--accent2); }
.ctok.hi { background: var(--highlight); color: var(--accent); border: 1.5px solid rgba(46,196,182,0.45); border-radius: 12px; padding: 2px 14px; }
`;

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=1080,height=1920,initial-scale=1"/>
<title>${esc(merged.title || world.name)}</title>
<style>
${extraFontCss}
:root {
  --bg: ${palette.bg};
  --surface: ${palette.surface};
  --surface-alt: ${palette.surfaceAlt};
  --ink: ${palette.ink};
  --muted: ${palette.muted};
  --border: ${palette.border};
  --accent: ${palette.accent};
  --accent2: ${palette.accent2};
  --highlight: ${palette.highlight};
  --accent-text: ${palette.accentText};
  --danger: ${palette.danger};
  --success: ${palette.success};
  --font-sans: "Be Vietnam Pro", "Inter", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Arial, sans-serif;
  --font-serif: "Newsreader", "Playfair Display", "New York", ".New York", Georgia, "Times New Roman", serif;
  --font-mono: "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1080px; height: 1920px; overflow: hidden; background: var(--bg); color: var(--ink); font-family: var(--font-sans); -webkit-font-smoothing: antialiased; }
#stage { position: relative; width: 1080px; height: 1920px; overflow: hidden; }
${worldCss}
.scene-pane { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; opacity: 0; pointer-events: none; }
.card-shell { width: 100%; min-height: 700px; display: flex; flex-direction: column; justify-content: space-between; gap: 30px; }
.ctok { display: inline-block; position: relative; }
.ctok.punct { margin-left: -11px; }
.kicker-tag { display: inline-flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
.big-h { font-size: 64px; font-weight: 900; line-height: 1.1; letter-spacing: -0.03em; color: var(--ink); text-wrap: balance; }
.world-desk .big-h { font-family: var(--font-serif); font-size: 68px; font-weight: 700; }
.sub-p { font-size: 32px; line-height: 1.42; color: var(--muted); font-weight: 500; text-wrap: balance; }
.stat-chip { display: inline-block; align-self: flex-start; padding: 14px 28px; border-radius: 999px; background: var(--accent); color: var(--accent-text); font-size: 28px; font-weight: 900; letter-spacing: 0.02em; }
.world-swiss .stat-chip { border-radius: 4px; border: 3px solid var(--ink); }
.split-col { display: flex; flex-direction: column; gap: 24px; }
.mv-box { padding: 30px 32px; border-radius: 22px; background: var(--surface-alt); border: 2px solid var(--border); position: relative; }
.world-swiss .mv-box { border-radius: 4px; border-width: 3px; }
.mv-box.fact { border-color: var(--accent); border-width: 3px; }
.mv-tag { font-size: 20px; font-weight: 900; letter-spacing: 0.14em; margin-bottom: 10px; color: var(--muted); }
.mv-box.fact .mv-tag { color: var(--accent); }
.mv-txt { font-size: 32px; font-weight: 700; line-height: 1.35; color: var(--ink); }
.mv-box.myth .mv-txt { text-decoration: line-through; opacity: 0.6; }
.stamp-seal {
  position: absolute; right: 26px; top: -22px; padding: 8px 20px; border: 4px solid var(--accent);
  color: var(--accent); background: var(--bg); font-size: 22px; font-weight: 900; letter-spacing: 0.12em;
  transform: rotate(7deg); border-radius: 8px;
}
.gauge-box { display: flex; flex-direction: column; align-items: center; gap: 18px; text-align: center; }
.gauge-num { font-size: 132px; font-weight: 900; line-height: 1; letter-spacing: -0.04em; color: var(--ink); margin-top: -118px; font-variant-numeric: tabular-nums; }
.gauge-num span { font-size: 62px; color: var(--accent); margin-left: 4px; }
.step-list { display: flex; flex-direction: column; gap: 20px; }
.step-row { display: flex; gap: 22px; align-items: flex-start; padding: 24px 26px; border-radius: 20px; background: var(--surface-alt); border: 2px solid var(--border); }
.world-swiss .step-row { border-radius: 4px; }
.step-no {
  width: 60px; height: 60px; border-radius: 16px; background: var(--accent); color: var(--accent-text);
  display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 26px; font-weight: 900; flex-shrink: 0;
}
.world-swiss .step-no { border-radius: 2px; }
.step-t { font-size: 30px; font-weight: 800; color: var(--ink); line-height: 1.22; }
.step-d { font-size: 23px; color: var(--muted); margin-top: 6px; line-height: 1.38; font-weight: 500; }
.bar-list { display: flex; flex-direction: column; gap: 24px; }
.bar-hd { display: flex; justify-content: space-between; font-size: 26px; font-weight: 800; margin-bottom: 10px; color: var(--ink); }
.bar-hd span:last-child { color: var(--accent); font-family: var(--font-mono); }
.bar-tr { height: 34px; border-radius: 999px; background: var(--surface-alt); border: 1.5px solid var(--border); overflow: hidden; }
.world-swiss .bar-tr { border-radius: 2px; border-width: 2.5px; }
.bar-fl { height: 100%; background: var(--accent); border-radius: inherit; }
.quote-mark { font-family: var(--font-serif); font-size: 160px; line-height: 0.6; color: var(--accent); opacity: 0.55; }
.quote-txt { font-family: var(--font-serif); font-style: italic; font-size: 46px; line-height: 1.32; color: var(--ink); font-weight: 500; }
.quote-au { font-size: 26px; font-weight: 800; color: var(--muted); letter-spacing: 0.04em; }
.arc-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-top: -10px; }
.arc-nd { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.arc-dot { width: 32px; height: 32px; border-radius: 50%; border: 4px solid var(--border); background: var(--bg); }
.arc-dot.on { background: var(--accent); border-color: var(--accent); box-shadow: 0 0 0 8px rgba(46,196,182,0.2); }
.arc-tm { font-family: var(--font-mono); font-size: 22px; font-weight: 900; color: var(--accent); }
.arc-lb { font-size: 22px; font-weight: 700; color: var(--ink); line-height: 1.2; }
.ba-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
.ba-box { padding: 30px 26px; border-radius: 22px; background: var(--surface-alt); border: 2px solid var(--border); display: flex; flex-direction: column; gap: 14px; }
.world-swiss .ba-box { border-radius: 4px; border-width: 3px; }
.ba-box.after { border-color: var(--accent); border-width: 3px; }
.ba-val { font-size: 62px; font-weight: 900; line-height: 1; letter-spacing: -0.03em; color: var(--ink); }
.ba-box.after .ba-val { color: var(--accent); }
.ticket { border-style: dashed !important; }
.tk-row { display: flex; align-items: flex-start; gap: 18px; padding: 18px 0; border-bottom: 1.5px dashed var(--border); font-size: 28px; font-weight: 700; line-height: 1.32; color: var(--ink); }
.tk-row:last-child { border-bottom: 0; }
.tk-chk { width: 38px; height: 38px; border-radius: 10px; border: 3px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 900; color: transparent; flex-shrink: 0; }
.tk-chk.on { background: var(--accent); border-color: var(--accent); color: var(--accent-text); }
.cta-center { text-align: center; align-items: center !important; }
.cta-center .stat-chip { align-self: center; }
.cta-next { width: 100%; padding: 20px 26px; border-radius: 18px; background: var(--surface-alt); border: 1.5px solid var(--border); font-size: 24px; font-weight: 700; color: var(--muted); }
.mascot-svg, .mascot-img { width: 100%; height: 100%; display: block; object-fit: cover; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; }
</style>
</head>
<body class="world-${world.id === 'desk-journal' ? 'desk' : world.id === 'swiss-poster' ? 'swiss' : 'glass'}">
<div id="stage">
  ${world.id === 'glass-deck'
    ? '<svg id="bg-deco" viewBox="0 0 1080 1920"><circle cx="540" cy="820" r="390" fill="none" stroke="rgba(46,196,182,0.12)" stroke-width="1.5" stroke-dasharray="10 14"/><circle cx="540" cy="820" r="560" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1.5"/><circle cx="190" cy="480" r="5" fill="#2EC4B6" opacity="0.5"/><circle cx="890" cy="340" r="6" fill="#FF9F68" opacity="0.55"/><circle cx="840" cy="1220" r="4" fill="#F8F5EE" opacity="0.45"/></svg><div class="ghost-card g2"></div><div class="ghost-card g1"></div>'
    : world.id === 'swiss-poster'
      ? '<div id="bg-deco">01</div>'
      : '<div id="bg-deco"></div>'}

  ${world.id === 'desk-journal' ? '<div id="chrome-top"></div><div id="mascot-dock"></div>' : ''}
  ${world.id === 'swiss-poster' ? '<div id="mascot-dock"></div>' : ''}
  ${world.id === 'glass-deck' ? '<div id="chrome-top"><div class="orb-pill"><svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="5"/><circle id="orb-arc" cx="27" cy="27" r="22" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" stroke-dasharray="138.2" stroke-dashoffset="138.2" transform="rotate(-90 27 27)"/></svg><span id="orb-lbl">THẺ 01</span></div><div id="mascot-dock"></div></div>' : ''}

  <div id="deck-stage"></div>
  <div id="cap-zone"><div id="cap-line"></div></div>

  ${world.id === 'swiss-poster' ? '<div id="chrome-bot"><div class="sw-bars" id="sw-bars"></div><div class="sw-meta"><span id="sw-lbl">CHƯƠNG 01 / 06</span><span id="sw-tm">00:00</span></div></div>' : ''}

  <div class="sr-only"><h1>${esc(merged.title)}</h1><ul>${srItems}</ul></div>
</div>

<script>
const D = ${payload};
window.ready = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeBack = (t) => { const x = clamp(t, 0, 1) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };
const easeInOut = (t) => { const x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

function eh(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildMascotSvg(castId) {
  if (D.avatarImage) return '<img class="mascot-img" src="' + D.avatarImage + '" alt="host"/>';
  if (castId === 'fox') {
    return '<svg class="mascot-svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FFF3D6"/>' +
      '<g id="m-ear-l"><polygon points="24,52 30,16 54,38" fill="#D95D39" stroke="#111" stroke-width="3.2" stroke-linejoin="round"/><polygon points="31,44 34,26 47,38" fill="#FDE68A"/></g>' +
      '<g id="m-ear-r"><polygon points="96,52 90,16 66,38" fill="#D95D39" stroke="#111" stroke-width="3.2" stroke-linejoin="round"/><polygon points="89,44 86,26 73,38" fill="#FDE68A"/></g>' +
      '<ellipse cx="60" cy="68" rx="38" ry="31" fill="#E6643C" stroke="#111" stroke-width="3.4"/>' +
      '<path d="M23 68 Q40 62 60 88 Q80 62 97 68 Q94 98 60 99 Q26 98 23 68 Z" fill="#FFF9EE"/>' +
      '<circle class="m-eye" cx="44" cy="63" r="4.6" fill="#111"/><circle class="m-eye" cx="76" cy="63" r="4.6" fill="#111"/>' +
      '<circle cx="45.6" cy="61.2" r="1.5" fill="#FFF"/><circle cx="77.6" cy="61.2" r="1.5" fill="#FFF"/>' +
      '<polygon points="54,75 66,75 60,82" fill="#111"/>' +
      '<path id="m-mouth" d="M52 86 Q60 91 68 86" fill="none" stroke="#111" stroke-width="2.8" stroke-linecap="round"/>' +
      '<polygon points="48,105 60,111 48,117" fill="#2F6F5E" stroke="#111" stroke-width="2"/><polygon points="72,105 60,111 72,117" fill="#2F6F5E" stroke="#111" stroke-width="2"/>' +
      '</svg>';
  }
  if (castId === 'owl') {
    return '<svg class="mascot-svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#E8F1EE"/>' +
      '<g id="m-ear-l"><polygon points="28,36 22,18 46,28" fill="#2F5D62" stroke="#1C1917" stroke-width="3" stroke-linejoin="round"/></g>' +
      '<g id="m-ear-r"><polygon points="92,36 98,18 74,28" fill="#2F5D62" stroke="#1C1917" stroke-width="3" stroke-linejoin="round"/></g>' +
      '<circle cx="60" cy="64" r="37" fill="#3B6E73" stroke="#1C1917" stroke-width="3.4"/>' +
      '<ellipse cx="60" cy="78" rx="22" ry="18" fill="#FBF6EC"/>' +
      '<circle cx="45" cy="56" r="14" fill="#FFF" stroke="#D97706" stroke-width="3.2"/>' +
      '<circle cx="75" cy="56" r="14" fill="#FFF" stroke="#D97706" stroke-width="3.2"/>' +
      '<line x1="59" y1="56" x2="61" y2="56" stroke="#D97706" stroke-width="3.2"/>' +
      '<circle class="m-eye" cx="45" cy="56" r="5" fill="#1C1917"/><circle class="m-eye" cx="75" cy="56" r="5" fill="#1C1917"/>' +
      '<circle cx="46.8" cy="54" r="1.7" fill="#FFF"/><circle cx="76.8" cy="54" r="1.7" fill="#FFF"/>' +
      '<polygon id="m-beak" points="54,67 66,67 60,76" fill="#F59E0B" stroke="#1C1917" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<rect x="30" y="96" width="60" height="18" rx="9" fill="#D95D39" stroke="#1C1917" stroke-width="2.6"/>' +
      '</svg>';
  }
  if (castId === 'kiko') {
    return '<svg class="mascot-svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#122B30"/>' +
      '<line x1="60" y1="16" x2="60" y2="30" stroke="#A9C2C0" stroke-width="4" stroke-linecap="round"/>' +
      '<circle id="m-ant" cx="60" cy="14" r="6" fill="#FF9F68"/>' +
      '<rect x="20" y="30" width="80" height="68" rx="18" fill="#F4EFE4" stroke="#2EC4B6" stroke-width="3"/>' +
      '<rect x="30" y="42" width="60" height="36" rx="10" fill="#0B191C"/>' +
      '<circle class="m-eye" cx="48" cy="60" r="5.5" fill="#2EC4B6"/><circle class="m-eye" cx="72" cy="60" r="5.5" fill="#2EC4B6"/>' +
      '<rect id="m-led" x="55" y="65" width="10" height="4" rx="2" fill="#FF9F68"/>' +
      '<circle cx="38" cy="88" r="3.5" fill="#D95D39"/><circle cx="50" cy="88" r="3.5" fill="#2EC4B6"/><rect x="64" y="85" width="22" height="6" rx="3" fill="#CBD5E1"/>' +
      '</svg>';
  }
  // Default: Mochi Cat
  return '<svg class="mascot-svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FDE68A"/>' +
    '<g id="m-ear-l"><polygon points="24,52 28,20 52,36" fill="#FFFDF8" stroke="#1C1917" stroke-width="3.4" stroke-linejoin="round"/><polygon points="30,44 33,29 45,37" fill="#FCA5A5"/></g>' +
    '<g id="m-ear-r"><polygon points="96,52 92,20 68,36" fill="#FFFDF8" stroke="#1C1917" stroke-width="3.4" stroke-linejoin="round"/><polygon points="90,44 87,29 75,37" fill="#FCA5A5"/></g>' +
    '<ellipse cx="60" cy="68" rx="38" ry="33" fill="#FFFDF8" stroke="#1C1917" stroke-width="3.4"/>' +
    '<path d="M52 36 V44 M60 35 V45 M68 36 V44" stroke="#44403C" stroke-width="3" stroke-linecap="round"/>' +
    '<circle class="m-eye" cx="44" cy="63" r="4.8" fill="#1C1917"/><circle class="m-eye" cx="76" cy="63" r="4.8" fill="#1C1917"/>' +
    '<circle cx="45.8" cy="61" r="1.6" fill="#FFF"/><circle cx="77.8" cy="61" r="1.6" fill="#FFF"/>' +
    '<ellipse cx="36" cy="72" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.75"/><ellipse cx="84" cy="72" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.75"/>' +
    '<polygon points="56,70 64,70 60,75" fill="#D95D39"/>' +
    '<path id="m-mouth" d="M51 79 Q55.5 84 60 79 Q64.5 84 69 79" fill="none" stroke="#1C1917" stroke-width="2.6" stroke-linecap="round"/>' +
    '<line x1="18" y1="68" x2="31" y2="70" stroke="#1C1917" stroke-width="2.2" stroke-linecap="round"/>' +
    '<line x1="18" y1="76" x2="31" y2="76" stroke="#1C1917" stroke-width="2.2" stroke-linecap="round"/>' +
    '<line x1="89" y1="70" x2="102" y2="68" stroke="#1C1917" stroke-width="2.2" stroke-linecap="round"/>' +
    '<line x1="89" y1="76" x2="102" y2="76" stroke="#1C1917" stroke-width="2.2" stroke-linecap="round"/>' +
    '<rect x="34" y="99" width="52" height="14" rx="7" fill="#D95D39" stroke="#1C1917" stroke-width="2.6"/>' +
    '<circle cx="60" cy="108" r="5" fill="#FBBF24" stroke="#1C1917" stroke-width="2"/>' +
    '</svg>';
}

const dock = document.getElementById('mascot-dock');
if (dock) {
  if (D.cast === 'none' && !D.avatarImage) dock.style.display = 'none';
  else dock.innerHTML = buildMascotSvg(D.cast);
}

// Progress chrome setup
const chromeTop = document.getElementById('chrome-top');
if (D.world === 'desk-journal' && chromeTop) {
  chromeTop.innerHTML = D.scenes.map((s, i) => '<div class="tab-chip" data-tb="' + i + '">' + eh(s.num + ' · ' + s.tab) + '</div>').join('');
}
const swBars = document.getElementById('sw-bars');
if (D.world === 'swiss-poster' && swBars) {
  swBars.innerHTML = D.scenes.map((_, i) => '<div class="sw-seg" data-sg="' + i + '"></div>').join('');
}

function buildSceneEl(s) {
  const wrap = document.createElement('section');
  wrap.className = 'scene-pane';
  let inner = '';
  if (s.kind === 'hook-headline') {
    inner = '<div class="card-shell">' +
      '<div class="kicker-tag">' + eh(s.kicker || ('CHẶNG ' + s.num)) + '</div>' +
      '<div class="big-h">' + eh(s.headline || s.title || '') + '</div>' +
      '<div class="sub-p">' + eh(s.sub || '') + '</div>' +
      '<div class="stat-chip" data-a="chip">' + eh(s.stat || s.tab) + '</div>' +
      '</div>';
  } else if (s.kind === 'myth-vs-fact') {
    inner = '<div class="card-shell" style="justify-content:center;gap:40px">' +
      '<div class="kicker-tag">' + eh(s.num + ' · ' + s.tab) + '</div>' +
      '<div class="split-col">' +
        '<div class="mv-box myth" data-a="m1"><div class="mv-tag">' + eh(s.mythTag || 'NHẦM TƯỞNG') + '</div><div class="mv-txt">' + eh(s.mythText || '') + '</div></div>' +
        '<div class="mv-box fact" data-a="m2"><span class="stamp-seal" data-a="st">' + eh(s.stamp || 'SỰ THẬT') + '</span><div class="mv-tag">' + eh(s.factTag || 'SỰ THẬT') + '</div><div class="mv-txt">' + eh(s.factText || '') + '</div></div>' +
      '</div></div>';
  } else if (s.kind === 'meter-gauge') {
    inner = '<div class="card-shell gauge-box">' +
      '<div class="kicker-tag">' + eh(s.label || s.tab) + '</div>' +
      '<svg width="620" height="340" viewBox="0 0 620 340">' +
        '<path d="M70 290 A240 240 0 0 1 550 290" fill="none" stroke="var(--surface-alt)" stroke-width="38" stroke-linecap="round"/>' +
        '<path data-a="garc" d="M70 290 A240 240 0 0 1 550 290" fill="none" stroke="var(--accent)" stroke-width="38" stroke-linecap="round" stroke-dasharray="754" stroke-dashoffset="754"/>' +
      '</svg>' +
      '<div class="gauge-num"><b data-a="gval">0</b><span>' + eh(s.unit || '%') + '</span></div>' +
      '<div class="sub-p" style="max-width:720px">' + eh(s.note || '') + '</div>' +
      '</div>';
  } else if (s.kind === 'step-cards') {
    const steps = (Array.isArray(s.steps) ? s.steps : []).slice(0, 4);
    inner = '<div class="card-shell">' +
      '<div><div class="kicker-tag">' + eh(s.num + ' · ' + s.tab) + '</div><div class="big-h" style="font-size:48px;margin-top:12px">' + eh(s.title || '') + '</div></div>' +
      '<div class="step-list">' + steps.map((st, i) => '<div class="step-row" data-sr="' + i + '"><div class="step-no">' + eh(st.no || ('0' + (i + 1))) + '</div><div><div class="step-t">' + eh(st.title) + '</div><div class="step-d">' + eh(st.desc || '') + '</div></div></div>').join('') + '</div>' +
      '</div>';
  } else if (s.kind === 'funnel-bars') {
    const bars = (Array.isArray(s.bars) ? s.bars : []).slice(0, 5);
    inner = '<div class="card-shell">' +
      '<div><div class="kicker-tag">' + eh(s.num + ' · ' + s.tab) + '</div><div class="big-h" style="font-size:48px;margin-top:12px">' + eh(s.title || '') + '</div></div>' +
      '<div class="bar-list">' + bars.map((b, i) => '<div><div class="bar-hd"><span>' + eh(b.label) + '</span><span>' + eh(b.text || (b.val + '%')) + '</span></div><div class="bar-tr"><div class="bar-fl" data-bf="' + i + '" data-v="' + Math.max(4, Math.min(100, Number(b.val) || 50)) + '" style="width:0%"></div></div></div>').join('') + '</div>' +
      '</div>';
  } else if (s.kind === 'quote-stamp') {
    inner = '<div class="card-shell" style="position:relative">' +
      '<div class="kicker-tag">' + eh(s.num + ' · ' + s.tab) + '</div>' +
      '<div><div class="quote-mark">&ldquo;</div><div class="quote-txt">' + eh(s.quote || '') + '</div></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><div class="quote-au">' + eh(s.author || '') + '</div><div class="stat-chip" data-a="st">' + eh(s.stamp || 'CỐT LÕI') + '</div></div>' +
      '</div>';
  } else if (s.kind === 'timeline-arc') {
    const nodes = (Array.isArray(s.nodes) ? s.nodes : []).slice(0, 4);
    inner = '<div class="card-shell">' +
      '<div><div class="kicker-tag">' + eh(s.num + ' · ' + s.tab) + '</div><div class="big-h" style="font-size:48px;margin-top:12px">' + eh(s.title || '') + '</div></div>' +
      '<svg width="100%" height="180" viewBox="0 0 800 180">' +
        '<path d="M60 140 Q400 10 740 140" fill="none" stroke="var(--surface-alt)" stroke-width="10" stroke-linecap="round"/>' +
        '<path data-a="tarc" d="M60 140 Q400 10 740 140" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="780" stroke-dashoffset="780"/>' +
      '</svg>' +
      '<div class="arc-grid">' + nodes.map((n, i) => '<div class="arc-nd"><div class="arc-dot" data-ad="' + i + '"></div><div class="arc-tm">' + eh(n.time) + '</div><div class="arc-lb">' + eh(n.label) + '</div></div>').join('') + '</div>' +
      '</div>';
  } else if (s.kind === 'before-after-card') {
    inner = '<div class="card-shell" style="justify-content:center;gap:40px">' +
      '<div class="kicker-tag">' + eh(s.num + ' · ' + s.tab) + '</div>' +
      '<div class="ba-grid">' +
        '<div class="ba-box" data-a="b0"><div class="mv-tag">' + eh(s.beforeLabel || 'TRƯỚC') + '</div><div class="ba-val">' + eh(s.beforeVal || '') + '</div><div class="step-d">' + eh(s.beforeSub || '') + '</div></div>' +
        '<div class="ba-box after" data-a="b1"><div class="mv-tag" style="color:var(--accent)">' + eh(s.afterLabel || 'SAU') + '</div><div class="ba-val">' + eh(s.afterVal || '') + '</div><div class="step-d">' + eh(s.afterSub || '') + '</div></div>' +
      '</div>' +
      '<div class="stat-chip" data-a="dl">' + eh(s.delta || 'Cải thiện rõ rệt') + '</div>' +
      '</div>';
  } else if (s.kind === 'checklist-ticket') {
    const items = (Array.isArray(s.items) ? s.items : []).slice(0, 5);
    inner = '<div class="card-shell ticket">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><div class="kicker-tag">' + eh(s.ticketNo || 'PHIẾU RÀ SOÁT') + '</div><div style="font-family:var(--font-mono);font-weight:800;color:var(--muted)">' + eh(s.num + '/' + String(D.scenes.length).padStart(2, '0')) + '</div></div>' +
      '<div class="big-h" style="font-size:44px">' + eh(s.title || '') + '</div>' +
      '<div>' + items.map((it, i) => '<div class="tk-row"><span class="tk-chk" data-tc="' + i + '">&#10003;</span><span>' + eh(it) + '</span></div>').join('') + '</div>' +
      '</div>';
  } else {
    inner = '<div class="card-shell cta-center">' +
      '<div class="kicker-tag">' + eh(s.kicker || 'LƯU LẠI NGAY') + '</div>' +
      '<div class="big-h" style="font-size:60px">' + eh(s.headline || s.title || '') + '</div>' +
      '<div class="sub-p" style="max-width:700px">' + eh(s.body || '') + '</div>' +
      '<div class="stat-chip" data-a="chip">' + eh(s.badge || 'LƯU LẠI') + '</div>' +
      '<div style="font-size:24px;font-weight:800;color:var(--ink)">' + eh(s.author || '') + '</div>' +
      (s.nextLabel ? '<div class="cta-next">' + eh(s.nextLabel) + '</div>' : '') +
      '</div>';
  }
  wrap.innerHTML = inner;
  return wrap;
}

const deckStage = document.getElementById('deck-stage');
const panes = D.scenes.map((s) => { const el = buildSceneEl(s); deckStage.appendChild(el); return el; });
const capLine = document.getElementById('cap-line');
let lastCapId = '';

function renderCaption(s, lp) {
  const toks = s.captionTokens || [];
  if (s.id !== lastCapId) {
    lastCapId = s.id;
    capLine.innerHTML = toks.map((tk, i) => {
      const punct = !tk.hi && /^[,.;:!?\u2026]+$/.test(tk.text);
      const cls = 'ctok' + (tk.em ? ' em' : '') + (tk.hi ? ' hi' : '') + (punct ? ' punct' : '');
      const hl = (D.world === 'desk-journal' && tk.hi) ? '<span class="hl" data-hl="' + i + '"></span>' : '';
      return '<span class="' + cls + '" data-ci="' + i + '">' + hl + eh(tk.text) + '</span>';
    }).join('');
  }
  const els = capLine.querySelectorAll('.ctok');
  const n = Math.max(1, els.length);
  for (let i = 0; i < els.length; i++) {
    const wp = clamp((lp - (i / n) * 0.45) / 0.22, 0, 1);
    const e = easeOut(wp);
    if (D.world === 'swiss-poster') {
      els[i].style.opacity = clamp(wp * 2, 0, 1).toFixed(3);
      els[i].style.transform = 'translateY(' + ((1 - e) * 26).toFixed(1) + 'px)';
    } else if (D.world === 'glass-deck') {
      els[i].style.opacity = (0.35 + 0.65 * e).toFixed(3);
      els[i].style.transform = 'scale(' + (0.94 + 0.06 * e).toFixed(3) + ')';
    } else {
      els[i].style.opacity = (0.25 + 0.75 * e).toFixed(3);
      const hl = els[i].querySelector('.hl');
      if (hl) hl.style.transform = 'scaleX(' + easeOut((wp - 0.1) / 0.9).toFixed(3) + ')';
    }
  }
}

function animateMascot(t) {
  if (!dock || dock.style.display === 'none') return;
  const bob = Math.sin(t * 4.4) * 5;
  const tilt = Math.sin(t * 2.2) * 2.4;
  dock.style.transform = 'translateY(' + bob.toFixed(1) + 'px) rotate(' + tilt.toFixed(2) + 'deg)';
  const blink = (t % 3.2) > 3.06 ? '0.18' : '1';
  dock.querySelectorAll('.m-eye').forEach((e) => { e.style.opacity = blink; });
  const talk = Math.abs(Math.sin(t * 15));
  const m = dock.querySelector('#m-mouth');
  if (m && D.cast === 'fox') m.setAttribute('d', 'M52 86 Q60 ' + (89 + talk * 6).toFixed(1) + ' 68 86');
  const led = dock.querySelector('#m-led');
  if (led) { led.setAttribute('width', (8 + talk * 14).toFixed(1)); led.setAttribute('x', (60 - (4 + talk * 7)).toFixed(1)); }
  const el = dock.querySelector('#m-ear-l'), er = dock.querySelector('#m-ear-r');
  if (el) el.setAttribute('transform', 'rotate(' + (Math.sin(t * 5) * 3).toFixed(1) + ' 38 40)');
  if (er) er.setAttribute('transform', 'rotate(' + (-Math.sin(t * 5 + 1) * 3).toFixed(1) + ' 82 40)');
}

function animateBody(s, pane, lp) {
  const q = (sel) => pane.querySelector(sel);
  const qa = (sel) => pane.querySelectorAll(sel);
  if (s.kind === 'myth-vs-fact') {
    const m2 = q('[data-a="m2"]'), st = q('[data-a="st"]');
    const e2 = easeOut((lp - 0.35) / 0.25);
    if (m2) { m2.style.opacity = e2; m2.style.transform = 'translateY(' + ((1 - e2) * 32).toFixed(1) + 'px)'; }
    const se = easeBack((lp - 0.5) / 0.2);
    if (st) { st.style.opacity = clamp((lp - 0.48) / 0.1, 0, 1); st.style.transform = 'rotate(7deg) scale(' + (1.7 - 0.7 * se).toFixed(3) + ')'; }
  } else if (s.kind === 'meter-gauge') {
    const arc = q('[data-a="garc"]'), valEl = q('[data-a="gval"]');
    const target = Math.max(0, Math.min(100, Number(s.value) || 70));
    const p = easeOut((lp - 0.1) / 0.55);
    if (arc) arc.setAttribute('stroke-dashoffset', (754 * (1 - (target / 100) * p)).toFixed(1));
    if (valEl) valEl.textContent = String(Math.round(target * p));
  } else if (s.kind === 'step-cards') {
    qa('[data-sr]').forEach((row, i) => {
      const e = easeOut((lp - 0.12 - i * 0.18) / 0.22);
      row.style.opacity = e;
      row.style.transform = 'translateX(' + ((1 - e) * 40).toFixed(1) + 'px)';
    });
  } else if (s.kind === 'funnel-bars') {
    qa('[data-bf]').forEach((bar, i) => {
      const v = Number(bar.dataset.v || 50);
      const e = easeOut((lp - 0.1 - i * 0.13) / 0.3);
      bar.style.width = (v * e).toFixed(1) + '%';
    });
  } else if (s.kind === 'timeline-arc') {
    const arc = q('[data-a="tarc"]');
    const p = easeInOut((lp - 0.1) / 0.6);
    if (arc) arc.setAttribute('stroke-dashoffset', (780 * (1 - p)).toFixed(1));
    qa('[data-ad]').forEach((d, i) => d.classList.toggle('on', p >= i / 3.2));
  } else if (s.kind === 'before-after-card') {
    const b1 = q('[data-a="b1"]'), dl = q('[data-a="dl"]');
    const e1 = easeOut((lp - 0.32) / 0.25);
    if (b1) { b1.style.opacity = e1; b1.style.transform = 'translateY(' + ((1 - e1) * 30).toFixed(1) + 'px)'; }
    const ed = easeBack((lp - 0.54) / 0.22);
    if (dl) { dl.style.opacity = clamp((lp - 0.52) / 0.1, 0, 1); dl.style.transform = 'scale(' + (0.75 + 0.25 * ed).toFixed(3) + ')'; }
  } else if (s.kind === 'checklist-ticket') {
    qa('[data-tc]').forEach((c, i) => c.classList.toggle('on', lp >= 0.18 + i * 0.16));
  }
}

function __render(rawT) {
  const t = clamp(Number(rawT) || 0, 0, D.dur);
  let active = D.scenes[D.scenes.length - 1];
  for (let i = 0; i < D.scenes.length; i++) {
    const s = D.scenes[i];
    if (t >= s.start && (t < s.end || i === D.scenes.length - 1)) { active = s; break; }
  }
  const lp = clamp((t - active.start) / Math.max(0.001, active.duration), 0, 1);
  const gp = t / Math.max(0.001, D.dur);

  // Update world-specific progress chrome
  if (D.world === 'desk-journal') {
    document.querySelectorAll('[data-tb]').forEach((tb, i) => {
      tb.classList.toggle('on', i === active.index);
      tb.classList.toggle('done', i < active.index);
    });
  } else if (D.world === 'swiss-poster') {
    const bg = document.getElementById('bg-deco');
    if (bg) bg.textContent = active.num;
    document.querySelectorAll('[data-sg]').forEach((sg, i) => {
      sg.classList.toggle('on', i === active.index);
      sg.classList.toggle('done', i < active.index);
    });
    const lbl = document.getElementById('sw-lbl'), tm = document.getElementById('sw-tm');
    if (lbl) lbl.textContent = 'CHƯƠNG ' + active.num + ' / ' + String(D.scenes.length).padStart(2, '0') + ' · ' + active.tab.toUpperCase();
    if (tm) tm.textContent = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  } else {
    const arc = document.getElementById('orb-arc'), lbl = document.getElementById('orb-lbl');
    if (arc) arc.setAttribute('stroke-dashoffset', (138.2 * (1 - gp)).toFixed(1));
    if (lbl) lbl.textContent = 'THẺ ' + active.num + '/' + String(D.scenes.length).padStart(2, '0') + ' · ' + active.tab;
  }

  // World-specific transitions
  for (let i = 0; i < D.scenes.length; i++) {
    const pane = panes[i];
    if (i === active.index) {
      pane.style.display = 'flex';
      pane.style.zIndex = '26';
      const ent = easeOut(lp / 0.18);
      const isLast = i === D.scenes.length - 1;
      const ex = !isLast && lp > 0.86 ? easeInOut((lp - 0.86) / 0.14) : 0;
      if (D.world === 'desk-journal') {
        pane.style.transform = 'translate(' + ((1 - ent) * 90 - ex * 110).toFixed(1) + 'px,' + ((1 - ent) * 60 - ex * 80).toFixed(1) + 'px) rotate(' + ((1 - ent) * 3.5 - ex * 4.5).toFixed(2) + 'deg)';
      } else if (D.world === 'swiss-poster') {
        pane.style.transform = 'translateX(' + ((1 - ent) * 180 - ex * 200).toFixed(1) + 'px)';
      } else {
        pane.style.transform = 'translate(' + (-ex * 240).toFixed(1) + 'px,' + ((1 - ent) * 48 - ex * 140).toFixed(1) + 'px) rotate(' + (-ex * 9).toFixed(2) + 'deg) scale(' + (0.94 + 0.06 * ent).toFixed(3) + ')';
      }
      pane.style.opacity = (ent * (1 - ex)).toFixed(3);
      animateBody(active, pane, lp);
    } else {
      pane.style.display = 'none';
      pane.style.opacity = '0';
    }
  }

  renderCaption(active, lp);
  animateMascot(t);
}

window.__duration = D.dur;
window.DURATION = D.dur;
window.__sfxCues = D.sfxCues;
let __rafId = 0, __playing = false;
function __stop() { __playing = false; if (__rafId) { cancelAnimationFrame(__rafId); __rafId = 0; } }
window.seek = function(t) { __stop(); __render(t); return Number(t) || 0; };
window.__hfSeek = window.seek;
window.__play = function() {
  if (__playing) return;
  __playing = true;
  const t0 = performance.now();
  const d = Math.max(0.1, Number(D.dur) || 18);
  const tick = (now) => { if (!__playing) return; __render(((now - t0) / 1000) % d); __rafId = requestAnimationFrame(tick); };
  __rafId = requestAnimationFrame(tick);
};
__render(0);
window.ready = true;
if (!(typeof navigator !== 'undefined' && navigator.webdriver) && !/[?&](static|paused)=1/.test(typeof location !== 'undefined' ? location.search : '')) {
  window.__play();
}
</script>
</body>
</html>`;
}
