import test from 'node:test';
import assert from 'node:assert/strict';

import { MSG, isReelflowMessage, createMessage } from '../shared/protocol.js';
import {
  STATE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  loadState,
  saveState,
  migrateState,
  createProject,
  updateProject,
  deleteProject,
  appendHistory,
  clearHistory
} from '../shared/storage.js';
import { MESSAGES, t } from '../shared/i18n.js';

test('protocol validates reelflow:* messages and rejects malformed payloads', () => {
  assert.equal(isReelflowMessage({ type: MSG.PING }), true);
  assert.equal(isReelflowMessage(createMessage(MSG.QUEUE_ENQUEUE, { prompt: 'hi' })), true);
  assert.equal(isReelflowMessage({ type: 'reelflow:' }), false);
  assert.equal(isReelflowMessage({ type: 'other:ping' }), false);
  assert.equal(isReelflowMessage(null), false);
  assert.equal(isReelflowMessage('reelflow:ping'), false);
});

test('loadState initializes default "Untitled" project when memory store is empty', async () => {
  const store = createMemoryStore();
  const state = await loadState(store);

  assert.equal(state.version, SCHEMA_VERSION);
  assert.equal(state.projects.length, 1);
  assert.equal(state.projects[0].name, 'Untitled');
  assert.equal(state.projects[0].kind, 'standard');
  assert.equal(state.activeProjectId, state.projects[0].id);
  assert.deepEqual(state.history, []);
});

test('saveState and loadState round-trip state under reelflow_state_v1 key', async () => {
  const store = createMemoryStore();
  let state = await loadState(store);
  state = createProject(state, { name: 'Autumn Motion', kind: 'motion' });
  state = appendHistory(state, {
    projectId: state.activeProjectId,
    provider: 'flow',
    status: 'done',
    message: 'Queued 1 job'
  });

  await saveState(store, state);
  const raw = await store.get(STATE_KEY);
  assert.ok(raw[STATE_KEY]);

  const reloaded = await loadState(store);
  assert.equal(reloaded.projects.length, 2);
  assert.equal(reloaded.projects[0].name, 'Autumn Motion');
  assert.equal(reloaded.projects[0].kind, 'motion');
  assert.equal(reloaded.history.length, 1);
  assert.equal(reloaded.history[0].provider, 'flow');
});

test('updateProject and deleteProject maintain valid activeProjectId and non-empty projects', () => {
  let state = migrateState({ projects: [] });
  const initialId = state.projects[0].id;

  state = updateProject(state, initialId, { name: 'Renamed' });
  assert.equal(state.projects[0].name, 'Renamed');

  state = createProject(state, { name: 'Motion Two', kind: 'motion' });
  const motionId = state.activeProjectId;
  assert.equal(state.projects.length, 2);

  state = deleteProject(state, motionId);
  assert.equal(state.projects.length, 1);
  assert.equal(state.activeProjectId, initialId);

  // Xoá dự án cuối cùng vẫn phải tự tạo lại "Untitled"
  state = deleteProject(state, initialId);
  assert.equal(state.projects.length, 1);
  assert.equal(state.projects[0].name, 'Untitled');
  assert.equal(state.activeProjectId, state.projects[0].id);

  state = appendHistory(state, { provider: 'chatgpt', status: 'done', message: 'ok' });
  assert.equal(state.history.length, 1);
  state = clearHistory(state);
  assert.equal(state.history.length, 0);
});

test('i18n provides at least 40 keys in both vi and en with variable interpolation', () => {
  const viKeys = Object.keys(MESSAGES.vi);
  const enKeys = Object.keys(MESSAGES.en);

  assert.ok(viKeys.length >= 40, `Expected >= 40 vi keys, got ${viKeys.length}`);
  assert.ok(enKeys.length >= 40, `Expected >= 40 en keys, got ${enKeys.length}`);
  assert.deepEqual([...viKeys].sort(), [...enKeys].sort());

  assert.equal(t('en', 'motion.splitting', { done: 1, total: 2 }), 'Splitting 1/2');
  assert.equal(t('vi', 'workflow.progress', { done: 2, total: 3 }), 'Tiến độ 2/3');
  assert.equal(t('fr', 'tab.motion'), 'Motion');
  assert.equal(t('vi', 'missing.key'), 'missing.key');
});
