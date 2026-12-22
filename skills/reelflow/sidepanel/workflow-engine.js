/**
 * Bộ máy kiểm tra, sắp xếp topo và thực thi quy trình dạng nút thuần ESM.
 */

export const VALID_NODE_TYPES = Object.freeze(['prompt', 'generator', 'output']);

/**
 * Tạo mẫu quy trình tối thiểu gồm prompt -> generator -> output.
 * @returns {{ nodes: Array<Record<string, unknown>> }}
 */
export function createEmptyWorkflow() {
  return {
    nodes: [
      { id: 'prompt-1', type: 'prompt', text: '' },
      { id: 'gen-1', type: 'generator', provider: 'flow' },
      { id: 'out-1', type: 'output' }
    ]
  };
}

/**
 * Sắp xếp các nút theo thứ tự phụ thuộc topo (thuật toán Kahn bảo toàn thứ tự gốc).
 * Ném lỗi nếu phát hiện chu trình, trùng mã nút hoặc tham chiếu phụ thuộc không tồn tại.
 * @param {Array<Record<string, unknown>>} nodes
 * @returns {Array<Record<string, unknown>>}
 */
export function topoSort(nodes) {
  if (!Array.isArray(nodes)) {
    throw new TypeError('nodes must be an array');
  }

  const indexById = new Map();
  const nodeById = new Map();
  nodes.forEach((node, idx) => {
    if (!node || typeof node !== 'object' || typeof node.id !== 'string' || !node.id.trim()) {
      throw new Error(`Invalid node at index ${idx}: missing id`);
    }
    if (nodeById.has(node.id)) {
      throw new Error(`Duplicate node id: ${node.id}`);
    }
    indexById.set(node.id, idx);
    nodeById.set(node.id, node);
  });

  const inDegree = new Map();
  const outgoing = new Map();
  for (const node of nodes) {
    inDegree.set(node.id, 0);
    outgoing.set(node.id, []);
  }

  for (const node of nodes) {
    const deps = Array.isArray(node.dependsOn) ? node.dependsOn : [];
    const seenDeps = new Set();
    for (const depId of deps) {
      if (typeof depId !== 'string' || !nodeById.has(depId)) {
        throw new Error(`Node "${node.id}" depends on unknown node "${String(depId)}"`);
      }
      if (depId === node.id) {
        throw new Error(`Workflow cycle detected at node "${node.id}"`);
      }
      if (seenDeps.has(depId)) {
        continue;
      }
      seenDeps.add(depId);
      outgoing.get(depId).push(node.id);
      inDegree.set(node.id, inDegree.get(node.id) + 1);
    }
  }

  const ready = [];
  for (const node of nodes) {
    if (inDegree.get(node.id) === 0) {
      ready.push(node.id);
    }
  }

  const ordered = [];
  while (ready.length > 0) {
    ready.sort((a, b) => indexById.get(a) - indexById.get(b));
    const currentId = ready.shift();
    ordered.push(nodeById.get(currentId));

    for (const nextId of outgoing.get(currentId)) {
      const nextDeg = inDegree.get(nextId) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        ready.push(nextId);
      }
    }
  }

  if (ordered.length !== nodes.length) {
    const stuck = nodes
      .filter((n) => (inDegree.get(n.id) || 0) > 0)
      .map((n) => n.id);
    throw new Error(`Workflow cycle detected involving: ${stuck.join(', ')}`);
  }

  return ordered;
}

