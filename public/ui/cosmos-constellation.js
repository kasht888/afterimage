// Cosmos Constellation — Afterimage brand port of Originkit Constellation
// Draws luminous, additive, distance-faded constellation links between real Cosmos stars
// and links to the pointer as a live node. Connection reach scales dynamically with the
// user's star & keep count (expanding as keeps/stars grow, contracting when fewer).
(() => {
  const BRAND = {
    amber: [247, 165, 82],     // #f7a552 (deeper / signature amber)
    blue: [111, 208, 232],     // #6fd0e8 (kin / signature cerulean)
    gold: [255, 220, 94],      // #ffdc5e (user keep)
    coral: [255, 91, 77],      // #ff5b4d (closer)
    silver: [190, 198, 222],   // starlight silver
    cursor: [247, 165, 82],    // cursor hover amber
    cursorAlt: [111, 208, 232],// cursor hover cerulean
  };

  function parseColor(str, fallback) {
    if (!str) return fallback;
    const s = str.trim();
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) {
        return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
      }
      if (h.length >= 6) {
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      }
    }
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (m) return [+m[1], +m[2], +m[3]];
    return fallback;
  }

  function parseTransformXY(tr) {
    if (!tr || tr === 'none') return null;
    // Fast path for translate3d(123.4px, 567.8px, 0px) or translate(123.4px, 567.8px)
    const i = tr.indexOf('(');
    if (i === -1) return null;
    const comma = tr.indexOf(',', i + 1);
    if (comma === -1) return null;
    const x = parseFloat(tr.slice(i + 1, comma));
    const y = parseFloat(tr.slice(comma + 1));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return [x, y];
  }

  function rgb(c, a) {
    return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  }

  function mix(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t),
    ];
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

    // Pointer state (window-level so canvas stays pointer-events: none)
    let ptrX = W / 2, ptrY = H / 2;
    let grip = 0, targetGrip = 0;
    window.addEventListener('pointermove', (e) => {
      ptrX = e.clientX;
      ptrY = e.clientY;
      targetGrip = 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { targetGrip = 0; }, { passive: true });
    window.addEventListener('blur', () => { targetGrip = 0; }, { passive: true });

    // Smoothed dynamic reach state
    let curReach = 160;
    let curCursorReach = 220;
    let lastT = performance.now();
    let rafId = 0;
    let running = false;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

    function countSavedKeeps() {
      const T = window.__AI?.T;
      if (!T) return 0;
      let k = 0;
      for (const id in T) {
        if (T[id]?.mine) k++;
      }
      return k;
    }

    function getZoomBoost() {
      const slider = document.querySelector('#cosmos-head input[type="range"], #ai-zoom-slider');
      if (!slider) return 1;
      const min = parseFloat(slider.min) || 0;
      const max = parseFloat(slider.max) || 100;
      const val = parseFloat(slider.value);
      if (!Number.isFinite(val) || max <= min) return 1;
      const frac = Math.max(0, Math.min(1, (val - min) / (max - min)));
      return 0.92 + frac * 0.28;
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

      // Collect live Cosmos stars directly from #thoughts .thought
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
        if (x < -140 || x > W + 140 || y < -140 || y > H + 140) continue;
        const isKeep = !el.classList.contains('unkept');
        const isDim = el.classList.contains('dim');
        if (!isDim) {
          activeStarCount++;
          if (isKeep) visibleKeepCount++;
        }
        const rawCol = el.style.getPropertyValue('--thought');
        const col = parseColor(rawCol, isKeep ? BRAND.gold : BRAND.blue);
        nodes.push({ x, y, col, isKeep, isDim, hover: 0, links: 0 });
      }

      // Dynamic range calculation:
      // More stars / keeps -> wider constellation range; fewer -> tighter, more intimate range.
      const totalKeeps = Math.max(visibleKeepCount, countSavedKeeps());
      const effectiveCount = activeStarCount * 0.65 + totalKeeps * 1.35;
      // Smooth logarithmic curve: 0 at 1 star, ~0.45 at 8, ~0.72 at 20, ~1.0 at 50+
      const growth = Math.max(0, Math.min(1, Math.log1p(Math.max(0, effectiveCount - 1)) / Math.log1p(48)));
      const minDim = Math.min(W, H);
      const zoomBoost = getZoomBoost();

      const targetReach = minDim * (0.11 + growth * 0.27) * zoomBoost;
      const targetCursorReach = minDim * (0.16 + growth * 0.30) * zoomBoost;

      const reachEase = 1 - Math.exp(-dt * 4);
      curReach += (targetReach - curReach) * reachEase;
      curCursorReach += (targetCursorReach - curCursorReach) * reachEase;

      // Smooth pointer grip (Originkit ease)
      grip += (targetGrip - grip) * (1 - Math.exp(-dt * 4.5));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (nodes.length === 0) return;

      // Additive blending for luminous starlight threads (matching Originkit THREE.AdditiveBlending)
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      const r2 = curReach * curReach;
      const maxLinksPerNode = 5;

      // 1. Star-to-star constellation links (squared distance falloff: t * t)
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (a.links >= maxLinksPerNode) continue;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          if (b.links >= maxLinksPerNode) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 || d2 < 4) continue;

          const t = 1 - d2 / r2;
          const strength = t * t; // Originkit squared falloff
          const dimMul = (a.isDim || b.isDim) ? 0.22 : 1;
          const keepMul = (a.isKeep && b.isKeep) ? 1.28 : (a.isKeep || b.isKeep) ? 1.08 : 0.88;
          const alpha = Math.min(0.62, strength * 0.44 * dimMul * keepMul);
          if (alpha < 0.008) continue;

          // Blend each star's brand color gently toward soft starlight silver
          const colA = mix(a.col, BRAND.silver, 0.38);
          const colB = mix(b.col, BRAND.silver, 0.38);
          const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
          grad.addColorStop(0, rgb(colA, alpha));
          grad.addColorStop(1, rgb(colB, alpha));

          // Soft outer glow pass
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Crisp core hairline pass
          ctx.lineWidth = 1.05;
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          a.links++;
          b.links++;
        }
      }

      // 2. Pointer as a live constellation node (brand amber <-> star brand color)
      if (grip > 0.01 && !reducedMotion?.matches) {
        const cr2 = curCursorReach * curCursorReach;
        let cursorHits = 0;

        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          const dx = ptrX - a.x;
          const dy = ptrY - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > cr2) continue;

          const t = (1 - d2 / cr2) * grip;
          a.hover = t;
          cursorHits++;

          const dimMul = a.isDim ? 0.3 : 1;
          const alpha = Math.min(0.78, t * 0.62 * dimMul);
          if (alpha < 0.008) continue;

          const curCol = a.isKeep ? BRAND.amber : BRAND.cursorAlt;
          const endCol = mix(a.col, BRAND.amber, 0.35);
          const grad = ctx.createLinearGradient(ptrX, ptrY, a.x, a.y);
          grad.addColorStop(0, rgb(curCol, alpha * 0.72));
          grad.addColorStop(1, rgb(endCol, alpha));

          // Soft glow pass
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3.2;
          ctx.globalAlpha = 0.32;
          ctx.beginPath();
          ctx.moveTo(ptrX, ptrY);
          ctx.lineTo(a.x, a.y);
          ctx.stroke();

          // Crisp core pass
          ctx.lineWidth = 1.15;
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.moveTo(ptrX, ptrY);
          ctx.lineTo(a.x, a.y);
          ctx.stroke();

          // Subtle brand constellation halo on hovered star (Originkit dotHover response)
          if (t > 0.08 && !a.isDim) {
            const rad = 14 + t * 18;
            const halo = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, rad);
            const hCol = mix(a.col, BRAND.amber, 0.45);
            halo.addColorStop(0, rgb(hCol, t * 0.34));
            halo.addColorStop(0.45, rgb(hCol, t * 0.12));
            halo.addColorStop(1, rgb(hCol, 0));
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Subtle brand starlight point at cursor when linked to stars
        if (cursorHits > 0) {
          const pRad = 12 * grip;
          const pGrad = ctx.createRadialGradient(ptrX, ptrY, 0, ptrX, ptrY, pRad);
          pGrad.addColorStop(0, rgb(BRAND.amber, 0.32 * grip));
          pGrad.addColorStop(0.45, rgb(BRAND.blue, 0.10 * grip));
          pGrad.addColorStop(1, rgb(BRAND.blue, 0));
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(ptrX, ptrY, pRad, 0, Math.PI * 2);
          ctx.fill();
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
