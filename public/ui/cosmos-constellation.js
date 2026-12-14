// Cosmos Constellation — Cursor-Only White Filaments + Live Trail-Aware Anti-Clutter System
// 1. Cursor-only white filaments: connect strictly through the mouse cursor when zoomed in (Titles -> Words),
//    with relative density & proximity brightness (your pre-artifact logic, preserved 1:1).
// 2. Live Trail-Aware Cosmos (Anti-Clutter):
//    - Single-trail focus rule: at most ONE trail path is ever illuminated at a time (never a tangled web).
//    - Default ("Auto"): zero clutter at rest; hovering any star that belongs to a saved trail smoothly
//      illuminates ONLY that trail's warm amber sequence (1 -> 2 -> 3) with a traveling light pulse and
//      gently dims unrelated stars.
//    - Compact "Trail" glass dropdown in #cosmos-head lets you lock a single trail, stay on Auto, or turn Off.
//    - Zoom-aware density: subtle whisper thread at Regions; sharper path + tiny step numbers at Titles/Words.
(() => {
  const WHITE = [255, 255, 255];
  const AMBER = [242, 166, 90];
  const IVORY = [255, 244, 226];

  function parseTransformXY(tr) {
    if (!tr || tr === 'none') return null;
    const i = tr.indexOf('(');
    if (i === -1) return null;
    const comma = tr.indexOf(',', i + 1);
    if (comma === -1) return null;
    const x = parseFloat(tr.slice(i + 1, comma));
    const y = parseFloat(tr.slice(comma + 1));
    return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
  }

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

  // Animated white filament extending smoothly from the cursor (A) toward star (B)
  function drawAnimatedLink(ctx, ax, ay, bx, by, alpha, width, progress, padA = 2, padB = 8) {
    if (progress <= 0.01 || alpha < 0.006) return;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len <= padA + padB + 4) return;
    const ux = dx / len;
    const uy = dy / len;
    const sx = ax + ux * padA;
    const sy = ay + uy * padA;
    const span = len - padA - padB;
    const ex = sx + ux * span * progress;
    const ey = sy + uy * span * progress;

    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0, rgb(WHITE, alpha * 0.85));
    grad.addColorStop(0.55, rgb(WHITE, alpha));
    grad.addColorStop(1, rgb(WHITE, alpha * (0.35 + 0.55 * progress)));

    // Subtle luminous outer bloom (thinner & lower opacity)
    ctx.strokeStyle = grad;
    ctx.lineWidth = width * 2.0;
    ctx.globalAlpha = Math.min(0.22, 0.06 + alpha * 0.28);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Crisp fine white hairline core
    ctx.lineWidth = width;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Draw a calm, warm amber sequenced trail segment (A -> B) with a subtle traveling light pulse
  function drawTrailSegment(ctx, ax, ay, bx, by, alpha, pulsePhase) {
    if (alpha < 0.008) return;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 16) return;
    const ux = dx / len;
    const uy = dy / len;
    const sx = ax + ux * 10;
    const sy = ay + uy * 10;
    const ex = bx - ux * 10;
    const ey = by - uy * 10;

    // Soft subtle curve perpendicular to chord so overlapping chords breathe
    const mx = (sx + ex) * 0.5 - uy * Math.min(18, len * 0.055);
    const my = (sy + ey) * 0.5 + ux * Math.min(18, len * 0.055);

    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0, rgb(AMBER, alpha * 0.72));
    grad.addColorStop(0.5, rgb(IVORY, alpha));
    grad.addColorStop(1, rgb(AMBER, alpha * 0.82));

    // Soft amber halo
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = Math.min(0.18, alpha * 0.42);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    // Crisp fine amber-ivory filament
    ctx.lineWidth = 0.95;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    // Traveling light spark along the quadratic curve (shows trail direction 1 -> 2 -> 3)
    if (pulsePhase >= 0 && pulsePhase <= 1) {
      const t = pulsePhase;
      const it = 1 - t;
      const px = it * it * sx + 2 * it * t * mx + t * t * ex;
      const py = it * it * sy + 2 * it * t * my + t * t * ey;
      const sparkAlpha = Math.sin(t * Math.PI) * Math.min(0.85, alpha * 2.1);
      if (sparkAlpha > 0.02) {
        const rg = ctx.createRadialGradient(px, py, 0, px, py, 7);
        rg.addColorStop(0, rgb(IVORY, sparkAlpha));
        rg.addColorStop(0.45, rgb(AMBER, sparkAlpha * 0.55));
        rg.addColorStop(1, rgb(AMBER, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTrailStepPip(ctx, x, y, stepNum, alpha) {
    if (alpha < 0.05) return;
    ctx.save();
    const ox = x + 13;
    const oy = y - 13;
    ctx.fillStyle = `rgba(11, 12, 20, ${(0.84 * alpha).toFixed(3)})`;
    ctx.strokeStyle = rgb(AMBER, 0.55 * alpha);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox, oy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = rgb(IVORY, 0.92 * alpha);
    ctx.font = '500 9px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(stepNum), ox, oy + 0.5);
    ctx.restore();
  }

  function boot() {
    const space = document.getElementById('space');
    if (!space || document.getElementById('ai-constellation')) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'ai-constellation';
    canvas.setAttribute('aria-hidden', 'true');
    space.insertAdjacentElement('afterend', canvas);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1;
    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let rawX = W / 2, rawY = H / 2;
    let curX = W / 2, curY = H / 2;
    let grip = 0, targetGrip = 0;

    // Live Trails State (Anti-Clutter Single-Trail Focus)
    // trailMode: 'auto' (hover star to illuminate its trail) | 'off' | number (locked trail index)
    let trailMode = 'auto';
    let trails = [];
    let hoveredStarId = null;
    let activeTrailIdx = -1;
    let trailFade = 0; // smooth 0..1 opacity for the currently highlighted trail

    function loadTrails() {
      let list = null;
      try {
        const raw = localStorage.getItem('afterimage.sequences');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) list = parsed;
        }
      } catch {}
      if (!list && Array.isArray(window.__AI?.SEQ)) list = window.__AI.SEQ;
      trails = (list || [])
        .map((tr, idx) => ({
          idx,
          title: String(tr?.title || `Trail ${idx + 1}`).trim(),
          items: Array.isArray(tr?.items) ? tr.items.filter(Boolean) : [],
        }))
        .filter((tr) => tr.items.length >= 2);

      if (typeof trailMode === 'number' && !trails.some((t) => t.idx === trailMode)) {
        trailMode = 'auto';
      }
      syncTrailPickerUI();
    }

    // Compact "Trail" glass dropdown pill inside #cosmos-head (matches "Show" pill 1:1)
    function syncTrailPickerUI() {
      const head = document.getElementById('cosmos-head');
      const sr = head?.shadowRoot;
      if (!sr) return;
      const fctl = sr.querySelector('.fctl');
      if (!fctl) return;

      if (!sr.getElementById('ai-cosmos-trail-style')) {
        const st = document.createElement('style');
        st.id = 'ai-cosmos-trail-style';
        st.textContent = `
          #aiTrailWrap { display: inline-flex; align-items: center; gap: 10px; pointer-events: auto; position: relative; }
          #aiTrailWrap[hidden] { display: none !important; }
          #aiTrailBtn {
            display: inline-flex; align-items: center; gap: 7px;
            padding: 7px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14);
            background: linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02));
            -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
            color: var(--retina, #ece7df); font: 400 13.5px/1 var(--f-read, Literata, Georgia, serif);
            cursor: pointer; transition: border-color .2s, color .2s, background .2s;
            max-width: 190px;
          }
          #aiTrailBtn:hover { border-color: rgba(242,166,90,0.45); }
          #aiTrailBtn[data-locked="true"] {
            border-color: rgba(242,166,90,0.52);
            color: #fff4e2;
            background: linear-gradient(135deg, rgba(242,166,90,0.16), rgba(14,14,22,0.65));
          }
          #aiTrailBtn .t-dot {
            width: 6px; height: 6px; border-radius: 50%; flex: none;
            background: rgba(242,166,90,0.75); box-shadow: 0 0 6px rgba(242,166,90,0.55);
          }
          #aiTrailBtn[data-off="true"] .t-dot { background: rgba(168,165,180,0.4); box-shadow: none; }
          #aiTrailBtn .t-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          #aiTrailMenu {
            position: absolute; top: calc(100% + 8px); left: 0; z-index: 40;
            min-width: 210px; max-width: 260px; padding: 6px; border-radius: 14px;
            background: rgba(12, 13, 22, 0.95); border: 1px solid rgba(255,255,255,0.14);
            box-shadow: 0 16px 40px rgba(0,0,0,0.62); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
            display: flex; flex-direction: column; gap: 2px;
          }
          #aiTrailMenu[hidden] { display: none !important; }
          #aiTrailMenu button {
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            width: 100%; text-align: left; border: 0; border-radius: 9px; padding: 8px 10px;
            background: transparent; color: rgba(236,231,223,0.78);
            font: 400 13px/1.25 var(--f-ui, system-ui, sans-serif); cursor: pointer;
            transition: background .14s, color .14s;
          }
          #aiTrailMenu button:hover { background: rgba(255,255,255,0.07); color: #fff; }
          #aiTrailMenu button[aria-selected="true"] { background: rgba(242,166,90,0.15); color: #ffd49e; }
          #aiTrailMenu button .t-meta { font-size: 11px; color: rgba(168,165,180,0.6); flex: none; }
          #aiTrailMenu button .t-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        `;
        sr.appendChild(st);
      }

      let wrap = sr.getElementById('aiTrailWrap');
      if (!wrap) {
        wrap = document.createElement('span');
        wrap.id = 'aiTrailWrap';
        wrap.innerHTML = `<span>Trail</span><button type="button" id="aiTrailBtn" aria-haspopup="listbox" aria-expanded="false"><span class="t-dot"></span><span class="t-lbl">Auto</span><span style="opacity:.65;font-size:10px">▾</span></button><div id="aiTrailMenu" role="listbox" hidden></div>`;
        fctl.appendChild(wrap);

        const btn = wrap.querySelector('#aiTrailBtn');
        const menu = wrap.querySelector('#aiTrailMenu');
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const open = menu.hidden;
          menu.hidden = !open;
          btn.setAttribute('aria-expanded', String(open));
        });
        document.addEventListener('click', (ev) => {
          const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
          if (!path.includes(wrap)) {
            menu.hidden = true;
            btn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      // Anti-clutter: hide the Trail pill entirely if user has no multi-star trails yet
      wrap.hidden = trails.length === 0;
      if (wrap.hidden) return;

      const btn = wrap.querySelector('#aiTrailBtn');
      const lbl = btn.querySelector('.t-lbl');
      const menu = wrap.querySelector('#aiTrailMenu');

      const lockedTrail = typeof trailMode === 'number' ? trails.find((t) => t.idx === trailMode) : null;
      lbl.textContent = trailMode === 'off' ? 'Off' : lockedTrail ? lockedTrail.title : 'Auto';
      btn.dataset.locked = lockedTrail ? 'true' : 'false';
      btn.dataset.off = trailMode === 'off' ? 'true' : 'false';

      const opts = [
        { val: 'auto', name: 'Auto (on hover)', meta: 'calm' },
        ...trails.map((t) => ({ val: String(t.idx), name: t.title, meta: `${t.items.length}` })),
        { val: 'off', name: 'Off', meta: '' },
      ];
      menu.innerHTML = opts
        .map((o) => {
          const sel = String(trailMode) === o.val;
          return `<button type="button" role="option" data-val="${o.val}" aria-selected="${sel}"><span class="t-name">${o.name.replace(/[<>&"]/g, '')}</span>${o.meta ? `<span class="t-meta">${o.meta}</span>` : ''}</button>`;
        })
        .join('');

      menu.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const v = b.dataset.val;
          trailMode = v === 'auto' || v === 'off' ? v : Number(v);
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          syncTrailPickerUI();
        });
      });
    }

    window.addEventListener('pointermove', (e) => {
      rawX = e.clientX;
      rawY = e.clientY;
      // Only retract when directly hovering interactive UI widgets (not the empty #cosmos-head overlay)
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
      const overUI = path.some((el) => (
        el && el.matches && el.matches('.dock, header, #trail, .fctl .slide, .fctl .dd, #headSearch, #aiTrailWrap, #aiTrailBtn, #aiTrailMenu')
      ));
      targetGrip = overUI ? 0 : 1;

      // Track hovered .thought star for Auto single-trail illumination
      const starEl = path.find((el) => el && el.classList && el.classList.contains('thought'));
      hoveredStarId = starEl?.dataset?.id || null;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { targetGrip = 0; hoveredStarId = null; }, { passive: true });
    window.addEventListener('blur', () => { targetGrip = 0; hoveredStarId = null; }, { passive: true });

    // Per-star smooth draw-in & retract state
    const starAnim = new WeakMap(); // el -> { prog: 0..1, hover: 0..1 }

    let curCursorReach = 200;
    let zoomGate = 0;
    let lastT = performance.now();
    let rafId = 0;
    let running = false;

    function countSavedKeeps() {
      const T = window.__AI?.T;
      if (!T) return 0;
      let k = 0;
      for (const id in T) if (T[id]?.mine) k++;
      return k;
    }

    function getZoomFraction() {
      const head = document.getElementById('cosmos-head');
      const slider = head?.shadowRoot?.querySelector('input[type="range"]');
      if (slider) {
        const min = parseFloat(slider.min);
        const max = parseFloat(slider.max);
        const val = parseFloat(slider.value);
        if (Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(val) && max > min) {
          return clamp01((val - min) / (max - min));
        }
      }
      const dist = document.body.dataset.distance;
      if (dist === 'words') return 1;
      if (dist === 'titles') return 0.62;
      return 0;
    }

    function clearTrailDimming(els) {
      for (let i = 0; i < els.length; i++) {
        if (els[i].dataset.trailDim) delete els[i].dataset.trailDim;
        if (els[i].dataset.trailLit) delete els[i].dataset.trailLit;
      }
    }

    function step(now) {
      if (!running) { rafId = 0; return; }
      rafId = requestAnimationFrame(step);
      if (document.hidden) return;

      let dt = (now - lastT) / 1000;
      lastT = now;
      if (!Number.isFinite(dt) || dt < 0) dt = 0;
      if (dt > 0.05) dt = 0.05;

      const isCosmos = document.body.dataset.view === 'cosmos';
      canvas.dataset.active = isCosmos ? 'true' : 'false';
      const thoughtsEl = document.getElementById('thoughts');
      const els = thoughtsEl ? thoughtsEl.querySelectorAll('.thought') : [];

      if (!isCosmos) {
        clearTrailDimming(els);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        return;
      }

      // Zoom gate for cursor filaments: ONLY connect once zoomed in past Regions (Titles -> Words)
      const zFrac = getZoomFraction();
      const targetZoomGate = smoothstep(0.24, 0.52, zFrac);
      zoomGate += (targetZoomGate - zoomGate) * (1 - Math.exp(-dt * 6));

      grip += (targetGrip - grip) * (1 - Math.exp(-dt * 5));
      const pEase = 1 - Math.exp(-dt * 18);
      curX += (rawX - curX) * pEase;
      curY += (rawY - curY) * pEase;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const nodes = [];
      const byId = new Map();
      let visibleKeepCount = 0;
      let activeStarCount = 0;

      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (el.hidden) continue;
        const xy = parseTransformXY(el.style.transform);
        if (!xy) continue;
        const [x, y] = xy;
        if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
        const isKeep = !el.classList.contains('unkept');
        const isDim = el.classList.contains('dim');
        if (!isDim) {
          activeStarCount++;
          if (isKeep) visibleKeepCount++;
        }
        let st = starAnim.get(el);
        if (!st) {
          st = { prog: 0, hover: 0 };
          starAnim.set(el, st);
        }
        const dx = curX - x;
        const dy = curY - y;
        const node = { el, id: el.dataset.id || null, x, y, isKeep, isDim, st, d2: dx * dx + dy * dy };
        nodes.push(node);
        if (node.id) byId.set(node.id, node);
      }
      if (nodes.length === 0) return;

      // ── LAYER 1: Live Single-Trail Illumination (Anti-Clutter System) ──
      let targetTrail = null;
      if (trailMode !== 'off' && trails.length > 0) {
        if (typeof trailMode === 'number') {
          targetTrail = trails.find((t) => t.idx === trailMode) || null;
        } else if (hoveredStarId) {
          // Auto mode: illuminate ONLY the trail containing the currently hovered star (preferring most recent)
          for (let k = trails.length - 1; k >= 0; k--) {
            if (trails[k].items.includes(hoveredStarId)) {
              targetTrail = trails[k];
              break;
            }
          }
        }
      }

      if (targetTrail) {
        activeTrailIdx = targetTrail.idx;
        trailFade += (1 - trailFade) * (1 - Math.exp(-dt * 7.5));
      } else {
        trailFade += (0 - trailFade) * (1 - Math.exp(-dt * 5.5));
        if (trailFade < 0.01) activeTrailIdx = -1;
      }

      const drawTrail = activeTrailIdx >= 0 ? trails.find((t) => t.idx === activeTrailIdx) : null;
      if (drawTrail && trailFade > 0.015) {
        const pts = [];
        const litIds = new Set();
        for (let k = 0; k < drawTrail.items.length; k++) {
          const id = drawTrail.items[k];
          const nd = byId.get(id);
          if (nd) {
            pts.push({ node: nd, step: k + 1 });
            litIds.add(id);
          }
        }

        // Gently dim unrelated stars while a trail is actively highlighted (anti-clutter)
        const shouldDim = trailFade > 0.18 && pts.length >= 2;
        for (let i = 0; i < els.length; i++) {
          const el = els[i];
          const id = el.dataset.id;
          if (shouldDim && id && !litIds.has(id)) {
            el.dataset.trailDim = 'true';
            delete el.dataset.trailLit;
          } else if (shouldDim && id && litIds.has(id)) {
            el.dataset.trailLit = 'true';
            delete el.dataset.trailDim;
          } else {
            delete el.dataset.trailDim;
            delete el.dataset.trailLit;
          }
        }

        if (pts.length >= 2) {
          // Zoom-aware intensity: whisper-soft at Regions, clearer at Titles/Words
          const baseTrailAlpha = (0.20 + zFrac * 0.22) * trailFade;
          const segCount = pts.length - 1;
          // Continuous traveling pulse along the entire trail sequence (1 -> 2 -> ... -> N)
          const cycle = ((now * 0.00055) % (segCount + 0.6));

          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (let s = 0; s < segCount; s++) {
            const a = pts[s].node;
            const b = pts[s + 1].node;
            const localPulse = cycle - s;
            drawTrailSegment(ctx, a.x, a.y, b.x, b.y, baseTrailAlpha, localPulse);
          }

          // Only show tiny numbered step pips when zoomed past Regions (zero clutter zoomed out)
          const pipAlpha = smoothstep(0.30, 0.58, zFrac) * trailFade;
          if (pipAlpha > 0.05) {
            ctx.globalCompositeOperation = 'source-over';
            for (let s = 0; s < pts.length; s++) {
              drawTrailStepPip(ctx, pts[s].node.x, pts[s].node.y, pts[s].step, pipAlpha);
            }
          }
        }
      } else {
        clearTrailDimming(els);
      }

      // ── LAYER 2: Pre-Artifact Cursor-Only White Filaments (Preserved 1:1) ──
      const activeGrip = grip * zoomGate;
      if (activeGrip < 0.01) {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        return;
      }

      const totalKeeps = Math.max(visibleKeepCount, countSavedKeeps());
      const effectiveCount = activeStarCount * 0.65 + totalKeeps * 1.35;
      const growth = clamp01(Math.log1p(Math.max(0, effectiveCount - 1)) / Math.log1p(48));
      const minDim = Math.min(W, H);

      const visibleActive = nodes.filter((n) => !n.isDim);
      const pool = visibleActive.length > 0 ? visibleActive : nodes;
      const isFilteredSparse = visibleActive.length > 0 && visibleActive.length <= 4;

      let meanGap = minDim * (isFilteredSparse ? 0.46 : 0.22);
      if (pool.length >= 2) {
        let sumMin = 0;
        for (let i = 0; i < pool.length; i++) {
          let best = Infinity;
          for (let j = 0; j < pool.length; j++) {
            if (i === j) continue;
            const d = Math.hypot(pool[i].x - pool[j].x, pool[i].y - pool[j].y);
            if (d < best) best = d;
          }
          if (Number.isFinite(best)) sumMin += best;
        }
        meanGap = sumMin / pool.length;
      }

      const baseReach = minDim * (0.18 + growth * 0.14) * (1.0 + zFrac * 0.45);
      const sparseFloor = isFilteredSparse ? minDim * 0.46 : 0;
      const targetCursorReach = Math.min(minDim * 0.78, Math.max(baseReach, meanGap * 0.92, sparseFloor));
      curCursorReach += (targetCursorReach - curCursorReach) * (1 - Math.exp(-dt * 4.5));
      const cr2 = curCursorReach * curCursorReach;

      const relRatio = 0.22 - zFrac * 0.08;
      const maxLinks = Math.min(pool.length, Math.max(2, Math.min(3, Math.round(pool.length * relRatio))));

      const candidates = pool
        .filter((n) => n.d2 <= cr2 && zoomGate > 0.04)
        .sort((a, b) => a.d2 - b.d2);
      const selected = new Set(candidates.slice(0, maxLinks));

      const inEase = 1 - Math.exp(-dt * 12);
      const outEase = 1 - Math.exp(-dt * 7.5);

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isPicked = selected.has(n);
        const dist = Math.sqrt(n.d2);
        const prox = isPicked ? clamp01(1 - dist / Math.max(1, curCursorReach)) : 0;
        const targetHover = isPicked ? Math.pow(prox, 1.15) * activeGrip : 0;
        const targetProg = isPicked ? 1 : 0;

        n.st.hover += (targetHover - n.st.hover) * (isPicked ? inEase : outEase);
        n.st.prog += (targetProg - n.st.prog) * (isPicked ? inEase : outEase);

        if (n.st.prog > 0.015 && n.st.hover > 0.005) {
          const alpha = Math.min(0.44, (0.04 + n.st.hover * 0.40) * n.st.prog);
          const lineW = 0.5 + n.st.hover * 0.45;
          drawAnimatedLink(ctx, curX, curY, n.x, n.y, alpha, lineW, n.st.prog, 2, 8);
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function syncRunning() {
      const want = document.body.dataset.view === 'cosmos';
      canvas.dataset.active = want ? 'true' : 'false';
      if (want) {
        loadTrails();
        if (!running) {
          running = true;
          lastT = performance.now();
          rafId = requestAnimationFrame(step);
        }
      } else if (running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
        const els = document.getElementById('thoughts')?.querySelectorAll('.thought') || [];
        clearTrailDimming(els);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
      }
    }

    window.addEventListener('ai:trails-updated', loadTrails);
    window.addEventListener('storage', (ev) => {
      if (ev.key === 'afterimage.sequences') loadTrails();
    });
    window.addEventListener('ai:node', () => setTimeout(loadTrails, 120));

    // Retry injecting the Trail pill once #cosmos-head shadowRoot mounts
    const headRetry = setInterval(() => {
      syncTrailPickerUI();
      if (document.getElementById('cosmos-head')?.shadowRoot?.getElementById('aiTrailWrap')) {
        clearInterval(headRetry);
      }
    }, 250);

    loadTrails();
    syncRunning();
    const obs = new MutationObserver(syncRunning);
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