/**
 * Kiểm tra tính hợp lệ của cấu trúc quy trình.
 * Yêu cầu tối thiểu 1 nút prompt, 1 nút generator, id duy nhất, type hợp lệ và không chu trình.
 * @param {{ nodes?: Array<Record<string, unknown>> }} workflow
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateWorkflow(workflow) {
  const errors = [];
  if (!workflow || typeof workflow !== 'object' || !Array.isArray(workflow.nodes)) {
    return { ok: false, errors: ['Workflow must be an object containing a nodes array.'] };
  }

  const { nodes } = workflow;
  if (nodes.length === 0) {
    return { ok: false, errors: ['Workflow must contain at least one node.'] };
  }

  const seenIds = new Set();
  let promptCount = 0;
  let generatorCount = 0;

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node || typeof node !== 'object') {
      errors.push(`Node at index ${i} must be an object.`);
      continue;
    }
    if (typeof node.id !== 'string' || !node.id.trim()) {
      errors.push(`Node at index ${i} is missing a valid id.`);
    } else if (seenIds.has(node.id)) {
      errors.push(`Duplicate node id: "${node.id}".`);
    } else {
      seenIds.add(node.id);
    }

    if (!VALID_NODE_TYPES.includes(node.type)) {
      errors.push(`Node "${node.id || i}" has unsupported type "${String(node.type)}".`);
    } else {
      if (node.type === 'prompt') promptCount += 1;
      if (node.type === 'generator') generatorCount += 1;
    }
  }

  if (promptCount < 1) {
    errors.push('Workflow requires at least 1 prompt node.');
  }
  if (generatorCount < 1) {
    errors.push('Workflow requires at least 1 generator node.');
  }

  if (errors.length === 0) {
    try {
      topoSort(nodes);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Chạy tuần tự các nút theo thứ tự topo, hỗ trợ retry và huỷ qua AbortSignal.
 * @param {{ nodes: Array<Record<string, unknown>> }} workflow
 * @param {(node: Record<string, unknown>, ctx: Record<string, unknown>) => Promise<unknown>|unknown} executor
 * @param {{ signal?: AbortSignal, maxRetries?: number, onStatus?: (node: Record<string, unknown>, state: string, meta?: Record<string, unknown>) => void, now?: () => number }} [options]
 * @returns {Promise<{ ok: boolean, results: Array<Record<string, unknown>>, failedNodeId?: string, aborted?: boolean, errors?: string[] }>}
 */
export async function runWorkflow(workflow, executor, options = {}) {
  if (typeof executor !== 'function') {
    throw new TypeError('executor must be a function');
  }

  const validation = validateWorkflow(workflow);
  if (!validation.ok) {
    return { ok: false, results: [], errors: validation.errors };
  }

  const {
    signal,
    maxRetries = 1,
    onStatus,
    now = () => Date.now()
  } = options;

  const retriesAllowed = Math.max(0, Number.isInteger(maxRetries) ? maxRetries : 1);
  const ordered = topoSort(workflow.nodes);
  const results = [];
  const outputs = {};

  for (const node of ordered) {
    if (signal?.aborted) {
      onStatus?.(node, 'error', { reason: 'aborted' });
      return { ok: false, aborted: true, results, failedNodeId: node.id };
    }

    let succeeded = false;
    let lastError = null;
    let finalAttempt = 0;
    let elapsedMs = 0;
    let nodeOutput = null;

    for (let attempt = 1; attempt <= 1 + retriesAllowed; attempt += 1) {
      if (signal?.aborted) {
        onStatus?.(node, 'error', { attempt, reason: 'aborted' });
        return { ok: false, aborted: true, results, failedNodeId: node.id };
      }

      finalAttempt = attempt;
      const started = now();
      onStatus?.(node, 'running', { attempt });

      try {
        nodeOutput = await executor(node, {
          attempt,
          signal,
          outputs: { ...outputs },
          results: results.map((r) => ({ ...r }))
        });
        elapsedMs = Math.max(0, now() - started);

        if (signal?.aborted) {
          onStatus?.(node, 'error', { attempt, durationMs: elapsedMs, reason: 'aborted' });
          return { ok: false, aborted: true, results, failedNodeId: node.id };
        }

        succeeded = true;
        break;
      } catch (err) {
        elapsedMs = Math.max(0, now() - started);
        lastError = err instanceof Error ? err.message : String(err);
        if (signal?.aborted) {
          onStatus?.(node, 'error', { attempt, durationMs: elapsedMs, reason: 'aborted' });
          return { ok: false, aborted: true, results, failedNodeId: node.id };
        }
      }
    }

    if (succeeded) {
      outputs[node.id] = nodeOutput;
      const record = {
        nodeId: node.id,
        type: node.type,
        status: 'done',
        attempts: finalAttempt,
        durationMs: elapsedMs,
        output: nodeOutput
      };
      results.push(record);
      onStatus?.(node, 'done', { attempt: finalAttempt, durationMs: elapsedMs, output: nodeOutput });
    } else {
      const record = {
        nodeId: node.id,
        type: node.type,
        status: 'error',
        attempts: finalAttempt,
        durationMs: elapsedMs,
        error: lastError || 'Unknown execution error'
      };
      results.push(record);
      onStatus?.(node, 'error', {
        attempt: finalAttempt,
        durationMs: elapsedMs,
        error: record.error
      });
      return { ok: false, results, failedNodeId: node.id };
    }
  }

  return { ok: true, results };
}
