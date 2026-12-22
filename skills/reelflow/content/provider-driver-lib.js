/**
 * Bộ hàm thuần giúp nhận diện provider, kiểm tra trạng thái trang và điền prompt trên DOM.
 * Có thể kiểm thử độc lập trên Node bằng DOM giả.
 */

/**
 * Xác định cấu hình provider khớp với hostname hiện tại.
 * @param {string} hostname
 * @param {{ providers?: Record<string, Record<string, unknown>> }} rules
 * @returns {Record<string, unknown> | null}
 */
export function matchProvider(hostname, rules) {
  if (typeof hostname !== 'string' || !hostname.trim() || !rules || typeof rules !== 'object') {
    return null;
  }
  const normalizedHost = hostname.trim().toLowerCase();
  const providers = rules.providers && typeof rules.providers === 'object' ? rules.providers : {};

  for (const provider of Object.values(providers)) {
    if (!provider || !Array.isArray(provider.hosts)) {
      continue;
    }
    const matched = provider.hosts.some((host) => {
      if (typeof host !== 'string' || !host.trim()) return false;
      const h = host.trim().toLowerCase();
      return normalizedHost === h || normalizedHost.endsWith(`.${h}`);
    });
    if (matched) {
      return provider;
    }
  }
  return null;
}

/**
 * Kiểm tra phần tử có đang bị ẩn hay không (hỗ trợ cả DOM thật và DOM giả).
 * @param {Record<string, unknown> | null} el
 * @returns {boolean}
 */
function isElementVisible(el) {
  if (!el) return false;
  if (el.hidden === true) return false;
  const ariaHidden = typeof el.getAttribute === 'function' ? el.getAttribute('aria-hidden') : el.ariaHidden;
  if (ariaHidden === 'true') return false;
  if (el.style && (el.style.display === 'none' || el.style.visibility === 'hidden')) {
    return false;
  }
  return true;
}

/**
 * Tìm phần tử đầu tiên khớp trong danh sách selector.
 * @param {{ querySelector?: (sel: string) => unknown }} doc
 * @param {string[]} [selectors]
 * @returns {Record<string, unknown> | null}
 */
export function findFirstElement(doc, selectors = []) {
  if (!doc || typeof doc.querySelector !== 'function' || !Array.isArray(selectors)) {
    return null;
  }
  for (const sel of selectors) {
    if (typeof sel !== 'string' || !sel.trim()) continue;
    try {
      const el = doc.querySelector(sel);
      if (el && isElementVisible(el)) {
        return el;
      }
    } catch {
      // Bỏ qua selector không tương thích trên DOM giả
    }
  }
  return null;
}

/**
 * Tìm nút submit khả dụng (không disabled); ưu tiên phần tử cuối khớp nếu có nhiều nút.
 * @param {{ querySelector?: Function, querySelectorAll?: Function }} doc
 * @param {string[]} [selectors]
 * @returns {Record<string, unknown> | null}
 */
export function findSubmitElement(doc, selectors = []) {
  if (!doc || !Array.isArray(selectors)) {
    return null;
  }
  for (const sel of selectors) {
    if (typeof sel !== 'string' || !sel.trim()) continue;
    try {
      if (typeof doc.querySelectorAll === 'function') {
        const list = Array.from(doc.querySelectorAll(sel) || []).filter(
          (el) => isElementVisible(el) && !el.disabled
        );
        if (list.length > 0) {
          return list[list.length - 1];
        }
      } else if (typeof doc.querySelector === 'function') {
        const el = doc.querySelector(sel);
        if (el && isElementVisible(el) && !el.disabled) {
          return el;
        }
      }
    } catch {
      // Bỏ qua selector không hỗ trợ trên môi trường giả lập
    }
  }
  return null;
}

/**
 * Phát sự kiện input (và change nếu là trường nhập chuẩn) để đồng bộ state của SPA.
 * @param {Record<string, unknown>} el
 * @param {boolean} isFormField
 */
function dispatchInputEvents(el, isFormField) {
  if (typeof el.dispatchEvent !== 'function') {
    return;
  }
  const makeEvent = (name) => {
    if (typeof Event === 'function') {
      return new Event(name, { bubbles: true, cancelable: true });
    }
    return { type: name, bubbles: true, cancelable: true };
  };
  el.dispatchEvent(makeEvent('input'));
  if (isFormField) {
    el.dispatchEvent(makeEvent('change'));
  }
}

