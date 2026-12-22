// Dữ liệu template "chỉ nội dung thật": không trộn số liệu mẫu (giá, %, thông số, cam kết).
// Mọi trường người dùng không đưa vào được để trống, template sẽ ẩn phần đó.

const DARK_THEME = (i) => (i % 2 === 0 ? 'light' : 'dark');

/** Template có sẵn ô giá riêng. Template khác nhận giá dưới dạng một ý trong danh sách. */
export const PRICE_SLOT_TEMPLATES = Object.freeze({
  'ecommerce-flash-sale': { price: 'salePrice', oldPrice: 'oldPrice', discount: 'discountBadge' },
  'fnb-menu-promo': { price: 'comboPrice', oldPrice: 'oldPrice', discount: 'badgeText' },
});

/** Template tự có nút kêu gọi: không lặp lại câu kêu gọi ở dòng phụ. */
const CTA_SLOT_TEMPLATES = new Set(['ecommerce-flash-sale', 'fnb-menu-promo', 'checklist-lead-magnet']);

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

function storyScenes({ title, cta, points }) {
  return [
    { id: 'm-hook', kind: 'hook-headline', duration: 3, tab: 'Mở đầu', headline: title, caption: '' },
    ...(points.length
      ? [{
          id: 'm-steps',
          kind: 'step-cards',
          duration: Math.max(4.5, points.length * 1.8),
          tab: 'Nội dung',
          title,
          steps: points.slice(0, 5).map((pt, i) => ({ no: `0${i + 1}`, title: pt })),
          caption: '',
        }]
      : []),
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
    ? { scenes: storyScenes({ title, cta, points }) }
    : (ITEM_BUILDERS[templateId]?.(points) ?? {});

  return {
    ...derived,
    ...(cta ? (CTA_SLOT_TEMPLATES.has(templateId) ? { cta } : { subtitle: cta }) : {}),
    ...own,
    title,
    contentOnly: true,
  };
}
