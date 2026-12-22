/**
 * Hàm dựng giao diện và gắn tương tác cho từng tab:
 * projects, generate, workflow, motion và history.
 */

import { t } from '../shared/i18n.js';
import {
  ALLOWED_RATIOS,
  ALLOWED_RESOLUTIONS,
  ALLOWED_SPEECH_AGENTS,
  buildMotionPlan,
  validateMotionPlan
} from '../motion/motion-model.js';
import { validateWorkflow } from './workflow-engine.js';

/**
 * Thoát ký tự HTML đặc biệt để chống chèn mã.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Định dạng mốc thời gian ISO ngắn gọn cho danh sách.
 * @param {string} iso
 * @returns {string}
 */
function formatTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString([], {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Dựng tab Projects: tìm kiếm, tạo mới, chọn và xoá dự án.
 * @param {HTMLElement} container
 * @param {Record<string, unknown>} ctx
 */
export function renderProjectsTab(container, ctx) {
  const { state, lang, ui, actions } = ctx;
  const query = (ui.projectSearch || '').trim().toLowerCase();
  const projects = state.projects.filter((p) => {
    if (!query) return true;
    return p.name.toLowerCase().includes(query) || p.kind.toLowerCase().includes(query);
  });

  const rows = projects.length > 0
    ? projects.map((proj) => {
        const isActive = proj.id === state.activeProjectId;
        const kindLabel = proj.kind === 'motion'
          ? t(lang, 'projects.kindMotion')
          : t(lang, 'projects.kindStandard');
        return `
          <div class="rf-item ${isActive ? 'is-selected' : ''}" data-project-id="${escapeHtml(proj.id)}">
            <div class="rf-row-between">
              <div>
                <strong>${escapeHtml(proj.name)}</strong>
                <span class="rf-badge ${proj.kind === 'motion' ? 'is-accent' : ''}">${escapeHtml(kindLabel)}</span>
                ${isActive ? `<span class="rf-badge is-done">${escapeHtml(t(lang, 'projects.active'))}</span>` : ''}
              </div>
              <div class="rf-row">
                <button class="rf-btn rf-btn-sm" type="button" data-action="select-project" data-id="${escapeHtml(proj.id)}">Open</button>
                <button class="rf-btn rf-btn-sm rf-btn-danger" type="button" data-action="delete-project" data-id="${escapeHtml(proj.id)}">${escapeHtml(t(lang, 'app.delete'))}</button>
              </div>
            </div>
            <div class="rf-muted">${escapeHtml(t(lang, 'projects.updated'))}: ${escapeHtml(formatTime(proj.updatedAt))}</div>
          </div>
        `;
      }).join('')
    : `<div class="rf-empty">${escapeHtml(t(lang, 'projects.empty'))}</div>`;

  container.innerHTML = `
    <section class="rf-card">
      <div class="rf-row-between">
        <strong>${escapeHtml(t(lang, 'projects.heading'))}</strong>
        <button id="openNewProjectBtn" class="rf-btn rf-btn-accent" type="button">${escapeHtml(t(lang, 'projects.new'))}</button>
      </div>
      <input id="projectSearchInput" class="rf-input" type="search" value="${escapeHtml(ui.projectSearch || '')}" placeholder="${escapeHtml(t(lang, 'app.search'))}">
      <div class="rf-list">${rows}</div>
    </section>
  `;

  container.querySelector('#openNewProjectBtn')?.addEventListener('click', () => actions.openNewProjectModal());
  container.querySelector('#projectSearchInput')?.addEventListener('input', (ev) => {
    ui.projectSearch = ev.target.value;
    actions.rerender();
  });
  container.querySelectorAll('[data-action="select-project"]').forEach((btn) => {
    btn.addEventListener('click', () => actions.selectProject(btn.dataset.id));
  });
  container.querySelectorAll('[data-action="delete-project"]').forEach((btn) => {
    btn.addEventListener('click', () => actions.deleteProject(btn.dataset.id));
  });
}

/**
 * Dựng tab Generate: cấu hình provider/model/ratio/resolution, ảnh tham chiếu và hàng đợi.
 * @param {HTMLElement} container
 * @param {Record<string, unknown>} ctx
 */
export function renderGenerateTab(container, ctx) {
  const { project, modelsConfig, queue, lang, actions } = ctx;
  const gen = project.generate || {};
  const providers = modelsConfig.providers || {};
  const providerIds = Object.keys(providers);
  const currentProviderId = providers[gen.provider] ? gen.provider : (modelsConfig.defaultProvider || providerIds[0]);
  const currentProvider = providers[currentProviderId] || { models: ['flow-image-1'], ratios: ['16:9'], resolutions: ['720p'] };
  const currentModel = currentProvider.models.includes(gen.model) ? gen.model : currentProvider.models[0];
  const currentRatio = currentProvider.ratios.includes(gen.ratio) ? gen.ratio : currentProvider.ratios[0];
  const currentRes = currentProvider.resolutions.includes(gen.resolution) ? gen.resolution : currentProvider.resolutions[0];
  const quantity = Math.min(modelsConfig.limits?.quantityMax || 4, Math.max(1, Number(gen.quantity) || 1));
  const refImages = Array.isArray(gen.refImages) ? gen.refImages : [];
  const maxRef = modelsConfig.limits?.maxRefImages || 10;

  const providerOptions = providerIds.map((pid) => (
    `<option value="${escapeHtml(pid)}" ${pid === currentProviderId ? 'selected' : ''}>${escapeHtml(providers[pid].label || pid)}</option>`
  )).join('');

  const modelOptions = currentProvider.models.map((m) => (
    `<option value="${escapeHtml(m)}" ${m === currentModel ? 'selected' : ''}>${escapeHtml(m)}</option>`
  )).join('');

  const ratioOptions = currentProvider.ratios.map((r) => (
    `<option value="${escapeHtml(r)}" ${r === currentRatio ? 'selected' : ''}>${escapeHtml(r)}</option>`
  )).join('');

  const resOptions = currentProvider.resolutions.map((r) => (
    `<option value="${escapeHtml(r)}" ${r === currentRes ? 'selected' : ''}>${escapeHtml(r)}</option>`
  )).join('');

  const refChips = refImages.length > 0
    ? refImages.map((item, idx) => `
        <span class="rf-chip">
          <span>${escapeHtml(item)}</span>
          <button type="button" data-action="remove-ref" data-index="${idx}" aria-label="Remove">×</button>
        </span>
      `).join('')
    : `<span class="rf-muted">0/${maxRef}</span>`;

  const queueRows = queue.length > 0
    ? queue.map((job) => `
        <div class="rf-item">
          <div class="rf-row-between">
            <strong>${escapeHtml(job.provider)} · ${escapeHtml(job.model || '')}</strong>
            <span class="rf-badge is-${escapeHtml(job.status)}">${escapeHtml(t(lang, `status.${job.status}`))}</span>
          </div>
          <div class="rf-muted">${escapeHtml((job.prompt || '').slice(0, 96))}</div>
          ${job.error ? `<div class="rf-muted" style="color:var(--danger)">${escapeHtml(job.error)}</div>` : ''}
        </div>
      `).join('')
    : `<div class="rf-empty">${escapeHtml(t(lang, 'generate.queueEmpty'))}</div>`;

  container.innerHTML = `
    <section class="rf-card">
      <div class="rf-grid-2">
        <label class="rf-field">
          <span class="rf-label">${escapeHtml(t(lang, 'generate.provider'))}</span>
          <select id="genProvider" class="rf-select">${providerOptions}</select>
        </label>
        <label class="rf-field">
          <span class="rf-label">${escapeHtml(t(lang, 'generate.model'))}</span>
          <select id="genModel" class="rf-select">${modelOptions}</select>
        </label>
        <label class="rf-field">
          <span class="rf-label">${escapeHtml(t(lang, 'generate.ratio'))}</span>
          <select id="genRatio" class="rf-select">${ratioOptions}</select>
        </label>
        <label class="rf-field">
          <span class="rf-label">${escapeHtml(t(lang, 'generate.resolution'))}</span>
          <select id="genRes" class="rf-select">${resOptions}</select>
        </label>
      </div>

      <label class="rf-field">
        <span class="rf-label">${escapeHtml(t(lang, 'generate.quantity'))} (1–${modelsConfig.limits?.quantityMax || 4})</span>
        <input id="genQuantity" class="rf-input" type="number" min="1" max="${modelsConfig.limits?.quantityMax || 4}" value="${quantity}">
      </label>

      <label class="rf-field">
        <span class="rf-label">${escapeHtml(t(lang, 'generate.prompt'))}</span>
        <textarea id="genPrompt" class="rf-textarea" rows="4" placeholder="${escapeHtml(t(lang, 'generate.promptPlaceholder'))}">${escapeHtml(gen.prompt || '')}</textarea>
      </label>

      <div class="rf-field">
        <span class="rf-label">${escapeHtml(t(lang, 'generate.refImages'))} (${refImages.length}/${maxRef})</span>
        <div class="rf-row">
          <input id="genRefInput" class="rf-input" style="flex:1" type="text" placeholder="${escapeHtml(t(lang, 'generate.refPlaceholder'))}">
          <input id="genRefFile" type="file" accept="image/*" hidden>
          <button id="genPickRefBtn" class="rf-btn" type="button">File</button>
          <button id="genAddRefBtn" class="rf-btn" type="button">${escapeHtml(t(lang, 'generate.addRef'))}</button>
        </div>
        <div class="rf-chip-list">${refChips}</div>
      </div>

      <div class="rf-row">
        <button id="genRunBtn" class="rf-btn rf-btn-accent" style="flex:1" type="button">${escapeHtml(t(lang, 'generate.run'))}</button>
        <button id="genProbeBtn" class="rf-btn" type="button" title="Open/probe provider tab">Tab</button>
        <button id="genStopBtn" class="rf-btn rf-btn-danger" type="button">${escapeHtml(t(lang, 'generate.stop'))}</button>
      </div>
    </section>

    <section class="rf-card">
      <div class="rf-row-between">
        <strong>${escapeHtml(t(lang, 'generate.queueTitle'))}</strong>
        <span class="rf-badge">${queue.length}</span>
      </div>
      <div class="rf-list">${queueRows}</div>
    </section>
  `;

  const saveGen = (patch) => actions.updateActiveProject({ generate: { ...gen, ...patch } });

  container.querySelector('#genProvider')?.addEventListener('change', (ev) => {
    const nextPid = ev.target.value;
    const pCfg = providers[nextPid];
    saveGen({
      provider: nextPid,
      model: pCfg?.models?.[0] || currentModel,
      ratio: pCfg?.ratios?.[0] || currentRatio,
      resolution: pCfg?.resolutions?.[0] || currentRes
    });
  });
  container.querySelector('#genModel')?.addEventListener('change', (ev) => saveGen({ model: ev.target.value }));
  container.querySelector('#genRatio')?.addEventListener('change', (ev) => saveGen({ ratio: ev.target.value }));
  container.querySelector('#genRes')?.addEventListener('change', (ev) => saveGen({ resolution: ev.target.value }));
  container.querySelector('#genQuantity')?.addEventListener('change', (ev) => {
    const nextQty = Math.min(modelsConfig.limits?.quantityMax || 4, Math.max(1, Number(ev.target.value) || 1));
    saveGen({ quantity: nextQty });
  });
  container.querySelector('#genPrompt')?.addEventListener('change', (ev) => saveGen({ prompt: ev.target.value }));

  container.querySelector('#genPickRefBtn')?.addEventListener('click', () => {
    container.querySelector('#genRefFile')?.click();
  });
  container.querySelector('#genRefFile')?.addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    if (!file || refImages.length >= maxRef) return;
    saveGen({ refImages: [...refImages, file.name] });
  });
  container.querySelector('#genAddRefBtn')?.addEventListener('click', () => {
    const input = container.querySelector('#genRefInput');
    const val = input?.value?.trim();
    if (!val || refImages.length >= maxRef) return;
    saveGen({ refImages: [...refImages, val] });
  });
  container.querySelectorAll('[data-action="remove-ref"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.index);
      saveGen({ refImages: refImages.filter((_, i) => i !== idx) });
    });
  });

  container.querySelector('#genRunBtn')?.addEventListener('click', () => {
    const prompt = container.querySelector('#genPrompt')?.value?.trim() || '';
    if (!prompt) {
      actions.notify(t(lang, 'error.emptyPrompt'));
      return;
    }
    actions.enqueueGenerate({
      provider: currentProviderId,
      model: currentModel,
      ratio: currentRatio,
      resolution: currentRes,
      quantity,
      prompt
    });
  });
  container.querySelector('#genProbeBtn')?.addEventListener('click', () => {
    actions.probeProvider(currentProviderId);
  });
  container.querySelector('#genStopBtn')?.addEventListener('click', () => actions.stopQueue());
}

