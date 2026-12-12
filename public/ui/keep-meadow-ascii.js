// Still Sunset Meadow -> Black & White ASCII Background for the Keep Screen (body[data-view="keep"])
// Faithful ASCII port of Originkit's Still Sunset Meadow (MeadowBlush):
//  - Square setting sun + horizon glow + drifting blocky cube clouds (wrapping right)
//  - Blocky far hills & raised horizon terraces
//  - Perspective meadow with bare path, swaying grass gusts, hero/mid/front block flowers
//  - Interactive damped-spring grass parting around the mouse pointer
//  - Converted live into crisp monochrome (black & white) ASCII characters at low darkroom opacity
(() => {
  const RAMP = ' .·:-=+*#%@';
  const BAYER2 = [
    [-0.25, 0.25],
    [0.5, -0.5],
  ];

  // Measured cloud blocks from Originkit Still Sunset Meadow (normalized to 1:2 portrait -> adapted to full width)
  const CLOUDS = [
    {
      ax: 0.86, speed: 0.011, lum: 0.78,
      blocks: [
        [-0.08, 0.04, 0.10, 0.14],
        [-0.14, 0.09, -0.05, 0.12],
        [-0.18, 0.11, -0.02, 0.15],
        [-0.22, 0.14, 0.06, 0.20],
        [-0.12, 0.18, 0.10, 0.23],
      ],
    },
    {
      ax: 0.30, speed: 0.0085, lum: 0.68,
      blocks: [
        [-0.11, 0.26, 0.11, 0.30],
        [-0.07, 0.24, 0.02, 0.27],
        [-0.03, 0.23, 0.07, 0.27],
      ],
    },
    {
      ax: 0.62, speed: 0.013, lum: 0.86,
      blocks: [
        [-0.13, 0.32, 0.13, 0.36],
        [-0.10, 0.30, -0.02, 0.33],
        [-0.06, 0.29, 0.05, 0.33],
        [0.04, 0.30, 0.10, 0.33],
      ],
    },
    {
      ax: 0.14, speed: 0.0095, lum: 0.72,
      blocks: [
        [-0.09, 0.16, 0.09, 0.20],
        [-0.05, 0.14, 0.05, 0.17],
      ],
    },
  ];

  // Hero & Mid flowers [u, headY, size, stemBaseY, lum]
  const FLOWERS = [
    [0.118, 0.655, 0.028, 0.745, 0.92],
    [0.035, 0.695, 0.024, 0.775, 0.85],
    [0.30, 0.728, 0.034, 0.835, 0.98],
    [0.847, 0.69, 0.020, 0.75, 0.88],
    [0.905, 0.655, 0.028, 0.745, 0.90],
    [0.935, 0.74, 0.032, 0.855, 0.95],
    [0.69, 0.79, 0.042, 0.96, 1.0],
    [0.45, 0.94, 0.040, 1.06, 0.92],
    [0.20, 0.62, 0.016, 0.67, 0.82],
    [0.45, 0.598, 0.018, 0.645, 0.84],
    [0.67, 0.603, 0.016, 0.648, 0.80],
    [0.63, 0.632, 0.017, 0.675, 0.92],
    [0.88, 0.598, 0.015, 0.638, 0.86],
    [0.40, 0.575, 0.013, 0.605, 0.78],
  ];

  function mulberry32(a) {
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function boot() {
    if (document.getElementById('ai-meadow-ascii')) return;
    const wrap = document.createElement('div');
    wrap.id = 'ai-meadow-ascii';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);
    document.body.prepend(wrap);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Offscreen low-res luminance canvas rendered in grayscale then sampled into ASCII
    const off = document.createElement('canvas');
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return;

    let W = 0, H = 0, dpr = 1;
    let cols = 100, rows = 44;
    let cellW = 10, cellH = 16;

    // Generate deterministic grass blades & far hills once
    const rnd = mulberry32(7 * 9973 + 17);
    const blades = [];
    for (let i = 0; i < 420; i++) {
      const y = 0.505 + Math.pow(rnd(), 1.35) * 0.495;
      const x = rnd();
      // Bare turf path slightly right of center
      const pathCenter = 0.56 + (y - 0.5) * 0.06;
      const pathHalf = 0.055 + (y - 0.5) * 0.09;
      if (Math.abs(x - pathCenter) < pathHalf && rnd() > 0.12) continue;
      const depthK = (y - 0.5) * 2;
      const tall = (0.025 + depthK * 0.115) * (0.6 + rnd() * 0.7);
      const lum = 0.22 + rnd() * 0.34 + depthK * 0.14;
      blades.push({ x, y, tall, lum, phase: rnd() * 6.283, slant: (rnd() - 0.5) * 0.025 });
    }
    blades.sort((a, b) => a.y - b.y);

    const hills = [];
    for (let i = 0; i < 36; i++) {
      const u = i / 36;
      const lift = Math.max(0, 1 - u * 1.8);
      const h = 0.018 + (Math.sin(i * 0.55) * 0.5 + 0.5) * 0.024 + lift * 0.028 + rnd() * 0.012;
      hills.push({ u, w: 1 / 35, h });
    }

    // Damped spring grid for pointer parting the grass (1D horizontal bands for silky speed)
    const SPRING_N = 32;
    const springX = new Float32Array(SPRING_N);
    const springV = new Float32Array(SPRING_N);
    const ptr = { x: 0.5, y: 0.7, vx: 0, sx: 0.5, inside: false, over: 0 };

    window.addEventListener('pointermove', (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptr.x = Math.max(0, Math.min(1, e.clientX / w));
      ptr.y = Math.max(0, Math.min(1, e.clientY / h));
      if (!ptr.inside) { ptr.sx = ptr.x; ptr.vx = 0; }
      ptr.inside = true;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { ptr.inside = false; }, { passive: true });
    window.addEventListener('blur', () => { ptr.inside = false; }, { passive: true });

    function resize() {
      W = window.innerWidth || 1200;
      H = window.innerHeight || 800;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      // Target crisp readable monospace ASCII grid
      cellH = Math.max(12, Math.min(16, Math.round(H / 48)));
      cellW = Math.round(cellH * 0.62);
      cols = Math.max(48, Math.ceil(W / cellW));
      rows = Math.max(24, Math.ceil(H / cellH));
      off.width = cols;
      off.height = rows;
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let running = false;
    let last = performance.now();
    let lastDraw = 0;
    let time = 0;

    function renderMeadowGrayscale(dt) {
      const horizonY = Math.round(rows * 0.50);

      // Step pointer damped springs
      const kf = 1 - Math.exp(-dt / 0.08);
      const nx = ptr.sx + (ptr.x - ptr.sx) * kf;
      const vx = dt > 0 ? (nx - ptr.sx) / dt : 0;
      ptr.vx += (vx - ptr.vx) * (1 - Math.exp(-dt / 0.1));
      ptr.sx = nx;
      ptr.over += ((ptr.inside ? 1 : 0) - ptr.over) * (1 - Math.exp(-dt / 0.3));

      const omega = 1.4 * Math.PI * 2;
      const zeta = 0.24;
      for (let i = 0; i < SPRING_N; i++) {
        const u = (i + 0.5) / SPRING_N;
        let target = 0;
        if (ptr.over > 0.01 && ptr.y > 0.42) {
          const dx = u - ptr.sx;
          const f = Math.exp(-(dx * dx) / 0.018) * ptr.over;
          target = f * ((dx >= 0 ? 1 : -1) * 0.045 + Math.max(-0.04, Math.min(0.04, ptr.vx * 0.03)));
        }
        springV[i] += (omega * omega * (target - springX[i]) - 2 * zeta * omega * springV[i]) * dt;
        springX[i] += springV[i] * dt;
      }

      const sampleSpring = (u) => {
        const f = Math.max(0, Math.min(SPRING_N - 1.001, u * SPRING_N - 0.5));
        const i = Math.floor(f);
        const t = f - i;
        return springX[i] * (1 - t) + springX[Math.min(SPRING_N - 1, i + 1)] * t;
      };

      // 1. Sky gradient (darkroom monochrome: deep night top -> luminous horizon glow)
      const skyG = octx.createLinearGradient(0, 0, 0, horizonY);
      skyG.addColorStop(0, 'rgb(16,16,16)');
      skyG.addColorStop(0.55, 'rgb(52,52,52)');
      skyG.addColorStop(1, 'rgb(148,148,148)');
      octx.fillStyle = skyG;
      octx.fillRect(0, 0, cols, horizonY);

      // 2. Square setting sun on the left + radial bloom
      const sunX = cols * 0.11;
      const sunY = horizonY - rows * 0.06;
      const sunR = Math.max(2, Math.round(rows * 0.075));
      const bloomG = octx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, cols * 0.34);
      bloomG.addColorStop(0, 'rgba(255,255,255,0.92)');
      bloomG.addColorStop(0.32, 'rgba(210,210,210,0.42)');
      bloomG.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = bloomG;
      octx.fillRect(0, 0, cols, horizonY + 4);

      octx.fillStyle = 'rgb(255,255,255)';
      octx.fillRect(Math.round(sunX - sunR), Math.round(sunY - sunR * 0.65), sunR * 2, Math.max(2, Math.round(sunR * 1.3)));

      // 3. Drifting blocky cube clouds (wrap continuously right)
      for (const cl of CLOUDS) {
        const shift = ((cl.ax + time * cl.speed) % 1.36) - 0.18;
        const g = Math.round(cl.lum * 255);
        const under = Math.round(cl.lum * 165);
        for (const [x0, y0, x1, y1] of cl.blocks) {
          const bx = Math.round((shift + x0) * cols);
          const by = Math.round(y0 * rows);
          const bw = Math.max(2, Math.round((x1 - x0) * cols));
          const bh = Math.max(1, Math.round((y1 - y0) * rows));
          octx.fillStyle = `rgb(${g},${g},${g})`;
          octx.fillRect(bx, by, bw, bh);
          // Blocky underside shade
          octx.fillStyle = `rgb(${under},${under},${under})`;
          octx.fillRect(bx, by + bh - 1, bw, 1);
        }
      }

      // 4. Far blocky hills on skyline
      octx.fillStyle = 'rgb(76,76,76)';
      for (const h of hills) {
        const hx = Math.floor(h.u * cols);
        const hh = Math.max(1, Math.round(h.h * rows));
        octx.fillRect(hx, horizonY - hh, Math.ceil(h.w * cols) + 1, hh + 1);
      }

      // 5. Raised turf terraces on horizon (right & left)
      const drawTerrace = (u0, u1, topY, lum) => {
        const tx = Math.floor(u0 * cols);
        const tw = Math.ceil((u1 - u0) * cols);
        const ty = Math.round(topY * rows);
        octx.fillStyle = `rgb(${lum},${lum},${lum})`;
        octx.fillRect(tx, ty, tw, Math.max(1, horizonY - ty + 1));
        octx.fillStyle = `rgb(${Math.min(255, lum + 42)},${Math.min(255, lum + 42)},${Math.min(255, lum + 42)})`;
        octx.fillRect(tx, ty, tw, 1);
      };
      drawTerrace(0.62, 1.0, 0.445, 58);
      drawTerrace(0.48, 1.0, 0.476, 46);
      drawTerrace(0.0, 0.23, 0.48, 52);

      // 6. Meadow ground plane (perspective darker near, lighter haze at horizon)
      const gndG = octx.createLinearGradient(0, horizonY, 0, rows);
      gndG.addColorStop(0, 'rgb(112,112,112)');
      gndG.addColorStop(0.28, 'rgb(64,64,64)');
      gndG.addColorStop(1, 'rgb(20,20,20)');
      octx.fillStyle = gndG;
      octx.fillRect(0, horizonY, cols, rows - horizonY);

      // Bare turf path slightly right of center
      octx.fillStyle = 'rgba(135,135,135,0.28)';
      octx.beginPath();
      octx.moveTo(cols * 0.54, horizonY);
      octx.lineTo(cols * 0.58, horizonY);
      octx.lineTo(cols * 0.72, rows);
      octx.lineTo(cols * 0.50, rows);
      octx.closePath();
      octx.fill();

      // 7. Tall swaying voxel grass blades + pointer spring parting
      for (let i = 0; i < blades.length; i++) {
        const b = blades[i];
        const s = Math.sin(time * 0.85 - b.x * 5.2 - b.y * 2.4);
        const gust = s > 0 ? s * s * s : 0;
        const sway = Math.sin(time * 2.2 + b.phase) * 0.008;
        const lean = 0.032 * gust + sway + sampleSpring(b.x);
        const x0 = b.x * cols;
        const y0 = b.y * rows;
        const bh = Math.max(1.5, b.tall * rows);
        const x1 = x0 + (lean + b.slant) * cols;
        const y1 = y0 - bh;
        const c = Math.round(b.lum * 255);
        octx.strokeStyle = `rgb(${c},${c},${c})`;
        octx.lineWidth = 1;
        octx.beginPath();
        octx.moveTo(x0, y0);
        octx.lineTo(x1, y1);
        octx.stroke();
      }

      // 8. Blocky hero & mid flowers (swaying gently with gusts & pointer)
      for (const [u, hy, sz, baseY, lum] of FLOWERS) {
        const s = Math.sin(time * 0.85 - u * 5.2 - baseY * 2.4);
        const gust = s > 0 ? s * s * s : 0;
        const lean = (0.025 * gust + sampleSpring(u) * 0.85) * cols;
        const fx = u * cols + lean;
        const fy = hy * rows;
        const by = baseY * rows;
        const rad = Math.max(1, Math.round(sz * rows * 0.85));

        // Stem
        octx.strokeStyle = 'rgb(98,98,98)';
        octx.lineWidth = 1;
        octx.beginPath();
        octx.moveTo(u * cols, by);
        octx.lineTo(fx, fy);
        octx.stroke();

        // Cross of voxel petals + bright center
        const pCol = Math.round(lum * 235);
        octx.fillStyle = `rgb(${pCol},${pCol},${pCol})`;
        octx.fillRect(Math.round(fx - rad), Math.round(fy - 1), rad * 2 + 1, 2);
        octx.fillRect(Math.round(fx - 1), Math.round(fy - rad), 2, rad * 2 + 1);
        octx.fillStyle = 'rgb(255,255,255)';
        octx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
    }

    function drawAsciiFrame() {
      const img = octx.getImageData(0, 0, cols, rows).data;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = `400 ${cellH - 2}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textBaseline = 'top';

      const maxIdx = RAMP.length - 1;
      for (let y = 0; y < rows; y++) {
        let line = '';
        let rowSum = 0;
        const bRow = BAYER2[y & 1];
        for (let x = 0; x < cols; x++) {
          const lum = img[(y * cols + x) * 4] / 255;
          rowSum += lum;
          const dithered = Math.max(0, Math.min(1, lum + bRow[x & 1] * 0.06));
          line += RAMP[Math.round(dithered * maxIdx)];
        }
        const avg = rowSum / cols;
        const alpha = 0.24 + avg * 0.56;
        ctx.fillStyle = `rgba(242, 242, 246, ${alpha.toFixed(3)})`;
        ctx.fillText(line, 0, y * cellH);
      }
    }

    function tick(now) {
      if (!running) { rafId = 0; return; }
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!reduced?.matches) time += dt;
      // Crisp ~20fps authentic ASCII cinema frame rate
      if (now - lastDraw < 48) return;
      lastDraw = now;
      renderMeadowGrayscale(Math.max(dt, 0.048));
      drawAsciiFrame();
    }

    function sync() {
      const v = document.body.dataset.view;
      const onKeep = v === 'keep' || v === 'arrive';
      wrap.dataset.active = onKeep ? 'true' : 'false';
      if (onKeep && !running) {
        running = true;
        last = performance.now();
        lastDraw = 0;
        rafId = requestAnimationFrame(tick);
      } else if (!onKeep && running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    sync();
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
