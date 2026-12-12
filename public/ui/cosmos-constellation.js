// Cosmos Constellation — Cursor-Hub Animated Constellation (Afterimage brand port of messaged.txt)
// Stars connect smoothly to the mouse cursor as you hover, and connect to each other
// through the cursor's live field with animated line draw-in/retract and balanced brightness.
// Range scales dynamically with your Keeps & Stars count.
(() => {
  const BRAND = {
    amber: [247, 165, 82],     // #f7a552 (deeper / signature amber)
    blue: [111, 208, 232],     // #6fd0e8 (kin / signature cerulean)
    gold: [255, 220, 94],      // #ffdc5e (user keep)
    coral: [255, 91, 77],      // #ff5b4d (closer)
    silver: [204, 212, 234],   // starlight silver
    warmWhite: [255, 239, 205],// #FFEBAF warm hover highlight
  };

  function parseColor(str, fallback) {
    if (!str) return fallback;
    const s = str.trim();
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
      if (h.length >= 6) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (m) return [+m[1], +m[2], +m[3]];
    return fallback;
  }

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
  const mix = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];

  // Animated filament: `progress` (0..1) extends the line smoothly from A toward B
  function drawAnimatedLink(ctx, ax, ay, bx, by, colA, colB, alpha, width, progress, padA = 0, padB = 10) {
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
    grad.addColorStop(0, rgb(colA, alpha * 0.85));
    grad.addColorStop(0.55, rgb(mix(colA, colB, 0.5), alpha));
    grad.addColorStop(1, rgb(colB, alpha * (0.35 + 0.55 * progress)));

    // Soft luminous outer bloom
    ctx.strokeStyle = grad;
    ctx.lineWidth = width * 2.6;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Crisp core hairline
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

    // Smoothly eased pointer (cursor acts as live constellation node)
    let rawX = W / 2, rawY = H / 2;
    let curX = W / 2, curY = H / 2;
    let grip = 0, targetGrip = 0;

    window.addEventListener('pointermove', (e) => {
      rawX = e.clientX;
      rawY = e.clientY;
      targetGrip = 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { targetGrip = 0; }, { passive: true });
    window.addEventListener('blur', () => { targetGrip = 0; }, { passive: true });

    // Per-star and per-pair animation state (smooth draw-in & retract)
    const starAnim = new WeakMap(); // el -> { prog: 0..1, hover: 0..1 }
    const pairAnim = new Map();     // "i:j" -> prog 0..1

    let curCursorReach = 220;
    let curPairReach = 240;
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

    // Reads live Cosmos zoom fraction (0 = Regions/wide, ~0.5 = Titles, 1 = Words/deep)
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

      // Zoom gate: ONLY connect to the cursor once zoomed in past Regions (Titles -> Words)
      const zFrac = getZoomFraction();
      const targetZoomGate = smoothstep(0.24, 0.52, zFrac);
      zoomGate += (targetZoomGate - zoomGate) * (1 - Math.exp(-dt * 6));

      // Eased cursor grip & position (smooth organic follow like messaged.txt)
      grip += (targetGrip - grip) * (1 - Math.exp(-dt * 4.5));
      const pEase = 1 - Math.exp(-dt * 18);
      curX += (rawX - curX) * pEase;
      curY += (rawY - curY) * pEase;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const activeGrip = grip * zoomGate;
      if (activeGrip < 0.01) {
        pairAnim.clear();
        return;
      }

      const thoughtsEl = document.getElementById('thoughts');
      const els = thoughtsEl ? thoughtsEl.querySelectorAll('.thought') : [];
      const nodes = [];
      let visibleKeepCount = 0;
      let activeStarCount = 0;

      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (el.hidden) continue;
        const xy = parseTransformXY(el.style.transform);
        if (!xy) continue;
        const [x, y] = xy;
        if (x < -160 || x > W + 160 || y < -160 || y > H + 160) continue;
        const isKeep = !el.classList.contains('unkept');
        const isDim = el.classList.contains('dim');
        if (!isDim) {
          activeStarCount++;
          if (isKeep) visibleKeepCount++;
        }
        const rawCol = el.style.getPropertyValue('--thought');
        const col = parseColor(rawCol, isKeep ? BRAND.gold : BRAND.blue);
        let st = starAnim.get(el);
        if (!st) {
          st = { prog: 0, hover: 0 };
          starAnim.set(el, st);
        }
        nodes.push({ id: i, el, x, y, col, isKeep, isDim, st });
      }
      if (nodes.length === 0) return;

      // Dynamic range scaling: more keeps/stars -> wider cursor & constellation reach
      const totalKeeps = Math.max(visibleKeepCount, countSavedKeeps());
      const effectiveCount = activeStarCount * 0.65 + totalKeeps * 1.35;
      const growth = clamp01(Math.log1p(Math.max(0, effectiveCount - 1)) / Math.log1p(48));
      const minDim = Math.min(W, H);

      const targetCursorReach = minDim * (0.19 + growth * 0.24);
      const targetPairReach = minDim * (0.22 + growth * 0.26);
      const rEase = 1 - Math.exp(-dt * 4.5);
      curCursorReach += (targetCursorReach - curCursorReach) * rEase;
      curPairReach += (targetPairReach - curPairReach) * rEase;

      const cr2 = curCursorReach * curCursorReach;
      const pr2 = curPairReach * curPairReach;
      const inEase = 1 - Math.exp(-dt * 9.5);
      const outEase = 1 - Math.exp(-dt * 6.5);

      // 1. Update cursor-to-star connection animations
      const connected = [];
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const dx = curX - n.x;
        const dy = curY - n.y;
        const d2 = dx * dx + dy * dy;
        const inside = !n.isDim && d2 <= cr2 && zoomGate > 0.04;
        const targetHover = inside ? (1 - d2 / cr2) * activeGrip : 0;
        const targetProg = inside ? 1 : 0;

        n.st.hover += (targetHover - n.st.hover) * (inside ? inEase : outEase);
        n.st.prog += (targetProg - n.st.prog) * (inside ? inEase : outEase);

        if (n.st.prog > 0.015 && n.st.hover > 0.008) {
          connected.push(n);
        }
      }

      if (connected.length === 0) {
        pairAnim.clear();
        return;
      }

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // 2. Draw animated star-to-cursor filaments (messaged.txt cursor hub)
      for (let i = 0; i < connected.length; i++) {
        const n = connected[i];
        const t = n.st.hover;
        const prog = n.st.prog;
        const alpha = Math.min(0.56, (0.14 + t * 0.44) * prog);
        const curCol = mix(BRAND.amber, BRAND.warmWhite, 0.35);
        const starCol = mix(n.col, BRAND.warmWhite, t * 0.45);

        drawAnimatedLink(ctx, curX, curY, n.x, n.y, curCol, starCol, alpha, 1.05, prog, 3, 11);

        // Soft hover halo on connected star (matching messaged.txt dotHover bloom)
        const rad = 11 + t * 15;
        const halo = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, rad);
        halo.addColorStop(0, rgb(starCol, t * 0.32 * prog));
        halo.addColorStop(0.5, rgb(n.col, t * 0.11 * prog));
        halo.addColorStop(1, rgb(n.col, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Stage 2: ONLY AFTER both stars have connected to the mouse cursor, connect them to EACH OTHER
      const activePairs = new Set();
      const pairInEase = 1 - Math.exp(-dt * 7.5);
      const pairOutEase = 1 - Math.exp(-dt * 11.5);
      for (let i = 0; i < connected.length; i++) {
        const a = connected[i];
        for (let j = i + 1; j < connected.length; j++) {
          const b = connected[j];
          // Wait until both cursor->star filaments have mostly arrived (> 0.72) before linking A <-> B
          const bothLinkedToCursor = Math.min(a.st.prog, b.st.prog) > 0.72;
          if (!bothLinkedToCursor) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > pr2) continue;

          const key = `${a.id}:${b.id}`;
          activePairs.add(key);
          const prev = pairAnim.get(key) || 0;
          const prog = prev + (1 - prev) * pairInEase;
          pairAnim.set(key, prog);

          const distT = 1 - d2 / pr2;
          const bridgeGate = Math.min(a.st.hover, b.st.hover);
          const alpha = Math.min(0.36, distT * distT * 0.42 * (0.35 + bridgeGate * 0.9) * prog);
          const colA = mix(a.col, BRAND.silver, 0.35);
          const colB = mix(b.col, BRAND.silver, 0.35);
          drawAnimatedLink(ctx, a.x, a.y, b.x, b.y, colA, colB, alpha, 0.85, prog, 11, 11);
        }
      }

      // Retract inactive star-to-star pairs first (faster than cursor filaments)
      for (const [k, v] of pairAnim.entries()) {
        if (!activePairs.has(k)) {
          const nv = v * (1 - pairOutEase);
          if (nv < 0.01) pairAnim.delete(k);
          else pairAnim.set(k, nv);
        }
      }

      // 4. Subtle starlight node at the cursor itself when linking stars
      const cRad = 9 * activeGrip;
      const cHalo = ctx.createRadialGradient(curX, curY, 0, curX, curY, cRad);
      cHalo.addColorStop(0, rgb(BRAND.warmWhite, 0.42 * activeGrip));
      cHalo.addColorStop(0.45, rgb(BRAND.amber, 0.16 * activeGrip));
      cHalo.addColorStop(1, rgb(BRAND.amber, 0));
      ctx.fillStyle = cHalo;
      ctx.beginPath();
      ctx.arc(curX, curY, cRad, 0, Math.PI * 2);
      ctx.fill();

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
        pairAnim.clear();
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