/**
 * Dựng tab Workflow: danh sách nút dọc có kéo thả đổi thứ tự và tiến độ thực thi.
 * @param {HTMLElement} container
 * @param {Record<string, unknown>} ctx
 */
export function renderWorkflowTab(container, ctx) {
  const { project, modelsConfig, ui, lang, actions } = ctx;
  const nodes = Array.isArray(project.workflow?.nodes) ? project.workflow.nodes : [];
  const statuses = ui.workflowStatuses || {};
  const doneCount = nodes.filter((n) => statuses[n.id]?.status === 'done').length;
  const pct = nodes.length > 0 ? Math.round((doneCount / nodes.length) * 100) : 0;
  const providerIds = Object.keys(modelsConfig.providers || { flow: {} });

  const cards = nodes.map((node, index) => {
    const st = statuses[node.id] || { status: 'idle', durationMs: null };
    const statusKey = `status.${st.status || 'idle'}`;
    const timeBadge = typeof st.durationMs === 'number' ? `<span class="rf-badge">${st.durationMs}ms</span>` : '';

    let bodyHtml = '';
    if (node.type === 'prompt') {
      bodyHtml = `<textarea class="rf-textarea" rows="2" data-node-field="text" data-index="${index}" placeholder="${escapeHtml(t(lang, 'generate.promptPlaceholder'))}">${escapeHtml(node.text || '')}</textarea>`;
    } else if (node.type === 'generator') {
      const opts = providerIds.map((pid) => (
        `<option value="${escapeHtml(pid)}" ${pid === (node.provider || 'flow') ? 'selected' : ''}>${escapeHtml(pid)}</option>`
      )).join('');
      bodyHtml = `<select class="rf-select" data-node-field="provider" data-index="${index}">${opts}</select>`;
    } else {
      bodyHtml = `<div class="rf-muted">Collects generator results and writes run history.</div>`;
    }

    return `
      <div class="rf-node-card" draggable="true" data-index="${index}">
        <div class="rf-row-between">
          <div class="rf-row">
            <span class="rf-badge is-accent">${escapeHtml(node.type.toUpperCase())}</span>
            <strong>${escapeHtml(node.id)}</strong>
          </div>
          <div class="rf-row">
            <span class="rf-badge is-${escapeHtml(st.status || 'idle')}">${escapeHtml(t(lang, statusKey))}</span>
            ${timeBadge}
          </div>
        </div>
        ${bodyHtml}
        <div class="rf-row-between">
          <span class="rf-muted">${escapeHtml(t(lang, 'workflow.dragHint'))}</span>
          <div class="rf-row">
            <button class="rf-btn rf-btn-sm" type="button" data-action="move-up" data-index="${index}" ${index === 0 ? 'disabled' : ''}>${escapeHtml(t(lang, 'workflow.moveUp'))}</button>
            <button class="rf-btn rf-btn-sm" type="button" data-action="move-down" data-index="${index}" ${index === nodes.length - 1 ? 'disabled' : ''}>${escapeHtml(t(lang, 'workflow.moveDown'))}</button>
            <button class="rf-btn rf-btn-sm rf-btn-danger" type="button" data-action="delete-node" data-index="${index}">${escapeHtml(t(lang, 'app.delete'))}</button>
          </div>
        </div>
      </div>
      ${index < nodes.length - 1 ? '<div class="rf-node-connector" aria-hidden="true"></div>' : ''}
    `;
  }).join('');

  container.innerHTML = `
    <section class="rf-card">
      <div class="rf-row-between">
        <div class="rf-row">
          <button class="rf-btn rf-btn-sm" type="button" data-add-node="prompt">${escapeHtml(t(lang, 'workflow.addPrompt'))}</button>
          <button class="rf-btn rf-btn-sm" type="button" data-add-node="generator">${escapeHtml(t(lang, 'workflow.addGenerator'))}</button>
          <button class="rf-btn rf-btn-sm" type="button" data-add-node="output">${escapeHtml(t(lang, 'workflow.addOutput'))}</button>
        </div>
        <div class="rf-row">
          <button id="wfRunBtn" class="rf-btn rf-btn-accent" type="button">${escapeHtml(t(lang, 'workflow.runAll'))}</button>
          <button id="wfStopBtn" class="rf-btn rf-btn-danger" type="button">${escapeHtml(t(lang, 'workflow.stop'))}</button>
        </div>
      </div>
      <div class="rf-row-between">
        <span class="rf-muted">${escapeHtml(t(lang, 'workflow.progress', { done: doneCount, total: nodes.length }))}</span>
        <span class="rf-muted">${pct}%</span>
      </div>
      <div class="rf-progress"><div class="rf-progress-bar" style="width:${pct}%"></div></div>
    </section>

    <section class="rf-list" id="workflowNodeList">${cards}</section>
  `;

  const saveNodes = (nextNodes) => actions.updateActiveProject({ workflow: { nodes: nextNodes } });

  container.querySelectorAll('[data-add-node]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.addNode;
      const prefix = type === 'generator' ? 'gen' : type === 'output' ? 'out' : 'prompt';
      const id = `${prefix}-${nodes.length + 1}`;
      const next = type === 'prompt'
        ? { id, type: 'prompt', text: '' }
        : type === 'generator'
          ? { id, type: 'generator', provider: 'flow' }
          : { id, type: 'output' };
      saveNodes([...nodes, next]);
    });
  });

  container.querySelectorAll('[data-node-field]').forEach((el) => {
    el.addEventListener('change', () => {
      const idx = Number(el.dataset.index);
      const field = el.dataset.nodeField;
      const nextNodes = nodes.map((n, i) => (i === idx ? { ...n, [field]: el.value } : n));
      saveNodes(nextNodes);
    });
  });

  const swapNodes = (from, to) => {
    if (to < 0 || to >= nodes.length || from === to) return;
    const copy = [...nodes];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    saveNodes(copy);
  };

  container.querySelectorAll('[data-action="move-up"]').forEach((btn) => {
    btn.addEventListener('click', () => swapNodes(Number(btn.dataset.index), Number(btn.dataset.index) - 1));
  });
  container.querySelectorAll('[data-action="move-down"]').forEach((btn) => {
    btn.addEventListener('click', () => swapNodes(Number(btn.dataset.index), Number(btn.dataset.index) + 1));
  });
  container.querySelectorAll('[data-action="delete-node"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.index);
      saveNodes(nodes.filter((_, i) => i !== idx));
    });
  });

  let dragFrom = -1;
  container.querySelectorAll('.rf-node-card').forEach((card) => {
    card.addEventListener('dragstart', () => {
      dragFrom = Number(card.dataset.index);
    });
    card.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      card.classList.add('is-drag-over');
    });
    card.addEventListener('dragleave', () => card.classList.remove('is-drag-over'));
    card.addEventListener('drop', (ev) => {
      ev.preventDefault();
      card.classList.remove('is-drag-over');
      swapNodes(dragFrom, Number(card.dataset.index));
    });
  });

  container.querySelector('#wfRunBtn')?.addEventListener('click', () => {
    const check = validateWorkflow({ nodes });
    if (!check.ok) {
      actions.notify(t(lang, 'error.invalidWorkflow'));
      return;
    }
    actions.runWorkflow({ nodes });
  });
  container.querySelector('#wfStopBtn')?.addEventListener('click', () => actions.stopQueue());
}

