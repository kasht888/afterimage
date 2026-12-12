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

  /* ── Cosmos Glassy Controls (Text is Hover-Only via CSS, Zero Per-Frame Label CPU Overhead) ── */
  function initCosmosZoom() {
    function enhanceCosmosHead() {
      const head = document.getElementById('cosmos-head');
      const root = head?.shadowRoot;
      if (!root || root.getElementById('cz-glass-style')) return;
      const style = document.createElement('style');
      style.id = 'cz-glass-style';
      style.textContent = `
        .ddshadow { display: none !important; }
        .fctl {
          gap: 14px 22px !important;
        }
        .fctl .dd.shown {
          z-index: 20 !important;
        }
        .fctl .ddmenu {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
          box-shadow: none !important;
          filter: none !important;
          padding: 6px 10px 10px calc(var(--tw, 96px) + 14px) !important;
          opacity: 0 !important;
          pointer-events: none !important;
          transition: opacity .28s cubic-bezier(0.22, 1, 0.36, 1), clip-path .42s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s .42s !important;
        }
        .fctl .dd.shown .ddmenu {
          opacity: 1 !important;
          pointer-events: auto !important;
          transition: opacity .24s cubic-bezier(0.22, 1, 0.36, 1), clip-path .48s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s !important;
        }
        .fctl .ddmenu button {
          padding: 7px 14px !important;
        }
        .seg {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
          box-shadow: none !important;
          filter: none !important;
        }
        button, button:hover, button:focus-visible {
          box-shadow: none !important;
        }
        .seg button:hover { background: transparent !important; color: #f4f1ea !important; }
      `;
      root.appendChild(style);
    }

    const obs = new MutationObserver(() => {
      if (document.body.dataset.view === 'cosmos') enhanceCosmosHead();
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    enhanceCosmosHead();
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
        /* Trail subtitle: sphere badges + what it's about */
        .sabout {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin: 6px 0 6px;
          font-family: var(--f-read, Georgia, serif);
          font-size: 14px;
          line-height: 1.4;
          color: rgba(235, 232, 242, 0.72);
        }
        .sspheres {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          font-family: var(--f-ui, system-ui, sans-serif);
          font-size: 12px;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: rgba(245, 242, 236, 0.84);
        }
        .ssphere {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .sorb, .torb {
          display: inline-block;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 35%, #fff 0%, var(--orb, #f2a65a) 55%, transparent 100%);
          box-shadow: 0 0 10px var(--orb, #f2a65a);
          flex: none;
        }
        .ssep {
          opacity: 0.35;
        }
        .sdesc {
          cursor: text;
          color: rgba(226, 223, 235, 0.68);
        }
        .sdesc:hover {
          color: rgba(246, 243, 238, 0.92);
        }
        #sDescIn {
          font: inherit;
          color: #f6f3ee;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(242, 166, 90, 0.5);
          border-radius: 8px;
          padding: 2px 8px;
          width: min(380px, 68vw);
          outline: none;
        }
        /* Connected & clubbed trail strip */
        .strip {
          gap: 0 !important;
          padding: 14px 24px 36px 8px !important;
          align-items: stretch !important;
        }
        .sitem {
          width: min(316px, 78vw) !important;
          min-height: 288px !important;
          padding: 18px 20px 14px !important;
          border-radius: 16px;
          background: linear-gradient(160deg, rgba(255, 255, 255, 0.045), rgba(10, 10, 18, 0.45));
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 12px 28px rgba(0, 0, 0, 0.36);
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          gap: 14px !important;
          overflow: hidden !important;
          position: relative;
        }
        .sitem .trace.mini {
          flex: 1 1 auto !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 10px !important;
          padding: 2px 0 !important;
          margin: 0 !important;
          position: relative;
          z-index: 1;
        }
        .sitem .trace .aglow {
          inset: -12% -10% !important;
          opacity: 0.72;
          -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 48%, #000 32%, transparent 95%);
          mask-image: radial-gradient(ellipse 85% 80% at 50% 48%, #000 32%, transparent 95%);
        }
        .sitem .ctrl {
          margin-top: auto !important;
          padding-top: 8px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          position: relative;
          z-index: 2;
        }
        .tnode {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 10px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
          font-family: var(--f-ui, system-ui, sans-serif);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(235, 232, 242, 0.68);
          position: relative;
          z-index: 2;
        }
        .cut {
          width: 148px !important;
          padding: 0 10px !important;
          position: relative;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .cut.empty {
          width: 46px !important;
          padding: 0 !important;
        }
        /* Horizontal luminous thread connecting clubbed trail cards */
        .cut::before {
          left: 0 !important;
          right: 0 !important;
          top: 50% !important;
          bottom: auto !important;
          width: auto !important;
          height: 1px !important;
          transform: none !important;
          background: linear-gradient(90deg, rgba(255,255,255,0.28), rgba(242,166,90,0.42), rgba(255,255,255,0.28)) !important;
          box-shadow: 0 0 8px rgba(242, 166, 90, 0.25) !important;
        }
        .cut .add {
          position: relative !important;
          top: auto !important;
          bottom: auto !important;
          z-index: 2;
          background: rgba(12, 12, 22, 0.9) !important;
          border: 1px solid rgba(255, 255, 255, 0.16) !important;
          border-radius: 50% !important;
          width: 26px !important;
          height: 26px !important;
          min-width: 26px !important;
          min-height: 26px !important;
          padding: 0 !important;
          margin: 0 !important;
          align-self: center !important;
          flex: none !important;
          font-size: 0 !important;
          color: transparent !important;
          line-height: 0 !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .cut .add::before,
        .cut .add::after {
          content: "";
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(235, 232, 242, 0.78);
          border-radius: 1px;
          pointer-events: none;
        }
        .cut .add::before { width: 10px; height: 1.5px; }
        .cut .add::after { width: 1.5px; height: 10px; }
        .cut .add:hover::before,
        .cut .add:hover::after { background: #f6f3ee; }
        .cut .note {
          position: relative;
          z-index: 2;
          background: rgba(12, 12, 22, 0.85);
          padding: 6px 10px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .sitem[draggable="true"] {
          cursor: grab;
          position: relative;
          transition: transform .26s cubic-bezier(0.22, 1, 0.36, 1), opacity .18s ease, border-color .18s ease;
          will-change: transform;
        }
        .sitem[draggable="true"]:active {
          cursor: grabbing;
        }
        .sitem.dragging {
          opacity: 0.22;
          border-style: dashed !important;
          border-color: rgba(247, 165, 82, 0.55) !important;
        }
        .cut {
          transition: transform .26s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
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

  /* ── Seamless Left-to-Right Vertical-Bar + Text-Scramble Loader (Zero Wrap Jump / Zero End Glitch) ── */
  function initAsciiSynthesisLoader() {
    const TARGET = 'synthesising';
    const SCRAMBLE = 'aceilnorstuv│┆';
    const LEN = TARGET.length;
    const CYCLE = LEN + 8;
    let phase = 0;

    function buildWave(tick) {
      const head = tick % CYCLE;
      let out = '';
      for (let i = 0; i < LEN; i++) {
        // Circular left-to-right distance so wrapping never flashes the whole row
        const d = ((head - i) % CYCLE + CYCLE) % CYCLE;
        if (d === 0) {
          out += '┃';
        } else if (d === 1 || d === CYCLE - 1) {
          out += '│';
        } else if (d >= 2 && d <= 5) {
          out += TARGET[i];
        } else if (d === 6 || d === CYCLE - 2) {
          out += SCRAMBLE[(tick * 2 + i * 5) % SCRAMBLE.length];
        } else {
          out += '·';
        }
      }
      return out;
    }

    function paintLoading(wave) {
      const loadingTitles = document.querySelectorAll('.neighbour.loading .title');
      for (const el of loadingTitles) {
        let w = el.querySelector('.ai-ascii-wave');
        if (!w) {
          el.textContent = '';
          w = document.createElement('span');
          w.className = 'ai-ascii-wave';
          el.appendChild(w);
        }
        if (w.textContent !== wave) w.textContent = wave;
      }

      const stepSpans = document.querySelectorAll('#found li span, #seed-steps li span');
      for (const sp of stepSpans) {
        const txt = sp.textContent.trim();
        if (txt === 'Synthesising…' || sp.dataset.aiWave === '1') {
          if (txt && txt !== 'Synthesising…' && sp.dataset.aiLast !== txt) {
            delete sp.dataset.aiWave;
            delete sp.dataset.aiLast;
            sp.classList.remove('ai-ascii-wave');
            continue;
          }
          sp.dataset.aiWave = '1';
          if (sp.dataset.aiLast !== wave) {
            sp.dataset.aiLast = wave;
            sp.classList.add('ai-ascii-wave');
            sp.textContent = wave;
          }
        }
      }
    }

    // Observe ONLY class attribute changes on .neighbour (never subtree/childList, preventing recursion!)
    const obs = new MutationObserver((muts) => {
      let needPaint = false;
      for (const m of muts) {
        const nb = m.target;
        if (!nb?.classList) continue;
        if (nb.classList.contains('loading')) {
          needPaint = true;
        } else if (!nb.classList.contains('ai-settled')) {
          nb.classList.add('ai-settled');
          setTimeout(() => nb.classList.remove('ai-settled'), 280);
        }
      }
      if (needPaint) paintLoading(buildWave(phase));
    });
    document.querySelectorAll('.neighbour').forEach((nb) => {
      obs.observe(nb, { attributes: true, attributeFilter: ['class'] });
    });

    setInterval(() => {
      if (document.hidden) return;
      if (document.querySelector('.neighbour.loading, #found li span, #seed-steps li span')) {
        paintLoading(buildWave(phase++));
      }
    }, 85);
  }

  /* ── Non-Clipping Editorial Comment & Relevance Refine Drawer (Triggered from .actions) ── */
  function initCommentRefineSystem() {
    const actions = document.querySelector('#drift .fovea .actions');
    if (!actions || document.getElementById('ai-fb-trigger')) return;

    const FILTERS = [
      { id: 'not_relevant', label: 'Not relevant' },
      { id: 'too_surface', label: 'Too surface' },
      { id: 'wrong_angle', label: 'Wrong angle' },
      { id: 'go_deeper', label: 'Go deeper' },
      { id: 'note', label: 'Note' },
    ];

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.id = 'ai-fb-trigger';
    trigger.className = 'action';
    trigger.textContent = 'Comment';
    actions.appendChild(trigger);

    const backdrop = document.createElement('div');
    backdrop.id = 'ai-comment-box';
    backdrop.className = 'ai-fb-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.innerHTML = `
      <section class="ai-fb-wrap" role="dialog" aria-modal="true" aria-label="Comment and refine">
        <div class="ai-fb-head">
          <h3 class="ai-fb-title">Comment &amp; refine</h3>
          <button type="button" class="ai-fb-close" aria-label="Close">×</button>
        </div>
        <div class="ai-fb-filters" role="group" aria-label="Feedback filter">
          ${FILTERS.map((f, idx) => `<button type="button" class="ai-fb-chip" data-filter="${f.id}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${f.label}</button>`).join('')}
        </div>
        <form class="ai-fb-form" id="ai-fb-form">
          <textarea class="ai-fb-input" id="ai-fb-input" rows="2" maxlength="600" placeholder="Why wasn’t this relevant to what you meant?"></textarea>
          <div class="ai-fb-row">
            <button type="submit" class="ai-fb-submit" id="ai-fb-submit">Synthesise feedback</button>
            <span class="ai-fb-status" id="ai-fb-status" role="status"></span>
          </div>
        </form>
        <ul class="ai-fb-list" id="ai-fb-list"></ul>
      </section>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener('wheel', (ev) => ev.stopPropagation(), { passive: true });

    let activeFilter = 'not_relevant';
    let currentCtx = { id: window.__AI_CUR || '', node: null, trail: [], trailTitles: [] };

    const closeBtn = backdrop.querySelector('.ai-fb-close');
    const chips = backdrop.querySelectorAll('.ai-fb-chip');
    const form = backdrop.querySelector('#ai-fb-form');
    const input = backdrop.querySelector('#ai-fb-input');
    const submitBtn = backdrop.querySelector('#ai-fb-submit');
    const statusEl = backdrop.querySelector('#ai-fb-status');
    const listEl = backdrop.querySelector('#ai-fb-list');

    const setOpen = (open) => {
      backdrop.dataset.open = open ? 'true' : 'false';
      backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) setTimeout(() => input.focus(), 40);
    };

    trigger.addEventListener('click', () => setOpen(true));
    closeBtn.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) setOpen(false); });
    addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && backdrop.dataset.open === 'true') setOpen(false);
    });

    chips.forEach((ch) => {
      ch.addEventListener('click', () => {
        activeFilter = ch.dataset.filter;
        chips.forEach((c) => c.setAttribute('aria-pressed', c === ch ? 'true' : 'false'));
        const placeholders = {
          not_relevant: 'Why wasn’t this relevant to what you meant?',
          too_surface: 'What deeper layer or tension is it missing?',
          wrong_angle: 'What angle, tone, or medium fits better?',
          go_deeper: 'Which thread should it push further into?',
          note: 'Add a note to sharpen this keep and its directions…',
        };
        input.placeholder = placeholders[activeFilter] || placeholders.note;
      });
    });

    function renderComments(comments = []) {
      trigger.textContent = comments.length ? `Comment (${comments.length})` : 'Comment';
      listEl.innerHTML = '';
      for (const c of comments) {
        const li = document.createElement('li');
        li.className = 'ai-fb-item';
        const meta = document.createElement('div');
        meta.className = 'ai-fb-item-meta';
        meta.textContent = c.filter_label || c.filter || 'Note';
        li.appendChild(meta);
        if (c.comment) {
          const txt = document.createElement('div');
          txt.className = 'ai-fb-item-text';
          txt.textContent = c.comment;
          li.appendChild(txt);
        }
        if (c.refined_summary) {
          const ref = document.createElement('div');
          ref.className = 'ai-fb-item-refined';
          ref.textContent = `↳ Refined: ${c.refined_summary}`;
          li.appendChild(ref);
        }
        listEl.appendChild(li);
      }
    }

    async function loadComments(nodeId) {
      if (!nodeId) { renderComments([]); return; }
      try {
        const res = await origFetch(`/api/feedback?node_id=${encodeURIComponent(nodeId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (currentCtx.id === nodeId) renderComments(data.comments || []);
      } catch {}
    }

    // Stop Drift keyboard shortcuts while typing a comment
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
        ev.preventDefault();
        form.requestSubmit();
      }
    });

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nodeId = currentCtx.id || window.__AI_CUR;
      if (!nodeId) return;
      const comment = input.value.trim();
      if (!comment && activeFilter === 'note') {
        statusEl.textContent = 'Write a short note or pick a filter.';
        return;
      }

      submitBtn.disabled = true;
      statusEl.classList.add('ai-ascii-wave');
      let tick = 0;
      const anim = setInterval(() => {
        const s = 'synthesising';
        const h = tick++ % (s.length + 4);
        let w = '';
        for (let i = 0; i < s.length; i++) {
          const d = h - i;
          w += d === 0 ? '┃' : (d === 1 || d === -1) ? '│' : (d > 1 && d <= 4) ? s[i] : '·';
        }
        statusEl.textContent = w;
      }, 75);

      try {
        const far = Number(document.querySelector('[name=far]:checked')?.value || 4);
        const snap = snapOf(nodeId) || (currentCtx.node ? {
          title: currentCtx.node.title || '',
          lit: currentCtx.node.text || '',
          src: currentCtx.node.source || [],
          form: (currentCtx.node.form || 'passage').toLowerCase(),
          meta: currentCtx.node.meta || {},
        } : null);

        const res = await origFetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            node_id: nodeId,
            node_title: snap?.title || '',
            node_text: snap?.lit || '',
            node_snapshot: snap,
            filter: activeFilter,
            comment,
            trail: currentCtx.trail || [nodeId],
            trail_titles: currentCtx.trailTitles || [],
            far,
          }),
        });
        const data = await res.json().catch(() => ({}));
        clearInterval(anim);
        statusEl.classList.remove('ai-ascii-wave');

        if (!res.ok) {
          statusEl.textContent = data.error || 'Could not synthesise feedback.';
          submitBtn.disabled = false;
          return;
        }

        input.value = '';
        renderComments(data.comments || []);
        if (data.nodes) rememberNodes(data.nodes);
        if (data.node && nodeCache.has(nodeId)) {
          Object.assign(nodeCache.get(nodeId), { n: data.node.n, r: data.node.r, res: data.node.res || nodeCache.get(nodeId).res, x_open: false });
        }
        if (typeof window.__AI_APPLY_FEEDBACK === 'function' && (data.node || data.nodes)) {
          window.__AI_APPLY_FEEDBACK(nodeId, data.node, data.nodes);
        }
        statusEl.textContent = data.refined_summary ? 'Keep & directions refined.' : 'Feedback saved.';
      } catch {
        clearInterval(anim);
        statusEl.classList.remove('ai-ascii-wave');
        statusEl.textContent = 'Network error. Try again.';
      } finally {
        submitBtn.disabled = false;
      }
    });

    window.addEventListener('ai:node', (ev) => {
      const d = ev.detail || {};
      if (!d.id) return;
      currentCtx = d;
      statusEl.textContent = '';
      loadComments(d.id);
    });

    // Initial hydration if already on a node
    if (window.__AI_CUR) {
      currentCtx.id = window.__AI_CUR;
      loadComments(window.__AI_CUR);
    }
  }

  /* ── Bayer 4x4 Ordered-Dither + DPaint Palette-Cycling Pixel Logo (28x28 Crisp Canvas) ── */
  function initPixelDitherLogo() {
    const keepBtn = document.querySelector('.dock .keep');
    if (!keepBtn || keepBtn.querySelector('.keep-px-canvas')) return;

    const SIZE = 28;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.className = 'keep-px-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    keepBtn.innerHTML = '';
    keepBtn.appendChild(canvas);

    // 4x4 Bayer ordered dithering matrix (normalized 0..1)
    const BAYER = [
      [0 / 16, 8 / 16, 2 / 16, 10 / 16],
      [12 / 16, 4 / 16, 14 / 16, 6 / 16],
      [3 / 16, 11 / 16, 1 / 16, 9 / 16],
      [15 / 16, 7 / 16, 13 / 16, 5 / 16],
    ];

    // Original Afterimage logo palette: warm glowing amber orb + cool cerulean blue ring
    const ORB_PAL = [
      [148, 66, 24, 155],   // outer dithered burnt-amber halo
      [212, 118, 44, 225],  // warm amber edge
      [247, 165, 82, 255],  // signature Afterimage amber (#F7A552)
      [255, 212, 152, 255], // bright gold core
      [255, 246, 230, 255], // incandescent cream center
    ];
    const RING_PAL = [
      [38, 96, 178, 200],   // deep cerulean shadow
      [78, 156, 242, 255],  // signature Afterimage blue (#4E9CF2)
      [148, 204, 255, 255], // orbiting specular glint
      [230, 245, 255, 255], // peak highlight pixel
    ];

    const img = ctx.createImageData(SIZE, SIZE);
    const data = img.data;
    let t = 0;
    let hovered = false;
    keepBtn.addEventListener('pointerenter', () => { hovered = true; });
    keepBtn.addEventListener('pointerleave', () => { hovered = false; });

    function draw() {
      t += hovered ? 0.095 : 0.055;
      data.fill(0);

      // Subtle breathing of the amber orb & orbiting specular glint on the blue ring
      const breathe = 1 + 0.045 * Math.sin(t * 1.15);
      const ox = 10.6 + 0.25 * Math.cos(t * 0.7);
      const oy = 10.4 + 0.25 * Math.sin(t * 0.85);
      const orbRadius = 8.4 * breathe;

      const rx = 17.6;
      const ry = 17.8;
      const ringR = 6.7;
      const ringHalfW = 1.08;
      const glintAngle = t * 1.4;

      for (let y = 0; y < SIZE; y++) {
        const bRow = BAYER[y & 3];
        for (let x = 0; x < SIZE; x++) {
          const bVal = bRow[x & 3];
          const off = (y * SIZE + x) * 4;

          // 1. Warm amber orb field (soft radial falloff -> Bayer ordered dither into 5-stop palette)
          const od = Math.hypot(x - ox, y - oy);
          let r = 0, g = 0, b = 0, a = 0;

          if (od < orbRadius) {
            const norm = 1 - od / orbRadius;
            // Subtle warm ripple inside the orb
            const ripple = 0.035 * Math.sin(od * 1.1 - t * 2.2);
            const v = Math.max(0, Math.min(0.999, Math.pow(Math.max(0, norm + ripple), 0.78)));
            // Ordered Bayer dithering across palette stops (including transparent edge)
            const scaled = v * ORB_PAL.length;
            const baseIdx = Math.floor(scaled);
            const frac = scaled - baseIdx;
            const pick = baseIdx + (frac > bVal ? 1 : 0) - 1;
            if (pick >= 0) {
              const col = ORB_PAL[Math.min(ORB_PAL.length - 1, pick)];
              r = col[0]; g = col[1]; b = col[2]; a = col[3];
            }
          }

          // 2. Interlocking cool cerulean blue ring (crisp pixel ring + DPaint orbiting glint)
          const rdx = x - rx;
          const rdy = y - ry;
          const rd = Math.hypot(rdx, rdy);
          const ringDist = Math.abs(rd - ringR);

          if (ringDist < ringHalfW) {
            const ang = Math.atan2(rdy, rdx);
            const angDiff = Math.abs(Math.atan2(Math.sin(ang - glintAngle), Math.cos(ang - glintAngle)));
            const edgeFade = 1 - ringDist / ringHalfW;
            // DPaint palette cycling along the ring arc
            const glint = Math.max(0, 1 - angDiff / 1.15);
            const ringVal = Math.min(0.999, edgeFade * 0.58 + glint * 0.55);
            const rScaled = ringVal * RING_PAL.length;
            const rIdx = Math.floor(rScaled);
            const rPick = rIdx + ((rScaled - rIdx) > bVal ? 1 : 0) - 1;
            if (rPick >= 0) {
              const rc = RING_PAL[Math.min(RING_PAL.length - 1, rPick)];
              // Ring sits cleanly in front of orb on lower-right, blends softly where it crosses amber
              if (a > 0 && y < 15 && x < 16) {
                r = Math.round(r * 0.35 + rc[0] * 0.65);
                g = Math.round(g * 0.35 + rc[1] * 0.65);
                b = Math.round(b * 0.35 + rc[2] * 0.65);
                a = Math.max(a, rc[3]);
              } else {
                r = rc[0]; g = rc[1]; b = rc[2]; a = rc[3];
              }
            }
          }

          if (a > 0) {
            data[off] = r;
            data[off + 1] = g;
            data[off + 2] = b;
            data[off + 3] = a;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    draw();
    let last = 0;
    function loop(now) {
      requestAnimationFrame(loop);
      if (document.hidden) return;
      if (now - last < 55) return; // crisp ~18fps authentic pixel animation
      last = now;
      draw();
    }
    requestAnimationFrame(loop);
  }

  /* ── Share Buttons (Top-Right Header + Drift Keep + Trails) -> Holo Flip Badge ── */
  function initShareButtons() {
    let lastNodeDetail = null;
    window.addEventListener('ai:node', (ev) => {
      if (ev.detail) lastNodeDetail = ev.detail;
    });

    const openKeepShare = () => {
      if (typeof window.__AI_OPEN_SHARE !== 'function') return;
      const d = lastNodeDetail?.node || {};
      const curId = lastNodeDetail?.id || window.__AI_CUR || '';
      const tNode = (curId && window.__AI?.T?.[curId]) || {};
      const domTitle = document.querySelector('#drift .fovea .title')?.textContent?.trim() || '';
      const domText = document.querySelector('#drift .fovea .text')?.textContent?.trim() || '';
      const domSrc = document.querySelector('#drift .fovea .source')?.textContent?.trim() || '';
      const domForm = document.querySelector('#drift .fovea .form')?.textContent?.trim() || '';
      const srcStr = Array.isArray(d.source) ? d.source.filter(Boolean).join(' · ') : (d.source || tNode.src?.join(' · ') || domSrc);
      window.__AI_OPEN_SHARE({
        kind: 'keep',
        title: d.title || tNode.title || domTitle || 'afterimage',
        text: d.text || tNode.lit || domText || '',
        source: srcStr,
        form: d.form || tNode.form || domForm || 'PASSAGE',
        essence: tNode.ess || d.meta?.essence || d.title || domTitle || '',
      });
    };

    const openTrailShare = (root) => {
      if (typeof window.__AI_OPEN_SHARE !== 'function') return;
      const title = root?.querySelector('.stitle')?.textContent?.trim() || 'afterimage';
      const subtitle = root?.querySelector('.sdesc')?.textContent?.trim() || '';
      const meta = root?.querySelector('.smeta')?.textContent?.trim() || '';
      const countMatch = meta.match(/(\d+)/);
      const items = root ? root.querySelectorAll('.sitem') : [];
      const cuts = root ? root.querySelectorAll('.cut .ctext, .cut .sugg').length : 0;
      const firstQuote = items[0]?.querySelector('.quote, .lit, p')?.textContent?.trim() || subtitle || title;
      window.__AI_OPEN_SHARE({
        kind: 'trail',
        title,
        subtitle: subtitle || meta,
        count: countMatch ? Number(countMatch[1]) : Math.max(1, items.length),
        cuts,
        quote: firstQuote,
        flavour: subtitle || firstQuote,
      });
    };

    const openContextShare = () => {
      if (typeof window.__AI_OPEN_SHARE !== 'function') return;
      const view = document.body.dataset.view;
      if (view === 'trails') {
        const root = document.getElementById('trails')?.shadowRoot;
        if (root && root.querySelector('.stitle')) return openTrailShare(root);
      }
      if (view === 'cosmos') {
        const T = window.__AI?.T || {};
        const ids = Object.keys(T);
        const keeps = ids.filter((id) => T[id]?.mine);
        const latest = keeps.length ? T[keeps[keeps.length - 1]] : (ids.length ? T[ids[0]] : null);
        return window.__AI_OPEN_SHARE({
          kind: 'trail',
          title: 'afterimage',
          subtitle: `${keeps.length} KEEPS · ${ids.length} STARS`,
          count: Math.max(1, keeps.length || ids.length),
          cuts: Math.min(4, Math.floor(keeps.length / 2)),
          quote: latest?.lit || latest?.title || 'A constellation of kept thoughts.',
          flavour: latest?.ess || 'Seen only on the coldest nights, where the whole sky burns green.',
        });
      }
      openKeepShare();
    };

    // 0. Top-right Header "Share" button (sits cleanly beside Log in / @user)
    const controls = document.querySelector('header .controls') || document.querySelector('header');
    if (controls && !document.getElementById('ai-top-share')) {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'ai-top-share';
      topBtn.className = 'auth-btn ai-top-share';
      topBtn.textContent = 'Share';
      topBtn.addEventListener('click', openContextShare);
      const authBar = document.getElementById('ai-auth-bar');
      if (authBar && authBar.parentNode === controls) {
        controls.insertBefore(topBtn, authBar);
      } else {
        controls.appendChild(topBtn);
      }
    }

    // 1. Drift fovea Share button
    const actions = document.querySelector('#drift .fovea .actions');
    if (actions && !document.getElementById('ai-share-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'ai-share-btn';
      btn.className = 'action';
      btn.textContent = 'Share';
      btn.addEventListener('click', openKeepShare);
      actions.appendChild(btn);
    }

    // 2. Trails shadow DOM Share button inside .sbtns
    const attachTrailShare = () => {
      const host = document.getElementById('trails');
      const root = host?.shadowRoot;
      if (!root) return;
      const injectBtn = () => {
        const sbtns = root.querySelector('.sbtns');
        if (!sbtns || sbtns.querySelector('#sShare')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'sShare';
        btn.className = 'act';
        btn.textContent = 'Share';
        btn.addEventListener('click', () => openTrailShare(root));
        sbtns.appendChild(btn);
      };
      injectBtn();
      if (!root.__aiShareObs) {
        root.__aiShareObs = new MutationObserver(injectBtn);
        root.__aiShareObs.observe(root, { childList: true, subtree: true });
      }
    };
    attachTrailShare();
    const bodyObs = new MutationObserver(attachTrailShare);
    bodyObs.observe(document.body, { childList: true, attributes: true, attributeFilter: ['data-view'] });
  }

  /* ── Subtle Dynamic Foil Drift Background (Originkit FoilDrift WebGL + Keep & 4-Direction Color Mixing) ── */
  function initDynamicAmbientBg() {
    if (document.getElementById('ai-ambient-bg')) return;
    const wrap = document.createElement('div');
    wrap.id = 'ai-ambient-bg';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);
    document.body.prepend(wrap);

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
    });
    if (!gl) return;

    const VERT_SRC = `
      precision highp float;
      attribute vec2 a_seed;
      attribute vec4 a_rnd;
      uniform vec2  uRes;
      uniform float uTime, uPx, uTumble, uSharp, uDrift, uSpread, uTilt;
      uniform vec2  uLight;
      varying float v_spec;
      void main(){
        float ar = uRes.x / max(uRes.y, 1.0);
        float par = mix(0.55, 1.35, a_rnd.z);
        vec2 q = a_seed;
        q.x = fract(q.x + uTime * uDrift * 0.010 * par);
        q.y = fract(q.y + uTime * uDrift * 0.004 * par + 0.10 * sin(uTime * 0.20 + a_rnd.x * 6.283));
        vec2 p = (q - 0.5) * 2.05 * vec2(ar, 1.0);
        float spin = uTime * uTumble * (0.50 + a_rnd.y) + a_rnd.x * 6.283;
        float amp = uTilt * a_rnd.w * a_rnd.w;
        vec3 N = normalize(vec3(amp * cos(spin), amp * sin(spin), 1.0));
        vec3 lv = vec3(uLight, uSpread) - vec3(p, 0.0);
        vec3 L = normalize(lv);
        vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
        float atten = 1.0 / (1.0 + dot(lv, lv) * 0.42);
        float spec = pow(max(dot(N, H), 0.0), uSharp) * atten;
        v_spec = spec;
        float sz = uPx * (0.55 + 0.85 * fract(a_rnd.x * 7.13)) * par * (1.0 + 1.45 * spec);
        gl_PointSize = clamp(sz, 0.0, 80.0);
        gl_Position = vec4(p / vec2(ar, 1.0), 0.0, 1.0);
      }
    `;

    const FRAG_SRC = `
      precision mediump float;
      uniform vec3 uBase, uAccent, uHigh;
      varying float v_spec;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float m = 1.0 - smoothstep(0.55, 1.0, length(q) * 2.0);
        float s = v_spec;
        vec3 col = uBase * 0.38 + mix(uAccent, uHigh, clamp(s * 0.85, 0.0, 1.0)) * s * 2.25;
        float a = m * clamp(0.035 + s * 2.0, 0.0, 0.88);
        gl_FragColor = vec4(min(col * a, vec3(1.0)), a);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const aSeed = gl.getAttribLocation(prog, 'a_seed');
    const aRnd = gl.getAttribLocation(prog, 'a_rnd');
    gl.enableVertexAttribArray(aSeed);
    gl.enableVertexAttribArray(aRnd);

    const locs = {};
    const u = (name) => (name in locs ? locs[name] : (locs[name] = gl.getUniformLocation(prog, name)));

    function rng(seed) {
      let a = seed >>> 0;
      return () => {
        a += 0x6d2b79f5;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Jittered grid flakes (subtle density tuned for crisp text readability)
    const DENSITY = 5800;
    const R = rng(31337);
    const cols = Math.max(1, Math.round(Math.sqrt(DENSITY * 1.5)));
    const rows = Math.max(1, Math.ceil(DENSITY / cols));
    const count = cols * rows;
    const seedArr = new Float32Array(count * 2);
    const rndArr = new Float32Array(count * 4);
    let idx = 0;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        seedArr[idx * 2] = (gx + R()) / cols;
        seedArr[idx * 2 + 1] = (gy + R()) / rows;
        rndArr[idx * 4] = R();
        rndArr[idx * 4 + 1] = R();
        rndArr[idx * 4 + 2] = R();
        rndArr[idx * 4 + 3] = R();
        idx++;
      }
    }

    const bSeed = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
    gl.bufferData(gl.ARRAY_BUFFER, seedArr, gl.STATIC_DRAW);

    const bRnd = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bRnd);
    gl.bufferData(gl.ARRAY_BUFFER, rndArr, gl.STATIC_DRAW);

    // Brand colors in 0..1 RGB: 4 directions + keeps
    const DIR_C = {
      deeper: [247 / 255, 165 / 255, 82 / 255],   // warm amber
      kin: [111 / 255, 208 / 255, 232 / 255],     // cerulean blue
      stranger: [165 / 255, 166 / 255, 198 / 255],// cool slate-violet
      closer: [255 / 255, 91 / 255, 77 / 255],    // warm coral
      keep: [255 / 255, 220 / 255, 94 / 255],     // keep gold
    };
    const FORM_C = {
      passage: DIR_C.deeper,
      dialogue: DIR_C.kin,
      moment: DIR_C.closer,
      scene: DIR_C.stranger,
      concept: DIR_C.keep,
    };
    const mix3 = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];

    const colState = {
      base: [0.15, 0.16, 0.21],
      accent: [...DIR_C.deeper],
      high: [1.0, 0.95, 0.85],
      keepMix: [...DIR_C.deeper],
      hoveredDir: null,
    };

    function updateKeepMix(nodeDetail) {
      const T = window.__AI?.T || {};
      const keeps = Object.values(T).filter((n) => n?.mine);
      let avg = [...DIR_C.keep];
      if (keeps.length > 0) {
        const recent = keeps.slice(-8);
        let r = 0, g = 0, b = 0;
        for (const k of recent) {
          const fc = FORM_C[String(k.form || '').toLowerCase()] || DIR_C.deeper;
          r += fc[0]; g += fc[1]; b += fc[2];
        }
        avg = [r / recent.length, g / recent.length, b / recent.length];
      }
      const curForm = String(nodeDetail?.node?.form || T[window.__AI_CUR]?.form || '').toLowerCase();
      const curCol = FORM_C[curForm] || DIR_C.deeper;
      colState.keepMix = mix3(avg, curCol, 0.55);
    }
    window.addEventListener('ai:node', (ev) => updateKeepMix(ev.detail));
    updateKeepMix(null);

    document.querySelectorAll('#drift .neighbour[data-dir]').forEach((nb) => {
      const dir = nb.dataset.dir;
      nb.addEventListener('pointerenter', () => { colState.hoveredDir = dir; });
      nb.addEventListener('pointerleave', () => { if (colState.hoveredDir === dir) colState.hoveredDir = null; });
    });

    // Window-level pointer tracking (canvas stays pointer-events: none)
    const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, on: 0, onTarget: 0 };
    window.addEventListener('pointermove', (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptr.tx = Math.max(0, Math.min(1, e.clientX / w));
      ptr.ty = Math.max(0, Math.min(1, e.clientY / h));
      ptr.onTarget = 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { ptr.onTarget = 0; }, { passive: true });
    window.addEventListener('blur', () => { ptr.onTarget = 0; }, { passive: true });

    // Originkit preset tuned slightly calmer for reading comfort:
    // tilt: 300, drift: 300, spread: 200, tumble: 300, sharpness: 24
    const PRESET = {
      dotSize: 0.42,
      speed: 0.55,
      hover: 0.85,
      tumble: 1.65,
      tilt: (300 / 100) * 0.85,
      sharpness: 55.0 * (24 / 100),
      drift: 1.45,
      spread: 200 / 100,
    };

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = performance.now();
    let clock = 0;

    function render(now) {
      requestAnimationFrame(render);
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!reduced?.matches) clock = (clock + dt * PRESET.speed) % 3600;

      const k = 1 - Math.exp(-6 * dt);
      ptr.on += (ptr.onTarget - ptr.on) * k;
      ptr.x += ((ptr.onTarget > 0 ? ptr.tx : 0.5) - ptr.x) * k;
      ptr.y += ((ptr.onTarget > 0 ? ptr.ty : 0.5) - ptr.y) * k;

      // Dynamic color mixing: Keeps + 4 directions smoothly blending as you go & hover
      const dirCycle = (Math.sin(clock * 0.22) * 0.5 + 0.5);
      const dirCycle2 = (Math.cos(clock * 0.17 + 1.2) * 0.5 + 0.5);
      const fourMix = mix3(
        mix3(DIR_C.deeper, DIR_C.kin, dirCycle),
        mix3(DIR_C.stranger, DIR_C.closer, dirCycle2),
        0.48
      );
      let targetAccent = mix3(colState.keepMix, fourMix, 0.45);
      if (colState.hoveredDir && DIR_C[colState.hoveredDir]) {
        targetAccent = mix3(targetAccent, DIR_C[colState.hoveredDir], 0.68);
      }
      const targetBase = mix3([0.13, 0.14, 0.19], targetAccent, 0.28);
      const targetHigh = mix3([1.0, 0.97, 0.92], targetAccent, 0.32);

      const cEase = 1 - Math.exp(-dt * 1.6);
      colState.base = mix3(colState.base, targetBase, cEase);
      colState.accent = mix3(colState.accent, targetAccent, cEase);
      colState.high = mix3(colState.high, targetHigh, cEase);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.max(1, Math.round((window.innerWidth || 1200) * dpr));
      const bh = Math.max(1, Math.round((window.innerHeight || 800) * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, bw, bh);
      const ar = bw / Math.max(bh, 1);
      const shortEdge = Math.min(bw, bh);

      const hv = Math.min(1, ptr.on) * PRESET.hover;
      const dx = 0.62 * ar * Math.cos(clock * 0.30);
      const dy = 0.40 * Math.sin(clock * 0.23);
      const mx = (ptr.x - 0.5) * 2.05 * ar;
      const my = (1 - ptr.y - 0.5) * 2.05;
      const lx = dx + (mx - dx) * Math.min(1, hv);
      const ly = dy + (my - dy) * Math.min(1, hv);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
      gl.vertexAttribPointer(aSeed, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bRnd);
      gl.vertexAttribPointer(aRnd, 4, gl.FLOAT, false, 0, 0);

      gl.uniform2f(u('uRes'), bw, bh);
      gl.uniform1f(u('uTime'), clock);
      gl.uniform1f(u('uPx'), Math.max(1.0, (shortEdge / 1080) * 5.0 * PRESET.dotSize));
      gl.uniform1f(u('uTumble'), PRESET.tumble);
      gl.uniform1f(u('uTilt'), PRESET.tilt);
      gl.uniform1f(u('uSharp'), PRESET.sharpness);
      gl.uniform1f(u('uDrift'), PRESET.drift);
      gl.uniform1f(u('uSpread'), PRESET.spread);
      gl.uniform2f(u('uLight'), lx, ly);
      gl.uniform3f(u('uBase'), colState.base[0], colState.base[1], colState.base[2]);
      gl.uniform3f(u('uAccent'), colState.accent[0], colState.accent[1], colState.accent[2]);
      gl.uniform3f(u('uHigh'), colState.high[0], colState.high[1], colState.high[2]);

      gl.drawArrays(gl.POINTS, 0, count);
    }
    requestAnimationFrame(render);
  }

  function boot() {
    initReactiveAscii();
    initCosmosZoom();
    initAuthUI();
    hideAddATrace();
    initAsciiSynthesisLoader();
    initCommentRefineSystem();
    initPixelDitherLogo();
    initShareButtons();
    initDynamicAmbientBg();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
