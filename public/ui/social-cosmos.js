// Social Cosmos — other people's public trails, shown inside your own starfield.
//
// One ice-cyan star per public trail, placed beside the personal thought it sits closest to.
// Pointing at a star unfolds it into its trail (a short constellation of its traces), rings the
// personal thought it is near, keeps the same author's other trails lit, and opens a card.
// Pointing at one of your own thoughts lights only the trails that sit near that thought.
//
// Arrangements (the sky can be laid out three ways; "near" is the default):
//   near    each trail beside the personal thought it resembles
//   people  each author's trails gathered around their LED avatar, ringed around your sky
//   far     distance from the centre of your sky = how far the trail is from your thinking
// Switch with ?social=near|people|far, or window.__AI_SOCIAL.setArrangement(name).
(() => {
  'use strict';

  const ARRANGEMENTS = ['near', 'people', 'far'];
  const FAR_WORDS = ['Very near', 'Near', 'Middle', 'Far', 'Very far'];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_SATELLITES = 5;

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const isCosmos = () => document.body.dataset.view === 'cosmos';
  const isPhone = () => window.matchMedia('(max-width: 640px)').matches;
  const haptic = (kind) => { try { window.__AI_HAPTIC?.(kind); } catch {} };

  function relTime(iso) {
    if (!iso) return '';
    const mins = Math.floor(Math.max(0, Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 2) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // 1 (closest to your recent/daily activity) … 5 (most different), synced with radial proximity
  function farOf(tr) {
    const p = typeof tr?.proximity === 'number' ? tr.proximity : null;
    if (p != null) {
      if (p <= 0.30) return 1;
      if (p <= 0.48) return 2;
      if (p <= 0.66) return 3;
      if (p <= 0.82) return 4;
      return 5;
    }
    const m = Number(tr?.match) || 0;
    if (m >= 0.5) return 1;
    if (m >= 0.34) return 2;
    if (m >= 0.22) return 3;
    if (m >= 0.15) return 4;
    return 5;
  }

  function parseXY(el) {
    const tr = el.style.transform;
    if (!tr) return null;
    const i = tr.indexOf('(');
    const comma = tr.indexOf(',', i + 1);
    if (i === -1 || comma === -1) return null;
    const x = parseFloat(tr.slice(i + 1, comma));
    const y = parseFloat(tr.slice(comma + 1));
    return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
  }

  function boot() {
    if (document.getElementById('ai-social-sky')) return;

    /* ── Elements ─────────────────────────────────────────────── */
    document.getElementById('ai-cosmos-layer-toggle')?.remove();
    const toggle = document.createElement('div');
    toggle.id = 'ai-cosmos-layer-toggle';
    toggle.setAttribute('role', 'tablist');
    toggle.setAttribute('aria-label', 'Cosmos layer');
    toggle.innerHTML = `
      <span class="ai-clt-thumb" aria-hidden="true"></span>
      <button type="button" role="tab" data-layer="personal" aria-selected="true">Personal</button>
      <button type="button" role="tab" data-layer="social" aria-selected="false">Social<span class="ai-clt-n" aria-hidden="true"></span></button>
    `;
    document.body.appendChild(toggle);
    const thumb = toggle.querySelector('.ai-clt-thumb');
    const countEl = toggle.querySelector('.ai-clt-n');

    const sky = document.createElement('div');
    sky.id = 'ai-social-sky';
    sky.dataset.active = 'false';
    const lines = document.createElementNS(SVG_NS, 'svg');
    lines.setAttribute('id', 'ai-soc-lines');
    lines.setAttribute('aria-hidden', 'true');
    const rings = [0, 1, 2].map(() => {
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('class', 'ai-soc-ring');
      lines.appendChild(c);
      return c;
    });
    const ringLabels = ['near', 'middle', 'far'].map((word) => {
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('class', 'ai-soc-ring-lbl');
      t.textContent = word;
      lines.appendChild(t);
      return t;
    });
    const path = document.createElementNS(SVG_NS, 'polyline');
    path.setAttribute('class', 'ai-soc-path');
    lines.appendChild(path);
    const satellites = Array.from({ length: MAX_SATELLITES }, (_, i) => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'ai-soc-sat');
      g.style.setProperty('--i', String(i));
      g.innerHTML = '<circle class="ai-soc-sat-glow" r="7"></circle><circle class="ai-soc-sat-core" r="2.1"></circle>';
      lines.appendChild(g);
      return g;
    });
    sky.appendChild(lines);
    const convergeLayer = document.createElement('div');
    convergeLayer.id = 'ai-soc-converge';
    convergeLayer.setAttribute('aria-hidden', 'true');
    sky.appendChild(convergeLayer);

    const meDot = document.createElement('div');
    meDot.id = 'ai-social-me';
    meDot.setAttribute('aria-label', 'Your recent thinking');
    meDot.innerHTML = `
      <span class="ai-sme-ripple" aria-hidden="true"></span>
      <span class="ai-sme-halo" aria-hidden="true"></span>
      <span class="ai-sme-core" aria-hidden="true"></span>
      <span class="ai-sme-lbl" aria-hidden="true">You</span>
    `;
    sky.appendChild(meDot);
    document.body.appendChild(sky);

    const card = document.createElement('div');
    card.id = 'ai-social-card';
    card.dataset.open = 'false';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Public trail');
    card.setAttribute('aria-hidden', 'true');
    document.body.appendChild(card);

    const status = document.createElement('div');
    status.id = 'ai-social-status';
    status.setAttribute('role', 'status');
    status.hidden = true;
    document.body.appendChild(status);

    /* ── State ────────────────────────────────────────────────── */
    let layer = 'personal';
    let arrangement = 'near';
    try {
      const q = new URLSearchParams(location.search).get('social');
      const saved = localStorage.getItem('afterimage.socialArrange');
      if (ARRANGEMENTS.includes(q)) arrangement = q;
      else if (ARRANGEMENTS.includes(saved)) arrangement = saved;
    } catch {}
    document.body.dataset.socialArrange = arrangement;

    let nodes = [];    // one per public trail: { tr, el, nx, ny, x, y, placed, far, person }
    let persons = [];  // one per author: { uid, username, el, nodes, best }
    let focus = null;  // node whose trail is unfolded
    let pinned = false;
    let echoId = null; // personal thought the cursor is resting on
    let rafId = 0;
    let lastT = 0;
    let glideUntil = 0;
    let openTimer = 0;
    let closeTimer = 0;
    let loadSeq = 0;
    let ptrX = -1, ptrY = -1, ptrOnSky = false;
    let cardW = 320, cardH = 300;
    let thoughtsEl = null;
    const personal = new Map(); // id -> [x, y]
    const skyState = { cx: 0, cy: 0, ext: 240, count: 0 };

    /* ── Layer toggle ─────────────────────────────────────────── */
    const placeThumb = () => {
      const on = toggle.querySelector('button[aria-selected="true"]');
      if (!on || !on.offsetWidth) return;
      thumb.style.width = `${on.offsetWidth}px`;
      thumb.style.transform = `translate3d(${on.offsetLeft}px, 0, 0)`;
    };

    function setStatus(text) {
      status.textContent = text || '';
      status.hidden = !text;
    }

    function setCount(n) {
      countEl.textContent = n ? String(n) : '';
      countEl.hidden = !n;
      requestAnimationFrame(placeThumb);
    }

    /* ── Reading your sky centre (all personal trails collapse into this single center dot) ── */
    function capturePersonalPoints() {
      if (!thoughtsEl || !thoughtsEl.isConnected) thoughtsEl = document.getElementById('thoughts');
      const pts = [];
      if (!thoughtsEl) return pts;
      const els = thoughtsEl.getElementsByClassName('thought');
      for (let i = 0; i < els.length && pts.length < 26; i++) {
        const el = els[i];
        if (el.hidden) continue;
        const xy = parseXY(el);
        if (xy) pts.push(xy);
      }
      return pts;
    }

    function readSky() {
      const W = window.innerWidth || 1280;
      const H = window.innerHeight || 800;
      const topSafe = isPhone() ? 72 : 76;
      const botSafe = isPhone() ? 168 : 112;
      skyState.cx = W / 2;
      skyState.cy = topSafe + (H - topSafe - botSafe) / 2;
      skyState.ext = Math.max(96, Math.min(W * 0.43, (H - topSafe - botSafe) * 0.48));
    }

    let convergeTimer = 0;
    function playConvergence(pts) {
      clearTimeout(convergeTimer);
      convergeLayer.replaceChildren();
      readSky();
      const { cx, cy } = skyState;
      meDot.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      meDot.classList.remove('is-in', 'is-pulse');
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const sample = pts.length ? pts : Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r = Math.min(window.innerWidth, window.innerHeight) * (0.22 + (i % 3) * 0.1);
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      });
      if (!reduce) {
        sample.forEach(([sx, sy], idx) => {
          const mote = document.createElement('span');
          mote.className = 'ai-soc-mote';
          const dist = Math.hypot(sx - cx, sy - cy);
          const delay = Math.min(140, Math.round((dist / Math.max(180, skyState.ext * 1.6)) * 120));
          mote.style.setProperty('--delay', `${delay}ms`);
          mote.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${(0.85 + (idx % 3) * 0.2).toFixed(2)})`;
          convergeLayer.appendChild(mote);
        });
        void convergeLayer.offsetWidth;
        requestAnimationFrame(() => {
          convergeLayer.querySelectorAll('.ai-soc-mote').forEach((m) => {
            m.classList.add('is-merged');
            m.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(0.25)`;
          });
        });
        convergeTimer = setTimeout(() => {
          convergeLayer.replaceChildren();
        }, 720);
      }
      setTimeout(() => {
        if (layer === 'social' && isCosmos()) {
          meDot.classList.add('is-in', 'is-pulse');
        }
      }, reduce ? 0 : 190);
    }

    /* ── Radial alignment around YOUR center dot: closer = more aligned with recent/daily activity ── */
    function targetFor(node, i) {
      const { ext } = skyState;
      const tr = node.tr;
      const prox = clamp(typeof tr.proximity === 'number' ? tr.proximity : 0.6, 0.14, 0.98);
      const ang = typeof tr.angle === 'number' ? tr.angle : i * 2.39996;
      const aspectY = isPhone() ? 0.96 : 0.84;

      if (arrangement === 'people' && node.person) {
        const p = node.person;
        const slotA = -Math.PI / 2 + (p.slot / Math.max(1, persons.length)) * Math.PI * 2;
        const pProx = clamp(1 - p.best * 1.15, 0.25, 0.95);
        const slotR = 0.44 + pProx * 0.62;
        const px = Math.cos(slotA) * slotR;
        const py = Math.sin(slotA) * slotR * aspectY;
        const k = p.nodes.indexOf(node);
        const spread = (k - (p.nodes.length - 1) / 2) * 0.62;
        const a = slotA + Math.PI + spread;
        const r = 32 / ext;
        return [px + Math.cos(a) * r, py + Math.sin(a) * r];
      }

      if (arrangement === 'far') {
        const r = 0.24 + prox * 0.84;
        return [Math.cos(ang) * r, Math.sin(ang) * r * aspectY];
      }

      // Default "near": radial distance directly reflects alignment with your daily/recent thinking
      const r = 0.24 + Math.pow(prox, 1.06) * 0.82;
      return [Math.cos(ang) * r, Math.sin(ang) * r * aspectY];
    }

    // Keep trail stars off each other and clear of your center dot
    function relax(targets) {
      const { ext } = skyState;
      const minSoc = 30 / ext;
      const minMe = 48 / ext;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < targets.length; i++) {
          const a = targets[i];
          for (let j = i + 1; j < targets.length; j++) {
            const b = targets[j];
            let dx = b[0] - a[0], dy = b[1] - a[1];
            let d = Math.hypot(dx, dy);
            if (d >= minSoc) continue;
            if (d < 1e-5) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; }
            const push = (minSoc - d) / 2;
            dx /= d; dy /= d;
            a[0] -= dx * push; a[1] -= dy * push;
            b[0] += dx * push; b[1] += dy * push;
          }
          let dMe = Math.hypot(a[0], a[1]);
          if (dMe < minMe) {
            if (dMe < 1e-5) { a[0] = minMe; a[1] = 0; }
            else { a[0] = (a[0] / dMe) * minMe; a[1] = (a[1] / dMe) * minMe; }
          }
        }
      }
    }

    /* ── Building the sky ─────────────────────────────────────── */
    function build(trails) {
      nodes.forEach((n) => n.el.remove());
      persons.forEach((p) => p.el.remove());
      nodes = [];
      persons = [];
      const byUid = new Map();
      const AV = window.AfterimageAvatar;

      const myUid = window.__AI?.user?.uid || '';
      const myUname = String(window.__AI?.user?.username || '').toLowerCase();
      trails.filter((tr) => !tr.is_mine && (!myUid || tr.uid !== myUid) && (!myUname || String(tr.username || '').toLowerCase() !== myUname)).forEach((tr) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'ai-soc-star';
        const far = farOf(tr);
        el.style.setProperty('--s', (1.3 - (far - 1) * 0.13).toFixed(2));
        el.style.setProperty('--tw', `${(5.2 + (nodes.length * 0.83) % 3.4).toFixed(2)}s`);
        el.style.setProperty('--ph', `${(-(nodes.length * 1.37) % 6).toFixed(2)}s`);
        el.setAttribute('aria-label', `${tr.title}, a public trail by @${tr.username}`);
        el.innerHTML = `
          <span class="ai-ss-body" aria-hidden="true"><span class="ai-ss-glow"></span><span class="ai-ss-core"></span></span>
          <span class="ai-ss-tag" aria-hidden="true"><b>@${esc(tr.username)}</b>${esc(tr.title)}</span>
        `;
        const node = { tr, el, far, nx: 0, ny: 0, x: 0, y: 0, placed: false, person: null };
        el.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') hoverIn(node); });
        el.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') hoverOut(); });
        el.addEventListener('focus', () => { if (el.matches(':focus-visible')) openFocus(node, true); });
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          haptic('tick');
          openFocus(node, true);
        });
        let p = byUid.get(tr.uid);
        if (!p) {
          const chip = document.createElement('span');
          chip.className = 'ai-soc-person';
          chip.setAttribute('aria-hidden', 'true');
          chip.innerHTML = `<span class="ai-sop-av">${AV?.renderSVG ? AV.renderSVG(tr.avatar || AV.DEFAULT_CODE, 26) : ''}</span><span class="ai-sop-name">@${esc(tr.username)}</span>`;
          p = { uid: tr.uid, username: tr.username, el: chip, nodes: [], best: 0, slot: 0, x: 0, y: 0 };
          byUid.set(tr.uid, p);
          persons.push(p);
          sky.appendChild(chip);
        }
        p.nodes.push(node);
        p.best = Math.max(p.best, Number(tr.match) || 0);
        node.person = p;
        nodes.push(node);
        sky.appendChild(el);
      });

      persons.sort((a, b) => b.best - a.best).forEach((p, i) => { p.slot = i; });
      markFollowing();
      setCount(nodes.length);

      // Stars arrive outward from the centre of your sky, like a ripple
      readSky();
      const targets = nodes.map((n, i) => targetFor(n, i));
      relax(targets);
      let maxD = 0.001;
      targets.forEach((t) => { maxD = Math.max(maxD, Math.hypot(t[0], t[1])); });
      nodes.forEach((n, i) => {
        n.nx = targets[i][0];
        n.ny = targets[i][1];
        n.placed = true;
        n.el.style.setProperty('--delay', `${220 + Math.round((Math.hypot(n.nx, n.ny) / maxD) * 440)}ms`);
      });
      frame(performance.now());
      requestAnimationFrame(() => {
        sky.dataset.active = 'true';
        nodes.forEach((n) => n.el.classList.add('is-in'));
      });
    }

    function markFollowing() {
      nodes.forEach((n) => n.el.classList.toggle('is-following', Boolean(n.tr.is_following)));
    }

    /* ── Focus: unfolding a trail ─────────────────────────────── */
    function hoverIn(node) {
      clearTimeout(closeTimer);
      if (pinned && focus !== node) return;
      if (focus === node) return;
      clearTimeout(openTimer);
      openTimer = setTimeout(() => openFocus(node, false), focus ? 60 : 110);
    }

    function hoverOut() {
      clearTimeout(openTimer);
      if (pinned) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(closeFocus, 260);
    }

    function openFocus(node, pin) {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      if (pin) pinned = true;
      if (focus === node) return;
      focus = node;
      setEcho(null);
      document.body.classList.add('ai-soc-focus');
      nodes.forEach((n) => {
        n.el.classList.toggle('is-focus', n === node);
        n.el.classList.toggle('is-kin', n !== node && n.tr.uid === node.tr.uid);
      });
      persons.forEach((p) => p.el.classList.toggle('is-kin', p === node.person));
      renderCard(node);

      // Restart the unfold drawing
      const count = Math.min(MAX_SATELLITES, Math.max(0, (node.tr.traces || []).length - 1));
      node.sats = count;
      node.bend = ((Math.round((node.tr.angle || 0) * 100) % 2) ? 1 : -1) * 0.2;
      lines.classList.remove('is-open');
      satellites.forEach((g, i) => { g.style.display = i < count ? '' : 'none'; });
      path.style.display = count ? '' : 'none';
      const len = count * 27 + 4;
      path.style.setProperty('--len', String(len));
      void lines.getBoundingClientRect();
      lines.classList.add('is-open');
      if (!rafId) frame(performance.now());
    }

    function closeFocus() {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      if (!focus) return;
      focus = null;
      pinned = false;
      document.body.classList.remove('ai-soc-focus');
      nodes.forEach((n) => n.el.classList.remove('is-focus', 'is-kin'));
      persons.forEach((p) => p.el.classList.remove('is-kin'));
      lines.classList.remove('is-open');
      card.dataset.open = 'false';
      card.setAttribute('aria-hidden', 'true');
    }

    // Pointing at one of your own thoughts lights only the trails that sit near it
    function setEcho(id) {
      if (id === echoId) return;
      echoId = id;
      let any = false;
      nodes.forEach((n) => {
        const near = Boolean(id) && (n.tr.anchor_id === id || (n.tr.anchors || []).some((a) => a.id === id && a.sim >= 0.09));
        n.el.classList.toggle('is-echo', near);
        if (near) any = true;
      });
      document.body.classList.toggle('ai-soc-echo', any);
    }

    /* ── Card ─────────────────────────────────────────────────── */
    function renderCard(node) {
      const tr = node.tr;
      const AV = window.AfterimageAvatar;
      const av = AV?.renderSVG ? AV.renderSVG(tr.avatar || AV.DEFAULT_CODE, 38) : '';
      const traces = tr.traces || [];
      const theirs = node.person ? node.person.nodes.length : 1;
      const meta = [theirs > 1 ? `${theirs} public trails` : '', relTime(tr.created_at)].filter(Boolean).join(' · ');
      const pips = [1, 2, 3, 4, 5].map((k) => `<i${k <= (6 - node.far) ? ' class="on"' : ''}></i>`).join('');
      const alignWords = ['Closely aligned today', 'Close to your thinking', 'Midway from yours', 'Different direction', 'Far from your thinking'];
      const alignLine = alignWords[clamp(node.far - 1, 0, 4)];

      card.innerHTML = `
        <div class="ai-sc-head">
          <span class="ai-sc-av">${av}</span>
          <span class="ai-sc-who"><strong>@${esc(tr.username)}</strong><span>${esc(meta)}</span></span>
          <button type="button" class="ai-sc-btn" data-act="follow" aria-pressed="${tr.is_following ? 'true' : 'false'}">${tr.is_following ? 'Following' : 'Follow'}</button>
        </div>
        <h3 class="ai-sc-title">${esc(tr.title)}</h3>
        <div class="ai-sc-far" title="Alignment with your recent activity">
          <span class="ai-sc-pips" aria-hidden="true">${pips}</span>
          <span>${esc(alignLine)}</span>
          <span class="ai-sc-count">${traces.length} ${traces.length === 1 ? 'trace' : 'traces'}</span>
        </div>
        <ol class="ai-sc-traces">
          ${traces.slice(0, 6).map((t, i) => `
            <li><button type="button" data-trace="${i}" title="Drift from here">
              <span class="ai-sc-idx">${String(i + 1).padStart(2, '0')}</span>
              <span class="ai-sc-t">${esc(t.title || t.text)}</span>
              <span class="ai-sc-form">${esc(t.form || '')}</span>
            </button></li>`).join('')}
        </ol>
        <div class="ai-sc-foot">
          <button type="button" class="ai-sc-btn" data-act="save">Save trail</button>
          ${traces.length ? '<button type="button" class="ai-sc-btn primary" data-act="drift">Drift <span aria-hidden="true">→</span></button>' : ''}
        </div>
      `;
      card.dataset.open = 'true';
      card.setAttribute('aria-hidden', 'false');
      cardW = card.offsetWidth || 320;
      cardH = card.offsetHeight || 300;
    }

    function copyTrailLocally(tr) {
      const lt = JSON.parse(localStorage.getItem('afterimage.localTraces') || '{}');
      const ids = [];
      (tr.traces || []).forEach((t, idx) => {
        const nid = `soc_${tr.id}_${idx}`;
        ids.push(nid);
        lt[nid] = {
          id: nid,
          title: t.title || tr.title,
          form: t.form || 'passage',
          formKey: t.form || 'passage',
          text: t.text || t.title || '',
          lit: t.text || t.title || '',
          body: t.text || '',
          src: `@${tr.username}`,
        };
      });
      if (ids.length) {
        localStorage.setItem('afterimage.localTraces', JSON.stringify(lt));
        if (window.__AI?.T) Object.assign(window.__AI.T, lt);
      }
      return ids;
    }

    async function act(kind, btn, traceIdx) {
      const node = focus;
      if (!node) return;
      const tr = node.tr;
      const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

      if (kind === 'follow') {
        try {
          const r = await post('/api/social/follow', { target_uid: tr.uid });
          if (r.status === 401) { document.querySelector('header .auth-btn')?.click(); return; }
          const j = await r.json().catch(() => null);
          if (!j?.ok) return;
          nodes.forEach((n) => { if (n.tr.uid === tr.uid) n.tr.is_following = j.following; });
          markFollowing();
          btn.setAttribute('aria-pressed', String(j.following));
          btn.textContent = j.following ? 'Following' : 'Follow';
          haptic('tick');
        } catch {}
        return;
      }

      if (kind === 'save') {
        btn.disabled = true;
        try {
          const ids = copyTrailLocally(tr);
          if (ids.length) {
            const seqs = JSON.parse(localStorage.getItem('afterimage.sequences') || '[]');
            const title = `${tr.title} (@${tr.username})`;
            if (!seqs.some((s) => s?.title === title)) {
              seqs.push({ title, items: ids, at: Date.now(), visibility: 'private' });
              localStorage.setItem('afterimage.sequences', JSON.stringify(seqs));
              post('/api/trails', { trails: seqs }).catch(() => {});
            }
          }
        } catch {}
        post('/api/social/save', { trail_id: tr.id }).catch(() => {});
        btn.textContent = 'Saved to Trails';
        haptic('tick');
        return;
      }

      if (kind === 'drift') {
        try {
          const ids = copyTrailLocally(tr);
          const i = clamp(Number(traceIdx) || 0, 0, ids.length - 1);
          if (!ids.length) return;
          closeFocus();
          window.__AI_BRANCH_FROM?.(ids[i], tr.traces[i]?.title || tr.title);
        } catch {}
      }
    }

    card.addEventListener('click', (ev) => {
      const row = ev.target.closest('button[data-trace]');
      if (row) { act('drift', row, row.dataset.trace); return; }
      const b = ev.target.closest('button[data-act]');
      if (b) act(b.dataset.act, b, 0);
    });
    card.addEventListener('pointerover', (ev) => {
      const row = ev.target.closest('button[data-trace]');
      const idx = row ? Number(row.dataset.trace) : -1;
      satellites.forEach((g, i) => g.classList.toggle('is-hot', i === idx - 1));
      if (focus) focus.el.classList.toggle('is-hot', idx === 0);
    });
    card.addEventListener('pointerenter', () => clearTimeout(closeTimer));
    card.addEventListener('pointerleave', () => {
      satellites.forEach((g) => g.classList.remove('is-hot'));
      focus?.el.classList.remove('is-hot');
      hoverOut();
    });

    /* ── Per-frame placement ──────────────────────────────────── */
    function frame(now) {
      const active = layer === 'social' && isCosmos();
      if (!active) { rafId = 0; return; }
      rafId = requestAnimationFrame(frame);
      if (document.hidden || !nodes.length) { lastT = now; return; }
      let dt = (now - lastT) / 1000;
      lastT = now;
      if (!(dt > 0) || dt > 0.05) dt = 0.016;

      readSky();
      const { cx, cy, ext } = skyState;
      const W = window.innerWidth, H = window.innerHeight;
      meDot.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      const targets = nodes.map((n, i) => targetFor(n, i));
      relax(targets);
      // Arrangement changes glide; ordinary frames track the camera exactly
      const ease = 1 - Math.exp(-dt * (now < glideUntil ? 4.2 : 14));

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.nx += (targets[i][0] - n.nx) * ease;
        n.ny += (targets[i][1] - n.ny) * ease;
        n.x = cx + n.nx * ext;
        n.y = cy + n.ny * ext;
        n.el.style.transform = `translate3d(${n.x.toFixed(1)}px, ${n.y.toFixed(1)}px, 0)`;
      }

      if (arrangement === 'people') {
        for (let i = 0; i < persons.length; i++) {
          const p = persons[i];
          let sx = 0, sy = 0;
          for (let k = 0; k < p.nodes.length; k++) { sx += p.nodes[k].x; sy += p.nodes[k].y; }
          const mx = sx / p.nodes.length, my = sy / p.nodes.length;
          // The avatar sits just outside its own trails, away from your sky
          const dx = mx - cx, dy = my - cy;
          const d = Math.hypot(dx, dy) || 1;
          // ...and stays clear of the header, the dock and the screen edges
          p.x = Math.max(40, Math.min(W - 40, mx + (dx / d) * 34));
          p.y = Math.max(100, Math.min(H - 132, my + (dy / d) * 34));
          p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
        }
      } else if (arrangement === 'far') {
        [0.24 + 0.30 * 0.84, 0.24 + 0.64 * 0.84, 0.24 + 0.98 * 0.84].forEach((r, i) => {
          rings[i].setAttribute('cx', cx.toFixed(1));
          rings[i].setAttribute('cy', cy.toFixed(1));
          const R = r * ext * (isPhone() ? 0.96 : 0.92);
          rings[i].setAttribute('r', R.toFixed(1));
          const ang = W > H ? -0.42 : -Math.PI / 2;
          ringLabels[i].setAttribute('x', (cx + Math.cos(ang) * R).toFixed(1));
          ringLabels[i].setAttribute('y', (cy + Math.sin(ang) * R * (isPhone() ? 0.96 : 0.84) - 8).toFixed(1));
        });
      }

      if (focus) drawFocus(W, H);
    }

    function drawFocus(W, H) {
      const n = focus;
      const vx = n.x - skyState.cx, vy = n.y - skyState.cy;

      // The card goes on the side away from center; the trail unfolds up or down, leaning away from the card
      let side = Math.abs(vx) > 8 ? Math.sign(vx) : (n.x < W / 2 ? 1 : -1);
      if (side > 0 && n.x + 30 + cardW > W - 16) side = -1;
      else if (side < 0 && n.x - 30 - cardW < 92) side = 1;
      let vert = Math.abs(vy) > 8 ? Math.sign(vy) : (n.y < H / 2 ? 1 : -1);
      const reach = (n.sats || 0) * 27 + 12;
      if (vert > 0 && n.y + reach > H - 100) vert = -1;
      else if (vert < 0 && n.y - reach < 72) vert = 1;

      let a = Math.atan2(vert, -side * 0.42);
      let px = n.x, py = n.y;
      let pts = `${px.toFixed(1)},${py.toFixed(1)}`;
      for (let i = 0; i < (n.sats || 0); i++) {
        a += n.bend * -side * vert;
        px += Math.cos(a) * 27;
        py += Math.sin(a) * 27;
        pts += ` ${px.toFixed(1)},${py.toFixed(1)}`;
        satellites[i].setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
      }
      path.setAttribute('points', pts);

      if (isPhone()) {
        card.style.transform = '';
        return;
      }
      const left = side > 0 ? n.x + 30 : n.x - 30 - cardW;
      const top = clamp(n.y - 62, 72, Math.max(72, H - 100 - cardH));
      card.style.transform = `translate3d(${Math.round(clamp(left, 12, W - cardW - 12))}px, ${Math.round(top)}px, 0)`;
      card.style.setProperty('--ox', side > 0 ? '0%' : '100%');
      card.style.setProperty('--oy', `${clamp(((n.y - top) / cardH) * 100, 0, 100).toFixed(0)}%`);
    }

    /* ── Loading ──────────────────────────────────────────────── */
    async function load() {
      const seq = ++loadSeq;
      const slow = setTimeout(() => { if (seq === loadSeq) setStatus('Looking for nearby trails…'); }, 450);
      if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(frame); }
      try {
        const res = await fetch('/api/social/cosmos');
        const data = await res.json();
        clearTimeout(slow);
        if (seq !== loadSeq || layer !== 'social' || !isCosmos()) return;
        const trails = Array.isArray(data?.trails) ? data.trails : [];
        build(trails);
        setStatus(nodes.length ? '' : 'No public trails yet. Set one of yours to Public in Trails and it will show up here for others.');
      } catch {
        clearTimeout(slow);
        if (seq === loadSeq) setStatus('Social needs a connection. Your own sky still works offline.');
      }
    }

    function setLayer(next) {
      const was = layer;
      layer = next === 'social' ? 'social' : 'personal';
      toggle.querySelectorAll('button[data-layer]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.layer === layer)));
      placeThumb();
      const on = layer === 'social' && isCosmos();
      const personalPts = (on && was !== 'social') ? capturePersonalPoints() : [];
      document.body.classList.toggle('ai-social-active', on);
      if (on) {
        playConvergence(personalPts);
        load();
        return;
      }
      loadSeq++;
      closeFocus();
      setEcho(null);
      setStatus('');
      setCount(0);
      clearTimeout(convergeTimer);
      convergeLayer.replaceChildren();
      meDot.classList.remove('is-in', 'is-pulse');
      sky.dataset.active = 'false';
      const leaving = nodes;
      const leavingPeople = persons;
      nodes = [];
      persons = [];
      leaving.forEach((n) => n.el.classList.remove('is-in'));
      setTimeout(() => {
        leaving.forEach((n) => n.el.remove());
        leavingPeople.forEach((p) => p.el.remove());
      }, 420);
    }

    function setArrangement(next) {
      if (!ARRANGEMENTS.includes(next) || next === arrangement) return;
      arrangement = next;
      document.body.dataset.socialArrange = next;
      try { localStorage.setItem('afterimage.socialArrange', next); } catch {}
      closeFocus();
      glideUntil = performance.now() + 1100;
    }

    /* ── Wiring ───────────────────────────────────────────────── */
    toggle.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-layer]');
      if (!b || b.dataset.layer === layer) return;
      haptic('mid');
      setLayer(b.dataset.layer);
    });
    toggle.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      setLayer(ev.key === 'ArrowRight' ? 'social' : 'personal');
      toggle.querySelector('button[aria-selected="true"]')?.focus();
    });

    window.addEventListener('pointermove', (ev) => {
      ptrX = ev.clientX;
      ptrY = ev.clientY;
      const t = ev.target;
      ptrOnSky = Boolean(t && t.closest && (t.id === 'space' || t.id === 'ai-constellation' || t.closest('#thoughts')));
    }, { passive: true });
    document.addEventListener('pointerleave', () => { ptrOnSky = false; });

    document.addEventListener('click', (ev) => {
      if (focus && !ev.target.closest('#ai-social-card, .ai-soc-star')) closeFocus();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && focus) { ev.stopPropagation(); closeFocus(); }
    }, true);
    window.addEventListener('resize', placeThumb, { passive: true });

    new MutationObserver(() => {
      if (!isCosmos() && layer === 'social') setLayer('personal');
      else requestAnimationFrame(placeThumb);
    }).observe(document.body, { attributes: true, attributeFilter: ['data-view', 'class'] });

    (document.fonts?.ready || Promise.resolve()).then(placeThumb);
    window.__AI_SOCIAL = {
      setLayer,
      setArrangement,
      getArrangement: () => arrangement,
      getLayer: () => layer,
    };
    window.addEventListener('message', (ev) => {
      const d = ev.data;
      if (!d || d.source !== 'afterimage-lab') return;
      if (d.arrangement) setArrangement(d.arrangement);
      if (d.layer) setLayer(d.layer);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
