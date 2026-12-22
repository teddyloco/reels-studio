/**
 * MV3 Service Worker (ESM) điều phối hàng đợi, state, workflow, motion và tab provider.
 */

import { MSG, isReelflowMessage } from './shared/protocol.js';
import {
  createChromeStore,
  createId,
  loadState,
  saveState,
  createProject,
  updateProject,
  deleteProject,
  appendHistory,
  clearHistory,
  getActiveProject
} from './shared/storage.js';
import { runWorkflow } from './sidepanel/workflow-engine.js';
import { buildMotionPlan, validateMotionPlan } from './motion/motion-model.js';

const EXTENSION_VERSION = '0.1.0';
const MAX_JOB_RETRIES = 1;
const TAB_LOAD_TIMEOUT_MS = 15000;
const TAB_MSG_TIMEOUT_MS = 10000;

const DEFAULT_PROVIDERS = {
  flow: { id: 'flow', url: 'https://flow.google.com/', urlPatterns: ['https://flow.google.com/*'] },
  chatgpt: { id: 'chatgpt', url: 'https://chatgpt.com/', urlPatterns: ['https://chatgpt.com/*'] },
  grok: { id: 'grok', url: 'https://grok.com/', urlPatterns: ['https://grok.com/*'] },
  gemini: { id: 'gemini', url: 'https://gemini.google.com/', urlPatterns: ['https://gemini.google.com/*'] },
  muse: { id: 'muse', url: 'https://muse.ai/', urlPatterns: ['https://muse.ai/*'] }
};

const store = createChromeStore();
let providerMapCache = null;
const jobQueue = [];
let queueRunning = false;
let stopRequested = false;
let activeWorkflowController = null;

/**
 * Gửi sự kiện broadcast sang side panel nếu đang mở (bỏ qua lỗi không có receiver).
 * @param {Record<string, unknown>} payload
 */
function broadcast(payload) {
  if (!globalThis.chrome?.runtime?.sendMessage) {
    return;
  }
  try {
    const maybePromise = chrome.runtime.sendMessage(payload);
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch(() => {});
    }
  } catch {
    // Side panel chưa mở
  }
}

/**
 * Tải cấu hình provider từ tệp rules/providers.json đóng gói trong extension.
 * @returns {Promise<Record<string, Record<string, unknown>>>}
 */
async function getProviderConfigs() {
  if (providerMapCache) {
    return providerMapCache;
  }
  try {
    if (globalThis.chrome?.runtime?.getURL) {
      const res = await fetch(chrome.runtime.getURL('rules/providers.json'));
      if (res.ok) {
        const json = await res.json();
        if (json && json.providers) {
          providerMapCache = json.providers;
          return providerMapCache;
        }
      }
    }
  } catch {
    // Sử dụng cấu hình mặc định
  }
  providerMapCache = DEFAULT_PROVIDERS;
  return providerMapCache;
}

/**
 * Bọc promise với thời gian chờ an toàn để tránh treo service worker.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @param {string} label
 * @returns {Promise<T>}
 */
function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Chờ một tab hoàn tất trạng thái loading với timeout.
 * @param {number} tabId
 * @param {number} [timeoutMs]
 * @returns {Promise<void>}
 */
function waitForTabComplete(tabId, timeoutMs = TAB_LOAD_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    if (!globalThis.chrome?.tabs?.onUpdated) {
      resolve();
      return;
    }
    let settled = false;
    const cleanup = (timer) => {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup(timer);
        reject(new Error(`Tab ${tabId} load timed out`));
      }
    }, timeoutMs);

    function onUpdated(updatedId, info) {
      if (updatedId === tabId && info.status === 'complete' && !settled) {
        settled = true;
        cleanup(timer);
        resolve();
      }
    }

    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.get(tabId)
      .then((tab) => {
        if (tab?.status === 'complete' && !settled) {
          settled = true;
          cleanup(timer);
          resolve();
        }
      })
      .catch(() => {});
  });
}

/**
 * Tìm tab provider đang mở hoặc tạo tab mới nếu chưa có.
 * @param {string} providerId
 * @param {{ activate?: boolean }} [opts]
 * @returns {Promise<number>}
 */
