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
          padding: 20px 24px 28px 8px !important;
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
          background: rgba(12, 12, 22, 0.88) !important;
          border: 1px solid rgba(255, 255, 255, 0.16) !important;
          border-radius: 50% !important;
          width: 26px !important;
          height: 26px !important;
          min-width: 26px !important;
          min-height: 26px !important;
          padding: 0 0 1px 0 !important;
          margin: 0 !important;
          align-self: center !important;
          flex: none !important;
          font-family: system-ui, -apple-system, sans-serif !important;
          font-size: 16px !important;
          line-height: 1 !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
        }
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

  /* ── Left-to-Right Vertical-Bar + Text-Scramble Animation While Synthesis Loads ── */
  function initAsciiSynthesisLoader() {
    const TARGET = 'synthesising';
    const BARS = [' ', '·', '╵', '│', '┃', '│', '╵'];
    const SCRAMBLE = 'aceilnorstuv│┆╵';
    let phase = 0;

    function buildWave(tick) {
      const len = TARGET.length;
      const head = tick % (len + 6);
      let out = '';
      for (let i = 0; i < len; i++) {
        const d = head - i;
        if (d === 0) {
          out += '┃';
        } else if (d === 1 || d === -1) {
          out += '│';
        } else if (d > 1 && d <= 4) {
          out += TARGET[i];
        } else if (d > 4) {
          out += BARS[1];
        } else {
          out += SCRAMBLE[(tick * 3 + i * 7) % SCRAMBLE.length];
        }
      }
      return out;
    }

    function step() {
      const wave = buildWave(phase++);
      const loadingTitles = document.querySelectorAll('.neighbour.loading .title');
      for (const el of loadingTitles) {
        let w = el.querySelector('.ai-ascii-wave');
        if (!w) {
          el.textContent = '';
          w = document.createElement('span');
          w.className = 'ai-ascii-wave';
          el.appendChild(w);
        }
        w.textContent = wave;
      }

      // Also animate active synthesis step in Keep / First-run panels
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
          sp.dataset.aiLast = wave;
          sp.classList.add('ai-ascii-wave');
          sp.textContent = wave;
        }
      }
    }

    setInterval(() => {
      if (document.hidden) return;
      if (document.querySelector('.neighbour.loading, #found li span, #seed-steps li span')) {
        step();
      }
    }, 80);
  }

  /* ── Scrollable Under-Keep Comment & Relevance Synthesis System ── */
  function initCommentRefineSystem() {
    const fovea = document.querySelector('#drift .fovea');
    if (!fovea || document.getElementById('ai-comment-box')) return;

    const FILTERS = [
      { id: 'not_relevant', label: 'Not relevant' },
      { id: 'too_surface', label: 'Too surface' },
      { id: 'wrong_angle', label: 'Wrong angle' },
      { id: 'go_deeper', label: 'Go deeper' },
      { id: 'note', label: 'Note' },
    ];

    const wrap = document.createElement('section');
    wrap.id = 'ai-comment-box';
    wrap.className = 'ai-fb-wrap';
    wrap.setAttribute('aria-label', 'Comment and refine');
    wrap.innerHTML = `
      <div class="ai-fb-head">
        <button type="button" class="ai-fb-toggle" id="ai-fb-toggle">↓ Comment &amp; refine</button>
        <span class="ai-fb-count" id="ai-fb-count"></span>
      </div>
      <div class="ai-fb-body" id="ai-fb-body" hidden>
        <div class="ai-fb-filters" role="group" aria-label="Feedback filter">
          ${FILTERS.map((f, idx) => `<button type="button" class="ai-fb-chip" data-filter="${f.id}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${f.label}</button>`).join('')}
        </div>
        <form class="ai-fb-form" id="ai-fb-form">
          <textarea class="ai-fb-input" id="ai-fb-input" rows="2" maxlength="600" placeholder="Why wasn’t this relevant, or how should it shift?"></textarea>
          <div class="ai-fb-row">
            <button type="submit" class="ai-fb-submit" id="ai-fb-submit">Synthesise feedback</button>
            <span class="ai-fb-status" id="ai-fb-status" role="status"></span>
          </div>
        </form>
        <ul class="ai-fb-list" id="ai-fb-list"></ul>
      </div>
    `;
    fovea.appendChild(wrap);

    // Prevent wheel inside the scrollable fovea/comment box from triggering accidental Drift swipes
    fovea.addEventListener('wheel', (ev) => {
      const canScroll = fovea.scrollHeight > fovea.clientHeight + 2;
      if (canScroll || ev.target.closest('#ai-comment-box')) {
        ev.stopPropagation();
      }
    }, { passive: true });

    let activeFilter = 'not_relevant';
    let currentCtx = { id: window.__AI_CUR || '', node: null, trail: [], trailTitles: [] };
    let isOpen = false;

    const toggleBtn = wrap.querySelector('#ai-fb-toggle');
    const countEl = wrap.querySelector('#ai-fb-count');
    const bodyEl = wrap.querySelector('#ai-fb-body');
    const chips = wrap.querySelectorAll('.ai-fb-chip');
    const form = wrap.querySelector('#ai-fb-form');
    const input = wrap.querySelector('#ai-fb-input');
    const submitBtn = wrap.querySelector('#ai-fb-submit');
    const statusEl = wrap.querySelector('#ai-fb-status');
    const listEl = wrap.querySelector('#ai-fb-list');

    const setOpen = (open) => {
      isOpen = open;
      bodyEl.hidden = !open;
      toggleBtn.textContent = open ? '↑ Hide comments' : '↓ Comment & refine';
      if (open) {
        setTimeout(() => wrap.scrollIntoView({ behavior: 'smooth', block: 'end' }), 30);
      }
    };

    toggleBtn.addEventListener('click', () => setOpen(!isOpen));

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
      countEl.textContent = comments.length ? `${comments.length} ${comments.length === 1 ? 'note' : 'notes'}` : '';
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

  /* ── Animated Colored ASCII Logo (Original UI Warm Amber Orb + Cool Blue Ring) ── */
  function initAsciiLogo() {
    const keepBtn = document.querySelector('.dock .keep');
    if (!keepBtn || keepBtn.querySelector('.keep-ascii-logo')) return;

    const pre = document.createElement('pre');
    pre.className = 'keep-ascii-logo';
    pre.setAttribute('aria-hidden', 'true');
    keepBtn.innerHTML = '';
    keepBtn.appendChild(pre);

    const W = 13, H = 11;
    // Orb center (4.2, 3.8), radius ~3.3; Ring center (8.2, 6.8), radius ~3.2
    const ORB_RAMP = '·:+*#@';
    const RING_GLYPHS = ['·', ':', 'o', '°', '+'];
    let t = 0;

    function renderFrame() {
      t += 0.18;
      const pulse = 0.88 + 0.12 * Math.sin(t);
      const orbitAng = t * 1.15;
      let html = '';

      for (let y = 0; y < H; y++) {
        let row = '';
        for (let x = 0; x < W; x++) {
          // Distance to amber orb (upper-left)
          const odx = (x - 4.2) / 1.15;
          const ody = (y - 3.8);
          const od = Math.hypot(odx, ody);

          // Distance to cool blue ring (lower-right)
          const rdx = (x - 8.2) / 1.12;
          const rdy = (y - 6.8);
          const rd = Math.hypot(rdx, rdy);
          const ringDist = Math.abs(rd - 3.05);

          const isRing = ringDist < 0.72;
          const isOrb = od < 3.45 * pulse;

          if (isRing && (!isOrb || y >= 5)) {
            const ang = Math.atan2(rdy, rdx);
            const diff = Math.abs(Math.atan2(Math.sin(ang - orbitAng), Math.cos(ang - orbitAng)));
            const bright = diff < 0.85;
            const g = bright ? RING_GLYPHS[2 + (Math.floor(t * 2 + x + y) % 3)] : RING_GLYPHS[Math.floor(t + x + y) % 2];
            row += `<span class="${bright ? 'bh' : 'br'}">${g}</span>`;
          } else if (isOrb) {
            const intensity = Math.max(0, 1 - od / (3.45 * pulse));
            const shimmer = 0.08 * Math.sin(t * 2.1 + x * 0.9 + y * 1.1);
            const idx = Math.max(0, Math.min(ORB_RAMP.length - 1, Math.floor((intensity + shimmer) * ORB_RAMP.length)));
            const isCore = intensity > 0.62;
            row += `<span class="${isCore ? 'ac' : 'ao'}">${ORB_RAMP[idx]}</span>`;
          } else {
            row += ' ';
          }
        }
        html += row + (y < H - 1 ? '\n' : '');
      }
      pre.innerHTML = html;
    }

    renderFrame();
    setInterval(() => {
      if (!document.hidden) renderFrame();
    }, 110);
  }

  function boot() {
    initReactiveAscii();
    initCosmosZoom();
    initAuthUI();
    hideAddATrace();
    initAsciiSynthesisLoader();
    initCommentRefineSystem();
    initAsciiLogo();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
