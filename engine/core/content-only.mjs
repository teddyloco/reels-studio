// Dữ liệu template "chỉ nội dung thật": không trộn số liệu mẫu (giá, %, thông số, cam kết).
// Mọi trường người dùng không đưa vào được để trống, template sẽ ẩn phần đó.

const DARK_THEME = (i) => (i % 2 === 0 ? 'light' : 'dark');

/** Template có sẵn ô giá riêng. Template khác nhận giá dưới dạng một ý trong danh sách. */
export const PRICE_SLOT_TEMPLATES = Object.freeze({
  'ecommerce-flash-sale': { price: 'salePrice', oldPrice: 'oldPrice', discount: 'discountBadge' },
  'fnb-menu-promo': { price: 'comboPrice', oldPrice: 'oldPrice', discount: 'badgeText' },
});

/** Template tự có nút kêu gọi: không lặp lại câu kêu gọi ở dòng phụ. */
const CTA_SLOT_TEMPLATES = new Set(['ecommerce-flash-sale', 'fnb-menu-promo', 'checklist-lead-magnet', 'papercut-reel']);

const ITEM_BUILDERS = {
  'papercut-reel': (p) => ({ slides: p.map((heading, i) => ({ badge: `Ý 0${i + 1}`, heading })) }),
  'vox-collage': (p) => ({ cards: p.map((text) => ({ text })) }),
  'comic-hype': (p) => ({ panels: p.map((line) => ({ boom: '', line })) }),
  'rough-whiteboard': (p) => ({ steps: p.map((pt, i) => ({ label: `${i + 1}. ${pt}` })) }),
  'mindmap-pan': (p) => ({ branches: p.map((title) => ({ title })) }),
  'option-compare': (p) => ({ rows: p.map((name) => ({ name })) }),
  'kurzgesagt-science': (p) => ({ nodes: p.map((name) => ({ name })) }),
  'isometric-keynote': (p) => ({ deviceBullets: [...p] }),
  'elevated-editorial': (p) => ({ beats: p.map((heading, i) => ({ theme: DARK_THEME(i), tag: `PHẦN 0${i + 1}`, heading })) }),
  'bilingual-edu': (p) => ({ phrases: p.map((en) => ({ en })) }),
  'viral-skits': (p) => ({ messages: p.map((text, i) => ({ side: i % 2 === 0 ? 'left' : 'right', text })) }),
  'bds-map-3d': (p) => ({ stops: p.map((name) => ({ name })) }),
  'glb-showcase': (p) => ({ bullets: [...p] }),
  'fnb-menu-promo': (p) => ({ items: p.map((name) => ({ name })) }),
  'saas-feature-bento': (p) => ({ cards: p.map((title, i) => ({ tag: `Ý 0${i + 1}`, title })) }),
  'finance-ticker-chart': (p) => ({ tickers: p.map((name) => ({ name })) }),
  'paper-arxiv-walkthrough': (p) => ({ sections: p.map((heading, i) => ({ stage: `0${i + 1}`, heading })) }),
  'ecommerce-flash-sale': (p) => ({ perks: [...p] }),
  'podcast-quote-audiogram': (p) => ({ highlights: [...p] }),
  'before-after-case': (p) => ({ comparisons: p.map((label) => ({ label })) }),
  'step-by-step-recipe': (p) => ({ steps: p.map((title, i) => ({ step: `BƯỚC 0${i + 1}`, title })) }),
  'news-breaking-digest': (p) => ({ bullets: p.map((text, i) => ({ time: `Ý 0${i + 1}`, text })) }),
  'personal-brand-story': (p) => ({ acts: p.map((heading, i) => ({ act: `Ý 0${i + 1}`, heading })) }),
  'checklist-lead-magnet': (p) => ({ items: p.map((text, i) => ({ tag: `MỤC 0${i + 1}`, text })) }),
  'realestate-roi-sheet': (p) => ({ notes: [...p] }),
};

const STORY_DECKS = new Set(['desk-journal', 'swiss-poster', 'glass-deck']);

// Số mục tối đa renderer StoryDeck vẽ trong một cảnh.
const SCENE_LIMITS = { steps: 4, nodes: 4, bars: 5, items: 5 };

/** Cảnh người dùng tự viết mà quá số mục thì tách thành nhiều cảnh, không để mất mục. */
function splitScene(scene) {
  const key = Object.keys(SCENE_LIMITS).find((k) => Array.isArray(scene?.[k]) && scene[k].length > SCENE_LIMITS[k]);
  if (!key) return [scene];
  const max = SCENE_LIMITS[key];
  return Array.from({ length: Math.ceil(scene[key].length / max) }, (_, n) => ({ ...scene, [key]: scene[key].slice(n * max, n * max + max) }));
}

function storyScenes({ title, subtitle, cta, points }) {
  return [
    { id: 'm-hook', kind: 'hook-headline', duration: 3, tab: 'Mở đầu', headline: title, sub: subtitle, caption: '' },
    // Renderer vẽ tối đa 4 thẻ mỗi cảnh: chia thêm cảnh để không mất ý nào.
    ...Array.from({ length: Math.ceil(points.length / 4) }, (_, n) => {
      const chunk = points.slice(n * 4, n * 4 + 4);
      return {
        id: `m-steps-${n + 1}`,
        kind: 'step-cards',
        duration: Math.max(4.5, chunk.length * 1.8),
        tab: 'Nội dung',
        title,
        steps: chunk.map((pt, i) => ({ no: String(n * 4 + i + 1).padStart(2, '0'), title: pt })),
        caption: '',
      };
    }),
    ...(cta ? [{ id: 'm-cta', kind: 'cta-postcard', duration: 2.8, tab: 'Kết', headline: cta, caption: '' }] : []),
  ];
}

/**
 * @param {string} templateId
 * @param {object} brief Nội dung người dùng: title, cta, points[] và mọi trường riêng của template (từ --data).
 */
export function buildContentOnlyData(templateId, brief = {}) {
  const { points: rawPoints, cta: rawCta, ...own } = brief;
  const points = (Array.isArray(rawPoints) ? rawPoints : []).map((p) => String(p).trim()).filter(Boolean);
  const title = String(own.title ?? '');
  const cta = String(rawCta ?? '').trim();
  const derived = STORY_DECKS.has(templateId)
    ? { scenes: storyScenes({ title, subtitle: own.subtitle, cta, points }) }
    : (ITEM_BUILDERS[templateId]?.(points) ?? {});

  const ctaSlot = CTA_SLOT_TEMPLATES.has(templateId);
  return {
    ...derived,
    ...(cta && ctaSlot ? { cta } : {}),
    ...own,
    ...(STORY_DECKS.has(templateId) && Array.isArray(own.scenes) ? { scenes: own.scenes.flatMap(splitScene) } : {}),
    // Dùng chung dòng phụ: giữ cả phụ đề của người dùng lẫn câu kêu gọi.
    ...(cta && !ctaSlot ? { subtitle: own.subtitle ? `${own.subtitle} · ${cta}` : cta } : {}),
    title,
    contentOnly: true,
  };
}
