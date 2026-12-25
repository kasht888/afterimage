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

  const ESSENCE_STOP = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about',
    'have', 'has', 'had', 'were', 'was', 'are', 'been', 'being', 'will', 'would', 'could',
    'should', 'just', 'like', 'more', 'most', 'some', 'such', 'only', 'also', 'very', 'than',
    'then', 'when', 'where', 'what', 'which', 'while', 'who', 'how', 'why', 'not', 'but',
    'out', 'off', 'all', 'any', 'can', 'her', 'his', 'him', 'she', 'they', 'them', 'their',
    'our', 'your', 'you', 'its', 'one', 'two', 'still', 'even', 'much', 'way', 'through',
    'between', 'after', 'before', 'without', 'within', 'there', 'here', 'each', 'other',
    'same', 'own', 'thing', 'things', 'something', 'someone', 'nothing', 'everything',
    'underneath', 'instance', 'both', 'leap', 'kept', 'afterimage',
  ]);
  function stemEssence(w) {
    let s = String(w || '').toLowerCase();
    if (s.length > 5 && s.endsWith('ingly')) s = s.slice(0, -5);
    else if (s.length > 5 && s.endsWith('ness')) s = s.slice(0, -4);
    else if (s.length > 5 && s.endsWith('ment')) s = s.slice(0, -4);
    else if (s.length > 4 && s.endsWith('ing')) s = s.slice(0, -3);
    else if (s.length > 4 && s.endsWith('ion')) s = s.slice(0, -3);
    else if (s.length > 4 && s.endsWith('ed')) s = s.slice(0, -2);
    else if (s.length > 4 && s.endsWith('ly')) s = s.slice(0, -2);
    else if (s.length > 3 && s.endsWith('es')) s = s.slice(0, -2);
    else if (s.length > 3 && s.endsWith('s')) s = s.slice(0, -1);
    return s;
  }
  function essenceMap(text) {
    const raw = String(text || '').toLowerCase().match(/[a-z]{3,}/g) || [];
    const m = new Map();
    for (const w of raw) {
      if (ESSENCE_STOP.has(w)) continue;
      const st = stemEssence(w);
      if (st.length >= 3 && !ESSENCE_STOP.has(st)) m.set(st, (m.get(st) || 0) + 1);
    }
    return m;
  }
  function essenceCosine(mapA, mapB) {
    if (!mapA?.size || !mapB?.size) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (const [k, va] of mapA) {
      normA += va * va;
      const vb = mapB.get(k);
      if (vb) dot += va * vb;
    }
    for (const vb of mapB.values()) normB += vb * vb;
    if (!normA || !normB) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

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
    const meDot = document.createElement('button');
    meDot.type = 'button';
    meDot.id = 'ai-social-me';
    meDot.setAttribute('aria-label', 'Choose a public trail or trace to compare');
    meDot.setAttribute('aria-haspopup', 'dialog');
    meDot.setAttribute('aria-expanded', 'false');
    meDot.innerHTML = `
      <span class="ai-sme-ripple" aria-hidden="true"></span>
      <span class="ai-sme-halo" aria-hidden="true"></span>
      <span class="ai-sme-ring" aria-hidden="true"></span>
      <span class="ai-sme-core" aria-hidden="true"></span>
      <span class="ai-sme-lbl" aria-hidden="true">You</span>
    `;
    sky.appendChild(meDot);
    document.body.appendChild(sky);

    const mePicker = document.createElement('div');
    mePicker.id = 'ai-me-picker';
    mePicker.dataset.open = 'false';
    mePicker.setAttribute('role', 'dialog');
    mePicker.setAttribute('aria-label', 'Choose a public trail or trace');
    mePicker.setAttribute('aria-hidden', 'true');
    document.body.appendChild(mePicker);

    const card = document.createElement('div');
    card.id = 'ai-social-card';
    card.dataset.open = 'false';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Author and trail preview');
    card.setAttribute('aria-hidden', 'true');
    document.body.appendChild(card);

    const modalBackdrop = document.createElement('div');
    modalBackdrop.id = 'ai-social-backdrop';
    modalBackdrop.dataset.open = 'false';
    modalBackdrop.setAttribute('aria-hidden', 'true');
    const modal = document.createElement('div');
    modal.id = 'ai-social-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Social trail and profile');
    modalBackdrop.appendChild(modal);
    document.body.appendChild(modalBackdrop);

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

    let nodes = [];    // one per public trail: { tr, el, nx, ny, x, y, placed, far, person, baseProximity, baseMatch, baseFar, essMap }
    let persons = [];  // one per author: { uid, username, el, nodes, best }
    let myServerPublicTrails = [];
    let myCatalog = { trails: [], traces: [] };
    let pickerTab = 'trails'; // 'trails' | 'traces'
    let pinnedLens = null;    // locked public trail or trace chosen on "You"
    let previewLens = null;   // live hover preview inside #ai-me-picker
    let pickerOpen = false;
    let pickerOpenTimer = 0;
    let pickerCloseTimer = 0;
    let focus = null;  // node whose hover card is open
    let pinned = false;
    let echoId = null; // personal thought the cursor is resting on
    let modalState = null; // { view: 'trail'|'profile', trail, profile, backProfile, backTrail }
    let profileSeq = 0;
    let activeLiveAvatar = null;
    const profileCache = new Map();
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
    const skyState = { cx: 0, cy: 0, baseExt: 240, ext: 240, zoom: 1, count: 0 };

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

    /* ── Reading your sky centre + live 3D camera zoom (1:1 synced with space-Bqmtst6N.js) ── */
    function readSky() {
      const W = window.innerWidth || 1280;
      const H = window.innerHeight || 800;
      const topSafe = isPhone() ? 72 : 76;
      const botSafe = isPhone() ? 168 : 112;
      const sc = window.__AI_SPACE_CENTER;
      const hasValidCenter = sc && Number.isFinite(sc.x) && Number.isFinite(sc.y) && Math.abs(sc.x) < W * 8 && Math.abs(sc.y) < H * 8;
      const baseExt = Math.max(96, Math.min(W * 0.43, (H - topSafe - botSafe) * 0.48));
      const camZoom = (sc && Number.isFinite(sc.zoom) && sc.zoom > 0.25) ? clamp(sc.zoom, 0.5, 4.5) : 1;
      skyState.cx = hasValidCenter ? sc.x : W / 2;
      skyState.cy = hasValidCenter ? sc.y : (topSafe + (H - topSafe - botSafe) / 2);
      skyState.baseExt = baseExt;
      skyState.zoom = camZoom;
      skyState.ext = baseExt * camZoom;
    }

    let meBloomTimer = 0;
    function bloomCenterDot() {
      clearTimeout(meBloomTimer);
      readSky();
      meDot.style.transform = `translate3d(${skyState.cx.toFixed(1)}px, ${skyState.cy.toFixed(1)}px, 0)`;
      meDot.classList.remove('is-in', 'is-pulse');
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Bloom right as the user's actual 3D trail stars finish converging into the center in WebGL
      meBloomTimer = setTimeout(() => {
        if (layer === 'social' && isCosmos()) {
          readSky();
          meDot.style.transform = `translate3d(${skyState.cx.toFixed(1)}px, ${skyState.cy.toFixed(1)}px, 0)`;
          meDot.classList.add('is-in', 'is-pulse');
        }
      }, reduce ? 0 : 340);
    }

    /* ── Radial alignment around YOUR center dot: closer = more aligned with recent/daily activity ── */
    function targetFor(node, i) {
      const ext = skyState.baseExt || skyState.ext;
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

    // Keep trail stars off each other and clear of your center dot (computed in unzoomed sky units)
    function relax(targets) {
      const ext = skyState.baseExt || skyState.ext;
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

    /* ── Public Trail / Trace Center Lens ("You" hover & picker) ── */
    function collectMyPublicCatalog() {
      const trails = [];
      const traces = [];
      const seenTrail = new Set();
      const seenTrace = new Set();

      const addTrail = (id, title, rawTraces, essenceText) => {
        const cleanTitle = String(title || '').trim();
        if (!cleanTitle) return;
        const tk = cleanTitle.toLowerCase();
        if (seenTrail.has(tk)) return;
        seenTrail.add(tk);

        const cleanTraces = [];
        for (let i = 0; i < (rawTraces || []).length; i++) {
          const t = rawTraces[i];
          const tTitle = String(t?.title || t?.text || '').replace(/\s+/g, ' ').trim();
          const tText = String(t?.text || t?.lit || t?.body || tTitle).replace(/\s+/g, ' ').trim();
          if (!tTitle && !tText) continue;
          const tEss = `${tTitle} ${tText} ${t?.essence || ''} ${t?.residue || t?.res || ''}`.trim();
          const traceItem = {
            kind: 'trace',
            id: `${id}::${i}`,
            title: tTitle.slice(0, 84),
            text: tText.slice(0, 220),
            form: String(t?.form || t?.formKey || '').trim(),
            trailTitle: cleanTitle,
            essence: tEss,
            essMap: essenceMap(tEss),
          };
          cleanTraces.push(traceItem);
          const trk = tTitle.toLowerCase().slice(0, 64);
          if (!seenTrace.has(trk)) {
            seenTrace.add(trk);
            traces.push(traceItem);
          }
        }

        const fullEss = `${cleanTitle} ${essenceText || ''} ${cleanTraces.map((x) => x.essence).join(' ')}`.trim();
        trails.push({
          kind: 'trail',
          id: String(id || tk),
          title: cleanTitle.slice(0, 80),
          traceCount: cleanTraces.length,
          essence: fullEss,
          essMap: essenceMap(fullEss),
        });
      };

      // Collect locally private trail titles first so freshly-privatized trails never leak from server cache
      const localPrivateTitles = new Set();
      let localSeqs = [];
      try {
        const parsed = JSON.parse(localStorage.getItem('afterimage.sequences') || '[]');
        if (Array.isArray(parsed)) {
          localSeqs = parsed;
          for (const s of parsed) {
            if (s && s.visibility === 'private' && s.title) {
              localPrivateTitles.add(String(s.title).trim().toLowerCase());
            }
          }
        }
      } catch {}

      // 1. Server-synced public trails for current user (excludes private & freshly privatized trails)
      for (const tr of myServerPublicTrails || []) {
        const tk = String(tr?.title || '').trim().toLowerCase();
        if (tk && localPrivateTitles.has(tk)) continue;
        addTrail(tr.id, tr.title, tr.traces || [], `${tr.summary || ''} ${tr.essence || ''}`);
      }

      // 2. Local saved public trails (respects visibility !== 'private' toggled in Trails page)
      try {
        const localT = JSON.parse(localStorage.getItem('afterimage.localTraces') || '{}');
        const liveT = window.__AI?.T || {};
        if (localSeqs.length) {
          localSeqs.forEach((s, idx) => {
            if (!s || s.visibility === 'private') return;
            const itemIds = Array.isArray(s.items) ? s.items : [];
            const resolved = itemIds.map((nid) => {
              const n = liveT[nid] || localT[nid];
              if (!n) return null;
              return {
                title: n.title || n.text || n.lit || '',
                text: n.text || n.lit || n.body || n.title || '',
                form: n.form || n.formKey || '',
                essence: `${n.res || n.residue || ''} ${n.meta?.essence || ''} ${n.meta?.feeling || ''} ${n.meta?.base || ''}`,
              };
            }).filter(Boolean);
            addTrail(`loc_${idx}_${s.title || ''}`, s.title || resolved[0]?.title || 'Untitled trail', resolved, '');
          });
        }
      } catch {}

      myCatalog = { trails, traces };
      return myCatalog;
    }

    function activeLens() {
      return previewLens || pinnedLens || null;
    }

    function updateMeDotLabel() {
      const lbl = meDot.querySelector('.ai-sme-lbl');
      const lens = activeLens();
      meDot.classList.toggle('has-lens', Boolean(lens));
      if (!lbl) return;
      if (lens) {
        const short = lens.title.length > 26 ? `${lens.title.slice(0, 25)}…` : lens.title;
        lbl.textContent = short;
      } else {
        lbl.textContent = 'You';
      }
    }

    function applyCenterLens(lens, { pulse = false } = {}) {
      if (!nodes.length) {
        updateMeDotLabel();
        return;
      }
      if (!lens) {
        nodes.forEach((n) => {
          n.tr.proximity = n.baseProximity;
          n.tr.match = n.baseMatch;
          n.far = n.baseFar;
          n.el.style.setProperty('--s', (1.3 - (n.far - 1) * 0.13).toFixed(2));
          n.el.classList.remove('is-near-lens', 'is-far-lens');
        });
      } else {
        const lMap = lens.essMap || essenceMap(lens.essence || lens.title);
        const scored = nodes.map((n) => {
          const trailSim = essenceCosine(lMap, n.essMap);
          let bestTraceSim = 0;
          for (const tm of n.traceMaps) {
            const ts = essenceCosine(lMap, tm);
            if (ts > bestTraceSim) bestTraceSim = ts;
          }
          const sim = Math.max(trailSim, bestTraceSim * 0.92);
          return { n, sim };
        });
        scored.sort((a, b) => b.sim - a.sim || (a.n.baseProximity - b.n.baseProximity));
        const total = scored.length;
        scored.forEach(({ n, sim }, idx) => {
          const rankNorm = total > 1 ? idx / (total - 1) : 0.22;
          const absDist = clamp(1 - sim * 1.55, 0.14, 0.96);
          const prox = clamp(absDist * 0.58 + (0.16 + rankNorm * 0.8) * 0.42, 0.16, 0.96);
          n.tr.proximity = Number(prox.toFixed(2));
          n.tr.match = Number(clamp(sim * 1.7, 0.08, 0.99).toFixed(2));
          n.far = farOf(n.tr);
          n.el.style.setProperty('--s', (1.36 - (n.far - 1) * 0.14).toFixed(2));
          n.el.classList.toggle('is-near-lens', n.far <= 2);
          n.el.classList.toggle('is-far-lens', n.far >= 4);
        });
      }
      persons.forEach((p) => {
        p.best = p.nodes.reduce((m, n) => Math.max(m, Number(n.tr.match) || 0), 0);
      });
      persons.sort((a, b) => b.best - a.best).forEach((p, i) => { p.slot = i; });
      glideUntil = performance.now() + 920;
      document.body.classList.toggle('ai-soc-lens-active', Boolean(lens));
      updateMeDotLabel();
      if (pulse) {
        meDot.classList.remove('is-pulse');
        void meDot.offsetWidth;
        meDot.classList.add('is-pulse');
      }
    }

    function positionMePicker() {
      if (!pickerOpen) return;
      if (isPhone()) {
        mePicker.style.transform = '';
        return;
      }
      const W = window.innerWidth || 1280;
      const H = window.innerHeight || 800;
      const pw = mePicker.offsetWidth || 312;
      const ph = mePicker.offsetHeight || 320;
      const rightSpace = W - (skyState.cx + 28);
      const side = rightSpace >= pw + 16 ? 1 : -1;
      const left = side > 0 ? skyState.cx + 28 : skyState.cx - 28 - pw;
      const top = clamp(skyState.cy - ph * 0.42, 72, Math.max(72, H - 102 - ph));
      mePicker.style.transform = `translate3d(${Math.round(clamp(left, 14, W - pw - 14))}px, ${Math.round(top)}px, 0)`;
      mePicker.style.setProperty('--ox', side > 0 ? '0%' : '100%');
    }

    function countCloseMatches(item) {
      if (!nodes.length || !item) return 0;
      const lMap = item.essMap || essenceMap(item.essence || item.title);
      let c = 0;
      for (const n of nodes) {
        let s = essenceCosine(lMap, n.essMap);
        for (const tm of n.traceMaps) {
          const ts = essenceCosine(lMap, tm) * 0.92;
          if (ts > s) s = ts;
        }
        if (s >= 0.14) c++;
      }
      return c;
    }

    function renderMePicker() {
      collectMyPublicCatalog();
      const list = pickerTab === 'traces' ? myCatalog.traces : myCatalog.trails;
      mePicker.innerHTML = `
        <div class="ai-mp-head">
          <div class="ai-mp-title-row">
            <span class="ai-mp-kicker">Compare from</span>
            ${pinnedLens ? '<button type="button" class="ai-mp-reset" data-mp-reset="1">Reset</button>' : ''}
          </div>
          <div class="ai-mp-tabs" role="tablist" aria-label="Public trails or traces">
            <button type="button" role="tab" data-mp-tab="trails" aria-selected="${pickerTab === 'trails'}">Public trails <span>${myCatalog.trails.length}</span></button>
            <button type="button" role="tab" data-mp-tab="traces" aria-selected="${pickerTab === 'traces'}">Traces <span>${myCatalog.traces.length}</span></button>
          </div>
        </div>
        ${pinnedLens ? `<div class="ai-mp-active">Active: <strong>${esc(pinnedLens.title)}</strong></div>` : ''}
        <div class="ai-mp-list" role="listbox" aria-label="Your public ${pickerTab}">
          ${list.length ? list.map((item, idx) => {
            const isPinned = Boolean(pinnedLens && pinnedLens.kind === item.kind && pinnedLens.id === item.id);
            const closeN = countCloseMatches(item);
            const sub = item.kind === 'trail'
              ? `${item.traceCount} ${item.traceCount === 1 ? 'trace' : 'traces'}`
              : [item.form, item.trailTitle].filter(Boolean).join(' · ');
            return `
              <button type="button" class="ai-mp-item${isPinned ? ' is-pinned' : ''}" role="option" aria-selected="${isPinned}" data-mp-idx="${idx}">
                <span class="ai-mp-item-main">
                  <strong class="ai-mp-item-title">${esc(item.title)}</strong>
                  ${sub ? `<span class="ai-mp-item-sub">${esc(sub)}</span>` : ''}
                </span>
                ${closeN > 0 ? `<span class="ai-mp-near">${closeN} near</span>` : ''}
              </button>
            `;
          }).join('') : `
            <p class="ai-mp-empty">No public ${pickerTab} yet. Switch any trail to Public in Trails to see how close it sits to others here.</p>
          `}
        </div>
      `;
      requestAnimationFrame(positionMePicker);
    }

    function openMePicker() {
      clearTimeout(pickerOpenTimer);
      clearTimeout(pickerCloseTimer);
      if (modalState) return;
      closeFocus();
      pickerOpen = true;
      meDot.setAttribute('aria-expanded', 'true');
      document.body.classList.add('ai-me-picker-open');
      renderMePicker();
      mePicker.dataset.open = 'true';
      mePicker.setAttribute('aria-hidden', 'false');
    }

    function closeMePicker() {
      clearTimeout(pickerOpenTimer);
      clearTimeout(pickerCloseTimer);
      if (!pickerOpen) return;
      pickerOpen = false;
      meDot.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('ai-me-picker-open');
      mePicker.dataset.open = 'false';
      mePicker.setAttribute('aria-hidden', 'true');
      if (previewLens) {
        previewLens = null;
        applyCenterLens(pinnedLens);
      }
    }

    meDot.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    meDot.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'touch' || modalState) return;
      clearTimeout(pickerCloseTimer);
      if (pickerOpen) return;
      clearTimeout(pickerOpenTimer);
      pickerOpenTimer = setTimeout(openMePicker, 130);
    });
    meDot.addEventListener('pointerleave', (ev) => {
      if (ev.pointerType === 'touch') return;
      clearTimeout(pickerOpenTimer);
      clearTimeout(pickerCloseTimer);
      pickerCloseTimer = setTimeout(closeMePicker, 240);
    });
    meDot.addEventListener('click', (ev) => {
      ev.stopPropagation();
      haptic('tick');
      if (pickerOpen) closeMePicker();
      else openMePicker();
    });

    mePicker.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    mePicker.addEventListener('wheel', (ev) => ev.stopPropagation(), { passive: true });
    mePicker.addEventListener('pointerenter', () => clearTimeout(pickerCloseTimer));
    mePicker.addEventListener('pointerleave', (ev) => {
      if (ev.pointerType === 'touch') return;
      if (previewLens) {
        previewLens = null;
        applyCenterLens(pinnedLens);
      }
      clearTimeout(pickerCloseTimer);
      pickerCloseTimer = setTimeout(closeMePicker, 220);
    });
    mePicker.addEventListener('pointerover', (ev) => {
      if (ev.pointerType === 'touch') return;
      const row = ev.target.closest('button[data-mp-idx]');
      if (!row) return;
      const list = pickerTab === 'traces' ? myCatalog.traces : myCatalog.trails;
      const item = list[Number(row.dataset.mpIdx)];
      if (!item || (previewLens && previewLens.id === item.id && previewLens.kind === item.kind)) return;
      previewLens = item;
      applyCenterLens(item);
    });
    mePicker.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const tabBtn = ev.target.closest('button[data-mp-tab]');
      if (tabBtn) {
        const next = tabBtn.dataset.mpTab === 'traces' ? 'traces' : 'trails';
        if (next !== pickerTab) {
          pickerTab = next;
          haptic('tick');
          renderMePicker();
        }
        return;
      }
      if (ev.target.closest('[data-mp-reset]')) {
        haptic('tick');
        pinnedLens = null;
        previewLens = null;
        applyCenterLens(null, { pulse: true });
        renderMePicker();
        return;
      }
      const row = ev.target.closest('button[data-mp-idx]');
      if (row) {
        const list = pickerTab === 'traces' ? myCatalog.traces : myCatalog.trails;
        const item = list[Number(row.dataset.mpIdx)];
        if (!item) return;
        haptic('mid');
        const already = pinnedLens && pinnedLens.kind === item.kind && pinnedLens.id === item.id;
        pinnedLens = already ? null : item;
        previewLens = null;
        applyCenterLens(pinnedLens, { pulse: true });
        closeMePicker();
      }
    });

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
        const essFull = `${tr.title || ''} ${tr.summary || ''} ${tr.essence || ''} ${(tr.traces || []).map((t) => `${t.title || ''} ${t.text || ''}`).join(' ')}`;
        const node = {
          tr,
          el,
          far,
          baseProximity: typeof tr.proximity === 'number' ? tr.proximity : 0.6,
          baseMatch: Number(tr.match) || 0.2,
          baseFar: far,
          essMap: essenceMap(essFull),
          traceMaps: (tr.traces || []).slice(0, 12).map((t) => essenceMap(`${t.title || ''} ${t.text || ''} ${t.essence || ''}`)),
          nx: 0,
          ny: 0,
          x: 0,
          y: 0,
          placed: false,
          person: null,
        };
        el.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') hoverIn(node); });
        el.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') hoverOut(); });
        el.addEventListener('focus', () => { if (el.matches(':focus-visible') && !modalState) openFocus(node, true); });
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          haptic('tick');
          openTrailWindow(node.tr, { far: node.far, backProfile: null });
        });
        let p = byUid.get(tr.uid);
        if (!p) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'ai-soc-person';
          chip.setAttribute('aria-label', `Open @${tr.username}'s profile`);
          chip.innerHTML = `<span class="ai-sop-av">${AV?.renderSVG ? AV.renderSVG(tr.avatar || AV.DEFAULT_CODE, 26) : ''}</span><span class="ai-sop-name">@${esc(tr.username)}</span>`;
          chip.addEventListener('click', (ev) => {
            ev.stopPropagation();
            haptic('tick');
            openProfileWindow({
              uid: tr.uid,
              username: tr.username,
              avatar: tr.avatar || null,
              follower_count: tr.follower_count || 0,
              is_following: Boolean(tr.is_following),
            });
          });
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

    /* ── Focus: hover popover beside star ─────────────────────── */
    function hoverIn(node) {
      if (modalState) return;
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
      closeMePicker();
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

    /* ── Hover Card (Account details + trail preview) ─────────── */
    function fmtMonthYear(iso) {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    }

    function plural(n, one, many) {
      return `${n} ${n === 1 ? one : many}`;
    }

    function renderCard(node) {
      const tr = node.tr;
      const AV = window.AfterimageAvatar;
      const av = AV?.renderSVG ? AV.renderSVG(tr.avatar || AV.DEFAULT_CODE, 36) : '';
      const traces = tr.traces || [];
      const theirs = node.person ? node.person.nodes.length : 1;
      const followers = Number(tr.follower_count || 0);
      const acctMeta = [
        plural(theirs, 'public trail', 'public trails'),
        followers > 0 ? plural(followers, 'follower', 'followers') : '',
      ].filter(Boolean).join(' · ');
      const pips = [1, 2, 3, 4, 5].map((k) => `<i${k <= (6 - node.far) ? ' class="on"' : ''}></i>`).join('');
      const alignWords = ['Closely aligned today', 'Close to your thinking', 'Midway from yours', 'Different direction', 'Far from your thinking'];
      const curLens = activeLens();
      const lensShort = curLens ? (curLens.title.length > 26 ? `${curLens.title.slice(0, 25)}…` : curLens.title) : '';
      const lensWords = curLens
        ? [
            `Very close to “${lensShort}”`,
            `Close to “${lensShort}”`,
            `Midway from “${lensShort}”`,
            `Different from “${lensShort}”`,
            `Far from “${lensShort}”`,
          ]
        : alignWords;
      const alignLine = lensWords[clamp(node.far - 1, 0, 4)];

      card.innerHTML = `
        <div class="ai-sc-head">
          <button type="button" class="ai-sc-account" data-act="profile" data-uid="${esc(tr.uid)}" data-username="${esc(tr.username)}" title="View @${esc(tr.username)}'s profile">
            <span class="ai-sc-av">${av}</span>
            <span class="ai-sc-who">
              <strong><span>@${esc(tr.username)}</span><span class="ai-sc-prof-cue" aria-hidden="true">Profile ›</span></strong>
              <span data-acct-meta="${esc(tr.uid)}">${esc(acctMeta)}</span>
            </span>
          </button>
          <button type="button" class="ai-sc-btn" data-act="follow" data-uid="${esc(tr.uid)}" aria-pressed="${tr.is_following ? 'true' : 'false'}">${tr.is_following ? 'Following' : 'Follow'}</button>
        </div>
        <button type="button" class="ai-sc-title-btn" data-act="open-trail" title="Open trail">
          <h3 class="ai-sc-title">${esc(tr.title)}</h3>
        </button>
        <div class="ai-sc-far" title="Alignment with your recent activity">
          <span class="ai-sc-pips" aria-hidden="true">${pips}</span>
          <span>${esc(alignLine)}</span>
          <span class="ai-sc-count">${plural(traces.length, 'trace', 'traces')}</span>
        </div>
        <ol class="ai-sc-traces">
          ${traces.slice(0, 3).map((t, i) => `
            <li><button type="button" data-open-trace="${i}" title="Read trail from trace ${i + 1}">
              <span class="ai-sc-idx">${String(i + 1).padStart(2, '0')}</span>
              <span class="ai-sc-t">${esc(t.title || t.text)}</span>
              <span class="ai-sc-form">${esc(t.form || '')}</span>
            </button></li>`).join('')}
        </ol>
        <div class="ai-sc-foot">
          <button type="button" class="ai-sc-btn" data-act="profile" data-uid="${esc(tr.uid)}" data-username="${esc(tr.username)}">View profile</button>
          <button type="button" class="ai-sc-btn primary" data-act="open-trail">Open trail <span aria-hidden="true">→</span></button>
        </div>
      `;
      card.dataset.open = 'true';
      card.setAttribute('aria-hidden', 'false');
      cardW = card.offsetWidth || 324;
      cardH = card.offsetHeight || 280;
    }

    /* ── Full Trail Window & User Profile Window ──────────────── */
    function cleanupLiveAvatar() {
      if (activeLiveAvatar) {
        try { activeLiveAvatar(); } catch {}
        activeLiveAvatar = null;
      }
    }

    function openModalShell() {
      closeFocus();
      closeMePicker();
      document.body.classList.add('ai-soc-modal-open');
      modalBackdrop.dataset.open = 'true';
      modalBackdrop.setAttribute('aria-hidden', 'false');
    }

    function closeModal() {
      if (!modalState && modalBackdrop.dataset.open !== 'true') return;
      profileSeq++;
      cleanupLiveAvatar();
      modalState = null;
      document.body.classList.remove('ai-soc-modal-open');
      modalBackdrop.dataset.open = 'false';
      modalBackdrop.setAttribute('aria-hidden', 'true');
    }

    function isDistinctTitle(title, text) {
      const a = String(title || '').trim().toLowerCase();
      const b = String(text || '').trim().toLowerCase();
      if (!a || !b) return false;
      if (a === b) return false;
      if (b.startsWith(a) || a.startsWith(b)) return false;
      return true;
    }

    function openTrailWindow(tr, { far = null, backProfile = null, focusTraceIdx = -1 } = {}) {
      if (!tr) return;
      cleanupLiveAvatar();
      const computedFar = far != null ? far : farOf(tr);
      modalState = { view: 'trail', trail: tr, far: computedFar, backProfile: backProfile || null };
      openModalShell();

      const AV = window.AfterimageAvatar;
      const av = AV?.renderSVG ? AV.renderSVG(tr.avatar || AV.DEFAULT_CODE, 30) : '';
      const traces = Array.isArray(tr.traces) ? tr.traces : [];
      const pad2 = (n) => String(n).padStart(2, '0');
      const totalPad = pad2(traces.length);
      const pips = [1, 2, 3, 4, 5].map((k) => `<i${k <= (6 - computedFar) ? ' class="on"' : ''}></i>`).join('');
      const alignWords = ['Closely aligned today', 'Close to your thinking', 'Midway from yours', 'Different direction', 'Far from your thinking'];
      const curLens = activeLens();
      const lensShort = curLens ? (curLens.title.length > 32 ? `${curLens.title.slice(0, 31)}…` : curLens.title) : '';
      const lensWords = curLens
        ? [
            `Very close to “${lensShort}”`,
            `Close to “${lensShort}”`,
            `Midway from “${lensShort}”`,
            `Different from “${lensShort}”`,
            `Far from “${lensShort}”`,
          ]
        : alignWords;
      const alignLine = lensWords[clamp(computedFar - 1, 0, 4)];
      const when = relTime(tr.created_at);
      const myUid = window.__AI?.user?.uid || '';
      const isMine = Boolean(myUid && tr.uid === myUid);

      modal.className = 'ai-sm-trail-view';
      modal.setAttribute('aria-label', `${tr.title} by @${tr.username}`);
      modal.innerHTML = `
        <div class="ai-sm-bar">
          <div class="ai-sm-bar-left">
            ${backProfile
              ? `<button type="button" class="ai-sm-back" data-act="back-profile" aria-label="Back to @${esc(backProfile.username)}'s profile"><span aria-hidden="true">←</span><span class="ai-sm-author-av">${av}</span><span class="ai-sm-author-name">@${esc(backProfile.username)}</span></button>`
              : `<button type="button" class="ai-sm-author" data-act="profile" data-uid="${esc(tr.uid)}" data-username="${esc(tr.username)}" title="View @${esc(tr.username)}'s profile">
                  <span class="ai-sm-author-av">${av}</span>
                  <span class="ai-sm-author-name">@${esc(tr.username)}</span>
                  <span class="ai-sm-author-cue" aria-hidden="true">Profile ›</span>
                </button>`}
          </div>
          <div class="ai-sm-bar-right">
            ${!isMine ? `<button type="button" class="ai-sc-btn" data-act="follow" data-uid="${esc(tr.uid)}" aria-pressed="${tr.is_following ? 'true' : 'false'}">${tr.is_following ? 'Following' : 'Follow'}</button>` : ''}
            <button type="button" class="ai-sc-btn" data-act="save">Save trail</button>
            <button type="button" class="ai-sm-close" data-act="close" aria-label="Close">×</button>
          </div>
        </div>
        <div class="ai-sm-scroll">
          <header class="ai-sm-hero">
            <h2 class="ai-sm-title">${esc(tr.title)}</h2>
            <div class="ai-sm-meta">
              ${typeof tr.proximity === 'number' || typeof tr.match === 'number' ? `<span class="ai-sc-pips" aria-hidden="true">${pips}</span><span>${esc(alignLine)}</span><span class="ai-sm-sep" aria-hidden="true">·</span>` : ''}
              <span>${plural(traces.length, 'trace', 'traces')}</span>
              ${when ? `<span class="ai-sm-sep" aria-hidden="true">·</span><span>${esc(when)}</span>` : ''}
            </div>
          </header>
          <ol class="ai-sm-traces">
            ${traces.length ? traces.map((t, i) => {
              const showTitle = isDistinctTitle(t.title, t.text);
              const bodyText = t.text || t.title || '';
              return `
                <li class="ai-sm-trace-wrap" data-trace-card="${i}">
                  <article class="ai-sm-trace">
                    <div class="ai-sm-t-head">
                      <span class="ai-sm-t-step">${pad2(i + 1)} / ${totalPad}</span>
                      ${t.form ? `<span class="ai-sm-t-form">${esc(t.form)}</span>` : ''}
                    </div>
                    ${showTitle ? `<h4 class="ai-sm-t-title">${esc(t.title)}</h4>` : ''}
                    <p class="ai-sm-t-body">${esc(bodyText)}</p>
                    ${t.source ? `<p class="ai-sm-t-src">${esc(t.source)}</p>` : ''}
                    ${t.residue ? `<p class="ai-sm-t-res">${esc(t.residue)}</p>` : ''}
                    <div class="ai-sm-t-foot">
                      <button type="button" class="ai-sc-btn ai-sm-drift-btn" data-act="drift" data-trace="${i}">Drift from here <span aria-hidden="true">→</span></button>
                    </div>
                  </article>
                </li>
              `;
            }).join('') : '<li class="ai-sm-empty">No traces recorded in this trail yet.</li>'}
          </ol>
        </div>
      `;

      const sc = modal.querySelector('.ai-sm-scroll');
      if (sc) sc.scrollTop = 0;
      if (focusTraceIdx > 0) {
        requestAnimationFrame(() => {
          modal.querySelector(`[data-trace-card="${focusTraceIdx}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }

    function buildLocalProfile(seed) {
      const uid = String(seed?.uid || '').trim();
      const username = String(seed?.username || '').trim();
      const cached = uid ? profileCache.get(uid) : null;
      const matchingNodes = nodes.filter((n) => (uid && n.tr.uid === uid) || (username && String(n.tr.username || '').toLowerCase() === username.toLowerCase()));
      const localTrails = matchingNodes.map((n) => n.tr);
      const first = matchingNodes[0]?.tr || cached || seed || {};
      const trails = cached?.trails?.length ? cached.trails : localTrails;
      const myUid = window.__AI?.user?.uid || '';
      return {
        uid: uid || first.uid || '',
        username: username || first.username || 'explorer',
        avatar: seed?.avatar ?? cached?.avatar ?? first.avatar ?? null,
        created_at: cached?.created_at || null,
        follower_count: typeof cached?.follower_count === 'number' ? cached.follower_count : Number(first.follower_count || 0),
        following_count: typeof cached?.following_count === 'number' ? cached.following_count : 0,
        trail_count: trails.length,
        is_following: typeof first.is_following === 'boolean' ? first.is_following : Boolean(cached?.is_following),
        is_me: Boolean(myUid && (uid || first.uid) === myUid),
        trails,
      };
    }

    function renderProfileModal(profile, { backTrail = null, loading = false } = {}) {
      cleanupLiveAvatar();
      const AV = window.AfterimageAvatar;
      const trails = Array.isArray(profile.trails) ? profile.trails : [];
      const joined = fmtMonthYear(profile.created_at);
      const statsParts = [
        plural(trails.length, 'public trail', 'public trails'),
        plural(Number(profile.follower_count || 0), 'follower', 'followers'),
        joined ? `Joined ${joined}` : '',
      ].filter(Boolean);

      modal.className = 'ai-sm-profile-view';
      modal.setAttribute('aria-label', `@${profile.username}'s profile`);
      modal.innerHTML = `
        <div class="ai-sm-bar">
          <div class="ai-sm-bar-left">
            ${backTrail ? `<button type="button" class="ai-sm-back" data-act="back-trail"><span aria-hidden="true">←</span><span>Back to trail</span></button>` : '<span class="ai-sm-kicker">Profile</span>'}
          </div>
          <div class="ai-sm-bar-right">
            <button type="button" class="ai-sm-close" data-act="close" aria-label="Close">×</button>
          </div>
        </div>
        <div class="ai-sm-scroll">
          <section class="ai-sp-hero">
            <div class="ai-sp-av" aria-hidden="true">${AV?.renderSVG ? AV.renderSVG(profile.avatar || AV.DEFAULT_CODE, 60) : ''}</div>
            <div class="ai-sp-id">
              <h2 class="ai-sp-name">@${esc(profile.username)}</h2>
              <p class="ai-sp-stats" data-profile-stats="${esc(profile.uid)}">${esc(statsParts.join(' · '))}</p>
            </div>
            ${!profile.is_me ? `<button type="button" class="ai-sc-btn ai-sp-follow" data-act="follow" data-uid="${esc(profile.uid)}" aria-pressed="${profile.is_following ? 'true' : 'false'}">${profile.is_following ? 'Following' : 'Follow'}</button>` : ''}
          </section>
          <section class="ai-sp-section">
            <div class="ai-sp-sec-head">
              <span>Public trails</span>
              <span class="ai-sp-sec-count">${trails.length}</span>
            </div>
            ${trails.length ? `
              <ul class="ai-sp-list">
                ${trails.map((tr, idx) => {
                  const tList = Array.isArray(tr.traces) ? tr.traces : [];
                  const preview = tr.summary || tList[0]?.text || tList[0]?.title || '';
                  const when = relTime(tr.created_at);
                  return `
                    <li>
                      <button type="button" class="ai-sp-trail" data-open-profile-trail="${idx}">
                        <div class="ai-sp-tr-top">
                          <strong class="ai-sp-tr-title">${esc(tr.title)}</strong>
                          <span class="ai-sp-tr-arr" aria-hidden="true">→</span>
                        </div>
                        <div class="ai-sp-tr-meta">${plural(tList.length, 'trace', 'traces')}${when ? ` · ${esc(when)}` : ''}</div>
                        ${preview ? `<p class="ai-sp-tr-preview">${esc(preview)}</p>` : ''}
                      </button>
                    </li>
                  `;
                }).join('')}
              </ul>
            ` : `<p class="ai-sm-empty">${loading ? 'Loading public trails…' : 'No public trails shared yet.'}</p>`}
          </section>
        </div>
      `;

      // Mount subtle live breathing avatar if available
      const avHost = modal.querySelector('.ai-sp-av');
      if (avHost && typeof AV?.mountLive === 'function') {
        try {
          const handle = AV.mountLive(avHost, profile.avatar || AV.DEFAULT_CODE, { size: 60 });
          if (handle && typeof handle.destroy === 'function') activeLiveAvatar = () => handle.destroy();
        } catch {}
      }
    }

    async function openProfileWindow(seed, { backTrail = null } = {}) {
      const seq = ++profileSeq;
      const initial = buildLocalProfile(seed);
      modalState = { view: 'profile', profile: initial, backTrail: backTrail || null };
      openModalShell();
      renderProfileModal(initial, { backTrail, loading: true });

      const params = new URLSearchParams();
      if (initial.uid) params.set('uid', initial.uid);
      if (initial.username) params.set('username', initial.username);
      if (!params.toString()) return;

      try {
        const res = await fetch(`/api/social/profile?${params.toString()}`);
        const data = await res.json().catch(() => null);
        if (seq !== profileSeq || !modalState || modalState.view !== 'profile') return;
        if (data?.ok && data.profile) {
          const fresh = data.profile;
          if (fresh.uid) profileCache.set(fresh.uid, fresh);
          // Sync live follow/follower counts back to sky nodes
          nodes.forEach((n) => {
            if (n.tr.uid === fresh.uid) {
              n.tr.is_following = Boolean(fresh.is_following);
              n.tr.follower_count = Number(fresh.follower_count || 0);
            }
          });
          markFollowing();
          modalState.profile = fresh;
          renderProfileModal(fresh, { backTrail });
        }
      } catch {}
    }

    function syncFollowUI(targetUid, following, followerCount) {
      const escSel = window.CSS?.escape ? window.CSS.escape(targetUid) : String(targetUid).replace(/"/g, '\\"');
      nodes.forEach((n) => {
        if (n.tr.uid === targetUid) {
          n.tr.is_following = following;
          if (typeof followerCount === 'number') n.tr.follower_count = followerCount;
        }
      });
      markFollowing();
      const cached = profileCache.get(targetUid);
      if (cached) {
        cached.is_following = following;
        if (typeof followerCount === 'number') cached.follower_count = followerCount;
        (cached.trails || []).forEach((t) => {
          t.is_following = following;
          if (typeof followerCount === 'number') t.follower_count = followerCount;
        });
      }
      if (modalState?.trail?.uid === targetUid) {
        modalState.trail.is_following = following;
        if (typeof followerCount === 'number') modalState.trail.follower_count = followerCount;
      }
      if (modalState?.profile?.uid === targetUid) {
        modalState.profile.is_following = following;
        if (typeof followerCount === 'number') modalState.profile.follower_count = followerCount;
        const joined = fmtMonthYear(modalState.profile.created_at);
        const count = (modalState.profile.trails || []).length;
        const statsEl = modal.querySelector(`[data-profile-stats="${escSel}"]`);
        if (statsEl) {
          statsEl.textContent = [
            plural(count, 'public trail', 'public trails'),
            plural(Number(modalState.profile.follower_count || 0), 'follower', 'followers'),
            joined ? `Joined ${joined}` : '',
          ].filter(Boolean).join(' · ');
        }
      }
      const acctMetaEl = card.querySelector(`[data-acct-meta="${escSel}"]`);
      if (acctMetaEl && typeof followerCount === 'number') {
        const theirs = nodes.filter((n) => n.tr.uid === targetUid).length || 1;
        acctMetaEl.textContent = [
          plural(theirs, 'public trail', 'public trails'),
          followerCount > 0 ? plural(followerCount, 'follower', 'followers') : '',
        ].filter(Boolean).join(' · ');
      }
      document.querySelectorAll(`[data-act="follow"][data-uid="${escSel}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', String(following));
        b.textContent = following ? 'Following' : 'Follow';
      });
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
          src: t.source ? `${t.source} · @${tr.username}` : `@${tr.username}`,
        };
      });
      if (ids.length) {
        localStorage.setItem('afterimage.localTraces', JSON.stringify(lt));
        if (window.__AI?.T) Object.assign(window.__AI.T, lt);
      }
      return ids;
    }

    async function runFollow(targetUid, btn) {
      if (!targetUid) return;
      try {
        const r = await fetch('/api/social/follow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target_uid: targetUid }),
        });
        if (r.status === 401) {
          if (typeof window.__AI_OPEN_AUTH === 'function') window.__AI_OPEN_AUTH('login');
          else document.querySelector('header .auth-btn')?.click();
          return;
        }
        const j = await r.json().catch(() => null);
        if (!j?.ok) return;
        syncFollowUI(targetUid, Boolean(j.following), typeof j.follower_count === 'number' ? j.follower_count : undefined);
        haptic('tick');
      } catch {}
    }

    function runSave(tr, btn) {
      if (!tr) return;
      if (btn) btn.disabled = true;
      try {
        const ids = copyTrailLocally(tr);
        if (ids.length) {
          const seqs = JSON.parse(localStorage.getItem('afterimage.sequences') || '[]');
          const title = `${tr.title} (@${tr.username})`;
          if (!seqs.some((s) => s?.title === title)) {
            seqs.push({ title, items: ids, at: Date.now(), visibility: 'private' });
            localStorage.setItem('afterimage.sequences', JSON.stringify(seqs));
            fetch('/api/trails', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ trails: seqs }),
            }).catch(() => {});
          }
        }
      } catch {}
      fetch('/api/social/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trail_id: tr.id }),
      }).catch(() => {});
      if (btn) btn.textContent = 'Saved to Trails';
      haptic('tick');
    }

    function runDrift(tr, traceIdx) {
      if (!tr) return;
      try {
        const ids = copyTrailLocally(tr);
        if (!ids.length) return;
        const i = clamp(Number(traceIdx) || 0, 0, ids.length - 1);
        closeFocus();
        closeModal();
        window.__AI_BRANCH_FROM?.(ids[i], tr.traces[i]?.title || tr.title);
      } catch {}
    }

    card.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const followBtn = ev.target.closest('button[data-act="follow"]');
      if (followBtn) {
        runFollow(followBtn.dataset.uid || focus?.tr?.uid, followBtn);
        return;
      }
      const profBtn = ev.target.closest('[data-act="profile"]');
      if (profBtn) {
        const tr = focus?.tr;
        haptic('tick');
        openProfileWindow({
          uid: profBtn.dataset.uid || tr?.uid,
          username: profBtn.dataset.username || tr?.username,
          avatar: tr?.avatar || null,
          follower_count: tr?.follower_count || 0,
          is_following: Boolean(tr?.is_following),
        });
        return;
      }
      const row = ev.target.closest('button[data-open-trace]');
      if (row && focus?.tr) {
        haptic('tick');
        openTrailWindow(focus.tr, { far: focus.far, focusTraceIdx: Number(row.dataset.openTrace) || 0 });
        return;
      }
      const openBtn = ev.target.closest('[data-act="open-trail"]');
      if (openBtn && focus?.tr) {
        haptic('tick');
        openTrailWindow(focus.tr, { far: focus.far });
      }
    });
    card.addEventListener('pointerover', (ev) => {
      const row = ev.target.closest('button[data-open-trace]');
      const idx = row ? Number(row.dataset.openTrace) : -1;
      satellites.forEach((g, i) => g.classList.toggle('is-hot', i === idx - 1));
      if (focus) focus.el.classList.toggle('is-hot', idx === 0);
    });
    card.addEventListener('pointerenter', () => clearTimeout(closeTimer));
    card.addEventListener('pointerleave', () => {
      satellites.forEach((g) => g.classList.remove('is-hot'));
      focus?.el.classList.remove('is-hot');
      hoverOut();
    });

    /* Modal click + scroll isolation */
    modalBackdrop.addEventListener('click', (ev) => {
      if (ev.target === modalBackdrop) closeModal();
    });
    modalBackdrop.addEventListener('wheel', (ev) => ev.stopPropagation(), { passive: true });
    modalBackdrop.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    modal.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const closeBtn = ev.target.closest('[data-act="close"]');
      if (closeBtn) { closeModal(); return; }

      const backProf = ev.target.closest('[data-act="back-profile"]');
      if (backProf && modalState?.backProfile) {
        haptic('tick');
        openProfileWindow(modalState.backProfile, { backTrail: null });
        return;
      }

      const backTr = ev.target.closest('[data-act="back-trail"]');
      if (backTr && modalState?.backTrail) {
        haptic('tick');
        openTrailWindow(modalState.backTrail, { backProfile: null });
        return;
      }

      const followBtn = ev.target.closest('button[data-act="follow"]');
      if (followBtn) {
        runFollow(followBtn.dataset.uid, followBtn);
        return;
      }

      const saveBtn = ev.target.closest('button[data-act="save"]');
      if (saveBtn && modalState?.trail) {
        runSave(modalState.trail, saveBtn);
        return;
      }

      const driftBtn = ev.target.closest('button[data-act="drift"]');
      if (driftBtn && modalState?.trail) {
        haptic('mid');
        runDrift(modalState.trail, driftBtn.dataset.trace);
        return;
      }

      const profBtn = ev.target.closest('[data-act="profile"]');
      if (profBtn) {
        haptic('tick');
        const tr = modalState?.trail || null;
        openProfileWindow({
          uid: profBtn.dataset.uid || tr?.uid,
          username: profBtn.dataset.username || tr?.username,
          avatar: tr?.avatar || null,
          follower_count: tr?.follower_count || 0,
          is_following: Boolean(tr?.is_following),
        }, { backTrail: tr });
        return;
      }

      const trCard = ev.target.closest('button[data-open-profile-trail]');
      if (trCard && modalState?.view === 'profile') {
        const idx = Number(trCard.dataset.openProfileTrail);
        const chosen = modalState.profile?.trails?.[idx];
        if (chosen) {
          haptic('tick');
          openTrailWindow(chosen, { backProfile: modalState.profile });
        }
      }
    });

    /* ── Per-frame placement ──────────────────────────────────── */
    function frame(now) {
      const active = layer === 'social' && isCosmos();
      if (!active) { rafId = 0; return; }
      rafId = requestAnimationFrame(frame);
      if (document.hidden) { lastT = now; return; }
      let dt = (now - lastT) / 1000;
      lastT = now;
      if (!(dt > 0) || dt > 0.05) dt = 0.016;

      readSky();
      const { cx, cy, ext, zoom } = skyState;
      const W = window.innerWidth, H = window.innerHeight;
      sky.style.setProperty('--z', Math.min(1.42, Math.pow(zoom, 0.24)).toFixed(3));
      meDot.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      if (!nodes.length) {
        if (pickerOpen && !isPhone()) positionMePicker();
        return;
      }
      const targets = nodes.map((n, i) => targetFor(n, i));
      relax(targets);
      // Arrangement changes glide; ordinary frames track the camera zoom & pan 1:1
      const ease = 1 - Math.exp(-dt * (now < glideUntil ? 4.2 : 18));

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
          const out = 34 * Math.min(1.5, Math.pow(zoom, 0.35));
          p.x = zoom > 1.08 ? mx + (dx / d) * out : Math.max(40, Math.min(W - 40, mx + (dx / d) * out));
          p.y = zoom > 1.08 ? my + (dy / d) * out : Math.max(100, Math.min(H - 132, my + (dy / d) * out));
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
      if (pickerOpen && !isPhone()) positionMePicker();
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
        myServerPublicTrails = Array.isArray(data?.myPublicTrails) ? data.myPublicTrails : [];
        build(trails);
        if (pinnedLens) applyCenterLens(pinnedLens);
        setStatus(nodes.length ? '' : 'No public trails yet. Set one of yours to Public in Trails and it will show up here for others.');
      } catch {
        clearTimeout(slow);
        if (seq === loadSeq) setStatus('Social needs a connection. Your own sky still works offline.');
      }
    }

    function setLayer(next) {
      layer = next === 'social' ? 'social' : 'personal';
      toggle.querySelectorAll('button[data-layer]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.layer === layer)));
      placeThumb();
      const on = layer === 'social' && isCosmos();
      document.body.classList.toggle('ai-social-active', on);
      if (on) {
        bloomCenterDot();
        load();
        return;
      }
      loadSeq++;
      closeFocus();
      closeMePicker();
      closeModal();
      pinnedLens = null;
      previewLens = null;
      document.body.classList.remove('ai-soc-lens-active');
      updateMeDotLabel();
      setEcho(null);
      setStatus('');
      setCount(0);
      clearTimeout(meBloomTimer);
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
    toggle.addEventListener('pointerdown', (ev) => ev.stopPropagation());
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
      if (pickerOpen && !ev.target.closest('#ai-me-picker, #ai-social-me')) closeMePicker();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (modalState) { ev.stopPropagation(); closeModal(); return; }
        if (pickerOpen) { ev.stopPropagation(); closeMePicker(); return; }
        if (focus) { ev.stopPropagation(); closeFocus(); }
      }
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