/**
 * Dựng tab Motion Studio: bàn dựng 3 bước, cột tuỳ chọn, 2 khung video và timeline 4 hàng.
 * @param {HTMLElement} container
 * @param {Record<string, unknown>} ctx
 */
export function renderMotionTab(container, ctx) {
  const { project, ui, lang, actions } = ctx;
  const motion = project.motion || {};
  const plan = buildMotionPlan(motion);
  const progress = ui.motionProgress || { done: plan.segments.length, total: plan.segments.length, running: false };
  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  const ratioOpts = ALLOWED_RATIOS.map((r) => (
    `<option value="${r}" ${r === plan.ratio ? 'selected' : ''}>${r}</option>`
  )).join('');
  const resOpts = ALLOWED_RESOLUTIONS.map((r) => (
    `<option value="${r}" ${r === plan.resolution ? 'selected' : ''}>${r}</option>`
  )).join('');
  const agentOpts = ALLOWED_SPEECH_AGENTS.map((a) => (
    `<option value="${a}" ${a === plan.speechAgent ? 'selected' : ''}>${a}</option>`
  )).join('');

  const trackRows = plan.tracks.map((track) => `
    <div class="rf-track ${track.enabled ? '' : 'is-muted'}">
      <div class="rf-track-label">${escapeHtml(track.label)}</div>
      <div class="rf-track-lane">
        ${track.blocks.map((b) => `
          <div class="rf-block ${track.id === 'FLOW' ? 'is-flow' : ''}" title="${escapeHtml(b.label)}">
            ${escapeHtml(b.label)}
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  container.innerHTML = `
    <section class="rf-card">
      <div class="rf-row-between">
        <div class="rf-motion-steps">
          <span class="rf-step-pill is-current">${escapeHtml(t(lang, 'motion.step1'))}</span>
          <span class="rf-muted">→</span>
          <span class="rf-step-pill">${escapeHtml(t(lang, 'motion.step2'))}</span>
          <span class="rf-muted">→</span>
          <span class="rf-step-pill">${escapeHtml(t(lang, 'motion.step3'))}</span>
        </div>
        <div class="rf-row">
          <button id="motionSaveBtn" class="rf-btn rf-btn-sm" type="button">${escapeHtml(t(lang, 'app.save'))}</button>
          <button id="motionCloseBtn" class="rf-icon-btn" type="button" aria-label="Close Motion">×</button>
        </div>
      </div>

      <div class="rf-motion-grid">
        <div class="rf-card">
          <label class="rf-field">
            <span class="rf-label">${escapeHtml(t(lang, 'motion.ratio'))}</span>
            <select id="motionRatio" class="rf-select">${ratioOpts}</select>
          </label>
          <label class="rf-field">
            <span class="rf-label">${escapeHtml(t(lang, 'motion.resolution'))}</span>
            <select id="motionRes" class="rf-select">${resOpts}</select>
          </label>
          <label class="rf-field">
            <span class="rf-label">${escapeHtml(t(lang, 'motion.refImage'))}</span>
            <div class="rf-row">
              <input id="motionRef" class="rf-input" style="flex:1" type="text" value="${escapeHtml(plan.refImage)}" placeholder="${escapeHtml(t(lang, 'motion.chooseRef'))}">
              <input id="motionRefFile" type="file" accept="image/*" hidden>
              <button id="motionPickRefBtn" class="rf-btn rf-btn-sm" type="button">File</button>
            </div>
          </label>
          <label class="rf-field">
            <span class="rf-label">${escapeHtml(t(lang, 'motion.speechAgent'))}</span>
            <select id="motionAgent" class="rf-select">${agentOpts}</select>
          </label>

          <div class="rf-toggle-list">
            <label class="rf-toggle-row">
              <span>${escapeHtml(t(lang, 'motion.syncDialogue'))}</span>
              <input id="motionSync" type="checkbox" ${plan.syncDialogue ? 'checked' : ''}>
            </label>
            <label class="rf-toggle-row">
              <span>${escapeHtml(t(lang, 'motion.showSubtitles'))}</span>
              <input id="motionSub" type="checkbox" ${plan.showSubtitles ? 'checked' : ''}>
            </label>
            <label class="rf-toggle-row">
              <span>${escapeHtml(t(lang, 'motion.translateDialogue'))}</span>
              <input id="motionTrans" type="checkbox" ${plan.translateDialogue ? 'checked' : ''}>
            </label>
            <label class="rf-toggle-row">
              <span>${escapeHtml(t(lang, 'motion.autoDownload'))}</span>
              <input id="motionAutoDl" type="checkbox" ${plan.autoDownload ? 'checked' : ''}>
            </label>
          </div>

          <button id="motionLeftGenBtn" class="rf-btn rf-btn-accent" type="button">${escapeHtml(t(lang, 'motion.generate'))}</button>
        </div>

        <div class="rf-motion-stage">
          <div class="rf-card">
            <strong>${escapeHtml(t(lang, 'motion.sourceVideo'))}</strong>
            <div class="rf-row">
              <input id="motionSourceUrl" class="rf-input" style="flex:1" type="text" value="${escapeHtml(plan.sourceUrl)}" placeholder="${escapeHtml(t(lang, 'motion.sourceUrlPlaceholder'))}">
              <input id="motionSourceFile" type="file" accept="video/*" hidden>
              <button id="motionPickSourceBtn" class="rf-btn rf-btn-sm" type="button">File</button>
            </div>
            <div class="rf-grid-2">
              <label class="rf-field">
                <span class="rf-label">${escapeHtml(t(lang, 'motion.durationLabel'))}</span>
                <input id="motionDuration" class="rf-input" type="number" step="0.1" min="0.5" value="${plan.duration}">
              </label>
              <label class="rf-field">
                <span class="rf-label">${escapeHtml(t(lang, 'motion.framesLabel'))}</span>
                <input id="motionFrames" class="rf-input" type="number" min="1" max="8" value="${plan.frames}">
              </label>
            </div>
            <button id="motionSplitBtn" class="rf-btn" type="button">${escapeHtml(t(lang, 'motion.splitSave'))}</button>
          </div>

          <div class="rf-card">
            <strong>${escapeHtml(t(lang, 'motion.finalVideo'))}</strong>
            <div class="rf-preview-box">${escapeHtml(t(lang, 'motion.finalPlaceholder'))}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="rf-card">
      <div class="rf-row-between">
        <strong>${escapeHtml(t(lang, 'motion.timelineTitle'))}</strong>
        <div class="rf-row">
          <button id="motionTimelineGenBtn" class="rf-btn rf-btn-accent rf-btn-sm" type="button">${escapeHtml(t(lang, 'motion.generate'))}</button>
          <button id="motionCancelBtn" class="rf-btn rf-btn-danger rf-btn-sm" type="button">${escapeHtml(t(lang, 'motion.cancelTask'))}</button>
        </div>
      </div>

      <div class="rf-row-between">
        <span class="rf-muted">${escapeHtml(t(lang, 'motion.splitting', { done: progress.done, total: progress.total }))}</span>
        <span class="rf-muted">${pct}%</span>
      </div>
      <div class="rf-progress"><div class="rf-progress-bar" style="width:${pct}%"></div></div>

      <div class="rf-timeline">${trackRows}</div>
    </section>
  `;

  const collectPlan = () => ({
    ratio: container.querySelector('#motionRatio')?.value || plan.ratio,
    resolution: container.querySelector('#motionRes')?.value || plan.resolution,
    refImage: container.querySelector('#motionRef')?.value || '',
    speechAgent: container.querySelector('#motionAgent')?.value || plan.speechAgent,
    syncDialogue: Boolean(container.querySelector('#motionSync')?.checked),
    showSubtitles: Boolean(container.querySelector('#motionSub')?.checked),
    translateDialogue: Boolean(container.querySelector('#motionTrans')?.checked),
    autoDownload: Boolean(container.querySelector('#motionAutoDl')?.checked),
    sourceUrl: container.querySelector('#motionSourceUrl')?.value || '',
    duration: Number(container.querySelector('#motionDuration')?.value) || plan.duration,
    frames: Number.parseInt(container.querySelector('#motionFrames')?.value || String(plan.frames), 10)
  });

  const commitMotion = () => {
    const nextPlan = buildMotionPlan(collectPlan());
    const valid = validateMotionPlan(nextPlan);
    if (!valid.ok) {
      actions.notify(valid.errors[0]);
      return null;
    }
    actions.splitMotion(nextPlan);
    return nextPlan;
  };

  container.querySelector('#motionPickRefBtn')?.addEventListener('click', () => {
    container.querySelector('#motionRefFile')?.click();
  });
  container.querySelector('#motionRefFile')?.addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    const input = container.querySelector('#motionRef');
    if (file && input) input.value = file.name;
  });
  container.querySelector('#motionPickSourceBtn')?.addEventListener('click', () => {
    container.querySelector('#motionSourceFile')?.click();
  });
  container.querySelector('#motionSourceFile')?.addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    const input = container.querySelector('#motionSourceUrl');
    if (file && input) input.value = `local://${file.name}`;
  });
  container.querySelector('#motionSaveBtn')?.addEventListener('click', () => commitMotion());
  container.querySelector('#motionSplitBtn')?.addEventListener('click', () => commitMotion());
  container.querySelector('#motionCloseBtn')?.addEventListener('click', () => actions.switchTab('projects'));
  container.querySelector('#motionLeftGenBtn')?.addEventListener('click', () => {
    const nextPlan = commitMotion();
    if (nextPlan) actions.runMotionGenerate(nextPlan);
  });
  container.querySelector('#motionTimelineGenBtn')?.addEventListener('click', () => {
    const nextPlan = commitMotion();
    if (nextPlan) actions.runMotionGenerate(nextPlan);
  });
  container.querySelector('#motionCancelBtn')?.addEventListener('click', () => actions.stopQueue());
}

