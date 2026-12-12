// Wireframe Room Background for Afterimage Keeps/Drift (Originkit PurpleWireframeRoom port)
// Preset: speed 10, scale 50, low non-distracting opacity, dynamic color mixing driven by
// the last keep's color, overall keeps' palette, and active/hovered direction colors.
(() => {
  const ADV = {
    vanishX: 50,
    vanishY: 50,
    horizonY: 54,
    wallX: 23,
    cycleMs: 1380,
    depthPerCycle: 32,
    floorRowsPerCycle: 15,
    floorCell: 22,
    floorPeaks: 100,
    floorDotChance: 90,
    floorLine: 8,
    floorDotSize: 15,
    glyphCount: 2800,
    glyphSize: 9,
    glyphLine: 9,
    glyphOpacity: 55,
    curtainShare: 54,
    curtainColumns: 22,
    curtainDepth: 40,
    radialStretch: 90,
    glyphTilt: 25,
    linkOpacity: 42,
    wallDots: 1100,
    footBand: 30,
    dotSize: 10,
    farFade: 15,
    seed: 7,
  };

  const PRESET = { speed: 10, scale: 50, density: 48 };
  const TAU = Math.PI * 2;
  const WHITE = [255, 255, 255, 1];
  const DEEP_DARK = [12, 10, 22, 1];

  const DIR_C = {
    deeper: [247, 165, 82, 1],
    kin: [111, 208, 232, 1],
    stranger: [165, 166, 206, 1],
    closer: [255, 98, 84, 1],
    keep: [255, 220, 94, 1],
  };
  const FORM_C = {
    passage: DIR_C.deeper,
    dialogue: DIR_C.kin,
    moment: DIR_C.closer,
    scene: DIR_C.stranger,
    concept: DIR_C.keep,
  };

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const smooth01 = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
  const mod = (a, m) => ((a % m) + m) % m;
  const mix = (a, b, t) => {
    const k = clamp01(t);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
  };
  const css = (c, alpha) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${clamp01(c[3] * alpha).toFixed(3)})`;

  function mulberry32(a) {
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(i, k, salt, seed) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(k | 0, 668265263) ^ Math.imul((salt + seed * 97) | 0, 2246822519 | 0);
    h = Math.imul(h ^ (h >>> 13), 3266489917 | 0);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  const GLYPH_LINES = [
    [[0.2, 0, 0.2, 1], [0.8, 0, 0.2, 0.55, 0.8, 1]],
    [[0.15, 0, 0.85, 0, 0.15, 1, 0.85, 1]],
    [[0.1, 1, 0.5, 0, 0.9, 1]],
    [[0.5, 0, 0.9, 0.5, 0.5, 1, 0.1, 0.5, 0.5, 0]],
    [[0.5, 0, 0.5, 1], [0.5, 0.25, 0.85, 0.4, 0.85, 0.6, 0.5, 0.75, 0.15, 0.6, 0.15, 0.4, 0.5, 0.25]],
    [[0.15, 0, 0.85, 0, 0.35, 1]],
    [[0.85, 0.1, 0.5, 0, 0.15, 0.3, 0.15, 0.7, 0.5, 1, 0.85, 0.9]],
    [[0.5, 0, 0.85, 0.25, 0.85, 0.75, 0.5, 1, 0.15, 0.75, 0.15, 0.25, 0.5, 0]],
    [[0.2, 0.1, 0.35, 0.4], [0.85, 0.05, 0.6, 0.6, 0.2, 1]],
    [[0.4, 0, 0.4, 1], [0.4, 0.4, 0.85, 0.6]],
    [[0.15, 1, 0.15, 0, 0.85, 1, 0.85, 0]],
    [[0, 0.2, 0.25, 1, 0.5, 0.4, 0.75, 1, 1, 0.2]],
    [[0.45, 0, 0.15, 0.45], [0.35, 0.2, 0.85, 0.2, 0.6, 0.7, 0.25, 1]],
    [[0.65, 1, 0.65, 0, 0.1, 0.65, 0.9, 0.65]],
    [[0.15, 0, 0.85, 1], [0.85, 0, 0.15, 1]],
    [[0.5, 0, 0.95, 0.9, 0.05, 0.9, 0.5, 0]],
  ];
  const GLYPH_SEGS = GLYPH_LINES.map((lines) => {
    const out = [];
    for (const l of lines) {
      for (let i = 0; i + 3 < l.length; i += 2) {
        out.push(l[i] - 0.5, l[i + 1] - 0.5, l[i + 2] - 0.5, l[i + 3] - 0.5);
      }
    }
    return out;
  });

  function wallX(rnd) {
    const side = rnd() < 0.5 ? -1 : 1;
    return side * (0.75 + Math.pow(rnd(), 0.9) * 0.5);
  }

  function buildField() {
    const rnd = mulberry32((ADV.seed | 0) * 9973 + 17);
    const n = Math.max(40, Math.min(8000, Math.round((ADV.glyphCount * PRESET.density) / 70)));
    const nC = Math.round(n * clamp01(ADV.curtainShare / 100));
    const colsC = Math.max(2, ADV.curtainColumns | 0);
    const gx = new Float32Array(n), gy = new Float32Array(n), gp = new Float32Array(n);
    const gs = new Float32Array(n), gr = new Float32Array(n);
    const gt = new Uint8Array(n), gk = new Uint8Array(n), gl = new Int32Array(n).fill(-1);

    for (let i = 0; i < n; i++) {
      const curtain = i < nC;
      gk[i] = curtain ? 1 : 0;
      if (curtain) {
        const col = Math.round((rnd() * 2 - 1) * colsC) / colsC;
        gx[i] = col * 0.97 + (rnd() - 0.5) * (0.25 / colsC);
      } else {
        gx[i] = wallX(rnd);
      }
      gy[i] = -0.64 + rnd() * 0.79;
      gp[i] = rnd();
      gs[i] = curtain ? 0.7 + rnd() * 0.5 : 0.85 + rnd() * 0.7;
      gr[i] = rnd() * 2 - 1;
      gt[i] = Math.floor(rnd() * GLYPH_SEGS.length);
    }

    for (let i = nC; i < n; i++) {
      let best = -1, bd = 0.003;
      for (let j = nC; j < n; j++) {
        if (j === i || gx[i] * gx[j] < 0) continue;
        const ex = (gx[i] - gx[j]) * 0.25;
        const ey = gy[i] - gy[j];
        if (ey * ey > bd) continue;
        let ep = Math.abs(gp[i] - gp[j]);
        if (ep > 0.5) ep = 1 - ep;
        ep *= 0.7;
        const d = ex * ex + ey * ey + ep * ep;
        if (d < bd) { bd = d; best = j; }
      }
      gl[i] = best;
    }

    const m = Math.max(0, Math.round((ADV.wallDots * PRESET.density) / 70));
    const dx = new Float32Array(m), dy = new Float32Array(m), dp = new Float32Array(m), ds = new Float32Array(m);
    const dk = new Uint8Array(m), db = new Uint8Array(m);
    for (let j = 0; j < m; j++) {
      const curtain = rnd() < 0.55;
      dk[j] = curtain ? 1 : 0;
      dx[j] = curtain ? (rnd() * 2 - 1) * 0.97 : wallX(rnd);
      const band = rnd() < ADV.footBand / 100;
      db[j] = band ? 1 : 0;
      dy[j] = band ? Math.pow(rnd(), 1.6) * 0.08 : -0.64 + rnd() * 0.79;
      dp[j] = rnd();
      ds[j] = band ? 0.7 + rnd() * 0.6 : 0.5 + rnd() * 0.8;
    }
    return { n, gx, gy, gp, gs, gr, gt, gk, gl, m, dx, dy, dp, ds, dk, db };
  }

  function boot() {
    if (document.getElementById('ai-ambient-bg')) return;
    const wrap = document.createElement('div');
    wrap.id = 'ai-ambient-bg';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);
    document.body.prepend(wrap);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1;
    function resize() {
      W = window.innerWidth || 1200;
      H = window.innerHeight || 800;
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const hover = { x: 0, y: 0, t: 0, target: 0 };
    window.addEventListener('pointermove', (e) => {
      hover.x = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, W)) * 2 - 1));
      hover.y = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, H)) * 2 - 1));
      hover.target = 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { hover.target = 0; }, { passive: true });
    window.addEventListener('blur', () => { hover.target = 0; }, { passive: true });

    // Dynamic palette driven by Last Keep color + Overall Keeps color + Hovered Direction
    const pal = {
      lastKeep: [...DIR_C.deeper],
      overallKeep: [...DIR_C.kin],
      mid: [...DIR_C.deeper],
      far: mix(DEEP_DARK, DIR_C.kin, 0.45),
      near: mix(DIR_C.deeper, WHITE, 0.45),
      hoveredDir: null,
    };

    function refreshKeepColors(detail) {
      const T = window.__AI?.T || {};
      const keeps = Object.values(T).filter((n) => n?.mine);
      if (keeps.length > 0) {
        let r = 0, g = 0, b = 0;
        for (const k of keeps) {
          const fc = FORM_C[String(k.form || '').toLowerCase()] || DIR_C.keep;
          r += fc[0]; g += fc[1]; b += fc[2];
        }
        pal.overallKeep = [r / keeps.length, g / keeps.length, b / keeps.length, 1];
        const latest = keeps[keeps.length - 1];
        pal.lastKeep = [...(FORM_C[String(latest.form || '').toLowerCase()] || DIR_C.keep)];
      }
      const curForm = String(detail?.node?.form || T[window.__AI_CUR]?.form || '').toLowerCase();
      if (FORM_C[curForm]) {
        pal.lastKeep = mix(pal.lastKeep, FORM_C[curForm], 0.65);
      }
    }
    window.addEventListener('ai:node', (ev) => refreshKeepColors(ev.detail));
    refreshKeepColors(null);

    document.querySelectorAll('#drift .neighbour[data-dir]').forEach((nb) => {
      const dir = nb.dataset.dir;
      nb.addEventListener('pointerenter', () => { pal.hoveredDir = dir; });
      nb.addEventListener('pointerleave', () => { if (pal.hoveredDir === dir) pal.hoveredDir = null; });
    });

    const field = buildField();
    let sxA = new Float32Array(field.n);
    let syA = new Float32Array(field.n);
    let zA = new Float32Array(field.n);
    let fA = new Float32Array(field.n);
    let fx = new Float32Array(0), fy = new Float32Array(0), fz = new Float32Array(0), rowZ = new Float32Array(0);
    const gB = Array.from({ length: 24 }, () => []);
    const fB = Array.from({ length: 30 }, () => []);
    const linkB = [];
    const wdB = Array.from({ length: 4 }, () => []);
    const fdB = Array.from({ length: 4 }, () => []);

    const strokeSegs = (arr) => {
      ctx.beginPath();
      for (let s = 0; s < arr.length; s += 4) {
        ctx.moveTo(arr[s], arr[s + 1]);
        ctx.lineTo(arr[s + 2], arr[s + 3]);
      }
      ctx.stroke();
    };
    const fillDots = (arr, rMul, rAdd) => {
      ctx.beginPath();
      for (let s = 0; s < arr.length; s += 3) {
        const r = arr[s + 2] * rMul + rAdd;
        ctx.moveTo(arr[s] + r, arr[s + 1]);
        ctx.arc(arr[s], arr[s + 1], r, 0, TAU);
      }
      ctx.fill();
    };

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = -1;
    let travel = 0;

    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || document.body.dataset.view === 'cosmos' || W < 2 || H < 2) return;

      const dt = last < 0 ? 0 : Math.min(1 / 20, (now - last) / 1000);
      last = now;

      hover.t += (hover.target - hover.t) * Math.min(1, dt * 5);
      const rate = (PRESET.speed / 50) * (1 + hover.t * 0.28);
      const v = ADV.depthPerCycle / 100 / Math.max(0.05, ADV.cycleMs / 1000);
      if (!reduced?.matches) travel += dt * v * rate;

      // Smoothly mix Last Keep + Overall Keep + Hovered Direction into wireframe palette
      let targetMid = mix(pal.overallKeep, pal.lastKeep, 0.58);
      if (pal.hoveredDir && DIR_C[pal.hoveredDir]) {
        targetMid = mix(targetMid, DIR_C[pal.hoveredDir], 0.55);
      }
      const targetFar = mix(DEEP_DARK, pal.overallKeep, 0.42);
      const targetNear = mix(targetMid, WHITE, 0.48);

      const cEase = 1 - Math.exp(-dt * 1.5);
      pal.mid = mix(pal.mid, targetMid, cEase);
      pal.far = mix(pal.far, targetFar, cEase);
      pal.near = mix(pal.near, targetNear, cEase);

      const mid = pal.mid;
      const far = pal.far;
      const near = pal.near;
      const dotC = mix(WHITE, near, 0.25);
      const halo = near;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);

      const sc = PRESET.scale / 100;
      const stretchRate = Math.min(2, PRESET.speed / 50) * (1 + hover.t * 0.5);
      const parallax = 0.04 * Math.min(W, H) * hover.t;
      const vx = (ADV.vanishX / 100) * W + hover.x * parallax;
      const vy = (ADV.vanishY / 100) * H + hover.y * parallax * 0.6;
      const hW = Math.max(0.02, (ADV.horizonY - ADV.vanishY) / 100);
      const horizonPx = vy + hW * H;
      const Wc = (Math.max(0.02, (ADV.vanishX - ADV.wallX) / 100) * W) / H;

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // ── Floor triangle mesh ──
      const seed = ADV.seed | 0;
      const zBottom = Math.min(0.95, hW / Math.max(0.05, 1 - ADV.vanishY / 100));
      const zf0 = Math.max(0.06, zBottom * 0.8);
      const Lf = 1 - zf0;
      const cell = Math.max(0.004, ADV.floorCell / 1000);
      const dzT = Math.max(0.005, ADV.depthPerCycle / 100 / Math.max(1, ADV.floorRowsPerCycle));
      const R = Math.max(3, Math.min(48, Math.round(Lf / dzT)));
      const dz = Lf / R;
      const C = Math.min(120, Math.ceil((0.55 * W) / H / cell) + 1);
      const cols = 2 * C + 1;
      const nv = cols * R;
      if (fx.length < nv) { fx = new Float32Array(nv); fy = new Float32Array(nv); fz = new Float32Array(nv); }
      if (rowZ.length < R) rowZ = new Float32Array(R);

      const peaks = ADV.floorPeaks / 100;
      for (let k = 0; k < R; k++) {
        const zb = zf0 + mod(k * dz - travel, Lf);
        rowZ[k] = zb;
        for (let c = 0; c < cols; c++) {
          const i = c - C;
          const jx = (hash(i, k, 1, seed) - 0.5) * 0.7;
          const jz = (hash(i, k, 2, seed) - 0.5) * 0.6;
          const pk = hash(i, k, 3, seed) < peaks ? hash(i, k, 4, seed) * 0.011 : 0;
          const z = Math.max(0.05, zb + jz * dz);
          const idx = k * cols + c;
          fx[idx] = vx + ((i + jx) * cell * H) / z;
          fy[idx] = vy + ((hW - pk) * H) / z;
          fz[idx] = z;
        }
      }

      const ff = (z) => clamp01((1 - z) / 0.05) * (0.15 + 0.85 * smooth01((0.97 - z) / 0.27));
      const nearDen = Math.max(0.01, 1 / zBottom - 1);
      for (const b of fB) b.length = 0;
      const addEdge = (a, b, bright) => {
        const xa = fx[a], xb = fx[b], ya = fy[a], yb = fy[b];
        if ((xa < 0 && xb < 0) || (xa > W && xb > W) || (ya > H && yb > H)) return;
        const zm = (fz[a] + fz[b]) * 0.5;
        const al = ff(zm);
        if (al < 0.03) return;
        const nr = clamp01((1 / zm - 1) / nearDen);
        const ni = Math.min(4, (nr * 5) | 0);
        const ai = Math.min(2, (al * 3) | 0);
        fB[((bright ? 1 : 0) * 5 + ni) * 3 + ai].push(xa, ya, xb, yb);
      };

      for (let k = 0; k < R; k++) {
        const kn = (k + 1) % R;
        const valid = rowZ[kn] > rowZ[k];
        for (let c = 0; c < cols; c++) {
          const i = c - C;
          const a = k * cols + c;
          const bright = hash(i, k, 9, seed) > 0.85;
          if (c < cols - 1 && hash(i, k, 5, seed) > 0.22) addEdge(a, a + 1, bright);
          if (!valid) continue;
          const an = kn * cols + c;
          if (hash(i, k, 6, seed) > 0.3) addEdge(a, an, bright);
          if (c < cols - 1 && hash(i, k, 7, seed) > 0.25) {
            if (hash(i, k, 8, seed) < 0.5) addEdge(a, an + 1, bright);
            else addEdge(a + 1, an, bright);
          }
        }
      }

      ctx.lineWidth = 1;
      ctx.strokeStyle = css(far, 0.2);
      ctx.beginPath();
      for (let k = 0; k < R; k++) {
        const zb = rowZ[k];
        if (ff(zb) < 0.5) continue;
        const y = vy + (hW * H) / zb;
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      for (let i = -C; i <= C; i++) {
        ctx.moveTo(vx + (i * cell * H) / 0.9, vy + (hW * H) / 0.9);
        ctx.lineTo(vx + (i * cell * H) / zf0, vy + (hW * H) / zf0);
      }
      ctx.stroke();

      const floorW = ADV.floorLine / 10;
      for (let bright = 0; bright < 2; bright++) {
        for (let ni = 0; ni < 5; ni++) {
          for (let ai = 0; ai < 3; ai++) {
            const arr = fB[(bright * 5 + ni) * 3 + ai];
            if (!arr.length) continue;
            const n = (ni + 0.5) / 5;
            const col = bright ? mix(mid, near, 0.4) : mix(far, mid, n);
            ctx.strokeStyle = css(col, ((ai + 0.5) / 3) * 0.72);
            ctx.lineWidth = floorW * (1 + 1.5 * n);
            strokeSegs(arr);
          }
        }
      }

      // ── Glyph walls + center curtain ──
      const n = field.n;
      for (const b of gB) b.length = 0;
      linkB.length = 0;
      const farFade = Math.max(0.01, ADV.farFade / 100);
      const zw0 = 0.3, zwL = 0.7;
      const zc0 = 1 - Math.min(0.9, Math.max(0.05, ADV.curtainDepth / 100));
      const zcL = 1 - zc0;
      const nearRef = 1 / 0.4 - 1;
      const tilt = (ADV.glyphTilt * Math.PI) / 180;
      const stretchAmt = (ADV.radialStretch / 100) * stretchRate;
      const gSize = (ADV.glyphSize / 1000) * H * sc;
      const footFadePx = 0.015 * H;

      for (let i = 0; i < n; i++) {
        fA[i] = 0;
        const kind = field.gk[i];
        const z0 = kind ? zc0 : zw0;
        const L = kind ? zcL : zwL;
        const z = z0 + mod(field.gp[i] * L - travel, L);
        zA[i] = z;
        let fade = clamp01((1 - z) / farFade);
        fade *= kind ? clamp01((z - z0) / (L * 0.25)) : clamp01((z - z0) / 0.06);
        if (fade < 0.02) continue;
        const sx = vx + (field.gx[i] * Wc * H) / z;
        const sy = vy + (field.gy[i] * H) / z;
        const gh = (gSize / z) * field.gs[i];
        if (sx < -gh || sx > W + gh || sy < -gh || sy > horizonPx) continue;
        fade *= clamp01((horizonPx - sy) / footFadePx);
        if (fade < 0.02) continue;
        sxA[i] = sx; syA[i] = sy; fA[i] = fade;
        const nr = clamp01((1 / z - 1) / nearRef);

        const ddx = sx - vx, ddy = sy - vy;
        const dist = Math.hypot(ddx, ddy);
        let ux = 0, uy = 0, k = 0;
        if (dist > 1) { ux = ddx / dist; uy = ddy / dist; k = stretchAmt * clamp01(dist / (0.5 * W)); }
        const th = field.gr[i] * tilt * (kind ? 0.4 : 1);
        const cs = Math.cos(th), sn = Math.sin(th);
        const s00 = 1 + k * ux * ux, s01 = k * ux * uy, s11 = 1 + k * uy * uy;
        const m00 = s00 * cs + s01 * sn, m01 = -s00 * sn + s01 * cs;
        const m10 = s01 * cs + s11 * sn, m11 = -s01 * sn + s11 * cs;

        const ni = Math.min(5, (nr * 6) | 0);
        const ai = Math.min(3, (fade * 4) | 0);
        const b = gB[ni * 4 + ai];
        const segs = GLYPH_SEGS[field.gt[i]];
        const gw = gh * 0.7;
        for (let s = 0; s < segs.length; s += 4) {
          const u1 = segs[s] * gw, v1 = segs[s + 1] * gh;
          const u2 = segs[s + 2] * gw, v2 = segs[s + 3] * gh;
          b.push(sx + m00 * u1 + m01 * v1, sy + m10 * u1 + m11 * v1, sx + m00 * u2 + m01 * v2, sy + m10 * u2 + m11 * v2);
        }
      }

      const linkOp = clamp01(ADV.linkOpacity / 100);
      if (linkOp > 0) {
        const maxLen = 0.1 * W;
        for (let i = 0; i < n; i++) {
          const j = field.gl[i];
          if (j < 0 || fA[i] < 0.3 || fA[j] < 0.3) continue;
          if (Math.abs(zA[i] - zA[j]) > 0.12) continue;
          const lx = sxA[j] - sxA[i], ly = syA[j] - syA[i];
          if (lx * lx + ly * ly > maxLen * maxLen) continue;
          linkB.push(sxA[i], syA[i], sxA[j], syA[j]);
        }
        if (linkB.length) {
          ctx.strokeStyle = css(mix(far, mid, 0.3), linkOp);
          ctx.lineWidth = 1;
          strokeSegs(linkB);
        }
      }

      const gLine = (ADV.glyphLine / 10) * Math.sqrt(sc);
      const gOp = clamp01(ADV.glyphOpacity / 100);
      for (let ni = 0; ni < 6; ni++) {
        for (let ai = 0; ai < 4; ai++) {
          const arr = gB[ni * 4 + ai];
          if (!arr.length) continue;
          const t = (ni + 0.5) / 6;
          const col = t < 0.3 ? mix(far, mid, t / 0.3) : mix(mid, near, (t - 0.3) / 0.7);
          ctx.strokeStyle = css(col, gOp * (0.3 + 0.7 * ((ai + 0.5) / 4)));
          ctx.lineWidth = gLine * (0.9 + 1.4 * t);
          strokeSegs(arr);
        }
      }

      // ── Wall & Floor light points ──
      for (const b of wdB) b.length = 0;
      const dotR = (ADV.dotSize / 10000) * H * sc;
      for (let j = 0; j < field.m; j++) {
        const kind = field.dk[j];
        const z0 = kind ? zc0 : zw0;
        const L = kind ? zcL : zwL;
        const z = z0 + mod(field.dp[j] * L - travel, L);
        let fade = clamp01((1 - z) / farFade);
        fade *= kind ? clamp01((z - z0) / (L * 0.25)) : clamp01((z - z0) / 0.06);
        if (fade < 0.03) continue;
        const sx = vx + (field.dx[j] * Wc * H) / z;
        let sy, r;
        if (field.db[j]) {
          sy = horizonPx - field.dy[j] * H;
          r = Math.min(dotR * 1.4, dotR / z) * field.ds[j];
        } else {
          sy = vy + (field.dy[j] * H) / z;
          if (sy > horizonPx) continue;
          fade *= clamp01((horizonPx - sy) / footFadePx);
          r = (dotR / Math.sqrt(z)) * field.ds[j];
        }
        if (sx < -4 || sx > W + 4 || sy < -4 || fade < 0.03) continue;
        wdB[Math.min(3, (fade * 4) | 0)].push(sx, sy, r);
      }

      for (const b of fdB) b.length = 0;
      const fdChance = ADV.floorDotChance / 100;
      const fdR = (ADV.floorDotSize / 10000) * H * sc;
      for (let k = 0; k < R; k++) {
        for (let c = 0; c < cols; c++) {
          if (hash(c - C, k, 10, seed) >= fdChance) continue;
          const idx = k * cols + c;
          const x = fx[idx], y = fy[idx], z = fz[idx];
          if (x < -10 || x > W + 10 || y > H + 10) continue;
          const fade = clamp01((1 - z) / 0.06);
          if (fade < 0.03) continue;
          fdB[Math.min(3, (fade * 4) | 0)].push(x, y, fdR / z);
        }
      }

      for (let ai = 0; ai < 4; ai++) {
        const a = (ai + 0.5) / 4;
        if (wdB[ai].length) {
          ctx.fillStyle = css(halo, 0.14 * a * (1 + hover.t * 0.7));
          fillDots(wdB[ai], 1.8, 0.8);
          ctx.fillStyle = css(dotC, a);
          fillDots(wdB[ai], 1, 0);
        }
        if (fdB[ai].length) {
          ctx.fillStyle = css(halo, 0.2 * a);
          fillDots(fdB[ai], 1.5, 1);
          ctx.fillStyle = css(dotC, a);
          fillDots(fdB[ai], 1, 0);
          ctx.fillStyle = css(WHITE, 0.75 * a);
          fillDots(fdB[ai], 0.45, 0);
        }
      }

      ctx.globalCompositeOperation = 'source-over';
    }

    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
