// Cosmos Constellation — Cursor-Only, Relative-Density Animated Constellation
// Stars connect strictly through the mouse cursor (no star-to-star mesh triangles).
// Line count & reach are relative to visible stars on screen, zoom depth, and Keeps/Stars count,
// so zooming in deep keeps connections sparse, calm, and never absolute/cluttered.
(() => {
  const WHITE = [255, 255, 255];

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

    window.addEventListener('pointermove', (e) => {
      rawX = e.clientX;
      rawY = e.clientY;
      // Only retract when directly hovering interactive UI widgets (not the empty #cosmos-head overlay)
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
      const overUI = path.some((el) => (
        el && el.matches && el.matches('.dock, header, #trail, .fctl .slide, .fctl .dd, #headSearch, #ai-cosmos-rail, .ai-rail-pill, .ai-rail-pop, #ai-cosmos-layer-toggle, #ai-social-card, .ai-soc-star')
      ));
      targetGrip = overUI ? 0 : 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { targetGrip = 0; }, { passive: true });
    window.addEventListener('blur', () => { targetGrip = 0; }, { passive: true });

    // Per-star smooth draw-in & retract state
    const starAnim = new WeakMap(); // el -> { prog: 0..1, hover: 0..1 }

    let curCursorReach = 200;
    let zoomGate = 0;
    let lastT = performance.now();
    let lastDeclutter = 0;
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
      const railSlider = document.querySelector('#ai-cosmos-rail .ai-rail-slider');
      const head = document.getElementById('cosmos-head');
      const slider = railSlider || head?.shadowRoot?.querySelector('input[type="range"]');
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
      if (!isCosmos) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        return;
      }

      // Connect at all Cosmos zoom levels (subtle at Regions, full intensity when zoomed in)
      const zFrac = getZoomFraction();
      const targetZoomGate = 0.78 + 0.22 * smoothstep(0.05, 0.55, zFrac);
      zoomGate += (targetZoomGate - zoomGate) * (1 - Math.exp(-dt * 6));

      grip += (targetGrip - grip) * (1 - Math.exp(-dt * 5));
      const pEase = 1 - Math.exp(-dt * 18);
      curX += (rawX - curX) * pEase;
      curY += (rawY - curY) * pEase;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const thoughtsEl = document.getElementById('thoughts');
      const els = thoughtsEl ? thoughtsEl.querySelectorAll('.thought') : [];
      const distMode = document.body.dataset.distance;

      // Center-zone + anti-clash update for Words zoom, and single closest-to-centre short label for Titles zoom (~6Hz, zero reflows)
      if (now - lastDeclutter >= 160) {
        lastDeclutter = now;
        const shortenTitle = (raw) => {
          const clean = String(raw || '').replace(/\s+/g, ' ').trim();
          if (!clean) return '';
          const parts = clean.split(' ');
          let out = parts.slice(0, 3).join(' ');
          if (out.length > 14) out = clean.slice(0, 10).trimEnd() + '…';
          else if (parts.length > 3) out += '…';
          return out;
        };
        if (distMode === 'titles') {
          const cx = W * 0.5;
          const cy = H * 0.5;
          let best = null;
          let bestScore = Infinity;
          for (let i = 0; i < els.length; i++) {
            const el = els[i];
            if (el.dataset.center) delete el.dataset.center;
            if (el.dataset.clash) delete el.dataset.clash;
            const spanEl = el.querySelector(':scope > span');
            if (spanEl && spanEl.dataset.short) delete spanEl.dataset.short;
            if (el.hidden) continue;
            const xy = parseTransformXY(el.style.transform);
            if (!xy) continue;
            const [x, y] = xy;
            if (x < 0 || x > W || y < 0 || y > H) continue;
            const titleText = spanEl?.querySelector('.title')?.textContent || '';
            if (!titleText.trim()) continue;
            const isDim = el.classList.contains('dim');
            const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
            const score = isDim ? d2 + (W * W + H * H) : d2;
            if (score < bestScore) {
              bestScore = score;
              best = { el, spanEl, titleText };
            }
          }
          if (best && best.spanEl) {
            best.el.dataset.center = '1';
            best.spanEl.dataset.short = shortenTitle(best.titleText);
          }
        } else if (distMode === 'words') {
          const cx = W * 0.5;
          const cy = H * 0.5;
          const radX = Math.max(180, W * 0.34);
          const radY = Math.max(150, H * 0.36);
          const candidates = [];
          for (let i = 0; i < els.length; i++) {
            const el = els[i];
            const spanEl = el.querySelector(':scope > span');
            if (spanEl && spanEl.dataset.short) delete spanEl.dataset.short;
            if (el.hidden) continue;
            const xy = parseTransformXY(el.style.transform);
            if (!xy) continue;
            const [x, y] = xy;
            const nx = (x - cx) / radX;
            const ny = (y - cy) / radY;
            const normD2 = nx * nx + ny * ny;
            if (normD2 <= 1.0) {
              candidates.push({ el, x, y, normD2, isDim: el.classList.contains('dim') });
            } else {
              if (el.dataset.center) delete el.dataset.center;
              if (el.dataset.clash !== '1') el.dataset.clash = '1';
            }
          }
          candidates.sort((a, b) => {
            if (a.isDim !== b.isDim) return a.isDim ? 1 : -1;
            return a.normD2 - b.normD2;
          });
          const placed = [];
          const boxW = 195;
          const boxH = 54;
          for (let i = 0; i < candidates.length; i++) {
            const n = candidates[i];
            const lx = n.x;
            const ly = n.y + 30;
            let clash = false;
            for (let j = 0; j < placed.length; j++) {
              if (Math.abs(lx - placed[j].x) < boxW && Math.abs(ly - placed[j].y) < boxH) {
                clash = true;
                break;
              }
            }
            if (clash) {
              if (n.el.dataset.center) delete n.el.dataset.center;
              if (n.el.dataset.clash !== '1') n.el.dataset.clash = '1';
            } else {
              if (n.el.dataset.center !== '1') n.el.dataset.center = '1';
              if (n.el.dataset.clash) delete n.el.dataset.clash;
              placed.push({ x: lx, y: ly });
            }
          }
        } else {
          for (let i = 0; i < els.length; i++) {
            const el = els[i];
            const spanEl = el.querySelector(':scope > span');
            if (spanEl && spanEl.dataset.short) delete spanEl.dataset.short;
            if (el.dataset.center) delete el.dataset.center;
            if (el.dataset.clash) delete el.dataset.clash;
          }
        }
      }

      const activeGrip = grip * zoomGate;
      if (activeGrip < 0.01) return;

      const nodes = [];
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
        nodes.push({ el, x, y, isKeep, isDim, st, d2: dx * dx + dy * dy });
      }
      if (nodes.length === 0) return;

      // Adaptive relative range: measures actual nearest-neighbor star spacing on screen so that
      // when zoomed in deep (stars spread farther apart in pixels), cursor reach expands naturally
      // to match the real star spacing without ever becoming an arbitrary absolute pixel radius.
      const totalKeeps = Math.max(visibleKeepCount, countSavedKeeps());
      const effectiveCount = activeStarCount * 0.65 + totalKeeps * 1.35;
      const growth = clamp01(Math.log1p(Math.max(0, effectiveCount - 1)) / Math.log1p(48));
      const minDim = Math.min(W, H);

      const visibleActive = nodes.filter((n) => !n.isDim);
      // If a Show filter leaves 0 non-dimmed stars on screen, softly fall back to dimmed stars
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

      // Relative cap: 2-3 closest stars depending on visible star density & zoom depth
      const relRatio = 0.22 - zFrac * 0.08;
      const maxLinks = Math.min(pool.length, Math.max(2, Math.min(3, Math.round(pool.length * relRatio))));

      // Pick only the closest `maxLinks` stars inside cursorReach
      const candidates = pool
        .filter((n) => n.d2 <= cr2 && zoomGate > 0.04)
        .sort((a, b) => a.d2 - b.d2);
      const selected = new Set(candidates.slice(0, maxLinks));

      const inEase = 1 - Math.exp(-dt * 12);
      const outEase = 1 - Math.exp(-dt * 7.5);

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // Draw ONLY cursor-to-star animated white lines with strong proximity-driven variable intensity
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isPicked = selected.has(n);
        const dist = Math.sqrt(n.d2);
        // Closeness 0 (at outer edge of reach) -> 1 (right on top of the star)
        const prox = isPicked ? clamp01(1 - dist / Math.max(1, curCursorReach)) : 0;
        const targetHover = isPicked ? Math.pow(prox, 1.15) * activeGrip : 0;
        const targetProg = isPicked ? 1 : 0;

        n.st.hover += (targetHover - n.st.hover) * (isPicked ? inEase : outEase);
        n.st.prog += (targetProg - n.st.prog) * (isPicked ? inEase : outEase);

        if (n.st.prog > 0.015 && n.st.hover > 0.005) {
          // Thinner, lower-opacity variable proximity lines (0.04 far -> 0.44 close)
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
      if (want && !running) {
        running = true;
        lastT = performance.now();
        rafId = requestAnimationFrame(step);
      } else if (!want && running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
      }
    }

    syncRunning();
    const obs = new MutationObserver(syncRunning);
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