/**
 * Dựng tab History: danh sách log chạy và nút Clear.
 * @param {HTMLElement} container
 * @param {Record<string, unknown>} ctx
 */
export function renderHistoryTab(container, ctx) {
  const { state, lang, actions } = ctx;
  const projectNames = new Map(state.projects.map((p) => [p.id, p.name]));
  const items = state.history || [];

  const rows = items.length > 0
    ? items.map((entry) => `
        <div class="rf-item">
          <div class="rf-row-between">
            <strong>${escapeHtml(projectNames.get(entry.projectId) || entry.projectId || 'Project')} · ${escapeHtml(entry.provider)}</strong>
            <span class="rf-badge is-${escapeHtml(entry.status)}">${escapeHtml(entry.status)}</span>
          </div>
          <div class="rf-muted">${escapeHtml(formatTime(entry.at))}</div>
          <div>${escapeHtml(entry.message || '')}</div>
        </div>
      `).join('')
    : `<div class="rf-empty">${escapeHtml(t(lang, 'history.empty'))}</div>`;

  container.innerHTML = `
    <section class="rf-card">
      <div class="rf-row-between">
        <strong>${escapeHtml(t(lang, 'history.heading'))}</strong>
        <button id="historyClearBtn" class="rf-btn rf-btn-danger rf-btn-sm" type="button">${escapeHtml(t(lang, 'history.clear'))}</button>
      </div>
      <div class="rf-list">${rows}</div>
    </section>
  `;

  container.querySelector('#historyClearBtn')?.addEventListener('click', () => actions.clearHistory());
}
