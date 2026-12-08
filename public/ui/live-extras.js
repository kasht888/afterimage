// Lightweight live-server companion for afterimage-soft UI (runs before app bundle):
// 1) Injects selected AI model + stateless node_snapshot (for Cloud Run multi-instance resilience)
// 2) Adds a clean word-style model selector in header .controls (no pills, matches Rule 2)
// 3) Logs direction clicks to /api/event for /admin/logs
(() => {
  const MODEL_KEY = 'afterimage_model';
  const nodeCache = new Map();
  let currentModel = '';
  try { currentModel = localStorage.getItem(MODEL_KEY) || ''; } catch {}

  const rememberNodes = (map) => {
    if (!map || typeof map !== 'object') return;
    for (const [id, raw] of Object.entries(map)) {
      if (raw && typeof raw === 'object') nodeCache.set(id, raw);
    }
  };
  if (window.__AI?.T) rememberNodes(window.__AI.T);

  const models = Array.isArray(window.__AI?.models) ? window.__AI.models : [];
  if (currentModel && models.length && !models.some((m) => m.id === currentModel)) {
    currentModel = '';
    try { localStorage.setItem(MODEL_KEY, ''); } catch {}
  }

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input?.url || '');
    const isApiPost = init && String(init.method || '').toUpperCase() === 'POST' && typeof init.body === 'string'
      && /\/api\/(keeps|drift\/expand|drift\/stranger)$/.test(url.split('?')[0]);

    let nextInit = init;
    if (isApiPost) {
      try {
        const body = JSON.parse(init.body);
        if (currentModel && !body.model) body.model = currentModel;
        if (body.node_id && !body.node_snapshot && nodeCache.has(body.node_id)) {
          const raw = nodeCache.get(body.node_id);
          body.node_snapshot = {
            title: raw.title || '',
            lit: raw.lit || raw.body || raw.say || '',
            src: Array.isArray(raw.src) ? raw.src : [raw.film || raw.slug || ''].filter(Boolean),
            form: raw.form || 'passage',
            meta: raw.meta || {},
          };
        }
        nextInit = { ...init, body: JSON.stringify(body) };
      } catch {}
    }

    const res = await origFetch(input, nextInit);
    if (isApiPost && res.ok) {
      res.clone().json().then((j) => {
        if (j?.ui?.T) rememberNodes(j.ui.T);
        if (j?.nodes) rememberNodes(j.nodes);
        if (j?.stranger_id && j?.node) nodeCache.set(j.stranger_id, j.node);
      }).catch(() => {});
    }
    return res;
  };

  function mountControls() {
    if (models.length > 1) {
      const controls = document.querySelector('header .controls');
      if (controls && !document.getElementById('model-select')) {
        const sel = document.createElement('select');
        sel.id = 'model-select';
        sel.setAttribute('aria-label', 'AI model');
        sel.style.cssText = 'appearance:none;-webkit-appearance:none;background:transparent;border:0;border-bottom:1px solid rgba(255,255,255,.16);color:var(--faint,#85829a);font:400 13px/1.2 var(--ui,system-ui,sans-serif);padding:4px 14px 4px 2px;cursor:pointer;max-width:165px;text-overflow:ellipsis;outline:none;';
        for (const m of models) {
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = m.label;
          opt.style.cssText = 'background:#11111a;color:#ece7df;';
          sel.appendChild(opt);
        }
        sel.value = currentModel;
        sel.addEventListener('change', () => {
          currentModel = sel.value;
          try { localStorage.setItem(MODEL_KEY, currentModel); } catch {}
        });
        controls.insertBefore(sel, controls.firstChild);
      }
    }

    // Track real direction clicks for /admin/logs
    document.addEventListener('click', (ev) => {
      const nb = ev.target?.closest?.('.neighbour[data-dir]');
      if (!nb || ev.target?.closest?.('button.again, .redo')) return;
      const dir = nb.getAttribute('data-dir');
      if (!['deeper', 'closer', 'kin', 'stranger'].includes(dir)) return;
      const fromTitle = document.querySelector('#trace blockquote, #trace .said, #trace')?.textContent?.trim().slice(0, 80) || '';
      const toTitle = nb.querySelector('.title')?.textContent?.trim().slice(0, 100) || '';
      const far = Number(document.querySelector('[name=far]:checked')?.value || 4);
      origFetch('/api/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ type: 'direction', dir, from_title: fromTitle, to_title: toTitle, far, model: currentModel }),
      }).catch(() => {});
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountControls);
  else mountControls();
})();
