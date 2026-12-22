/**
 * Quy ước thông điệp nội bộ giữa side panel, service worker và content script.
 */

export const MSG_PREFIX = 'reelflow:';

/**
 * Danh sách mã thông điệp chuẩn của ReelFlow.
 */
export const MSG = Object.freeze({
  PING: 'reelflow:ping',
  STATE_GET: 'reelflow:state:get',
  STATE_UPDATED: 'reelflow:state:updated',
  PROJECT_CREATE: 'reelflow:project:create',
  PROJECT_UPDATE: 'reelflow:project:update',
  PROJECT_DELETE: 'reelflow:project:delete',
  PROJECT_SELECT: 'reelflow:project:select',
  QUEUE_ENQUEUE: 'reelflow:queue:enqueue',
  QUEUE_STOP: 'reelflow:queue:stop',
  STATUS: 'reelflow:status',
  WORKFLOW_RUN: 'reelflow:workflow:run',
  WORKFLOW_NODE_STATUS: 'reelflow:workflow:node_status',
  MOTION_SPLIT: 'reelflow:motion:split',
  PROVIDER_AUTO: 'reelflow:provider:auto',
  HISTORY_CLEAR: 'reelflow:history:clear',
  SETTINGS_UPDATE: 'reelflow:settings:update',
  FILL: 'reelflow:fill',
  PROBE: 'reelflow:probe'
});

/**
 * Kiểm tra một đối tượng có phải thông điệp hợp lệ của ReelFlow không.
 * @param {unknown} msg
 * @returns {boolean}
 */
export function isReelflowMessage(msg) {
  if (!msg || typeof msg !== 'object') {
    return false;
  }
  const { type } = msg;
  if (typeof type !== 'string') {
    return false;
  }
  return type.startsWith(MSG_PREFIX) && type.length > MSG_PREFIX.length;
}

/**
 * Tạo đối tượng thông điệp có kiểm tra mã loại.
 * @param {string} type
 * @param {Record<string, unknown>} [payload]
 * @returns {Record<string, unknown>}
 */
export function createMessage(type, payload = {}) {
  if (typeof type !== 'string' || !type.startsWith(MSG_PREFIX) || type.length <= MSG_PREFIX.length) {
    throw new TypeError(`Invalid ReelFlow message type: ${String(type)}`);
  }
  return { ...payload, type };
}
