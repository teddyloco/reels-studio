/**
 * Kịch bản mô phỏng tĩnh cho preview/index.html (chạy trực tiếp bằng file://).
 */

(() => {
  const PROVIDERS = {
    flow: { label: 'Flow', ratios: ['16:9', '9:16', '1:1', '3:4', '4:3'], resolutions: ['360p', '720p'], models: ['flow-image-1', 'flow-video-1'] },
    chatgpt: { label: 'ChatGPT', ratios: ['1:1', '16:9', '9:16', '3:4', '4:3'], resolutions: ['720p', '1080p'], models: ['chatgpt-image-1', 'chatgpt-speech-1'] },
    grok: { label: 'Grok', ratios: ['16:9', '9:16', '1:1', '4:3'], resolutions: ['720p', '1080p'], models: ['grok-visual-1', 'grok-motion-1'] },
    gemini: { label: 'Gemini', ratios: ['16:9', '9:16', '1:1', '3:4', '4:3'], resolutions: ['720p', '1080p'], models: ['gemini-image-1', 'gemini-video-1'] },
    muse: { label: 'Muse', ratios: ['16:9', '9:16', '1:1'], resolutions: ['360p', '720p'], models: ['muse-video-1', 'muse-audio-1'] }
  };

  function splitFramesLocal(duration, frames) {
    const d = Math.max(0.5, Number(duration) || 12.6);
    const count = Math.min(8, Math.max(1, Number.parseInt(frames, 10) || 2));
    const total = Math.round(d * 1000) / 1000;
    const out = [];
    let cursor = 0;
    for (let i = 0; i < count; i += 1) {
      const end = i === count - 1 ? total : Math.round(((total * (i + 1)) / count) * 1000) / 1000;
      out.push({ index: i, start: cursor, end, duration: Math.round((end - cursor) * 1000) / 1000 });
      cursor = end;
    }
    return out;
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const state = {
    activeTab: 'motion',
    search: '',
    activeProjectId: 'proj-motion-1',
    projects: [
      {
        id: 'proj-motion-1',
        name: 'Motion project',
        kind: 'motion',
        updatedAt: '2026-12-21T09:15:00Z',
        generate: {
          provider: 'flow',
          model: 'flow-video-1',
          ratio: '9:16',
          resolution: '720p',
          quantity: 2,
          prompt: 'Handheld evening street walk in Hanoi rain, neon reflection on asphalt, smooth dolly forward.',
          refImages: ['hero-jacket.png', 'rain-palette.jpg']
        },
        workflow: {
          nodes: [
            { id: 'prompt-1', type: 'prompt', text: 'Evening rain scene with warm street lanterns and soft camera glide.' },
            { id: 'gen-1', type: 'generator', provider: 'flow' },
            { id: 'out-1', type: 'output' }
          ]
        },
        motion: {
          duration: 12.6,
          frames: 2,
          ratio: '9:16',
          resolution: '720p',
          sourceUrl: 'local://samples/street-walk-12s.mp4',
          refImage: 'hero-jacket.png',
          speechAgent: 'ChatGPT',
          syncDialogue: true,
          showSubtitles: true,
          translateDialogue: false,
          autoDownload: false,
          segments: splitFramesLocal(12.6, 2)
        }
      },
      {
        id: 'proj-std-2',
        name: 'Product Launch Teaser',
        kind: 'standard',
        updatedAt: '2026-12-20T18:40:00Z',
        generate: {
          provider: 'gemini',
          model: 'gemini-image-1',
          ratio: '16:9',
          resolution: '1080p',
          quantity: 1,
          prompt: 'Minimal studio lighting on matte black wireless speaker over slate pedestal.',
          refImages: ['speaker-front.png']
        },
        workflow: {
          nodes: [
            { id: 'prompt-1', type: 'prompt', text: 'Studio keyframe prompt for product launch banner.' },
            { id: 'gen-1', type: 'generator', provider: 'gemini' },
            { id: 'out-1', type: 'output' }
          ]
        },
        motion: {
          duration: 10.0,
          frames: 2,
          ratio: '16:9',
          resolution: '720p',
          sourceUrl: '',
          refImage: '',
          speechAgent: 'Gemini',
          syncDialogue: true,
          showSubtitles: false,
          translateDialogue: false,
          autoDownload: false,
          segments: splitFramesLocal(10.0, 2)
        }
      }
    ],
    queue: [
      { id: 'job-1', provider: 'flow', model: 'flow-video-1', status: 'done', prompt: 'Handheld evening street walk in Hanoi rain...' },
      { id: 'job-2', provider: 'flow', model: 'flow-video-1', status: 'running', prompt: 'Macro raindrop transition into neon storefront...' },
      { id: 'job-3', provider: 'chatgpt', model: 'chatgpt-speech-1', status: 'queued', prompt: 'Sync narration script for segment 2...' }
    ],
    workflowStatuses: {
      'prompt-1': { status: 'done', durationMs: 14 },
      'gen-1': { status: 'idle', durationMs: null },
      'out-1': { status: 'idle', durationMs: null }
    },
    motionProgress: { done: 2, total: 2 },
    history: [
      { id: 'h-1', at: '2026-12-21 09:12', projectId: 'proj-motion-1', provider: 'flow', status: 'done', message: 'Split 2 segments (0.0–6.3s, 6.3–12.6s) and queued Flow 720p.' },
      { id: 'h-2', at: '2026-12-20 18:42', projectId: 'proj-std-2', provider: 'gemini', status: 'done', message: 'Prompt filled on gemini.google.com.' }
    ]
  };

  let simTimers = [];
  let toastTimer = null;

  function activeProject() {
    return state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
  }

  function showToast(msg) {
    const el = document.getElementById('pvToast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function stopSimulation() {
    simTimers.forEach((id) => clearTimeout(id));
    simTimers = [];
  }

  function renderSelect() {
    const sel = document.getElementById('pvProjectSelect');
    if (!sel) return;
    sel.innerHTML = state.projects.map((p) => (
      `<option value="${esc(p.id)}" ${p.id === state.activeProjectId ? 'selected' : ''}>${esc(p.name)}</option>`
    )).join('');
  }

  function renderTabs() {
    document.querySelectorAll('#pvTabBar .rf-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === state.activeTab);
    });
  }

  function renderProjects(main) {
    const q = state.search.trim().toLowerCase();
    const list = state.projects.filter((p) => !q || p.name.toLowerCase().includes(q));
    main.innerHTML = `
      <section class="rf-card">
        <div class="rf-row-between">
          <strong>Projects (${list.length})</strong>
          <button id="pvOpenNewInTab" class="rf-btn rf-btn-accent" type="button">+ New project</button>
        </div>
        <input id="pvSearch" class="rf-input" type="search" value="${esc(state.search)}" placeholder="Search projects...">
        <div class="rf-list">
          ${list.map((p) => `
            <div class="rf-item ${p.id === state.activeProjectId ? 'is-selected' : ''}">
              <div class="rf-row-between">
                <div class="rf-row">
                  <strong>${esc(p.name)}</strong>
                  <span class="rf-badge ${p.kind === 'motion' ? 'is-accent' : ''}">${esc(p.kind)}</span>
                </div>
                <div class="rf-row">
                  <button class="rf-btn rf-btn-sm" data-pick="${esc(p.id)}" type="button">Open</button>
                  <button class="rf-btn rf-btn-sm rf-btn-danger" data-del="${esc(p.id)}" type="button">Delete</button>
                </div>
              </div>
              <div class="rf-muted">Updated: ${esc(p.updatedAt)}</div>
            </div>
          `).join('')}
        </div>
      </section>
    `;
    main.querySelector('#pvOpenNewInTab')?.addEventListener('click', openNewModal);
    main.querySelector('#pvSearch')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
    });
    main.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeProjectId = btn.dataset.pick;
        render();
      });
    });
    main.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.projects.length <= 1) {
          showToast('At least one project must remain.');
          return;
        }
        state.projects = state.projects.filter((p) => p.id !== btn.dataset.del);
        state.activeProjectId = state.projects[0].id;
        render();
      });
    });
  }

  function renderGenerate(main) {
    const proj = activeProject();
    const g = proj.generate;
    const cfg = PROVIDERS[g.provider] || PROVIDERS.flow;
    main.innerHTML = `
      <section class="rf-card">
        <div class="rf-grid-2">
          <label class="rf-field">
            <span class="rf-label">Provider</span>
            <select id="pvGenProv" class="rf-select">
              ${Object.entries(PROVIDERS).map(([id, p]) => `<option value="${id}" ${id === g.provider ? 'selected' : ''}>${p.label}</option>`).join('')}
            </select>
          </label>
          <label class="rf-field">
            <span class="rf-label">Model</span>
            <select id="pvGenModel" class="rf-select">
              ${cfg.models.map((m) => `<option value="${m}" ${m === g.model ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </label>
          <label class="rf-field">
            <span class="rf-label">Ratio</span>
            <select id="pvGenRatio" class="rf-select">
              ${cfg.ratios.map((r) => `<option value="${r}" ${r === g.ratio ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </label>
          <label class="rf-field">
            <span class="rf-label">Resolution</span>
            <select id="pvGenRes" class="rf-select">
              ${cfg.resolutions.map((r) => `<option value="${r}" ${r === g.resolution ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </label>
        </div>
        <label class="rf-field">
          <span class="rf-label">Quantity (1–4)</span>
          <input id="pvGenQty" class="rf-input" type="number" min="1" max="4" value="${g.quantity}">
        </label>
        <label class="rf-field">
          <span class="rf-label">Prompt</span>
          <textarea id="pvGenPrompt" class="rf-textarea" rows="3">${esc(g.prompt)}</textarea>
        </label>
        <div class="rf-field">
          <span class="rf-label">Reference images (${g.refImages.length}/10)</span>
          <div class="rf-chip-list">
            ${g.refImages.map((img, i) => `<span class="rf-chip">${esc(img)}<button type="button" data-rm-ref="${i}">×</button></span>`).join('')}
          </div>
        </div>
        <div class="rf-row">
          <button id="pvGenRun" class="rf-btn rf-btn-accent" type="button">Generate</button>
          <button id="pvGenStop" class="rf-btn rf-btn-danger" type="button">Stop</button>
        </div>
      </section>
      <section class="rf-card">
        <strong>Queue (${state.queue.length})</strong>
        <div class="rf-list">
          ${state.queue.map((j) => `
            <div class="rf-item">
              <div class="rf-row-between">
                <strong>${esc(j.provider)} · ${esc(j.model)}</strong>
                <span class="rf-badge is-${esc(j.status)}">${esc(j.status)}</span>
              </div>
              <div class="rf-muted">${esc(j.prompt)}</div>
            </div>
          `).join('')}
        </div>
      </section>
    `;
    main.querySelector('#pvGenProv')?.addEventListener('change', (e) => {
      g.provider = e.target.value;
      const next = PROVIDERS[g.provider];
      g.model = next.models[0];
      g.ratio = next.ratios[0];
      g.resolution = next.resolutions[0];
      render();
    });
    main.querySelector('#pvGenPrompt')?.addEventListener('input', (e) => { g.prompt = e.target.value; });
    main.querySelectorAll('[data-rm-ref]').forEach((b) => {
      b.addEventListener('click', () => {
        g.refImages.splice(Number(b.dataset.rmRef), 1);
        render();
      });
    });
    main.querySelector('#pvGenRun')?.addEventListener('click', () => {
      const id = `job-${Date.now()}`;
      state.queue.unshift({ id, provider: g.provider, model: g.model, status: 'queued', prompt: g.prompt });
      render();
      simTimers.push(setTimeout(() => {
        const job = state.queue.find((x) => x.id === id);
        if (job) job.status = 'running';
        render();
      }, 350));
      simTimers.push(setTimeout(() => {
        const job = state.queue.find((x) => x.id === id);
        if (job) job.status = 'done';
        state.history.unshift({
          id: `h-${Date.now()}`,
          at: new Date().toLocaleTimeString(),
          projectId: proj.id,
          provider: g.provider,
          status: 'done',
          message: `Simulated run (${g.model} ${g.ratio} ${g.resolution})`
        });
        render();
      }, 950));
    });
    main.querySelector('#pvGenStop')?.addEventListener('click', () => {
      stopSimulation();
      state.queue.forEach((j) => { if (j.status === 'queued' || j.status === 'running') j.status = 'error'; });
      render();
    });
  }

  function renderWorkflow(main) {
    const proj = activeProject();
    const nodes = proj.workflow.nodes;
    const done = nodes.filter((n) => state.workflowStatuses[n.id]?.status === 'done').length;
    const pct = nodes.length ? Math.round((done / nodes.length) * 100) : 0;
    main.innerHTML = `
      <section class="rf-card">
        <div class="rf-row-between">
          <div class="rf-row">
            <button class="rf-btn rf-btn-sm" data-add="prompt" type="button">+ Prompt</button>
            <button class="rf-btn rf-btn-sm" data-add="generator" type="button">+ Generator</button>
            <button class="rf-btn rf-btn-sm" data-add="output" type="button">+ Output</button>
          </div>
          <div class="rf-row">
            <button id="pvWfRun" class="rf-btn rf-btn-accent" type="button">Run all</button>
            <button id="pvWfStop" class="rf-btn rf-btn-danger" type="button">Stop</button>
          </div>
        </div>
        <div class="rf-progress"><div class="rf-progress-bar" style="width:${pct}%"></div></div>
      </section>
      <section class="rf-list">
        ${nodes.map((n, idx) => {
          const st = state.workflowStatuses[n.id] || { status: 'idle', durationMs: null };
          return `
            <div class="rf-item">
              <div class="rf-row-between">
                <div class="rf-row">
                  <span class="rf-badge is-accent">${esc(n.type.toUpperCase())}</span>
                  <strong>${esc(n.id)}</strong>
                </div>
                <div class="rf-row">
                  <span class="rf-badge is-${esc(st.status)}">${esc(st.status)}</span>
                  ${typeof st.durationMs === 'number' ? `<span class="rf-badge">${st.durationMs}ms</span>` : ''}
                </div>
              </div>
              <div class="rf-muted">${esc(n.text || n.provider || 'Output sink')}</div>
            </div>
            ${idx < nodes.length - 1 ? '<div class="rf-node-connector"></div>' : ''}
          `;
        }).join('')}
      </section>
    `;
    main.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.add;
        nodes.push(type === 'prompt'
          ? { id: `prompt-${nodes.length + 1}`, type, text: 'New prompt step' }
          : type === 'generator'
            ? { id: `gen-${nodes.length + 1}`, type, provider: 'flow' }
            : { id: `out-${nodes.length + 1}`, type });
        render();
      });
    });
    main.querySelector('#pvWfRun')?.addEventListener('click', () => {
      stopSimulation();
      state.workflowStatuses = {};
      nodes.forEach((n, idx) => {
        simTimers.push(setTimeout(() => {
          state.workflowStatuses[n.id] = { status: 'running', durationMs: null };
          render();
        }, idx * 450));
        simTimers.push(setTimeout(() => {
          state.workflowStatuses[n.id] = { status: 'done', durationMs: 120 + idx * 45 };
          render();
        }, idx * 450 + 320));
      });
    });
    main.querySelector('#pvWfStop')?.addEventListener('click', () => {
      stopSimulation();
      showToast('Workflow stopped.');
    });
  }

  function renderMotion(main) {
    const proj = activeProject();
    const m = proj.motion;
    const segs = m.segments;
    const pct = state.motionProgress.total > 0
      ? Math.round((state.motionProgress.done / state.motionProgress.total) * 100)
      : 0;

    const tracks = [
      { id: 'SOURCE', enabled: true, blocks: segs.map((s) => `Clip ${s.index + 1} (${s.start.toFixed(1)}–${s.end.toFixed(1)}s)`) },
      { id: 'AUDIO', enabled: m.syncDialogue, blocks: segs.map((s) => `${m.speechAgent} ${s.start.toFixed(1)}–${s.end.toFixed(1)}s`) },
      { id: 'SUB', enabled: m.showSubtitles, blocks: segs.map((s) => `${m.translateDialogue ? 'Sub (TR)' : 'Sub'} #${s.index + 1}`) },
      { id: 'FLOW', enabled: true, blocks: segs.map((s) => `Flow ${m.resolution} · ${s.start.toFixed(1)}–${s.end.toFixed(1)}s`) }
    ];

    main.innerHTML = `
      <section class="rf-card">
        <div class="rf-row-between">
          <div class="rf-motion-steps">
            <span class="rf-step-pill is-current">01 Source video</span>
            <span class="rf-muted">→</span>
            <span class="rf-step-pill">02 Generate motion</span>
            <span class="rf-muted">→</span>
            <span class="rf-step-pill">03 Export video</span>
          </div>
          <div class="rf-row">
            <button id="pvMotionSave" class="rf-btn rf-btn-sm" type="button">Save</button>
            <button id="pvMotionClose" class="rf-icon-btn" type="button" aria-label="Close">×</button>
          </div>
        </div>

        <div class="rf-motion-grid">
          <div class="rf-card">
            <label class="rf-field">
              <span class="rf-label">Video ratio</span>
              <select id="pvMRatio" class="rf-select">
                ${['9:16', '16:9', '1:1', '3:4', '4:3'].map((r) => `<option value="${r}" ${r === m.ratio ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </label>
            <label class="rf-field">
              <span class="rf-label">Flow resolution</span>
              <select id="pvMRes" class="rf-select">
                ${['360p', '720p'].map((r) => `<option value="${r}" ${r === m.resolution ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </label>
            <label class="rf-field">
              <span class="rf-label">Reference image</span>
              <input id="pvMRef" class="rf-input" type="text" value="${esc(m.refImage)}">
            </label>
            <label class="rf-field">
              <span class="rf-label">Speech agent</span>
              <select id="pvMAgent" class="rf-select">
                ${['ChatGPT', 'Gemini'].map((a) => `<option value="${a}" ${a === m.speechAgent ? 'selected' : ''}>${a}</option>`).join('')}
              </select>
            </label>
            <label class="rf-toggle-row"><span>Sync dialogue</span><input id="pvMSync" type="checkbox" ${m.syncDialogue ? 'checked' : ''}></label>
            <label class="rf-toggle-row"><span>Show subtitles</span><input id="pvMSub" type="checkbox" ${m.showSubtitles ? 'checked' : ''}></label>
            <label class="rf-toggle-row"><span>Translate dialogue</span><input id="pvMTrans" type="checkbox" ${m.translateDialogue ? 'checked' : ''}></label>
            <label class="rf-toggle-row"><span>Automatically download final video</span><input id="pvMDl" type="checkbox" ${m.autoDownload ? 'checked' : ''}></label>
            <button id="pvMGenLeft" class="rf-btn rf-btn-accent" type="button">Generate</button>
          </div>

          <div class="rf-motion-stage">
            <div class="rf-card">
              <strong>Source video</strong>
              <input id="pvMSource" class="rf-input" type="text" value="${esc(m.sourceUrl)}" placeholder="Paste source video URL...">
              <div class="rf-grid-2">
                <label class="rf-field">
                  <span class="rf-label">Duration (s)</span>
                  <input id="pvMDuration" class="rf-input" type="number" step="0.1" min="0.5" value="${m.duration}">
                </label>
                <label class="rf-field">
                  <span class="rf-label">Frames (1–8)</span>
                  <input id="pvMFrames" class="rf-input" type="number" min="1" max="8" value="${m.frames}">
                </label>
              </div>
              <button id="pvMSplit" class="rf-btn" type="button">Split and save</button>
            </div>

            <div class="rf-card">
              <strong>Final video</strong>
              <div class="rf-preview-box">The final video will appear here</div>
            </div>
          </div>
        </div>
      </section>

      <section class="rf-card">
        <div class="rf-row-between">
          <strong>Frame video</strong>
          <div class="rf-row">
            <button id="pvMGenBottom" class="rf-btn rf-btn-accent rf-btn-sm" type="button">Generate</button>
            <button id="pvMCancel" class="rf-btn rf-btn-danger rf-btn-sm" type="button">Cancel task</button>
          </div>
        </div>
        <div class="rf-row-between">
          <span class="rf-muted">Splitting ${state.motionProgress.done}/${state.motionProgress.total}</span>
          <span class="rf-muted">${pct}%</span>
        </div>
        <div class="rf-progress"><div class="rf-progress-bar" style="width:${pct}%"></div></div>
        <div class="rf-timeline">
          ${tracks.map((tr) => `
            <div class="rf-track ${tr.enabled ? '' : 'is-muted'}">
              <div class="rf-track-label">${tr.id}</div>
              <div class="rf-track-lane">
                ${tr.blocks.map((lbl) => `<div class="rf-block ${tr.id === 'FLOW' ? 'is-flow' : ''}">${esc(lbl)}</div>`).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    `;

    const applyMotionInputs = () => {
      m.ratio = main.querySelector('#pvMRatio').value;
      m.resolution = main.querySelector('#pvMRes').value;
      m.refImage = main.querySelector('#pvMRef').value.trim();
      m.speechAgent = main.querySelector('#pvMAgent').value;
      m.syncDialogue = main.querySelector('#pvMSync').checked;
      m.showSubtitles = main.querySelector('#pvMSub').checked;
      m.translateDialogue = main.querySelector('#pvMTrans').checked;
      m.autoDownload = main.querySelector('#pvMDl').checked;
      m.sourceUrl = main.querySelector('#pvMSource').value.trim();
      m.duration = Math.max(0.5, Number(main.querySelector('#pvMDuration').value) || 12.6);
      m.frames = Math.min(8, Math.max(1, Number.parseInt(main.querySelector('#pvMFrames').value, 10) || 2));
      m.segments = splitFramesLocal(m.duration, m.frames);
    };

    const runSplitAnimation = () => {
      stopSimulation();
      applyMotionInputs();
      state.motionProgress = { done: 0, total: m.segments.length };
      render();
      m.segments.forEach((_, idx) => {
        simTimers.push(setTimeout(() => {
          state.motionProgress = { done: idx + 1, total: m.segments.length };
          render();
        }, (idx + 1) * 320));
      });
    };

    main.querySelector('#pvMotionSave')?.addEventListener('click', () => {
      applyMotionInputs();
      showToast('Motion plan saved.');
      render();
    });
    main.querySelector('#pvMotionClose')?.addEventListener('click', () => {
      state.activeTab = 'projects';
      render();
    });
    main.querySelector('#pvMSplit')?.addEventListener('click', runSplitAnimation);
    main.querySelector('#pvMGenLeft')?.addEventListener('click', runSplitAnimation);
    main.querySelector('#pvMGenBottom')?.addEventListener('click', runSplitAnimation);
    main.querySelector('#pvMCancel')?.addEventListener('click', () => {
      stopSimulation();
      showToast('Motion task cancelled.');
    });
  }

  function renderHistory(main) {
    const names = new Map(state.projects.map((p) => [p.id, p.name]));
    main.innerHTML = `
      <section class="rf-card">
        <div class="rf-row-between">
          <strong>History (${state.history.length})</strong>
          <button id="pvClearHist" class="rf-btn rf-btn-danger rf-btn-sm" type="button">Clear</button>
        </div>
        <div class="rf-list">
          ${state.history.length > 0
            ? state.history.map((h) => `
              <div class="rf-item">
                <div class="rf-row-between">
                  <strong>${esc(names.get(h.projectId) || h.projectId)} · ${esc(h.provider)}</strong>
                  <span class="rf-badge is-${esc(h.status)}">${esc(h.status)}</span>
                </div>
                <div class="rf-muted">${esc(h.at)}</div>
                <div>${esc(h.message)}</div>
              </div>
            `).join('')
            : '<div class="rf-muted">No run history yet.</div>'}
        </div>
      </section>
    `;
    main.querySelector('#pvClearHist')?.addEventListener('click', () => {
      state.history = [];
      render();
    });
  }

  function render() {
    renderSelect();
    renderTabs();
    const main = document.getElementById('pvMain');
    if (!main) return;
    if (state.activeTab === 'projects') renderProjects(main);
    else if (state.activeTab === 'generate') renderGenerate(main);
    else if (state.activeTab === 'workflow') renderWorkflow(main);
    else if (state.activeTab === 'motion') renderMotion(main);
    else renderHistory(main);
  }

  function openNewModal() {
    const modal = document.getElementById('pvNewProjectModal');
    const nameInput = document.getElementById('pvNewName');
    if (nameInput) nameInput.value = '';
    if (modal) modal.hidden = false;
    nameInput?.focus();
  }

  document.getElementById('pvProjectSelect')?.addEventListener('change', (e) => {
    state.activeProjectId = e.target.value;
    render();
  });
  document.querySelectorAll('#pvTabBar .rf-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      render();
    });
  });
  document.getElementById('pvQuickMotion')?.addEventListener('click', () => {
    state.activeTab = 'motion';
    render();
  });
  document.getElementById('pvQuickModal')?.addEventListener('click', openNewModal);

  const closeNew = () => { document.getElementById('pvNewProjectModal').hidden = true; };
  document.getElementById('pvCloseNewBtn')?.addEventListener('click', closeNew);
  document.getElementById('pvCancelNewBtn')?.addEventListener('click', closeNew);
  document.getElementById('pvNewProjectForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('pvNewName').value.trim() || 'Untitled';
    const isMotion = document.getElementById('pvNewMotion').checked;
    const id = `proj-${Date.now()}`;
    state.projects.unshift({
      id,
      name,
      kind: isMotion ? 'motion' : 'standard',
      updatedAt: new Date().toISOString(),
      generate: { provider: 'flow', model: 'flow-image-1', ratio: '16:9', resolution: '720p', quantity: 1, prompt: '', refImages: [] },
      workflow: { nodes: [{ id: 'prompt-1', type: 'prompt', text: '' }, { id: 'gen-1', type: 'generator', provider: 'flow' }, { id: 'out-1', type: 'output' }] },
      motion: { duration: 12.6, frames: 2, ratio: '9:16', resolution: '720p', sourceUrl: '', refImage: '', speechAgent: 'ChatGPT', syncDialogue: true, showSubtitles: true, translateDialogue: false, autoDownload: false, segments: splitFramesLocal(12.6, 2) }
    });
    state.activeProjectId = id;
    state.activeTab = isMotion ? 'motion' : 'projects';
    closeNew();
    render();
  });

  const settingsModal = document.getElementById('pvSettingsModal');
  const closeSettings = () => { settingsModal.hidden = true; };
  document.getElementById('pvSettingsBtn')?.addEventListener('click', () => { settingsModal.hidden = false; });
  document.getElementById('pvCloseSettingsBtn')?.addEventListener('click', closeSettings);
  document.getElementById('pvSaveSettingsBtn')?.addEventListener('click', closeSettings);

  render();
})();
