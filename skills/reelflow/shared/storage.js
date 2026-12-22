/**
 * Lược đồ trạng thái và lớp lưu trữ dùng chung cho chrome.storage.local hoặc bộ nhớ tạm.
 */

export const STATE_KEY = 'reelflow_state_v1';
export const SCHEMA_VERSION = 1;

let idCounter = 0;

/**
 * Sinh mã định danh ngắn duy nhất cục bộ.
 * @param {string} [prefix]
 * @returns {string}
 */
export function createId(prefix = 'rf') {
  idCounter += 1;
  const stamp = Date.now().toString(36);
  const seq = idCounter.toString(36);
  const rand = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
  return `${prefix}-${stamp}-${seq}-${rand}`;
}

/**
 * Tạo cấu trúc motion mặc định cho một dự án.
 * @returns {Record<string, unknown>}
 */
function createDefaultMotion() {
  return {
    duration: 12.6,
    frames: 2,
    ratio: '9:16',
    resolution: '720p',
    sourceUrl: '',
    refImage: '',
    speechAgent: 'ChatGPT',
    syncDialogue: true,
    showSubtitles: true,
    translateDialogue: false,
    autoDownload: false,
    segments: [
      { index: 0, start: 0, end: 6.3, duration: 6.3 },
      { index: 1, start: 6.3, end: 12.6, duration: 6.3 }
    ]
  };
}

/**
 * Tạo cấu trúc generate mặc định cho một dự án.
 * @returns {Record<string, unknown>}
 */
function createDefaultGenerate() {
  return {
    provider: 'flow',
    model: 'flow-image-1',
    ratio: '16:9',
    resolution: '720p',
    quantity: 1,
    prompt: '',
    refImages: []
  };
}

/**
 * Tạo cấu trúc workflow mặc định.
 * @returns {{ nodes: Array<Record<string, unknown>> }}
 */
function createDefaultWorkflow() {
  return {
    nodes: [
      { id: 'prompt-1', type: 'prompt', text: '' },
      { id: 'gen-1', type: 'generator', provider: 'flow' },
      { id: 'out-1', type: 'output' }
    ]
  };
}

/**
 * Tạo một đối tượng dự án chuẩn hoá.
 * @param {{ id?: string, name?: string, kind?: 'standard'|'motion', now?: string }} [opts]
 * @returns {Record<string, unknown>}
 */
export function createDefaultProject(opts = {}) {
  const now = opts.now || new Date().toISOString();
  const kind = opts.kind === 'motion' ? 'motion' : 'standard';
  const rawName = typeof opts.name === 'string' ? opts.name.trim() : '';
  return {
    id: opts.id || createId('proj'),
    name: rawName || 'Untitled',
    kind,
    createdAt: now,
    updatedAt: now,
    generate: createDefaultGenerate(),
    workflow: createDefaultWorkflow(),
    motion: createDefaultMotion()
  };
}

/**
 * Chuẩn hoá một bản ghi dự án từ dữ liệu thô.
 * @param {unknown} raw
 * @returns {Record<string, unknown>}
 */
function normalizeProject(raw) {
  const base = createDefaultProject();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const kind = raw.kind === 'motion' ? 'motion' : 'standard';
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Untitled';
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : base.createdAt;
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : createdAt;

  const generate = raw.generate && typeof raw.generate === 'object'
    ? {
        ...base.generate,
        ...raw.generate,
        refImages: Array.isArray(raw.generate.refImages) ? [...raw.generate.refImages] : []
      }
    : base.generate;

  const workflow = raw.workflow && typeof raw.workflow === 'object' && Array.isArray(raw.workflow.nodes)
    ? { nodes: raw.workflow.nodes.map((node) => ({ ...node })) }
    : base.workflow;

  const motion = raw.motion && typeof raw.motion === 'object'
    ? {
        ...base.motion,
        ...raw.motion,
        segments: Array.isArray(raw.motion.segments)
          ? raw.motion.segments.map((seg) => ({ ...seg }))
          : base.motion.segments
      }
    : base.motion;

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : base.id,
    name,
    kind,
    createdAt,
    updatedAt,
    generate,
    workflow,
    motion
  };
}

