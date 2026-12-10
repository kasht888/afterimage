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

  /* ── Native 3-Level Cosmos Zoom + Zero-Reflow Collision Culling + Hysteresis + Glassy Top Controls ── */
  function initCosmosZoom() {
    const parseXY = (tr) => {
      if (!tr) return null;
      const i = tr.indexOf('(');
      if (i < 0) return null;
      const c = tr.indexOf(',', i + 1);
      if (c < 0) return null;
      const x = parseFloat(tr.slice(i + 1, c));
      const y = parseFloat(tr.slice(c + 1));
      return (Number.isFinite(x) && Number.isFinite(y)) ? [x, y] : null;
    };

    function resolveLabelCollisions() {
      if (document.body.dataset.view !== 'cosmos') return;
      const dist = document.body.dataset.distance;
      const box = document.getElementById('thoughts');
      if (!box) return;
      const thoughts = box.children;
      if (!thoughts.length) return;
      if (!dist) {
        for (let i = 0; i < thoughts.length; i++) {
          const el = thoughts[i];
          if (el.classList.contains('cz-hidden')) el.classList.remove('cz-hidden');
        }
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = vw * 0.5;
      const cy = vh * 0.5;
      const isWords = dist === 'words';
      const estW = isWords ? 206 : 168;
      const estH = isWords ? 56 : 20;
      const items = [];
      const toHide = [];

      // Pure read pass (ZERO getBoundingClientRect() calls -> 0 layout reflows!)
      for (let i = 0; i < thoughts.length; i++) {
        const el = thoughts[i];
        if (!el.classList.contains('thought') || el.hidden) continue;
        const xy = parseXY(el.style.transform);
        if (!xy) { toHide.push(el); continue; }
        const [x, y] = xy;
        if (x < -80 || x > vw + 80 || y < -80 || y > vh + 80) {
          toHide.push(el);
          continue;
        }
        const lx = x - estW * 0.5;
        const ly = y + 30;
        const hovered = el.matches(':hover, :focus-visible, .named');
        // Hysteresis bonus (-90px) for already-visible labels prevents strobing while panning/zooming
        const wasVisible = !el.classList.contains('cz-hidden');
        const distCenter = Math.hypot(x - cx, y - cy) - (wasVisible ? 90 : 0);
        items.push({ el, x1: lx - 2, y1: ly - 1, x2: lx + estW + 2, y2: ly + estH + 1, priority: hovered ? -1e6 : distCenter });
      }

      items.sort((a, b) => a.priority - b.priority);
      const placed = [];
      const toShow = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        let overlaps = false;
        if (it.priority > -1e5) {
          for (let j = 0; j < placed.length; j++) {
            const p = placed[j];
            if (!(it.x2 < p.x1 || it.x1 > p.x2 || it.y2 < p.y1 || it.y1 > p.y2)) {
              overlaps = true;
              break;
            }
          }
        }
        if (overlaps) {
          toHide.push(it.el);
        } else {
          toShow.push(it.el);
          placed.push(it);
        }
      }

      // Batched write pass
      for (let i = 0; i < toHide.length; i++) {
        if (!toHide[i].classList.contains('cz-hidden')) toHide[i].classList.add('cz-hidden');
      }
      for (let i = 0; i < toShow.length; i++) {
        if (toShow[i].classList.contains('cz-hidden')) toShow[i].classList.remove('cz-hidden');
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

    // Smooth crossfade & instant collision cull when switching Regions / Titles / Words
    let lastDist = document.body.dataset.distance || '';
    const distObs = new MutationObserver(() => {
      const nextDist = document.body.dataset.distance || '';
      if (nextDist === lastDist) return;
      lastDist = nextDist;
      const box = document.getElementById('thoughts');
      if (box && nextDist) {
        box.classList.add('cz-swap');
        resolveLabelCollisions();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolveLabelCollisions();
            box.classList.remove('cz-swap');
          });
        });
      } else {
        resolveLabelCollisions();
      }
    });
    distObs.observe(document.body, { attributes: true, attributeFilter: ['data-distance'] });

    let frameN = 0;
    function loop() {
      requestAnimationFrame(loop);
      if (document.body.dataset.view !== 'cosmos') return;
      enhanceCosmosHead();
      if (++frameN % 3 === 0) resolveLabelCollisions();
    }
    requestAnimationFrame(loop);
  }

  /* ── Login / Sign Up / Logout UI (Credentials + Permanent Per-User Keeps) ── */
  function initAuthUI() {
    const controls = document.querySelector('header .controls') || document.querySelector('header');
    if (!controls || document.getElementById('ai-auth-bar')) return;

    const bar = document.createElement('div');
    bar.id = 'ai-auth-bar';
    bar.className = 'auth-bar';
    controls.appendChild(bar);

    const backdrop = document.createElement('div');
    backdrop.id = 'ai-auth-modal';
    backdrop.className = 'auth-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.innerHTML = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="ai-auth-title">
        <div class="auth-head">
          <div class="auth-tabs" role="tablist">
            <button type="button" class="auth-tab" data-mode="login" role="tab" aria-selected="true" id="ai-auth-title">Log in</button>
            <button type="button" class="auth-tab" data-mode="signup" role="tab" aria-selected="false">Sign up</button>
          </div>
          <button type="button" class="auth-close" aria-label="Close">×</button>
        </div>
        <p class="auth-sub" id="ai-auth-sub">Sign in to load your saved keeps, drifts, and cosmos.</p>
        <form id="ai-auth-form" novalidate>
          <div class="auth-field">
            <label for="ai-auth-user">Username</label>
            <input id="ai-auth-user" class="auth-input" name="username" type="text" autocomplete="username" placeholder="yourname" required />
          </div>
          <div class="auth-field">
            <label for="ai-auth-pass">Password</label>
            <input id="ai-auth-pass" class="auth-input" name="password" type="password" autocomplete="current-password" placeholder="••••••" required />
          </div>
          <div class="auth-err" id="ai-auth-err" role="alert"></div>
          <button type="submit" class="auth-submit" id="ai-auth-submit">Log in</button>
        </form>
      </div>
    `;
    document.body.appendChild(backdrop);

    let mode = 'login';
    const tabs = backdrop.querySelectorAll('.auth-tab');
    const subEl = backdrop.querySelector('#ai-auth-sub');
    const form = backdrop.querySelector('#ai-auth-form');
    const userInput = backdrop.querySelector('#ai-auth-user');
    const passInput = backdrop.querySelector('#ai-auth-pass');
    const errEl = backdrop.querySelector('#ai-auth-err');
    const submitBtn = backdrop.querySelector('#ai-auth-submit');
    const closeBtn = backdrop.querySelector('.auth-close');

    const setMode = (next) => {
      mode = next;
      tabs.forEach((t) => t.setAttribute('aria-selected', t.dataset.mode === mode ? 'true' : 'false'));
      subEl.textContent = mode === 'login'
        ? 'Sign in to load your saved keeps, drifts, and cosmos.'
        : 'Create an account to keep your thoughts across devices.';
      passInput.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
      submitBtn.textContent = mode === 'login' ? 'Log in' : 'Create account';
      errEl.textContent = '';
    };

    const openModal = (initialMode = 'login') => {
      setMode(initialMode);
      backdrop.dataset.open = 'true';
      backdrop.setAttribute('aria-hidden', 'false');
      setTimeout(() => userInput.focus(), 40);
    };

    const closeModal = () => {
      backdrop.dataset.open = 'false';
      backdrop.setAttribute('aria-hidden', 'true');
      errEl.textContent = '';
    };

    tabs.forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)));
    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop.dataset.open === 'true') closeModal();
    });

    const renderBar = (user) => {
      bar.innerHTML = '';
      if (user && user.username) {
        const nameEl = document.createElement('span');
        nameEl.className = 'auth-user';
        nameEl.textContent = '@' + user.username;
        const sep = document.createElement('span');
        sep.className = 'auth-sep';
        sep.textContent = '·';
        const outBtn = document.createElement('button');
        outBtn.type = 'button';
        outBtn.className = 'auth-btn';
        outBtn.textContent = 'Log out';
        outBtn.addEventListener('click', async () => {
          outBtn.disabled = true;
          outBtn.textContent = '…';
          try {
            await origFetch('/api/auth/logout', { method: 'POST' });
          } catch {}
          window.location.reload();
        });
        bar.append(nameEl, sep, outBtn);
      } else {
        const inBtn = document.createElement('button');
        inBtn.type = 'button';
        inBtn.className = 'auth-btn';
        inBtn.textContent = 'Log in';
        inBtn.addEventListener('click', () => openModal('login'));
        bar.append(inBtn);
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      const username = userInput.value.trim();
      const password = passInput.value;
      if (!username || !password) {
        errEl.textContent = 'Enter both a username and password.';
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = mode === 'login' ? 'Signing in…' : 'Creating account…';
      try {
        const res = await origFetch(mode === 'login' ? '/api/auth/login' : '/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          errEl.textContent = data.error || 'Could not sign in.';
          submitBtn.disabled = false;
          submitBtn.textContent = mode === 'login' ? 'Log in' : 'Create account';
          return;
        }
        window.location.reload();
      } catch {
        errEl.textContent = 'Network error. Try again.';
        submitBtn.disabled = false;
        submitBtn.textContent = mode === 'login' ? 'Log in' : 'Create account';
      }
    });

    // Hydrate from server-injected window.__AI.user (or fallback to /api/auth/me)
    if (window.__AI && 'user' in window.__AI) {
      renderBar(window.__AI.user);
    } else {
      renderBar(null);
      origFetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)).then((d) => {
        if (d && 'user' in d) renderBar(d.user);
      }).catch(() => {});
    }
  }

  function hideAddATrace() {
    const inject = () => {
      const trails = document.getElementById('trails');
      const root = trails?.shadowRoot;
      if (!root || root.getElementById('ai-hide-add-trace')) return;
      const st = document.createElement('style');
      st.id = 'ai-hide-add-trace';
      st.textContent = `
        #sAdd, #sAdd2, .endcap { display: none !important; }
        .stitle, .ph h2 { cursor: text; }
        .stitle:hover, .ph h2:hover { opacity: 0.85; }
        #sTitleIn {
          font: inherit;
          color: inherit;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(242, 166, 90, 0.55);
          border-radius: 10px;
          padding: 4px 10px;
          width: min(420px, 72vw);
          outline: none;
          -webkit-backdrop-filter: blur(14px);
          backdrop-filter: blur(14px);
        }
        .sitem[draggable="true"] {
          cursor: grab;
          position: relative;
          transition: opacity .18s ease, transform .18s ease;
        }
        .sitem[draggable="true"]:active {
          cursor: grabbing;
        }
        .sitem.dragging {
          opacity: 0.38;
          transform: scale(0.97);
        }
        .sitem.drop-before::before,
        .sitem.drop-after::after {
          content: "";
          position: absolute;
          top: 8px;
          bottom: 8px;
          width: 2px;
          border-radius: 2px;
          background: rgba(242, 166, 90, 0.9);
          box-shadow: 0 0 12px rgba(242, 166, 90, 0.55);
          pointer-events: none;
        }
        .sitem.drop-before::before { left: -10px; }
        .sitem.drop-after::after { right: -10px; }
      `;
      root.appendChild(st);
    };
    inject();
    const obs = new MutationObserver(inject);
    obs.observe(document.body, { childList: true, subtree: false, attributes: true, attributeFilter: ['data-view'] });
  }

  function boot() {
    initReactiveAscii();
    initCosmosZoom();
    initAuthUI();
    hideAddATrace();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
