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

  /* ── Mouse-Reactive ASCII Glow (Brighter Central Core behind Keeps) ── */
  function initReactiveAscii() {
    const box = document.querySelector('.glow .ascii');
    if (!box) return;
    const RAMP = ' .·:-=+*#';
    const maxIdx = RAMP.length - 1;
    let mx = 0.5, my = 0.5;
    let tx = 0.5, ty = 0.5;
    let pointerActive = 0;
    let targetActive = 0;
    let cols = 0, rows = 0;
    let baseLights = null;
    let noise = null;
    let dirty = true;

    const rebuildGrid = () => {
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const nc = Math.floor(w / 5.4);
      const nr = Math.floor(h / 8);
      if (nc <= 0 || nr <= 0 || (nc === cols && nr === rows)) return;
      cols = nc;
      rows = nr;
      baseLights = new Float32Array(rows * cols);
      noise = new Float32Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        const ny = (r + 0.5) / rows * 2 - 1;
        const yy = ny * ny;
        const off = r * cols;
        for (let c = 0; c < cols; c++) {
          const nx = (c + 0.5) / cols * 2 - 1;
          const d = Math.min(nx * nx + yy, 1.2);
          // Brighter central core behind the active Keep/Drift card, melting softly outward
          const core = Math.exp(-3.6 * d) * 3.2;
          const halo = Math.exp(-1.7 * d) * Math.max(0, 1 - d * 0.9) * (maxIdx - 1.4);
          baseLights[off + c] = core + halo - 0.55;
          noise[off + c] = ((Math.imul(r * 374761393 + c * 668265263, 1274126177) >>> 0) % 1000) / 1000;
        }
      }
      dirty = true;
    };

    const draw = () => {
      if (!baseLights || !cols || !rows) return;
      const lines = new Array(rows);
      const boost = pointerActive * 3.1;
      for (let r = 0; r < rows; r++) {
        const ry = (r + 0.5) / rows;
        const dy = (ry - my) * 1.45;
        const dy2 = dy * dy;
        const off = r * cols;
        let rowStr = '';
        for (let c = 0; c < cols; c++) {
          const rx = (c + 0.5) / cols;
          const dx = rx - mx;
          const md2 = dx * dx + dy2;
          const reactive = boost > 0.02 ? Math.exp(-16 * md2) * boost : 0;
          const val = baseLights[off + c] + reactive + noise[off + c] * 0.9;
          const idx = val <= 0 ? 0 : val >= maxIdx ? maxIdx : val | 0;
          rowStr += RAMP[idx];
        }
        lines[r] = rowStr;
      }
      box.textContent = lines.join('\n');
    };

    let idleTimer = null;
    addEventListener('pointermove', (e) => {
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tx = Math.max(-0.2, Math.min(1.2, (e.clientX - rect.left) / rect.width));
      ty = Math.max(-0.2, Math.min(1.2, (e.clientY - rect.top) / rect.height));
      targetActive = 1;
      dirty = true;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { targetActive = 0; }, 1600);
    }, { passive: true });

    addEventListener('resize', () => { rebuildGrid(); dirty = true; });

    let lastTick = 0;
    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || document.body.dataset.view === 'cosmos') return;
      if (now - lastTick < 42) return; // ~24fps smooth ASCII update
      lastTick = now;
      rebuildGrid();
      const dx = tx - mx, dy = ty - my, da = targetActive - pointerActive;
      if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002 || Math.abs(da) > 0.005) {
        mx += dx * 0.18;
        my += dy * 0.18;
        pointerActive += da * 0.12;
        dirty = true;
      }
      if (dirty) {
        draw();
        dirty = false;
      }
    }
    rebuildGrid();
    draw();
    requestAnimationFrame(tick);
  }

  /* ── Gradual Cosmos Zoom + Non-Intersecting Greyed-Out Text Phase-In + Glassy Controls ── */
  function initCosmosZoom() {
    let targetZoom = 0; // 0 = outermost (no text), 1 = deepest zoomed in (readable greyed text)
    let curZoom = 0;
    let lastDistMode = 'regions';
    let sliderEl = null;

    function clickOriginalDistance(mode) {
      if (mode === lastDistMode) return;
      lastDistMode = mode;
      const head = document.getElementById('cosmos-head');
      const root = head?.shadowRoot;
      const btn = root?.querySelector(`#zoomSeg button[data-v="${mode}"], #zoomSeg button[data-d="${mode}"]`)
        || [...(root?.querySelectorAll('#zoomSeg button') || [])].find((b) =>
          (mode === 'regions' && /far|region/i.test(b.textContent))
          || (mode === 'titles' && /mid|title/i.test(b.textContent))
          || (mode === 'words' && /near|word/i.test(b.textContent))
        );
      if (btn) btn.click();
    }

    function applyZoomVisuals(z) {
      const body = document.body;
      if (body.dataset.view !== 'cosmos') return;
      let phase = 'far';
      let opacity = 0;
      let lines = 1;
      if (z < 0.25) {
        phase = 'far';
        opacity = 0;
        clickOriginalDistance('regions');
      } else if (z < 0.60) {
        phase = 'mid';
        opacity = Math.min(0.85, (z - 0.25) / 0.30);
        lines = 1;
        clickOriginalDistance('titles');
      } else {
        phase = 'near';
        opacity = Math.min(0.95, 0.45 + ((z - 0.60) / 0.35) * 0.5);
        lines = z < 0.78 ? 2 : z < 0.92 ? 3 : 4;
        clickOriginalDistance('words');
      }
      body.dataset.czPhase = phase;
      body.style.setProperty('--cz-opacity', opacity.toFixed(3));
      body.style.setProperty('--cz-lines', String(lines));
      if (sliderEl && document.activeElement !== sliderEl) {
        sliderEl.value = String(Math.round(z * 100));
      }
    }

    // 2D Bounding-box collision culling so NO two Cosmos text labels ever intersect
    function resolveLabelCollisions() {
      if (document.body.dataset.view !== 'cosmos') return;
      const phase = document.body.dataset.czPhase;
      const thoughts = document.querySelectorAll('#thoughts .thought:not([hidden])');
      if (!thoughts.length) return;
      if (phase === 'far') {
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
        const h = Math.max(sr.height || (phase === 'near' ? 54 : 22), 20);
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

    // Upgrade #cosmos-head shadow DOM with true liquid glass + smooth gradual zoom slider + remove hover pills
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
        #zoomSeg { display: none !important; }
        .cz-slider-wrap {
          display: inline-flex; align-items: center; gap: 10px;
          padding: 6px 14px; border-radius: 999px;
          background: linear-gradient(160deg, rgba(255,255,255,0.12), rgba(10,10,18,0.45));
          border: 1px solid rgba(255,255,255,0.18);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.24), 0 8px 24px rgba(0,0,0,0.45);
          -webkit-backdrop-filter: blur(22px) saturate(180%);
          backdrop-filter: blur(22px) saturate(180%);
        }
        .cz-slider-wrap span {
          font: 500 10.5px/1 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase;
          color: rgba(236,231,223,0.62); user-select: none;
        }
        .cz-slider {
          -webkit-appearance: none; appearance: none; width: 112px; height: 3px; border-radius: 99px;
          background: linear-gradient(90deg, rgba(90,166,242,0.45), rgba(242,166,90,0.75));
          outline: none; cursor: pointer;
        }
        .cz-slider::-webkit-slider-thumb {
          -webkit-appearance: none; appearance: none; width: 14px; height: 14px; border-radius: 50%;
          background: #f5f2ec; border: 1.5px solid rgba(255,255,255,0.7);
          box-shadow: 0 2px 8px rgba(0,0,0,0.5); cursor: pointer;
        }
      `;
      root.appendChild(style);
      const zoomSeg = root.getElementById('zoomSeg');
      if (zoomSeg && zoomSeg.parentNode) {
        const wrap = document.createElement('label');
        wrap.className = 'cz-slider-wrap';
        wrap.innerHTML = '<span>Far</span><input class="cz-slider" type="range" min="0" max="100" value="0" aria-label="Cosmos zoom" /><span>Near</span>';
        sliderEl = wrap.querySelector('input');
        sliderEl.addEventListener('input', () => {
          targetZoom = Number(sliderEl.value) / 100;
        });
        zoomSeg.parentNode.insertBefore(wrap, zoomSeg);
      }
    }

    // Gradual wheel zoom in Cosmos
    addEventListener('wheel', (e) => {
      if (document.body.dataset.view !== 'cosmos') return;
      const step = Math.sign(e.deltaY) * -0.055; // smooth gradual increment
      targetZoom = Math.max(0, Math.min(1, targetZoom + step));
    }, { passive: true });

    let frameN = 0;
    function loop() {
      requestAnimationFrame(loop);
      if (document.body.dataset.view !== 'cosmos') return;
      enhanceCosmosHead();
      const dz = targetZoom - curZoom;
      if (Math.abs(dz) > 0.001) {
        curZoom += dz * 0.14; // silky gradual easing
      }
      applyZoomVisuals(curZoom);
      if (++frameN % 2 === 0) resolveLabelCollisions();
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