async function ensureProviderTab(providerId, opts = {}) {
  const configs = await getProviderConfigs();
  const cfg = configs[providerId];
  if (!cfg) {
    throw new Error(`Unknown provider: ${providerId}`);
  }
  if (!globalThis.chrome?.tabs) {
    throw new Error('Chrome tabs API is unavailable in this environment');
  }

  const patterns = Array.isArray(cfg.urlPatterns) ? cfg.urlPatterns : [`https://${cfg.hosts?.[0]}/*`];
  const existing = await chrome.tabs.query({ url: patterns });
  if (existing.length > 0 && typeof existing[0].id === 'number') {
    const tabId = existing[0].id;
    if (opts.activate) {
      await chrome.tabs.update(tabId, { active: true });
    }
    return tabId;
  }

  const created = await chrome.tabs.create({
    url: cfg.url,
    active: Boolean(opts.activate)
  });
  if (typeof created?.id !== 'number') {
    throw new Error(`Failed to open tab for provider: ${providerId}`);
  }
  await waitForTabComplete(created.id);
  return created.id;
}

/**
 * Gửi thông điệp tới content script trong tab với cơ chế timeout an toàn.
 * @param {number} tabId
 * @param {Record<string, unknown>} payload
 * @returns {Promise<Record<string, unknown>>}
 */
async function sendToTab(tabId, payload) {
  if (!globalThis.chrome?.tabs?.sendMessage) {
    throw new Error('chrome.tabs.sendMessage is unavailable');
  }
  const response = await withTimeout(
    chrome.tabs.sendMessage(tabId, payload),
    TAB_MSG_TIMEOUT_MS,
    `Tab ${tabId} message`
  );
  if (!response || typeof response !== 'object') {
    throw new Error('Empty response from provider content script');
  }
  return response;
}

/**
 * Thực thi 1 lần điền prompt trên trang provider đích.
 * @param {{ provider: string, prompt: string, submit?: boolean }} job
 * @returns {Promise<Record<string, unknown>>}
 */
async function dispatchToProvider(job) {
  const tabId = await ensureProviderTab(job.provider, { activate: false });
  const result = await sendToTab(tabId, {
    type: MSG.FILL,
    prompt: job.prompt,
    submit: Boolean(job.submit)
  });
  if (!result.ok) {
    throw new Error(result.error || `Provider returned state: ${result.state || 'unknown'}`);
  }
  return result;
}

/**
 * Ghi lại 1 bản ghi lịch sử chạy vào chrome.storage.local.
 * @param {{ projectId: string, provider: string, status: string, message: string }} entry
 */
async function recordHistory(entry) {
  const state = await loadState(store);
  const next = appendHistory(state, entry);
  await saveState(store, next);
  broadcast({ type: MSG.STATE_UPDATED, state: next });
}

/**
 * Chạy tuần tự toàn bộ hàng đợi trong bộ nhớ, retry tối đa 1 lần cho mỗi job lỗi.
 */
async function processQueue() {
  if (queueRunning) {
    return;
  }
  queueRunning = true;
  stopRequested = false;

  try {
    while (true) {
      if (stopRequested) {
        for (const pending of jobQueue) {
          if (pending.status === 'queued') {
            pending.status = 'error';
            pending.error = 'Stopped by user';
            pending.updatedAt = new Date().toISOString();
            broadcast({ type: MSG.STATUS, job: { ...pending } });
          }
        }
        break;
      }

      const job = jobQueue.find((item) => item.status === 'queued');
      if (!job) {
        break;
      }

      let finished = false;
      let lastError = null;

      for (let attempt = 1; attempt <= 1 + MAX_JOB_RETRIES; attempt += 1) {
        if (stopRequested) {
          lastError = 'Stopped by user';
          break;
        }
        job.attempt = attempt;
        job.status = 'running';
        job.error = null;
        job.updatedAt = new Date().toISOString();
        broadcast({ type: MSG.STATUS, job: { ...job } });

        try {
          const res = await dispatchToProvider(job);
          job.status = 'done';
          job.updatedAt = new Date().toISOString();
          broadcast({ type: MSG.STATUS, job: { ...job } });
          await recordHistory({
            projectId: job.projectId,
            provider: job.provider,
            status: 'done',
            message: `${job.model} (${job.ratio} ${job.resolution}) — ${res.submitted ? 'submitted' : 'filled'}`
          });
          finished = true;
          break;
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err);
        }
      }

      if (!finished) {
        job.status = 'error';
        job.error = lastError || 'Execution failed';
        job.updatedAt = new Date().toISOString();
        broadcast({ type: MSG.STATUS, job: { ...job } });
        await recordHistory({
          projectId: job.projectId,
          provider: job.provider,
          status: 'error',
          message: job.error
        });
      }
    }
  } finally {
    queueRunning = false;
    stopRequested = false;
  }
}

