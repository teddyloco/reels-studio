/**
 * Bộ điều khiển chính của Side Panel: tải cấu hình, đồng bộ state với service worker và điều hướng 5 tab.
 */

import { MSG } from '../shared/protocol.js';
import {
  createChromeStore,
  loadState,
  saveState,
  createProject,
  updateProject,
  deleteProject,
  clearHistory,
  getActiveProject
} from '../shared/storage.js';
import { t } from '../shared/i18n.js';
import {
  renderProjectsTab,
  renderGenerateTab,
  renderWorkflowTab,
  renderMotionTab,
  renderHistoryTab,
  escapeHtml
} from './op-page.js';

const FALLBACK_MODELS = {
  version: 1,
  defaultProvider: 'flow',
  providers: {
    flow: { label: 'Flow', ratios: ['16:9', '9:16', '1:1', '3:4', '4:3'], resolutions: ['360p', '720p'], models: ['flow-image-1', 'flow-video-1'] },
    chatgpt: { label: 'ChatGPT', ratios: ['1:1', '16:9', '9:16', '3:4', '4:3'], resolutions: ['720p', '1080p'], models: ['chatgpt-image-1', 'chatgpt-speech-1'] },
    grok: { label: 'Grok', ratios: ['16:9', '9:16', '1:1', '4:3'], resolutions: ['720p', '1080p'], models: ['grok-visual-1', 'grok-motion-1'] },
    gemini: { label: 'Gemini', ratios: ['16:9', '9:16', '1:1', '3:4', '4:3'], resolutions: ['720p', '1080p'], models: ['gemini-image-1', 'gemini-video-1'] },
    muse: { label: 'Muse', ratios: ['16:9', '9:16', '1:1'], resolutions: ['360p', '720p'], models: ['muse-video-1', 'muse-audio-1'] }
  },
  limits: { quantityMax: 4, maxRefImages: 10 }
};

const fallbackStore = createChromeStore();
let appState = null;
let modelsConfig = FALLBACK_MODELS;
let queueItems = [];
let activeTab = 'projects';
let toastTimer = null;

const uiState = {
  projectSearch: '',
  workflowStatuses: {},
  motionProgress: null
};

/**
 * Kiểm tra xem có đang chạy trong môi trường Chrome Extension không.
 * @returns {boolean}
 */
function hasExtensionRuntime() {
  return Boolean(globalThis.chrome?.runtime?.sendMessage);
}

/**
 * Gửi thông điệp lên service worker, tự động trả lỗi an toàn nếu chạy ngoài extension.
 * @param {Record<string, unknown>} payload
 * @returns {Promise<Record<string, unknown>>}
 */
