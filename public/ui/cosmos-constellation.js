// Cosmos Constellation — Hover + Zoom-Gated Focal Constellation (Afterimage brand)
// Design principles:
//  1. Zero resting spiderweb: at wide zoom ("Regions") or without hover, Cosmos stays pure dark sky.
//  2. Zoom-gated progressive disclosure: constellations wake up smoothly once zoomed into Titles/Words.
//  3. Hover-only focal neighborhood: only the hovered/focused star connects to its nearest neighbors
//     (never an all-pairs triangulated mesh), with tapered star-core clearance and brand colors.
//  4. Dynamic range scaling: reach expands smoothly as your Keeps & Stars grow, and contracts when lower.
(() => {
  const BRAND = {
    amber: [247, 165, 82],     // #f7a552 (deeper / signature amber)
    blue: [111, 208, 232],     // #6fd0e8 (kin / signature cerulean)
    gold: [255, 220, 94],      // #ffdc5e (user keep)
    coral: [255, 91, 77],      // #ff5b4d (closer)
    silver: [198, 206, 228],   // starlight silver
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

  // Draws a tapered hairline filament with star-core clearance so lines kiss halos instead of stabbing star centers
  function drawFilament(ctx, ax, ay, bx, by, colA, colB, alpha, width = 1.0, padA = 12, padB = 12) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len <= padA + padB + 4 || alpha < 0.008) return;
    const ux = dx / len;
    const uy = dy / len;
    const sx = ax + ux * padA;
    const sy = ay + uy * padA;
    const ex = bx - ux * padB;
    const ey = by - uy * padB;

    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0, rgb(colA, alpha * 0.25));
    grad.addColorStop(0.22, rgb(colA, alpha));
    grad.addColorStop(0.78, rgb(colB, alpha));
    grad.addColorStop(1, rgb(colB, alpha * 0.25));

    // Soft outer luminous glow
    ctx.strokeStyle = grad;
    ctx.lineWidth = width * 2.4;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Crisp hairline core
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

    let ptrX = -9999, ptrY = -9999;
    let grip = 0, targetGrip = 0;
    let hoveredThoughtEl = null;

    window.addEventListener('pointermove', (e) => {
      ptrX = e.clientX;
      ptrY = e.clientY;
      targetGrip = 1;
      hoveredThoughtEl = e.target?.closest?.('.thought') || null;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { targetGrip = 0; hoveredThoughtEl = null; }, { passive: true });
    window.addEventListener('blur', () => { targetGrip = 0; hoveredThoughtEl = null; }, { passive: true });

    let curReach = 180;
    let curCursorReach = 160;
    let zoomGate = 0;
    let lastT = performance.now();
    let rafId = 0;
    let running = false;

    // Smooth per-star focus persistence so fading out when leaving a star is silky
    let lastAnchorEl = null;
    let anchorStrength = 0;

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

      // 1. Zoom gate: ONLY connect once zoomed in past Regions (into Titles -> Words)
      const zFrac = getZoomFraction();
      const targetZoomGate = smoothstep(0.24, 0.52, zFrac);
      zoomGate += (targetZoomGate - zoomGate) * (1 - Math.exp(-dt * 6));
      grip += (targetGrip - grip) * (1 - Math.exp(-dt * 5.5));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Completely clean sky when zoomed out or pointer inactive
      if (zoomGate < 0.01 || grip < 0.01) {
        anchorStrength = 0;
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
        nodes.push({ el, x, y, col, isKeep, isDim });
      }
      if (nodes.length === 0) return;

      // 2. Dynamic range scaling based on Keeps & Stars count
      const totalKeeps = Math.max(visibleKeepCount, countSavedKeeps());
      const effectiveCount = activeStarCount * 0.65 + totalKeeps * 1.35;
      const growth = clamp01(Math.log1p(Math.max(0, effectiveCount - 1)) / Math.log1p(48));
      const minDim = Math.min(W, H);

      // Tight & intimate when few keeps/stars, wider constellation reach when rich
      const targetReach = minDim * (0.16 + growth * 0.24) * (0.9 + zFrac * 0.25);
      const targetCursorReach = minDim * (0.14 + growth * 0.14);
      const rEase = 1 - Math.exp(-dt * 4.5);
      curReach += (targetReach - curReach) * rEase;
      curCursorReach += (targetCursorReach - curCursorReach) * rEase;

      // 3. Determine focal hovered star (direct hover on .thought OR closest star within capture radius)
      const captureR = Math.max(72, curCursorReach * 0.62);
      let focal = null;
      let bestDist = captureR;

      if (hoveredThoughtEl) {
        focal = nodes.find((n) => n.el === hoveredThoughtEl) || null;
      }
      if (!focal) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.isDim) continue;
          const d = Math.hypot(ptrX - n.x, ptrY - n.y);
          if (d < bestDist) {
            bestDist = d;
            focal = n;
          }
        }
      }

      if (focal) {
        lastAnchorEl = focal.el;
        anchorStrength += (1 - anchorStrength) * (1 - Math.exp(-dt * 7));
      } else {
        anchorStrength += (0 - anchorStrength) * (1 - Math.exp(-dt * 5.5));
        if (anchorStrength > 0.02 && lastAnchorEl) {
          focal = nodes.find((n) => n.el === lastAnchorEl) || null;
        }
      }

      const masterVis = zoomGate * grip;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // 4. Focal star local constellation (ONLY around hovered star, max 3-5 closest neighbors)
      if (focal && anchorStrength > 0.015) {
        const vis = masterVis * anchorStrength;
        const maxNeighbors = Math.round(3 + growth * 2); // 3 when few keeps, up to 5 when many
        const r2 = curReach * curReach;

        const neighbors = [];
        for (let i = 0; i < nodes.length; i++) {
          const b = nodes[i];
          if (b === focal || b.isDim) continue;
          const dx = focal.x - b.x;
          const dy = focal.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 || d2 < 9) continue;
          neighbors.push({ node: b, d2 });
        }
        neighbors.sort((a, b) => a.d2 - b.d2);
        const picked = neighbors.slice(0, maxNeighbors);

        // Draw primary 1-hop filaments from focal star to its closest neighbors
        for (let i = 0; i < picked.length; i++) {
          const { node: b, d2 } = picked[i];
          const t = 1 - d2 / r2;
          const strength = Math.pow(t, 1.35);
          const keepMul = (focal.isKeep && b.isKeep) ? 1.18 : 1.0;
          const alpha = Math.min(0.68, (0.16 + strength * 0.48) * vis * keepMul);

          const colA = mix(focal.col, BRAND.amber, 0.25);
          const colB = mix(b.col, BRAND.silver, 0.30);
          drawFilament(ctx, focal.x, focal.y, b.x, b.y, colA, colB, alpha, 1.05, 14, 12);

          // Soft companion glow halo on connected neighbor star
          const nRad = 12 + strength * 12;
          const nHalo = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, nRad);
          nHalo.addColorStop(0, rgb(b.col, alpha * 0.36));
          nHalo.addColorStop(1, rgb(b.col, 0));
          ctx.fillStyle = nHalo;
          ctx.beginPath();
          ctx.arc(b.x, b.y, nRad, 0, Math.PI * 2);
          ctx.fill();
        }

        // At most 1 ultra-subtle secondary bridge between the two closest neighbors (authentic constellation geometry, never a mesh)
        if (picked.length >= 2) {
          const n0 = picked[0].node;
          const n1 = picked[1].node;
          const bd2 = (n0.x - n1.x) ** 2 + (n0.y - n1.y) ** 2;
          const br2 = (curReach * 0.82) ** 2;
          if (bd2 < br2) {
            const bt = 1 - bd2 / br2;
            const bAlpha = bt * bt * 0.26 * vis;
            drawFilament(
              ctx,
              n0.x,
              n0.y,
              n1.x,
              n1.y,
              mix(n0.col, BRAND.silver, 0.45),
              mix(n1.col, BRAND.silver, 0.45),
              bAlpha,
              0.8,
              12,
              12
            );
          }
        }
      } else {
        // 5. Whisper-thin cursor filaments when gliding between stars while zoomed in (max 3 closest)
        const cr2 = curCursorReach * curCursorReach;
        const near = [];
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.isDim) continue;
          const d2 = (ptrX - n.x) ** 2 + (ptrY - n.y) ** 2;
          if (d2 <= cr2) near.push({ node: n, d2 });
        }
        near.sort((a, b) => a.d2 - b.d2);
        const top = near.slice(0, 3);
        for (let i = 0; i < top.length; i++) {
          const { node: n, d2 } = top[i];
          const t = 1 - d2 / cr2;
          const alpha = t * t * 0.42 * masterVis;
          const curCol = n.isKeep ? BRAND.amber : BRAND.blue;
          drawFilament(ctx, ptrX, ptrY, n.x, n.y, curCol, mix(n.col, BRAND.silver, 0.25), alpha, 0.9, 4, 12);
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
        anchorStrength = 0;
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
