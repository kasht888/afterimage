// Live-server companion + interactive visual upgrades:
// 1) Stateless node_snapshot on Drift/Stranger calls + /api/event direction logging + 1-ahead prefetch
// 2) Gradual Cosmos zoom slider + automatic non-intersecting greyed-out text phase-in
// 3) Mouse-reactive ASCII glow behind Keeps with brighter central core
(() => {
  const nodeCache = new Map();
  const prefetched = new Set();

  const rememberNodes = (map) => {
    if (!map || typeof map !== 'object') return;
    for (const [id, raw] of Object.entries(map)) {
      if (raw && typeof raw === 'object') nodeCache.set(id, raw);
    }
  };
  if (window.__AI?.T) rememberNodes(window.__AI.T);

  const snapOf = (id) => {
    const raw = nodeCache.get(id);
    if (!raw) return null;
    return {
      title: raw.title || '',
      lit: raw.lit || raw.body || raw.say || '',
      src: Array.isArray(raw.src) ? raw.src : [raw.film || raw.slug || ''].filter(Boolean),
      form: raw.form || 'passage',
      meta: raw.meta || {},
    };
  };

  const origFetch = window.fetch.bind(window);

  function prefetchNeighbours(parentId, trail = [parentId]) {
    const parent = nodeCache.get(parentId);
    if (!parent?.n) return;
    const far = Number(document.querySelector('[name=far]:checked')?.value || 4);
    for (const dir of ['deeper', 'closer', 'kin', 'stranger']) {
      const nid = parent.n[dir];
      if (!nid || prefetched.has(nid)) continue;
      const nb = nodeCache.get(nid);
      if (!nb || !nb.x_open) continue;
      prefetched.add(nid);
      origFetch('/api/drift/expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          node_id: nid,
          node_snapshot: snapOf(nid),
          trail: [...trail, nid],
          far,
          convert: true,
          force: false,
          prefetch: true,
        }),
      }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (j?.nodes) rememberNodes(j.nodes);
        if (j?.node && nodeCache.has(nid)) {
          Object.assign(nodeCache.get(nid), { n: j.node.n, r: j.node.r, x_open: false });
        }
      }).catch(() => {});
    }
  }

  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input?.url || '');
    const isApiPost = init && String(init.method || '').toUpperCase() === 'POST' && typeof init.body === 'string'
      && /\/api\/(keeps|drift\/expand|drift\/stranger)$/.test(url.split('?')[0]);

    let nextInit = init;
    let parsedBody = null;
    if (isApiPost) {
      try {
        parsedBody = JSON.parse(init.body);
        if (parsedBody.node_id && !parsedBody.node_snapshot) {
          const snap = snapOf(parsedBody.node_id);
          if (snap) parsedBody.node_snapshot = snap;
        }
        nextInit = { ...init, body: JSON.stringify(parsedBody) };
      } catch {}
    }

    const res = await origFetch(input, nextInit);
    if (isApiPost && res.ok) {
      res.clone().json().then((j) => {
        if (j?.ui?.T) rememberNodes(j.ui.T);
        if (j?.nodes) rememberNodes(j.nodes);
        if (j?.stranger_id && j?.node) nodeCache.set(j.stranger_id, j.node);
        if (j?.keep?.keep_id) setTimeout(() => prefetchNeighbours(j.keep.keep_id, [j.keep.keep_id]), 120);
        if (j?.id && j?.node && !parsedBody?.prefetch) {
          if (nodeCache.has(j.id)) Object.assign(nodeCache.get(j.id), { n: j.node.n, r: j.node.r, x_open: false });
          setTimeout(() => prefetchNeighbours(j.id, Array.isArray(parsedBody?.trail) ? parsedBody.trail : [j.id]), 120);
        }
      }).catch(() => {});
    }
    return res;
  };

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
      body: JSON.stringify({ type: 'direction', dir, from_title: fromTitle, to_title: toTitle, far }),
    }).catch(() => {});
  }, true);

  /* ── Original ASCII Glow + Mouse Reactivity Only (zero visual changes to base glow) ── */
  function initReactiveAscii() {
    const box = document.querySelector('.glow .ascii');
    if (!box) return;
    const RAMP = ' .·:-=+';
    const maxIdx = RAMP.length - 1;
    let mx = 0.5, my = 0.5;
    let tx = 0.5, ty = 0.5;
    let pointerActive = 0;
    let targetActive = 0;
    let cols = 0, rows = 0;
    let baseLights = null;
    let dirty = false;

    const rebuildGrid = () => {
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const nc = Math.round(w / 4.8);
      const nr = Math.round(h / 8);
      if (nc <= 0 || nr <= 0 || (nc === cols && nr === rows)) return;
      cols = nc;
      rows = nr;
      baseLights = new Float32Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        const ny = (r + 0.5) / rows * 2 - 1;
        const yy = ny * ny;
        const off = r * cols;
        for (let c = 0; c < cols; c++) {
          const nx = (c + 0.5) / cols * 2 - 1;
          const d = Math.min(nx * nx + yy, 1);
          // Exact original glow formula
          baseLights[off + c] = Math.exp(-2.2 * d) * (1 - d) * RAMP.length - 0.5;
        }
      }
    };

    const draw = () => {
      if (!baseLights || !cols || !rows) return;
      const lines = new Array(rows);
      const boost = pointerActive * 2.2;
      for (let r = 0; r < rows; r++) {
        const ry = (r + 0.5) / rows;
        const dy = ry - my;
        const dy2 = dy * dy;
        const off = r * cols;
        let rowStr = '';
        for (let c = 0; c < cols; c++) {
          const rx = (c + 0.5) / cols;
          const dx = rx - mx;
          const md2 = dx * dx + dy2;
          const reactive = boost > 0.02 ? Math.exp(-18 * md2) * boost : 0;
          const idx = Math.floor(baseLights[off + c] + reactive + Math.random());
          rowStr += RAMP[idx <= 0 ? 0 : idx >= maxIdx ? maxIdx : idx];
        }
        lines[r] = rowStr;
      }
      box.textContent = lines.join('\n');
    };

    let idleTimer = null;
    addEventListener('pointermove', (e) => {
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tx = (e.clientX - rect.left) / rect.width;
      ty = (e.clientY - rect.top) / rect.height;
      targetActive = 1;
      dirty = true;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { targetActive = 0; }, 1200);
    }, { passive: true });

    addEventListener('resize', () => { rebuildGrid(); });

    let lastTick = 0;
    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || document.body.dataset.view === 'cosmos') return;
      if (now - lastTick < 55) return;
      lastTick = now;
      rebuildGrid();
      const dx = tx - mx, dy = ty - my, da = targetActive - pointerActive;
      if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002 || Math.abs(da) > 0.005) {
        mx += dx * 0.2;
        my += dy * 0.2;
        pointerActive += da * 0.14;
        dirty = true;
      }
      if (dirty) {
        draw();
        dirty = false;
      }
    }
    rebuildGrid();
    requestAnimationFrame(tick);
  }

  /* ── Native 3-Level Cosmos Zoom + Non-Intersecting Label Culling + Glassy Top Controls ── */
  function initCosmosZoom() {
    function resolveLabelCollisions() {
      if (document.body.dataset.view !== 'cosmos') return;
      const dist = document.body.dataset.distance;
      const thoughts = document.querySelectorAll('#thoughts .thought:not([hidden])');
      if (!thoughts.length) return;
      if (!dist) {
        for (const el of thoughts) el.classList.remove('cz-hidden');
        return;
      }
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.5;
      const items = [];
      for (const el of thoughts) {
        const span = el.querySelector('span');
        if (!span) continue;
        const r = el.getBoundingClientRect();
        if (r.right < -40 || r.left > window.innerWidth + 40 || r.bottom < -40 || r.top > window.innerHeight + 40) {
          el.classList.add('cz-hidden');
          continue;
        }
        const sr = span.getBoundingClientRect();
        const w = Math.max(sr.width || 130, 96);
        const h = Math.max(sr.height || (dist === 'words' ? 54 : 22), 20);
        const lx = r.left + r.width * 0.5 - w * 0.5;
        const ly = r.bottom + 2;
        const distCenter = Math.hypot(r.left + r.width * 0.5 - cx, r.top + r.height * 0.5 - cy);
        const hovered = el.matches(':hover, :focus-visible, .named');
        items.push({ el, x1: lx - 6, y1: ly - 4, x2: lx + w + 6, y2: ly + h + 4, priority: hovered ? -1 : distCenter });
      }
      items.sort((a, b) => a.priority - b.priority);
      const placed = [];
      for (const it of items) {
        const overlaps = placed.some((p) => !(it.x2 < p.x1 || it.x1 > p.x2 || it.y2 < p.y1 || it.y1 > p.y2));
        if (overlaps && it.priority >= 0) {
          it.el.classList.add('cz-hidden');
        } else {
          it.el.classList.remove('cz-hidden');
          placed.push(it);
        }
      }
    }

    // Keep original 3-level #zoomSeg completely intact; only apply glass & remove hover pills
    function enhanceCosmosHead() {
      const head = document.getElementById('cosmos-head');
      const root = head?.shadowRoot;
      if (!root || root.getElementById('cz-glass-style')) return;
      const style = document.createElement('style');
      style.id = 'cz-glass-style';
      style.textContent = `
        .bar, .head, .controls, .seg {
          -webkit-backdrop-filter: blur(22px) saturate(175%) !important;
          backdrop-filter: blur(22px) saturate(175%) !important;
        }
        button, button:hover, button:focus-visible {
          box-shadow: none !important;
        }
        .seg button:hover { background: transparent !important; color: #f4f1ea !important; }
      `;
      root.appendChild(style);
    }

    let frameN = 0;
    function loop() {
      requestAnimationFrame(loop);
      if (document.body.dataset.view !== 'cosmos') return;
      enhanceCosmosHead();
      if (++frameN % 3 === 0) resolveLabelCollisions();
    }
    requestAnimationFrame(loop);
  }

  function boot() {
    initReactiveAscii();
    initCosmosZoom();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