/**
 * Gán nội dung prompt vào textarea/input hoặc khối contenteditable.
 * @param {Record<string, unknown>} el
 * @param {string} prompt
 */
function writeComposerValue(el, prompt) {
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  const isFormField = tag === 'TEXTAREA' || tag === 'INPUT' || (
    typeof el.value === 'string' && !el.isContentEditable && el.getAttribute?.('contenteditable') !== 'true'
  );

  if (typeof el.focus === 'function') {
    el.focus();
  }

  if (isFormField) {
    const proto = tag === 'TEXTAREA'
      ? globalThis.HTMLTextAreaElement?.prototype
      : tag === 'INPUT'
        ? globalThis.HTMLInputElement?.prototype
        : null;
    const setter = proto ? Object.getOwnPropertyDescriptor(proto, 'value')?.set : null;
    if (setter && el instanceof Object && Object.getPrototypeOf(el) === proto) {
      setter.call(el, prompt);
    } else {
      el.value = prompt;
    }
  } else {
    el.textContent = prompt;
  }

  dispatchInputEvents(el, isFormField);
}

/**
 * Đánh giá trạng thái hiện tại của trang provider dựa trên selector lỗi/bận/composer.
 * @param {{ doc: Record<string, unknown>, hostname?: string, rules?: Record<string, unknown>, provider?: Record<string, unknown> }} ctx
 * @returns {'ready'|'busy'|'blocked'|'unknown'}
 */
export function detectState(ctx = {}) {
  const { doc, hostname, rules } = ctx;
  const provider = ctx.provider || matchProvider(hostname, rules);
  if (!doc || !provider || !provider.selectors) {
    return 'unknown';
  }
  const { selectors } = provider;

  if (findFirstElement(doc, selectors.error)) {
    return 'blocked';
  }
  if (findFirstElement(doc, selectors.busy)) {
    return 'busy';
  }
  if (findFirstElement(doc, selectors.composer)) {
    return 'ready';
  }
  return 'unknown';
}

/**
 * Điền prompt vào ô soạn thảo trên trang provider và tuỳ chọn nhấn nút gửi.
 * @param {{ doc: Record<string, unknown>, hostname?: string, rules?: Record<string, unknown>, provider?: Record<string, unknown>, prompt: string, submit?: boolean }} ctx
 * @returns {{ ok: boolean, state: string, providerId?: string, filled?: boolean, submitted?: boolean, error?: string }}
 */
export function fillPrompt(ctx = {}) {
  const { doc, hostname, rules, prompt, submit = false } = ctx;
  if (typeof prompt !== 'string') {
    return { ok: false, state: 'unknown', error: 'Prompt must be a string.' };
  }

  const provider = ctx.provider || matchProvider(hostname, rules);
  if (!provider) {
    return { ok: false, state: 'unknown', error: `Unsupported provider host: ${String(hostname)}` };
  }

  const state = detectState({ doc, provider });
  if (state === 'blocked') {
    return { ok: false, state, providerId: provider.id, error: 'Provider page is in blocked or error state.' };
  }

  const composer = findFirstElement(doc, provider.selectors?.composer);
  if (!composer) {
    return { ok: false, state, providerId: provider.id, error: 'Composer element not found on page.' };
  }

  writeComposerValue(composer, prompt);

  if (!submit) {
    return {
      ok: true,
      state: detectState({ doc, provider }),
      providerId: provider.id,
      filled: true,
      submitted: false
    };
  }

  const submitBtn = findSubmitElement(doc, provider.selectors?.submit);
  if (!submitBtn || typeof submitBtn.click !== 'function') {
    return {
      ok: false,
      state: detectState({ doc, provider }),
      providerId: provider.id,
      filled: true,
      submitted: false,
      error: 'Submit button not found or disabled.'
    };
  }

  submitBtn.click();
  return {
    ok: true,
    state: detectState({ doc, provider }),
    providerId: provider.id,
    filled: true,
    submitted: true
  };
}
