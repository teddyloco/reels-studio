import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  matchProvider,
  detectState,
  fillPrompt
} from '../content/provider-driver-lib.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules/providers.json'), 'utf8'));

/**
 * Tạo DOM giả lập tối giản ánh xạ selector -> phần tử.
 * @param {Record<string, Record<string, unknown> | Array<Record<string, unknown>>>} map
 */
function createFakeDoc(map) {
  return {
    querySelector(sel) {
      const hit = map[sel];
      if (Array.isArray(hit)) return hit[0] || null;
      return hit || null;
    },
    querySelectorAll(sel) {
      const hit = map[sel];
      if (!hit) return [];
      return Array.isArray(hit) ? hit : [hit];
    }
  };
}

test('matchProvider resolves all 5 supported hosts and rejects unknown hosts', () => {
  assert.equal(matchProvider('flow.google.com', RULES)?.id, 'flow');
  assert.equal(matchProvider('chatgpt.com', RULES)?.id, 'chatgpt');
  assert.equal(matchProvider('grok.com', RULES)?.id, 'grok');
  assert.equal(matchProvider('gemini.google.com', RULES)?.id, 'gemini');
  assert.equal(matchProvider('muse.ai', RULES)?.id, 'muse');
  assert.equal(matchProvider('sub.chatgpt.com', RULES)?.id, 'chatgpt');
  assert.equal(matchProvider('example.org', RULES), null);
});

test('detectState distinguishes ready, busy, blocked, and unknown states', () => {
  const readyDoc = createFakeDoc({ textarea: { tagName: 'TEXTAREA', value: '' } });
  assert.equal(detectState({ doc: readyDoc, hostname: 'flow.google.com', rules: RULES }), 'ready');

  const busyDoc = createFakeDoc({
    textarea: { tagName: 'TEXTAREA', value: '' },
    '[aria-busy="true"]': { tagName: 'DIV' }
  });
  assert.equal(detectState({ doc: busyDoc, hostname: 'flow.google.com', rules: RULES }), 'busy');

  const blockedDoc = createFakeDoc({
    textarea: { tagName: 'TEXTAREA', value: '' },
    '[role="alert"]': { tagName: 'DIV' }
  });
  assert.equal(detectState({ doc: blockedDoc, hostname: 'flow.google.com', rules: RULES }), 'blocked');

  const emptyDoc = createFakeDoc({});
  assert.equal(detectState({ doc: emptyDoc, hostname: 'flow.google.com', rules: RULES }), 'unknown');
});

test('fillPrompt writes to textarea, dispatches input/change, and skips click when submit is false', () => {
  const events = [];
  let clicked = false;
  const textarea = {
    tagName: 'TEXTAREA',
    value: '',
    focused: false,
    focus() { this.focused = true; },
    dispatchEvent(ev) { events.push(ev.type); }
  };
  const submitBtn = {
    tagName: 'BUTTON',
    disabled: false,
    click() { clicked = true; }
  };

  const doc = createFakeDoc({
    textarea,
    'button[type="submit"]': submitBtn
  });

  const res = fillPrompt({
    doc,
    hostname: 'flow.google.com',
    rules: RULES,
    prompt: 'Slow pan across misty pine forest',
    submit: false
  });

  assert.equal(res.ok, true);
  assert.equal(res.state, 'ready');
  assert.equal(res.filled, true);
  assert.equal(res.submitted, false);
  assert.equal(textarea.value, 'Slow pan across misty pine forest');
  assert.equal(textarea.focused, true);
  assert.deepEqual(events, ['input', 'change']);
  assert.equal(clicked, false);
});

test('fillPrompt writes to contenteditable and clicks submit button when submit is true', () => {
  const events = [];
  let clicked = false;
  const editor = {
    tagName: 'DIV',
    isContentEditable: true,
    textContent: '',
    dispatchEvent(ev) { events.push(ev.type); }
  };
  const submitBtn = {
    tagName: 'BUTTON',
    disabled: false,
    click() { clicked = true; }
  };

  const doc = createFakeDoc({
    'rich-textarea [contenteditable="true"]': editor,
    'button[aria-label*="send" i]': submitBtn
  });

  const res = fillPrompt({
    doc,
    hostname: 'gemini.google.com',
    rules: RULES,
    prompt: 'Generate 9:16 storyboard frames',
    submit: true
  });

  assert.equal(res.ok, true);
  assert.equal(res.submitted, true);
  assert.equal(editor.textContent, 'Generate 9:16 storyboard frames');
  assert.deepEqual(events, ['input']);
  assert.equal(clicked, true);
});

test('fillPrompt returns explicit error when page is blocked or submit button is disabled', () => {
  const blockedDoc = createFakeDoc({
    '[role="alert"]': { tagName: 'DIV' },
    textarea: { tagName: 'TEXTAREA', value: '' }
  });
  const blockedRes = fillPrompt({
    doc: blockedDoc,
    hostname: 'grok.com',
    rules: RULES,
    prompt: 'test',
    submit: true
  });
  assert.equal(blockedRes.ok, false);
  assert.equal(blockedRes.state, 'blocked');

  const disabledSubmitDoc = createFakeDoc({
    textarea: { tagName: 'TEXTAREA', value: '', dispatchEvent() {} },
    'button[type="submit"]': { tagName: 'BUTTON', disabled: true, click() {} }
  });
  const disabledRes = fillPrompt({
    doc: disabledSubmitDoc,
    hostname: 'muse.ai',
    rules: RULES,
    prompt: 'test prompt',
    submit: true
  });
  assert.equal(disabledRes.ok, false);
  assert.equal(disabledRes.filled, true);
  assert.equal(disabledRes.submitted, false);
});
