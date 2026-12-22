/**
 * Content script chạy trên 5 trang provider được cấp phép.
 * Nạp helper thuần từ provider-driver-lib.js và selector từ rules/providers.json.
 */

(() => {
  if (globalThis.__reelflowDriverLoaded) {
    return;
  }
  globalThis.__reelflowDriverLoaded = true;

  const FALLBACK_RULES = {
    version: 1,
    providers: {
      flow: {
        id: 'flow',
        hosts: ['flow.google.com'],
        selectors: {
          composer: ['textarea', '[contenteditable="true"]'],
          submit: ['button[type="submit"]', 'button[aria-label*="create" i]'],
          busy: ['[aria-busy="true"]'],
          error: ['[role="alert"]']
        }
      },
      chatgpt: {
        id: 'chatgpt',
        hosts: ['chatgpt.com'],
        selectors: {
          composer: ['textarea#prompt-textarea', 'div#prompt-textarea[contenteditable="true"]', 'textarea', '[contenteditable="true"]'],
          submit: ['button[data-testid="send-button"]', 'button[type="submit"]'],
          busy: ['button[data-testid="stop-button"]', '[aria-busy="true"]'],
          error: ['[role="alert"]']
        }
      },
      grok: {
        id: 'grok',
        hosts: ['grok.com'],
        selectors: {
          composer: ['textarea', '[contenteditable="true"]'],
          submit: ['button[aria-label*="submit" i]', 'button[type="submit"]'],
          busy: ['button[aria-label*="stop" i]', '[aria-busy="true"]'],
          error: ['[role="alert"]']
        }
      },
      gemini: {
        id: 'gemini',
        hosts: ['gemini.google.com'],
        selectors: {
          composer: ['rich-textarea [contenteditable="true"]', '[contenteditable="true"]', 'textarea'],
          submit: ['button[aria-label*="send" i]', 'button[type="submit"]'],
          busy: ['button[aria-label*="stop" i]', '[aria-busy="true"]'],
          error: ['[role="alert"]']
        }
      },
      muse: {
        id: 'muse',
        hosts: ['muse.ai'],
        selectors: {
          composer: ['textarea', '[contenteditable="true"]'],
          submit: ['button[type="submit"]', 'button[aria-label*="generate" i]'],
          busy: ['[aria-busy="true"]'],
          error: ['[role="alert"]']
        }
      }
    }
  };

  let cachedLib = null;
  let cachedRules = null;

  /**
   * Nạp tệp rules/providers.json nội bộ từ gói extension.
   * @returns {Promise<Record<string, unknown>>}
   */
  async function loadRules() {
    if (cachedRules) {
      return cachedRules;
    }
    try {
      const url = chrome.runtime.getURL('rules/providers.json');
      const res = await fetch(url);
      if (res.ok) {
        cachedRules = await res.json();
        return cachedRules;
      }
    } catch {
      // Dùng bộ selector dự phòng khi không đọc được tệp cục bộ
    }
    cachedRules = FALLBACK_RULES;
    return cachedRules;
  }

  /**
   * Nạp module helper thuần từ gói extension.
   * @returns {Promise<Record<string, Function>>}
   */
  async function loadLib() {
    if (cachedLib) {
      return cachedLib;
    }
    const url = chrome.runtime.getURL('content/provider-driver-lib.js');
    cachedLib = await import(url);
    return cachedLib;
  }

  /**
   * Xử lý thông điệp từ background service worker.
   * @param {Record<string, unknown>} msg
   * @returns {Promise<Record<string, unknown>>}
   */
  async function handleMessage(msg) {
    const [lib, rules] = await Promise.all([loadLib(), loadRules()]);
    const hostname = globalThis.location?.hostname || '';
    const provider = lib.matchProvider(hostname, rules);

    if (msg.type === 'reelflow:ping' || msg.type === 'reelflow:probe') {
      const state = lib.detectState({ doc: document, hostname, rules, provider });
      return {
        ok: Boolean(provider),
        providerId: provider?.id || null,
        state
      };
    }

    if (msg.type === 'reelflow:fill') {
      return lib.fillPrompt({
        doc: document,
        hostname,
        rules,
        provider,
        prompt: typeof msg.prompt === 'string' ? msg.prompt : '',
        submit: Boolean(msg.submit)
      });
    }

    return { ok: false, state: 'unknown', error: `Unsupported content action: ${String(msg.type)}` };
  }

  if (globalThis.chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string' || !msg.type.startsWith('reelflow:')) {
        return false;
      }
      handleMessage(msg)
        .then((res) => sendResponse(res))
        .catch((err) => {
          sendResponse({
            ok: false,
            state: 'unknown',
            error: err instanceof Error ? err.message : String(err)
          });
        });
      return true;
    });
  }
})();
