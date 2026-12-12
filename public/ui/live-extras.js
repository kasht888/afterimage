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

  /* ── Seamless Darkroom 1:1 Image-to-ASCII + Fastest-Model Complex ASCII Stage with 1-Ahead Prefetch ── */
  function initKeepAsciiStage() {
    const fovea = document.querySelector('#drift .fovea');
    const traceEl = document.getElementById('trace');
    if (!fovea || !traceEl || document.getElementById('ai-ascii-stage')) return;

    const host = document.createElement('figure');
    host.id = 'ai-ascii-stage';
    host.className = 'ai-ascii-active';
    host.innerHTML = `
      <pre class="ai-keep-ascii-pre loading" id="ai-keep-ascii-pre" aria-hidden="true"></pre>
      <figcaption class="ai-keep-ascii-caption" id="ai-keep-ascii-sub"></figcaption>
    `;
    fovea.insertBefore(host, traceEl);

    const pre = host.querySelector('#ai-keep-ascii-pre');
    const subEl = host.querySelector('#ai-keep-ascii-sub');

    let frames = [];
    let frameIdx = 0;
    let loopTimer = null;
    let loaderTimer = null;
    let reqSeq = 0;
    let activeNodeId = '';
    const clientAsciiCache = new Map();

    function stopTimers() {
      clearInterval(loopTimer);
      clearInterval(loaderTimer);
      loopTimer = null;
      loaderTimer = null;
    }

    function startLoader() {
      stopTimers();
      pre.classList.add('loading', 'llm-mode');
      let tick = 0;
      const paint = () => {
        const W = 40, H = 6;
        const head = tick++ % (W + 8);
        let out = '';
        for (let r = 0; r < H; r++) {
          let row = '';
          const rh = (head - r * 2 + W + 8) % (W + 8);
          for (let c = 0; c < W; c++) {
            const d = rh - c;
            row += d === 0 ? '┃' : (d === 1 || d === -1) ? '│' : (d > 1 && d <= 4) ? '·' : ' ';
          }
          out += row + (r < H - 1 ? '\n' : '');
        }
        pre.textContent = out;
      };
      paint();
      loaderTimer = setInterval(() => { if (!document.hidden) paint(); }, 80);
    }

    // Procedural 6-frame darkroom light-wave animation from a single complex LLM ASCII frame
    function animateSingleAsciiFrame(baseFrame) {
      const SHADE = ' .·:,-~=+*x#%@&';
      const lines = String(baseFrame || '').split('\n');
      return [0, 1, 2, 3, 4, 5].map((k) => {
        const phase = (k / 6) * Math.PI * 2;
        return lines.map((line, y) => {
          let out = '';
          for (let x = 0; x < line.length; x++) {
            const ch = line[x];
            const idx = SHADE.indexOf(ch);
            if (idx > 0) {
              const wave = Math.sin(phase + x * 0.18 + y * 0.32);
              const shift = wave > 0.72 ? 1 : wave < -0.78 ? -1 : 0;
              out += SHADE[Math.max(1, Math.min(SHADE.length - 1, idx + shift))];
            } else {
              out += ch;
            }
          }
          return out;
        }).join('\n');
      });
    }

    function playFrames(nextFrames, fps = 5, isLlm = false) {
      stopTimers();
      frames = (nextFrames.length === 1 && isLlm) ? animateSingleAsciiFrame(nextFrames[0]) : nextFrames;
      frameIdx = 0;
      pre.classList.remove('loading');
      pre.classList.toggle('llm-mode', isLlm);
      pre.textContent = frames[0] || '';
      if (frames.length > 1) {
        const interval = Math.max(130, Math.round(1000 / Math.max(2, Math.min(8, fps))));
        loopTimer = setInterval(() => {
          if (document.hidden || document.body.dataset.view !== 'drift') return;
          frameIdx = (frameIdx + 1) % frames.length;
          pre.textContent = frames[frameIdx];
        }, interval);
      }
    }

    // Proper Photographic Image -> Complex ASCII Converter:
    // Gamma-calibrated luminance + percentile auto-contrast + Sobel edge contours + Floyd-Steinberg error-diffusion dithering
    function imageToAsciiFrames(imgUrl) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const maxCols = 86;
          const maxRows = 28;
          const charAspect = 0.52;
          const ratio = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
          let cols = maxCols;
          let rows = Math.round((cols / ratio) * charAspect);
          if (rows > maxRows) {
            rows = maxRows;
            cols = Math.min(maxCols, Math.max(34, Math.round((rows * ratio) / charAspect)));
          }
          const cv = document.createElement('canvas');
          cv.width = cols;
          cv.height = rows;
          const ctx = cv.getContext('2d', { willReadFrequently: true });
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, cols, rows);
          const { data } = ctx.getImageData(0, 0, cols, rows);

          // 1. Gamma-corrected perceptual luminance
          const total = cols * rows;
          const lum = new Float32Array(total);
          const hist = new Uint32Array(256);
          for (let i = 0; i < total; i++) {
            const p = i * 4;
            const a = data[p + 3] / 255;
            const y = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) * a;
            lum[i] = y;
            hist[Math.min(255, Math.max(0, Math.round(y)))]++;
          }

          // 2. Robust 3%–97% percentile contrast stretch + mild S-curve gamma for crisp darkroom depth
          let acc = 0, lo = 0, hi = 255;
          for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= total * 0.03) { lo = i; break; } }
          acc = 0;
          for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= total * 0.03) { hi = i; break; } }
          const span = Math.max(20, hi - lo);
          const baseNorm = new Float32Array(total);
          for (let i = 0; i < total; i++) {
            const u = Math.max(0, Math.min(1, (lum[i] - lo) / span));
            baseNorm[i] = Math.pow(u, 0.92);
          }

          // 3. Monotonically calibrated density ramp + Floyd-Steinberg error-diffusion dithering + Sobel contours
          const RAMP = ' .·:;-~=+*x#%@';
          const rMax = RAMP.length - 1;

          const buildFrame = (phase) => {
            const buf = new Float32Array(baseNorm);
            const lines = new Array(rows);
            for (let y = 0; y < rows; y++) {
              let rowStr = '';
              for (let x = 0; x < cols; x++) {
                const idx = y * cols + x;
                // Gentle breathing shimmer before dithering
                const v = Math.max(0, Math.min(1, buf[idx] + 0.018 * Math.sin(phase + x * 0.13 + y * 0.21)));

                // Detect sharp structural contour via Sobel gradient
                let ch = '';
                if (x > 0 && x < cols - 1 && y > 0 && y < rows - 1) {
                  const gx = baseNorm[idx + 1] - baseNorm[idx - 1];
                  const gy = baseNorm[idx + cols] - baseNorm[idx - cols];
                  const mag = Math.hypot(gx, gy);
                  if (mag > 0.48 && v > 0.2 && v < 0.82) {
                    const ang = Math.atan2(gy, gx);
                    const absA = Math.abs(ang);
                    if (absA < 0.35 || absA > 2.79) ch = '|';
                    else if (absA > 1.22 && absA < 1.92) ch = '_';
                    else ch = (ang > 0 && ang < Math.PI * 0.5) || (ang < -Math.PI * 0.5) ? '\\' : '/';
                  }
                }

                // Quantize to calibrated ramp + diffuse quantization error (Floyd-Steinberg)
                const qIdx = Math.max(0, Math.min(rMax, Math.round(v * rMax)));
                const qVal = qIdx / rMax;
                const err = (v - qVal) * 0.72;
                if (x + 1 < cols) buf[idx + 1] += err * (7 / 16);
                if (y + 1 < rows) {
                  if (x > 0) buf[idx + cols - 1] += err * (3 / 16);
                  buf[idx + cols] += err * (5 / 16);
                  if (x + 1 < cols) buf[idx + cols + 1] += err * (1 / 16);
                }

                rowStr += ch || RAMP[qIdx];
              }
              lines[y] = rowStr;
            }
            return lines.join('\n');
          };

          resolve([0, 1, 2, 3, 4, 5].map((k) => buildFrame((k / 6) * Math.PI * 2)));
        };
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = imgUrl;
      });
    }

    async function loadForNode(detail) {
      if (!detail?.id) return;
      if (detail.id === activeNodeId && (loaderTimer || loopTimer)) return;
      activeNodeId = detail.id;
      const mySeq = ++reqSeq;
      host.hidden = false;

      // Instant hit from client cache (populated by 1-step-ahead prefetch!)
      if (clientAsciiCache.has(detail.id)) {
        const hit = clientAsciiCache.get(detail.id);
        subEl.textContent = hit.caption || '';
        playFrames(hit.frames, hit.fps, hit.isLlm);
        return;
      }

      subEl.textContent = '';
      startLoader();

      const nd = detail.node || {};
      const snap = snapOf(detail.id) || {};
      const payload = {
        node_id: detail.id,
        title: nd.title || snap.title || '',
        text: nd.text || snap.lit || '',
        essence: nd.residue || snap.meta?.why || '',
        source: (Array.isArray(nd.source) ? nd.source[0] : '') || (Array.isArray(snap.src) ? snap.src[0] : ''),
        image_query: nd.meta?.image_query || snap.meta?.image_query || '',
        form: (nd.form || snap.form || 'passage').toLowerCase(),
      };

      try {
        const res = await origFetch('/api/ascii-art', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (mySeq !== reqSeq) return;

        if (res.ok && data.mode === 'image' && data.image_url) {
          try {
            const imgFrames = await imageToAsciiFrames(data.image_url);
            if (mySeq !== reqSeq) return;
            const caption = data.attribution || data.subject || '';
            clientAsciiCache.set(detail.id, { frames: imgFrames, fps: 5, isLlm: false, caption });
            subEl.textContent = caption;
            playFrames(imgFrames, 5, false);
            return;
          } catch {}
        }

        // Pure web-image mode: if no relevant photograph is found, hide stage cleanly
        stopTimers();
        pre.textContent = '';
        host.hidden = true;
      } catch {
        if (mySeq !== reqSeq) return;
        stopTimers();
        pre.textContent = '';
        host.hidden = true;
      }
    }

    // 1-step-ahead prefetch for all 4 neighbouring directions (resolves backend + converts 1:1 image ASCII into clientAsciiCache!)
    const asciiPrefetched = new Set();
    function prefetchNeighbourAscii(parentId) {
      const parent = nodeCache.get(parentId);
      if (!parent?.n) return;
      for (const dir of ['deeper', 'closer', 'kin', 'stranger']) {
        const nid = parent.n[dir];
        if (!nid || asciiPrefetched.has(nid) || clientAsciiCache.has(nid)) continue;
        const nb = nodeCache.get(nid);
        if (!nb) continue;
        asciiPrefetched.add(nid);
        origFetch('/api/ascii-art', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            node_id: nid,
            title: nb.title || '',
            text: nb.lit || nb.body || nb.say || '',
            essence: nb.res || nb.meta?.why || '',
            source: (Array.isArray(nb.src) ? nb.src[0] : (nb.film || nb.slug || '')),
            image_query: nb.meta?.image_query || '',
            form: (nb.form || 'passage').toLowerCase(),
          }),
        }).then((r) => (r.ok ? r.json() : null)).then(async (d) => {
          if (!d) return;
          if (d.mode === 'image' && d.image_url) {
            try {
              const imgFrames = await imageToAsciiFrames(d.image_url);
              clientAsciiCache.set(nid, { frames: imgFrames, fps: 5, isLlm: false, caption: d.attribution || d.subject || '' });
            } catch {}
          } else if (Array.isArray(d.frames) && d.frames.length) {
            clientAsciiCache.set(nid, { frames: d.frames, fps: d.fps || 5, isLlm: true, caption: d.subject || '' });
          }
        }).catch(() => {});
      }
    }

    window.addEventListener('ai:node', (ev) => {
      if (ev.detail?.id) {
        loadForNode(ev.detail);
        setTimeout(() => prefetchNeighbourAscii(ev.detail.id), 180);
      }
    });

    if (window.__AI_CUR && window.__AI?.T?.[window.__AI_CUR]) {
      const raw = window.__AI.T[window.__AI_CUR];
      loadForNode({ id: window.__AI_CUR, node: { title: raw.title, text: raw.lit || raw.body || raw.say, residue: raw.res, form: raw.form, source: raw.src } });
      setTimeout(() => prefetchNeighbourAscii(window.__AI_CUR), 250);
    }
  }

  function boot() {
    initReactiveAscii();
    initCosmosZoom();
    initAuthUI();
    hideAddATrace();
    initAsciiSynthesisLoader();
    initCommentRefineSystem();
    initPixelDitherLogo();
    initKeepAsciiStage();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