async function sendToBackground(payload) {
  if (!hasExtensionRuntime()) {
    return { ok: false, fallback: true };
  }
  try {
    const res = await chrome.runtime.sendMessage(payload);
    return res || { ok: false };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Nạp tệp cấu hình rules/models.json nội bộ từ gói extension.
 * @returns {Promise<Record<string, unknown>>}
 */
async function loadModelsConfig() {
  try {
    const url = globalThis.chrome?.runtime?.getURL
      ? chrome.runtime.getURL('rules/models.json')
      : '../rules/models.json';
    const res = await fetch(url);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Dùng cấu hình dự phòng khi mở cục bộ
  }
  return FALLBACK_MODELS;
}

/**
 * Hiển thị thông báo ngắn góc dưới side panel.
 * @param {string} message
 */
function notify(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

/**
 * Cập nhật nhãn ngôn ngữ cho các nút tab và header.
 * @param {string} lang
 */
function syncChromeChromeLabels(lang) {
  const settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) settingsBtn.textContent = t(lang, 'app.settings');
  document.querySelectorAll('#tabBar .rf-tab').forEach((btn) => {
    const key = `tab.${btn.dataset.tab}`;
    btn.textContent = t(lang, key);
    const isCurrent = btn.dataset.tab === activeTab;
    btn.classList.toggle('is-active', isCurrent);
    btn.setAttribute('aria-selected', String(isCurrent));
  });
}

/**
 * Dựng lại dropdown chọn dự án trên thanh header.
 */
function renderProjectSelect() {
  const select = document.getElementById('projectSelect');
  if (!select || !appState) return;
  select.innerHTML = appState.projects.map((p) => (
    `<option value="${escapeHtml(p.id)}" ${p.id === appState.activeProjectId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
  )).join('');
}

/**
 * Cập nhật trạng thái của 1 job trong danh sách queue hiển thị.
 * @param {Record<string, unknown>} job
 */
function upsertQueueJob(job) {
  if (!job || !job.id) return;
  const idx = queueItems.findIndex((item) => item.id === job.id);
  if (idx >= 0) {
    queueItems[idx] = { ...queueItems[idx], ...job };
  } else {
    queueItems = [job, ...queueItems].slice(0, 50);
  }
}

/**
 * Vẽ lại toàn bộ phần nội dung theo tab đang chọn.
 */
function render() {
  if (!appState) return;
  const lang = appState.settings?.lang || 'vi';
  syncChromeChromeLabels(lang);
  renderProjectSelect();

  const container = document.getElementById('tabContent');
  if (!container) return;
  const project = getActiveProject(appState);

  const ctx = {
    state: appState,
    project,
    modelsConfig,
    queue: queueItems,
    lang,
    ui: uiState,
    actions
  };

  if (activeTab === 'projects') {
    renderProjectsTab(container, ctx);
  } else if (activeTab === 'generate') {
    renderGenerateTab(container, ctx);
  } else if (activeTab === 'workflow') {
    renderWorkflowTab(container, ctx);
  } else if (activeTab === 'motion') {
    renderMotionTab(container, ctx);
  } else {
    renderHistoryTab(container, ctx);
  }
}

const actions = {
  rerender: render,
  notify,
  switchTab(tabName) {
    activeTab = tabName;
    render();
  },
  openNewProjectModal() {
    const modal = document.getElementById('newProjectModal');
    const nameInput = document.getElementById('newProjectName');
    const motionBox = document.getElementById('newProjectMotion');
    if (nameInput) nameInput.value = '';
    if (motionBox) motionBox.checked = false;
    if (modal) modal.hidden = false;
    nameInput?.focus();
  },
  async createNewProject({ name, kind }) {
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.PROJECT_CREATE, name, kind });
      if (res.ok && res.state) {
        appState = res.state;
        render();
        return;
      }
    }
    appState = await saveState(fallbackStore, createProject(appState, { name, kind }));
    render();
  },
  async selectProject(id) {
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.PROJECT_SELECT, id });
      if (res.ok && res.state) {
        appState = res.state;
        uiState.workflowStatuses = {};
        render();
        return;
      }
    }
    appState = await saveState(fallbackStore, { ...appState, activeProjectId: id });
    uiState.workflowStatuses = {};
    render();
  },
  async deleteProject(id) {
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.PROJECT_DELETE, id });
      if (res.ok && res.state) {
        appState = res.state;
        render();
        return;
      }
    }
    appState = await saveState(fallbackStore, deleteProject(appState, id));
    render();
  },
  async updateActiveProject(patch) {
    const id = appState.activeProjectId;
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.PROJECT_UPDATE, id, patch });
      if (res.ok && res.state) {
        appState = res.state;
        render();
        return;
      }
    }
    appState = await saveState(fallbackStore, updateProject(appState, id, patch));
    render();
  },
  async enqueueGenerate(payload) {
    const res = await sendToBackground({ type: MSG.QUEUE_ENQUEUE, ...payload });
    if (res.ok && Array.isArray(res.jobs)) {
      res.jobs.forEach(upsertQueueJob);
      notify(`Queued ${res.jobs.length} task(s).`);
      render();
      return;
    }
    notify(res.error || 'Extension service worker unavailable.');
  },
  async stopQueue() {
    await sendToBackground({ type: MSG.QUEUE_STOP });
    notify('Stop signal sent.');
  },
  async probeProvider(provider) {
    const res = await sendToBackground({ type: MSG.PROVIDER_AUTO, provider, activate: true });
    if (res.ok) {
      notify(`${provider} tab ready (${res.state || 'unknown'}).`);
    } else {
      notify(res.error || 'Provider tab unavailable.');
    }
  },
  async runWorkflow(workflow) {
    uiState.workflowStatuses = {};
    render();
    const res = await sendToBackground({ type: MSG.WORKFLOW_RUN, workflow });
    if (!res.ok) {
      notify(res.error || 'Workflow finished with error.');
    } else {
      notify('Workflow completed.');
    }
    render();
  },
  async splitMotion(plan) {
    uiState.motionProgress = { done: plan.segments.length, total: plan.segments.length, running: false };
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.MOTION_SPLIT, plan });
      if (res.ok && res.state) {
        appState = res.state;
        notify(`Split ${plan.segments.length} frame(s) saved.`);
        render();
        return;
      }
    }
    await actions.updateActiveProject({ motion: plan });
    notify(`Split ${plan.segments.length} frame(s) saved.`);
  },
  async runMotionGenerate(plan) {
    const prompt = `Motion ${plan.ratio} ${plan.resolution} · ${plan.segments.length} segments (${plan.speechAgent})`;
    await actions.enqueueGenerate({
      provider: 'flow',
      model: 'flow-video-1',
      ratio: plan.ratio,
      resolution: plan.resolution,
      quantity: 1,
      prompt
    });
  },
  async clearHistory() {
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.HISTORY_CLEAR });
      if (res.ok && res.state) {
        appState = res.state;
        render();
        return;
      }
    }
    appState = await saveState(fallbackStore, clearHistory(appState));
    render();
  }
};

/**
 * Gắn sự kiện cố định cho header, tab bar và 2 modal.
 */
function bindShellEvents() {
  document.getElementById('projectSelect')?.addEventListener('change', (ev) => {
    actions.selectProject(ev.target.value);
  });

  document.querySelectorAll('#tabBar .rf-tab').forEach((btn) => {
    btn.addEventListener('click', () => actions.switchTab(btn.dataset.tab));
  });

  const newModal = document.getElementById('newProjectModal');
  const closeNew = () => { if (newModal) newModal.hidden = true; };
  document.getElementById('closeNewProjectBtn')?.addEventListener('click', closeNew);
  document.getElementById('cancelNewProjectBtn')?.addEventListener('click', closeNew);
  document.getElementById('newProjectForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = document.getElementById('newProjectName')?.value?.trim() || 'Untitled';
    const kind = document.getElementById('newProjectMotion')?.checked ? 'motion' : 'standard';
    closeNew();
    await actions.createNewProject({ name, kind });
  });

  const settingsModal = document.getElementById('settingsModal');
  const closeSettings = () => { if (settingsModal) settingsModal.hidden = true; };
  document.getElementById('settingsBtn')?.addEventListener('click', () => {
    if (!appState) return;
    document.getElementById('settingsLang').value = appState.settings?.lang || 'vi';
    document.getElementById('settingsAutoSubmit').checked = Boolean(appState.settings?.autoSubmit);
    document.getElementById('settingsNotes').value = appState.settings?.notes || '';
    if (settingsModal) settingsModal.hidden = false;
  });
  document.getElementById('closeSettingsBtn')?.addEventListener('click', closeSettings);
  document.getElementById('cancelSettingsBtn')?.addEventListener('click', closeSettings);
  document.getElementById('settingsForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const nextSettings = {
      lang: document.getElementById('settingsLang')?.value === 'en' ? 'en' : 'vi',
      autoSubmit: Boolean(document.getElementById('settingsAutoSubmit')?.checked),
      notes: document.getElementById('settingsNotes')?.value || ''
    };
    closeSettings();
    if (hasExtensionRuntime()) {
      const res = await sendToBackground({ type: MSG.SETTINGS_UPDATE, settings: nextSettings });
      if (res.ok && res.state) {
        appState = res.state;
        render();
        return;
      }
    }
    appState = await saveState(fallbackStore, { ...appState, settings: nextSettings });
    render();
  });

  if (globalThis.chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === MSG.STATUS && msg.job) {
        upsertQueueJob(msg.job);
        render();
      } else if (msg.type === MSG.STATE_UPDATED && msg.state) {
        appState = msg.state;
        render();
      } else if (msg.type === MSG.WORKFLOW_NODE_STATUS && msg.nodeId) {
        uiState.workflowStatuses[msg.nodeId] = {
          status: msg.status,
          durationMs: msg.meta?.durationMs ?? null
        };
        render();
      }
    });
  }
}

/**
 * Khởi động ứng dụng Side Panel.
 */
async function bootstrap() {
  bindShellEvents();
  modelsConfig = await loadModelsConfig();

  if (hasExtensionRuntime()) {
    const res = await sendToBackground({ type: MSG.STATE_GET });
    if (res.ok && res.state) {
      appState = res.state;
      queueItems = Array.isArray(res.queue) ? res.queue : [];
      render();
      return;
    }
  }

  appState = await loadState(fallbackStore);
  render();
}

bootstrap();
