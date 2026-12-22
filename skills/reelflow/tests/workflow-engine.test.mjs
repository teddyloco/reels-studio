import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createEmptyWorkflow,
  validateWorkflow,
  topoSort,
  runWorkflow
} from '../sidepanel/workflow-engine.js';

test('createEmptyWorkflow returns prompt-1, gen-1, out-1 and passes validation', () => {
  const wf = createEmptyWorkflow();
  assert.equal(wf.nodes.length, 3);
  assert.deepEqual(wf.nodes.map((n) => n.id), ['prompt-1', 'gen-1', 'out-1']);
  assert.deepEqual(wf.nodes.map((n) => n.type), ['prompt', 'generator', 'output']);

  const res = validateWorkflow(wf);
  assert.equal(res.ok, true);
  assert.deepEqual(res.errors, []);
});

test('validateWorkflow rejects missing prompt, missing generator, duplicate ids, and invalid types', () => {
  const noPrompt = validateWorkflow({
    nodes: [{ id: 'g1', type: 'generator', provider: 'flow' }]
  });
  assert.equal(noPrompt.ok, false);
  assert.ok(noPrompt.errors.some((e) => e.includes('prompt')));

  const noGen = validateWorkflow({
    nodes: [{ id: 'p1', type: 'prompt', text: 'hello' }]
  });
  assert.equal(noGen.ok, false);
  assert.ok(noGen.errors.some((e) => e.includes('generator')));

  const dupId = validateWorkflow({
    nodes: [
      { id: 'dup', type: 'prompt', text: 'a' },
      { id: 'dup', type: 'generator', provider: 'flow' }
    ]
  });
  assert.equal(dupId.ok, false);
  assert.ok(dupId.errors.some((e) => e.includes('Duplicate')));

  const badType = validateWorkflow({
    nodes: [
      { id: 'p1', type: 'prompt', text: 'a' },
      { id: 'g1', type: 'generator', provider: 'flow' },
      { id: 'x1', type: 'unknown-kind' }
    ]
  });
  assert.equal(badType.ok, false);
  assert.ok(badType.errors.some((e) => e.includes('unsupported type')));
});

test('topoSort orders nodes according to dependsOn and preserves order for independent nodes', () => {
  const nodes = [
    { id: 'out-1', type: 'output', dependsOn: ['gen-1'] },
    { id: 'gen-1', type: 'generator', provider: 'flow', dependsOn: ['prompt-1'] },
    { id: 'prompt-1', type: 'prompt', text: 'sunset city' }
  ];
  const sorted = topoSort(nodes);
  assert.deepEqual(sorted.map((n) => n.id), ['prompt-1', 'gen-1', 'out-1']);
});

test('topoSort throws when workflow graph contains a cycle', () => {
  const cyclic = [
    { id: 'a', type: 'prompt', dependsOn: ['b'] },
    { id: 'b', type: 'generator', dependsOn: ['a'] }
  ];
  assert.throws(() => topoSort(cyclic), /cycle/i);
  const validation = validateWorkflow({ nodes: cyclic });
  assert.equal(validation.ok, false);
});

test('runWorkflow executes nodes in order and reports running -> done transitions', async () => {
  const wf = createEmptyWorkflow();
  wf.nodes[0].text = 'Neon skyline timelapse';

  const events = [];
  const res = await runWorkflow(
    wf,
    async (node, ctx) => ({ seenBy: node.id, prevCount: ctx.results.length }),
    {
      onStatus: (node, state) => events.push(`${node.id}:${state}`)
    }
  );

  assert.equal(res.ok, true);
  assert.equal(res.results.length, 3);
  assert.deepEqual(events, [
    'prompt-1:running',
    'prompt-1:done',
    'gen-1:running',
    'gen-1:done',
    'out-1:running',
    'out-1:done'
  ]);
});

test('runWorkflow retries transient failure up to maxRetries then succeeds', async () => {
  const wf = createEmptyWorkflow();
  let genAttempts = 0;

  const res = await runWorkflow(
    wf,
    async (node) => {
      if (node.id === 'gen-1') {
        genAttempts += 1;
        if (genAttempts === 1) {
          throw new Error('Temporary provider busy');
        }
      }
      return { ok: true };
    },
    { maxRetries: 1 }
  );

  assert.equal(res.ok, true);
  assert.equal(genAttempts, 2);
  const genRecord = res.results.find((r) => r.nodeId === 'gen-1');
  assert.equal(genRecord.attempts, 2);
});

test('runWorkflow fails with failedNodeId after exhausting retries', async () => {
  const wf = createEmptyWorkflow();
  let calls = 0;

  const res = await runWorkflow(
    wf,
    async (node) => {
      if (node.id === 'gen-1') {
        calls += 1;
        throw new Error('Persistent failure');
      }
      return { ok: true };
    },
    { maxRetries: 1 }
  );

  assert.equal(res.ok, false);
  assert.equal(res.failedNodeId, 'gen-1');
  assert.equal(calls, 2);
  assert.equal(res.results.length, 2);
});

test('runWorkflow honors AbortSignal and stops remaining nodes', async () => {
  const wf = createEmptyWorkflow();
  const controller = new AbortController();
  const executed = [];

  const res = await runWorkflow(
    wf,
    async (node) => {
      executed.push(node.id);
      if (node.id === 'prompt-1') {
        controller.abort();
      }
      return { ok: true };
    },
    { signal: controller.signal, maxRetries: 1 }
  );

  assert.equal(res.ok, false);
  assert.equal(res.aborted, true);
  assert.deepEqual(executed, ['prompt-1']);
});