/**
 * Bộ định tuyến xử lý tất cả thông điệp `reelflow:*`.
 * @param {Record<string, unknown>} msg
 * @returns {Promise<Record<string, unknown>>}
 */
async function handleRuntimeMessage(msg) {
  switch (msg.type) {
    case MSG.PING:
      return {
        ok: true,
        version: EXTENSION_VERSION,
        queueLength: jobQueue.length,
        running: queueRunning
      };

    case MSG.STATE_GET: {
      const state = await loadState(store);
      return { ok: true, state, queue: jobQueue.map((j) => ({ ...j })) };
    }

    case MSG.PROJECT_CREATE: {
      const state = await loadState(store);
      const next = createProject(state, {
        name: typeof msg.name === 'string' ? msg.name : 'Untitled',
        kind: msg.kind === 'motion' ? 'motion' : 'standard'
      });
      const saved = await saveState(store, next);
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, state: saved, project: getActiveProject(saved) };
    }

    case MSG.PROJECT_UPDATE: {
      const state = await loadState(store);
      const targetId = typeof msg.id === 'string' ? msg.id : state.activeProjectId;
      const next = updateProject(state, targetId, msg.patch || {});
      const saved = await saveState(store, next);
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, state: saved };
    }

    case MSG.PROJECT_DELETE: {
      const state = await loadState(store);
      const next = deleteProject(state, msg.id);
      const saved = await saveState(store, next);
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, state: saved };
    }

    case MSG.PROJECT_SELECT: {
      const state = await loadState(store);
      const exists = state.projects.some((p) => p.id === msg.id);
      if (!exists) {
        return { ok: false, error: 'Project not found' };
      }
      const saved = await saveState(store, { ...state, activeProjectId: msg.id });
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, state: saved };
    }

    case MSG.SETTINGS_UPDATE: {
      const state = await loadState(store);
      const saved = await saveState(store, {
        ...state,
        settings: { ...state.settings, ...(msg.settings || {}) }
      });
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, state: saved };
    }

    case MSG.QUEUE_ENQUEUE: {
      const state = await loadState(store);
      const project = getActiveProject(state);
      const qty = Math.min(4, Math.max(1, Number(msg.quantity) || 1));
      const prompt = typeof msg.prompt === 'string' ? msg.prompt.trim() : '';
      if (!prompt) {
        return { ok: false, error: 'Prompt cannot be empty' };
      }
      const created = [];
      for (let i = 0; i < qty; i += 1) {
        const job = {
          id: createId('job'),
          projectId: msg.projectId || project.id,
          provider: typeof msg.provider === 'string' ? msg.provider : 'flow',
          model: typeof msg.model === 'string' ? msg.model : 'flow-image-1',
          ratio: typeof msg.ratio === 'string' ? msg.ratio : '16:9',
          resolution: typeof msg.resolution === 'string' ? msg.resolution : '720p',
          prompt,
          submit: Boolean(msg.submit ?? state.settings?.autoSubmit),
          status: 'queued',
          attempt: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          error: null
        };
        jobQueue.push(job);
        created.push({ ...job });
        broadcast({ type: MSG.STATUS, job: { ...job } });
      }
      processQueue();
      return { ok: true, jobs: created };
    }

    case MSG.QUEUE_STOP: {
      stopRequested = true;
      if (activeWorkflowController) {
        activeWorkflowController.abort();
      }
      return { ok: true };
    }

    case MSG.WORKFLOW_RUN: {
      const state = await loadState(store);
      const project = getActiveProject(state);
      const workflow = msg.workflow || project.workflow;
      if (activeWorkflowController) {
        activeWorkflowController.abort();
      }
      const controller = new AbortController();
      activeWorkflowController = controller;
      const { signal } = controller;

      let latestPrompt = '';
      let result;
      try {
        result = await runWorkflow(
          workflow,
          async (node) => {
            if (node.type === 'prompt') {
              latestPrompt = typeof node.text === 'string' ? node.text.trim() : '';
              if (!latestPrompt) {
                throw new Error(`Prompt node "${node.id}" is empty`);
              }
              return { prompt: latestPrompt };
            }
            if (node.type === 'generator') {
              const provider = typeof node.provider === 'string' ? node.provider : 'flow';
              return dispatchToProvider({
                provider,
                prompt: latestPrompt || node.prompt || '',
                submit: Boolean(msg.submit ?? state.settings?.autoSubmit)
              });
            }
            return { completedAt: new Date().toISOString() };
          },
          {
            signal,
            maxRetries: MAX_JOB_RETRIES,
            onStatus: (node, status, meta) => {
              broadcast({
                type: MSG.WORKFLOW_NODE_STATUS,
                nodeId: node.id,
                status,
                meta
              });
            }
          }
        );
      } finally {
        // Luôn xoá cờ đang chạy, kể cả khi luồng ném lỗi; không xoá nhầm cờ của lượt chạy mới hơn.
        if (activeWorkflowController === controller) {
          activeWorkflowController = null;
        }
      }

      await recordHistory({
        projectId: project.id,
        provider: 'workflow',
        status: result.ok ? 'done' : 'error',
        message: result.ok
          ? `Workflow completed (${result.results.length} nodes)`
          : `Workflow failed at ${result.failedNodeId || 'validation'}`
      });
      return { ok: result.ok, result };
    }

    case MSG.MOTION_SPLIT: {
      const state = await loadState(store);
      const project = getActiveProject(state);
      const plan = buildMotionPlan(msg.plan || project.motion);
      const check = validateMotionPlan(plan);
      if (!check.ok) {
        return { ok: false, errors: check.errors };
      }
      const next = updateProject(state, project.id, {
        motion: {
          ...project.motion,
          duration: plan.duration,
          frames: plan.frames,
          ratio: plan.ratio,
          resolution: plan.resolution,
          sourceUrl: plan.sourceUrl,
          refImage: plan.refImage,
          speechAgent: plan.speechAgent,
          syncDialogue: plan.syncDialogue,
          showSubtitles: plan.showSubtitles,
          translateDialogue: plan.translateDialogue,
          autoDownload: plan.autoDownload,
          segments: plan.segments
        }
      });
      const saved = await saveState(store, next);
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, plan, state: saved };
    }

    case MSG.PROVIDER_AUTO: {
      const providerId = typeof msg.provider === 'string' ? msg.provider : 'flow';
      const tabId = await ensureProviderTab(providerId, { activate: Boolean(msg.activate) });
      let probe = { ok: false, state: 'unknown' };
      try {
        probe = await sendToTab(tabId, { type: MSG.PROBE });
      } catch {
        // Content script có thể chưa kịp sẵn sàng ngay sau khi mở tab
      }
      return { ok: true, tabId, providerId, state: probe.state || 'unknown' };
    }

    case MSG.HISTORY_CLEAR: {
      const state = await loadState(store);
      const saved = await saveState(store, clearHistory(state));
      broadcast({ type: MSG.STATE_UPDATED, state: saved });
      return { ok: true, state: saved };
    }

    default:
      return { ok: false, error: `Unhandled message type: ${msg.type}` };
  }
}

if (globalThis.chrome?.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}

if (globalThis.chrome?.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!isReelflowMessage(msg)) {
      return false;
    }
    handleRuntimeMessage(msg)
      .then((res) => sendResponse(res))
      .catch((err) => {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : String(err)
        });
      });
    return true;
  });
}
