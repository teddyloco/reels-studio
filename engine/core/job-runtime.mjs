// Ngữ cảnh của một job trong Studio: theo dõi tiến trình con để huỷ được cả cây.

import { AsyncLocalStorage } from 'node:async_hooks';
import { execFileSync, spawnSync } from 'node:child_process';

export const jobContext = new AsyncLocalStorage();

export function createJobScope({ onStdout = null } = {}) {
  return { canceled: false, pids: new Set(), onStdout };
}

/** Mọi tiến trình con cháu của `rootPid` (không gồm chính nó). */
export function listDescendants(rootPid) {
  const ps = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  if (ps.status !== 0) return [];
  const table = ps.stdout;
  const children = new Map();
  for (const line of table.split('\n')) {
    const [pid, ppid] = line.trim().split(/\s+/).map(Number);
    if (!pid || !ppid || pid === ps.pid) continue; // bỏ chính lệnh ps
    if (!children.has(ppid)) children.set(ppid, []);
    children.get(ppid).push(pid);
  }
  const found = [];
  const queue = [rootPid];
  while (queue.length) {
    for (const child of children.get(queue.shift()) ?? []) {
      found.push(child);
      queue.push(child);
    }
  }
  return found;
}

export function killTree(pid) {
  if (!Number.isInteger(pid) || pid <= 1 || pid === process.pid) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' });
    } catch {}
    return;
  }
  // Liệt kê trước khi diệt: cha chết rồi thì con đổi cha và không tìm lại được.
  for (const target of [pid, ...listDescendants(pid)]) {
    try {
      process.kill(target, 'SIGKILL');
    } catch {}
  }
}

export function cancelJobScope(scope) {
  if (!scope) return;
  scope.canceled = true;
  for (const pid of scope.pids) killTree(pid);
  scope.pids.clear();
}