/**
 * Chuẩn hoá bản ghi lịch sử chạy.
 * @param {unknown} item
 * @returns {Record<string, unknown> | null}
 */
function normalizeHistoryItem(item) {
  if (!item || typeof item !== 'object') {
    return null;
  }
  return {
    id: typeof item.id === 'string' && item.id ? item.id : createId('hist'),
    at: typeof item.at === 'string' ? item.at : new Date().toISOString(),
    projectId: typeof item.projectId === 'string' ? item.projectId : '',
    provider: typeof item.provider === 'string' ? item.provider : 'flow',
    status: typeof item.status === 'string' ? item.status : 'done',
    message: typeof item.message === 'string' ? item.message : ''
  };
}

/**
 * Nâng cấp và chuẩn hoá state thô sang phiên bản schema hiện hành.
 * Nếu danh sách dự án rỗng, tự động tạo 1 dự án "Untitled".
 * @param {unknown} raw
 * @returns {Record<string, unknown>}
 */
export function migrateState(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const rawProjects = Array.isArray(input.projects) ? input.projects : [];
  const projects = rawProjects.length > 0
    ? rawProjects.map(normalizeProject)
    : [createDefaultProject({ name: 'Untitled', kind: 'standard' })];

  const hasActive = projects.some((p) => p.id === input.activeProjectId);
  const activeProjectId = hasActive ? input.activeProjectId : projects[0].id;

  const rawHistory = Array.isArray(input.history) ? input.history : [];
  const history = rawHistory.map(normalizeHistoryItem).filter(Boolean);

  const rawSettings = input.settings && typeof input.settings === 'object' ? input.settings : {};
  const settings = {
    lang: rawSettings.lang === 'en' ? 'en' : 'vi',
    autoSubmit: Boolean(rawSettings.autoSubmit),
    notes: typeof rawSettings.notes === 'string' ? rawSettings.notes : ''
  };

  return {
    version: SCHEMA_VERSION,
    activeProjectId,
    settings,
    projects,
    history
  };
}

/**
 * Tạo kho lưu trữ trong bộ nhớ phục vụ kiểm thử và chế độ dự phòng.
 * @param {Record<string, unknown>} [initial]
 * @returns {{ get: (keys: string|string[]) => Promise<Record<string, unknown>>, set: (items: Record<string, unknown>) => Promise<void>, remove: (key: string) => Promise<void>, clear: () => Promise<void> }}
 */
export function createMemoryStore(initial = {}) {
  const map = new Map();
  for (const [k, v] of Object.entries(initial)) {
    map.set(k, structuredClone(v));
  }
  return {
    async get(keys) {
      if (typeof keys === 'string') {
        return map.has(keys) ? { [keys]: structuredClone(map.get(keys)) } : {};
      }
      if (Array.isArray(keys)) {
        const out = {};
        for (const k of keys) {
          if (map.has(k)) {
            out[k] = structuredClone(map.get(k));
          }
        }
        return out;
      }
      const all = {};
      for (const [k, v] of map.entries()) {
        all[k] = structuredClone(v);
      }
      return all;
    },
    async set(items) {
      if (!items || typeof items !== 'object') {
        return;
      }
      for (const [k, v] of Object.entries(items)) {
        map.set(k, structuredClone(v));
      }
    },
    async remove(key) {
      map.delete(key);
    },
    async clear() {
      map.clear();
    }
  };
}

/**
 * Tạo adapter nối với chrome.storage.local, tự chuyển sang memory store khi chạy ngoài Chrome.
 * @param {unknown} [area]
 * @returns {{ get: Function, set: Function, remove: Function, clear: Function }}
 */
export function createChromeStore(area = globalThis.chrome?.storage?.local) {
  if (area && typeof area.get === 'function' && typeof area.set === 'function') {
    return {
      get: (keys) => area.get(keys),
      set: (items) => area.set(items),
      remove: (key) => area.remove(key),
      clear: () => area.clear()
    };
  }
  return createMemoryStore();
}

/**
 * Đọc state từ kho lưu trữ và chuẩn hoá theo schema hiện hành.
 * @param {{ get: Function }} store
 * @returns {Promise<Record<string, unknown>>}
 */
export async function loadState(store) {
  const result = await store.get(STATE_KEY);
  const raw = result ? result[STATE_KEY] : undefined;
  return migrateState(raw);
}

/**
 * Lưu state đã chuẩn hoá vào kho lưu trữ.
 * @param {{ set: Function }} store
 * @param {Record<string, unknown>} state
 * @returns {Promise<Record<string, unknown>>}
 */
export async function saveState(store, state) {
  const normalized = migrateState(state);
  await store.set({ [STATE_KEY]: normalized });
  return normalized;
}

/**
 * Tạo thêm dự án mới vào state (bất biến) và chọn làm dự án đang hoạt động.
 * @param {Record<string, unknown>} state
 * @param {{ name?: string, kind?: 'standard'|'motion' }} [input]
 * @returns {Record<string, unknown>}
 */
export function createProject(state, input = {}) {
  const current = migrateState(state);
  const project = createDefaultProject({
    name: input.name,
    kind: input.kind
  });
  return {
    ...current,
    activeProjectId: project.id,
    projects: [project, ...current.projects]
  };
}

/**
 * Cập nhật thông tin một dự án theo id (bất biến).
 * @param {Record<string, unknown>} state
 * @param {string} id
 * @param {Record<string, unknown>} patch
 * @returns {Record<string, unknown>}
 */
export function updateProject(state, id, patch = {}) {
  const current = migrateState(state);
  const now = new Date().toISOString();
  const projects = current.projects.map((proj) => {
    if (proj.id !== id) {
      return proj;
    }
    return normalizeProject({
      ...proj,
      ...patch,
      id: proj.id,
      createdAt: proj.createdAt,
      updatedAt: now
    });
  });
  return { ...current, projects };
}

/**
 * Xoá một dự án khỏi state; nếu không còn dự án nào sẽ tự tạo lại "Untitled".
 * @param {Record<string, unknown>} state
 * @param {string} id
 * @returns {Record<string, unknown>}
 */
export function deleteProject(state, id) {
  const current = migrateState(state);
  const remaining = current.projects.filter((proj) => proj.id !== id);
  const projects = remaining.length > 0
    ? remaining
    : [createDefaultProject({ name: 'Untitled', kind: 'standard' })];
  const activeProjectId = projects.some((p) => p.id === current.activeProjectId)
    ? current.activeProjectId
    : projects[0].id;
  return {
    ...current,
    activeProjectId,
    projects
  };
}

/**
 * Thêm 1 mục nhật ký vào đầu danh sách history.
 * @param {Record<string, unknown>} state
 * @param {{ projectId?: string, provider?: string, status?: string, message?: string }} entry
 * @param {number} [maxItems]
 * @returns {Record<string, unknown>}
 */
export function appendHistory(state, entry, maxItems = 200) {
  const current = migrateState(state);
  const item = normalizeHistoryItem({
    id: createId('hist'),
    at: new Date().toISOString(),
    ...entry
  });
  const nextHistory = [item, ...current.history].slice(0, Math.max(1, maxItems));
  return {
    ...current,
    history: nextHistory
  };
}

/**
 * Xoá toàn bộ lịch sử chạy trong state.
 * @param {Record<string, unknown>} state
 * @returns {Record<string, unknown>}
 */
export function clearHistory(state) {
  const current = migrateState(state);
  return { ...current, history: [] };
}

/**
 * Lấy dự án đang được chọn trong state.
 * @param {Record<string, unknown>} state
 * @returns {Record<string, unknown>}
 */
export function getActiveProject(state) {
  const current = migrateState(state);
  return current.projects.find((p) => p.id === current.activeProjectId) || current.projects[0];
}
