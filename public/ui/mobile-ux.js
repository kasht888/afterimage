/* ==========================================================================
   Afterimage — Mobile "Ascii Motion" Kinetic Engine & 4-Way Spring Swipe
   - 60fps reactive ASCII Vector Field canvas (#m-ascii-field) that ripples
     and intensifies toward your live swipe vector (↑ ↓ ← →)
   - Real damped harmonic oscillator (Hooke's law) 4-way swipe physics with
     rotational torque, text parallax, peeking ASCII reveal card, velocity
     projection, and kinetic ASCII character-decode settle on arrival
   - Live telemetry strip inside viewfinder ([DRIFT · AXIS] + live DX/DY)
   - Border-collapsed 2x2 Compass Matrix with high-contrast inversion &
     unified tap-to-fly choreography
   - Draggable Bottom Sheet for Keep "Specify?" & Shadow DOM Trails/Cosmos
   ========================================================================== */

(() => {
  const isMobileViewport = () => window.matchMedia('(max-width: 768px)').matches;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vibrate = (ms = 8) => {
    try { navigator.vibrate?.(ms); } catch {}
  };

  /* ── Shared Swipe Vector State (Feeds the Reactive ASCII Field in Real Time) ── */
  const swipeField = {
    vx: 0,      // normalized -1..1
    vy: 0,      // normalized -1..1
    energy: 0,  // 0..1 drag intensity
    shock: 0,   // 0..1 commit shockwave impulse
    color: [244, 242, 236],
  };

  /* ── 1. Reactive 60fps ASCII Motion Vector Field (#m-ascii-field) ── */
  function initAsciiMotionField() {
    const cv = document.createElement('canvas');
    cv.id = 'm-ascii-field';
    cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const ctx = cv.getContext('2d', { alpha: true });
    if (!ctx) return;

    const RAMP = ' .·:-=+*#%@';
    let cols = 0, rows = 0, cw = 0, ch = 0, dpr = 1;
    let raf = 0;
    let t = 0;
    let last = performance.now();

    const resize = () => {
      if (!isMobileViewport()) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cw = 13;
      ch = 18;
      cols = Math.ceil(w / cw);
      rows = Math.ceil(h / ch);
    };

    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || !isMobileViewport() || document.body.dataset.view !== 'drift') return;

      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      t += dt * (reducedMotion() ? 0 : (0.55 + swipeField.energy * 1.4));
      swipeField.shock = Math.max(0, swipeField.shock - dt * 2.4);

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.font = '400 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textBaseline = 'top';

      const e = swipeField.energy;
      const sh = swipeField.shock;
      const [cr, cg, cb] = swipeField.color;

      for (let r = 0; r < rows; r++) {
        const ny = r / Math.max(1, rows - 1); // 0..1
        const cy = (ny - 0.5) * 2;            // -1..1
        for (let c = 0; c < cols; c++) {
          const nx = c / Math.max(1, cols - 1);
          const cx = (nx - 0.5) * 2;

          // Calm diagonal drift wave + directional alignment during swipe
          const wave =
            Math.sin(cx * 3.1 + t * 0.9 - swipeField.vx * 2.2) *
            Math.cos(cy * 2.8 - t * 0.7 - swipeField.vy * 2.2);

          // Edge proximity in the active swipe direction intensifies ASCII density
          const dirPull = Math.max(0, cx * swipeField.vx + cy * swipeField.vy);
          const shockWave = sh > 0.01 ? Math.sin(Math.hypot(cx, cy) * 8 - (1 - sh) * 10) * sh * 0.6 : 0;

          const val = 0.22 + wave * 0.16 + dirPull * e * 0.68 + Math.max(0, shockWave);
          if (val < 0.14) continue;

          const idx = Math.min(RAMP.length - 1, Math.max(0, Math.floor(val * (RAMP.length - 1))));
          const chGlyph = RAMP[idx];
          if (chGlyph === ' ') continue;

          const tintMix = Math.min(1, dirPull * e * 1.25 + sh * 0.65);
          const rr = Math.round(230 + (cr - 230) * tintMix);
          const gg = Math.round(228 + (cg - 228) * tintMix);
          const bb = Math.round(236 + (cb - 236) * tintMix);
          const alpha = Math.min(0.55, 0.06 + val * (0.14 + e * 0.28 + sh * 0.2));

          ctx.fillStyle = `rgba(${rr},${gg},${bb},${alpha.toFixed(3)})`;
          ctx.fillText(chGlyph, c * cw, r * ch);
        }
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    resize();
    raf = requestAnimationFrame(draw);
  }

  /* ── Kinetic ASCII Character-Decode Effect (theosm™ style) ── */
  const SCRAMBLE_CHARS = '.:-=+*#%@/';
  function scrambleDecode(el, finalText, durationMs = 240) {
    if (!el || !finalText || reducedMotion()) return;
    const target = String(finalText);
    const len = target.length;
    const t0 = performance.now();

    const tick = (now) => {
      const u = Math.min(1, (now - t0) / durationMs);
      const locked = Math.floor(u * len);
      let out = '';
      for (let i = 0; i < len; i++) {
        if (i < locked || target[i] === ' ') {
          out += target[i];
        } else {
          out += SCRAMBLE_CHARS[(Math.floor(now * 0.04) + i * 7) % SCRAMBLE_CHARS.length];
        }
      }
      el.textContent = out;
      if (u < 1) requestAnimationFrame(tick);
      else el.textContent = target;
    };
    requestAnimationFrame(tick);
  }

  /* ── 2. Virtual Keyboard Detection (VisualViewport API) ── */
  function initKeyboardVisibility() {
    let baseH = window.innerHeight;
    const isEditable = (el) => {
      if (!el) return false;
      const tag = (el.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable) return true;
      if (el.shadowRoot?.activeElement && el.shadowRoot.activeElement !== el) {
        return isEditable(el.shadowRoot.activeElement);
      }
      return false;
    };

    const sync = () => {
      if (!isMobileViewport()) {
        document.body.classList.remove('m-kb-open');
        return;
      }
      const vv = window.visualViewport;
      const focused = isEditable(document.activeElement);
      const shrunk = vv ? (baseH - vv.height > 120) : false;
      document.body.classList.toggle('m-kb-open', Boolean(focused && (shrunk || /iPhone|iPad|Android/i.test(navigator.userAgent))));
    };

    window.addEventListener('resize', () => {
      if (!isEditable(document.activeElement)) baseH = window.innerHeight;
      sync();
    }, { passive: true });
    window.visualViewport?.addEventListener('resize', sync, { passive: true });
    document.addEventListener('focusin', sync, true);
    document.addEventListener('focusout', () => setTimeout(sync, 80), true);
  }

  /* ── 3. Spring-Physics 4-Way Drift Swipe Engine + ASCII Telemetry ── */
  function initDriftSwipeEngine() {
    const drift = document.getElementById('drift');
    const fovea = drift?.querySelector('.fovea');
    const trace = document.getElementById('trace');
    if (!drift || !fovea) return;

    // Add top Viewfinder Telemetry Bar inside .fovea
    const vfBar = document.createElement('div');
    vfBar.className = 'm-vf-bar';
    vfBar.setAttribute('aria-hidden', 'true');
    vfBar.innerHTML = `<span class="m-vf-status">VIEWFINDER · 4-AXIS</span><span class="m-vf-coords">000 / 000</span>`;
    fovea.prepend(vfBar);
    const vfStatus = vfBar.querySelector('.m-vf-status');
    const vfCoords = vfBar.querySelector('.m-vf-coords');

    // Create peeking incoming-direction back card right behind .fovea
    const peek = document.createElement('div');
    peek.className = 'm-peek-card';
    peek.setAttribute('aria-hidden', 'true');
    peek.innerHTML = `
      <span class="m-peek-dir"></span>
      <p class="m-peek-title"></p>
      <span class="m-peek-bar">░░░░░░░░░░</span>
      <span class="m-peek-cue">SWIPE TO COMMIT</span>
    `;
    drift.insertBefore(peek, fovea);

    const peekDirEl = peek.querySelector('.m-peek-dir');
    const peekTitleEl = peek.querySelector('.m-peek-title');
    const peekBarEl = peek.querySelector('.m-peek-bar');
    const peekCueEl = peek.querySelector('.m-peek-cue');

    const DIR_META = {
      deeper:   { arrow: '↑', label: 'DEEPER',   col: '#89c8ff', rgb: [137, 200, 255], fx: 0,     fy: -1.05, ex: 0,   ey: 36,  fieldX: 0,  fieldY: -1 },
      closer:   { arrow: '↓', label: 'CLOSER',   col: '#f7a552', rgb: [247, 165, 82],  fx: 0,     fy: 1.05,  ex: 0,   ey: -36, fieldX: 0,  fieldY: 1  },
      kin:      { arrow: '←', label: 'KIN',      col: '#7ef0b8', rgb: [126, 240, 184], fx: 1.15,  fy: 0,     ex: -36, ey: 0,   fieldX: 1,  fieldY: 0  },
      stranger: { arrow: '→', label: 'STRANGER', col: '#d89eff', rgb: [216, 158, 255], fx: -1.15, fy: 0,     ex: 36,  ey: 0,   fieldX: -1, fieldY: 0  },
    };

    const getDirInfo = (dir) => {
      const box = drift.querySelector(`.neighbour[data-dir="${dir}"]`);
      const btn = box?.querySelector('.go:not(:disabled)');
      const title = box?.querySelector('.title')?.textContent?.trim() || '';
      return { box, btn, title };
    };

    const clearHotPills = () => {
      drift.querySelectorAll('.neighbour.m-dir-hot').forEach((el) => {
        el.classList.remove('m-dir-hot');
        el.style.removeProperty('--hot-col');
      });
    };

    const formatBar = (p) => {
      const filled = Math.round(Math.max(0, Math.min(1, p)) * 10);
      return '▓'.repeat(filled) + '░'.repeat(10 - filled);
    };

    const fmtCoord = (n) => {
      const s = n >= 0 ? '+' : '-';
      return s + String(Math.min(999, Math.abs(Math.round(n)))).padStart(3, '0');
    };

    // Real 2D Damped Harmonic Oscillator (Hooke's law: F = -kx - cv)
    const spring = {
      x: 0, y: 0, vx: 0, vy: 0,
      tx: 0, ty: 0,
      scale: 1, tScale: 1, vScale: 0,
      torqueSign: 1,
      raf: 0,
      lastT: 0,
      mode: 'idle',
      activeDir: null,
      onDone: null,
    };

    const applyCardFrame = (x, y, scale = 1, opacity = 1, activeDir = null, progress = 0) => {
      const vw = Math.max(320, window.innerWidth);
      const rot = Math.max(-12, Math.min(12, (x / vw) * 16 * spring.torqueSign));
      fovea.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      fovea.style.opacity = String(opacity);

      if (trace) {
        const px = Math.max(-14, Math.min(14, x * 0.065));
        const py = Math.max(-12, Math.min(12, y * 0.055));
        trace.style.transform = (Math.abs(px) > 0.1 || Math.abs(py) > 0.1)
          ? `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`
          : '';
      }

      // Update live viewfinder coordinates & ASCII field vector
      if (Math.abs(x) > 1 || Math.abs(y) > 1) {
        vfCoords.textContent = `${fmtCoord(x)} / ${fmtCoord(y)}`;
        vfCoords.dataset.active = 'true';
      } else {
        vfCoords.textContent = '000 / 000';
        vfCoords.dataset.active = 'false';
      }

      if (activeDir && progress > 0.02) {
        const meta = DIR_META[activeDir];
        const p = Math.min(1, progress);
        peek.style.opacity = Math.min(1, p * 1.18).toFixed(3);
        peek.style.transform = `scale(${(0.93 + p * 0.07).toFixed(4)})`;
        peekBarEl.textContent = formatBar(p);
        swipeField.energy = p;
        swipeField.vx = meta.fieldX;
        swipeField.vy = meta.fieldY;
        swipeField.color = meta.rgb;
      } else if (spring.mode !== 'fly') {
        peek.style.opacity = '0';
        peek.style.transform = 'scale(0.93)';
        swipeField.energy = 0;
        swipeField.vx = 0;
        swipeField.vy = 0;
      }
    };

    const stopSpring = () => {
      if (spring.raf) {
        cancelAnimationFrame(spring.raf);
        spring.raf = 0;
      }
    };

    const startSpringTo = ({ tx = 0, ty = 0, tScale = 1, stiffness = 360, damping = 27, mode = 'snap', onDone = null }) => {
      stopSpring();
      spring.tx = tx;
      spring.ty = ty;
      spring.tScale = tScale;
      spring.mode = mode;
      spring.onDone = onDone;
      spring.lastT = performance.now();

      const step = (now) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - spring.lastT) / 1000));
        spring.lastT = now;

        const ax = -stiffness * (spring.x - spring.tx) - damping * spring.vx;
        const ay = -stiffness * (spring.y - spring.ty) - damping * spring.vy;
        const as = -stiffness * (spring.scale - spring.tScale) - damping * spring.vScale;

        spring.vx += ax * dt;
        spring.vy += ay * dt;
        spring.vScale += as * dt;

        spring.x += spring.vx * dt;
        spring.y += spring.vy * dt;
        spring.scale += spring.vScale * dt;

        const progress = spring.activeDir ? Math.min(1, Math.hypot(spring.x, spring.y) / 88) : 0;
        const op = mode === 'enter' ? Math.min(1, 0.35 + (spring.scale - 0.92) * 9) : 1;

        applyCardFrame(spring.x, spring.y, spring.scale, op, spring.activeDir, progress);

        const settled =
          Math.abs(spring.x - spring.tx) < 0.6 &&
          Math.abs(spring.y - spring.ty) < 0.6 &&
          Math.abs(spring.vx) < 6 &&
          Math.abs(spring.vy) < 6 &&
          Math.abs(spring.scale - spring.tScale) < 0.004;

        if (settled) {
          spring.x = spring.tx;
          spring.y = spring.ty;
          spring.scale = spring.tScale;
          spring.vx = spring.vy = spring.vScale = 0;
          spring.raf = 0;
          const cb = spring.onDone;
          spring.onDone = null;
          if (mode === 'snap' || mode === 'enter') {
            spring.mode = 'idle';
            spring.activeDir = null;
            fovea.style.transform = '';
            fovea.style.opacity = '';
            if (trace) trace.style.transform = '';
            vfStatus.textContent = 'VIEWFINDER · 4-AXIS';
            vfCoords.textContent = '000 / 000';
            vfCoords.dataset.active = 'false';
            peek.style.opacity = '0';
            peek.dataset.ready = 'false';
            swipeField.energy = 0;
            swipeField.vx = 0;
            swipeField.vy = 0;
            clearHotPills();
          }
          cb?.();
          return;
        }
        spring.raf = requestAnimationFrame(step);
      };

      spring.raf = requestAnimationFrame(step);
    };

    const setPeekDirection = (dir, ready) => {
      const meta = DIR_META[dir];
      const info = getDirInfo(dir);
      if (!meta) return;
      peek.style.setProperty('--peek-col', meta.col);
      peekDirEl.textContent = `[${meta.arrow}] ${meta.label}`;
      peekTitleEl.textContent = info.title || 'DRIFT';
      peekCueEl.textContent = ready ? 'RELEASE TO DRIFT' : 'KEEP SWIPING';
      peek.dataset.ready = ready ? 'true' : 'false';
      vfStatus.textContent = `${meta.arrow} ${meta.label}`;
      clearHotPills();
      if (info.box) {
        info.box.style.setProperty('--hot-col', meta.col);
        info.box.classList.add('m-dir-hot');
      }
    };

    let isProgrammaticClick = false;
    const commitDirection = (dir, fromSwipe = false) => {
      const meta = DIR_META[dir];
      const { btn } = getDirInfo(dir);
      if (!meta || !btn) {
        startSpringTo({ tx: 0, ty: 0, tScale: 1, mode: 'snap' });
        return;
      }

      vibrate(12);
      setPeekDirection(dir, true);
      swipeField.shock = 1;
      swipeField.color = meta.rgb;

      if (reducedMotion()) {
        clearHotPills();
        peek.style.opacity = '0';
        isProgrammaticClick = true;
        btn.click();
        isProgrammaticClick = false;
        return;
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const flyX = meta.fx * vw * 0.95;
      const flyY = meta.fy * vh * 0.65;

      if (!fromSwipe) {
        spring.torqueSign = 1;
        spring.vx = meta.fx * 900;
        spring.vy = meta.fy * 900;
      }

      spring.activeDir = dir;
      peek.style.opacity = '1';
      peek.style.transform = 'scale(1)';
      peekBarEl.textContent = '▓▓▓▓▓▓▓▓▓▓';

      stopSpring();
      spring.mode = 'fly';
      const startX = spring.x, startY = spring.y;
      const t0 = performance.now();
      const dur = 190;

      const flyStep = (now) => {
        const u = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - u, 3);
        const cx = startX + (flyX - startX) * e;
        const cy = startY + (flyY - startY) * e;
        const op = Math.max(0, 1 - u * 1.15);
        applyCardFrame(cx, cy, 1 - u * 0.04, op, dir, 1);

        if (u < 1) {
          spring.raf = requestAnimationFrame(flyStep);
          return;
        }

        // Advance real Afterimage Drift state
        isProgrammaticClick = true;
        btn.click();
        isProgrammaticClick = false;
        if (trace) trace.scrollTop = 0;

        // Kinetic ASCII character-decode on the incoming form badge
        setTimeout(() => {
          const formEl = trace?.querySelector('.form');
          if (formEl && formEl.textContent.trim()) {
            scrambleDecode(formEl, formEl.textContent.trim(), 220);
          }
        }, 25);

        // Spring incoming thought card cleanly into viewfinder
        spring.x = meta.ex;
        spring.y = meta.ey;
        spring.scale = 0.93;
        spring.vx = 0;
        spring.vy = 0;
        spring.vScale = 0;
        spring.activeDir = null;
        peek.style.opacity = '0';
        peek.dataset.ready = 'false';
        clearHotPills();

        startSpringTo({ tx: 0, ty: 0, tScale: 1, stiffness: 330, damping: 27, mode: 'enter' });
      };

      spring.raf = requestAnimationFrame(flyStep);
    };

    // Intercept 2x2 Compass Matrix taps so taps play the same directional flight + ASCII shockwave
    drift.addEventListener('click', (e) => {
      if (isProgrammaticClick || !isMobileViewport()) return;
      if (e.target.closest('.again')) return;
      const box = e.target.closest('.neighbour[data-dir]');
      const goBtn = e.target.closest('.go');
      if (!box || !goBtn || goBtn.disabled) return;
      const dir = box.dataset.dir;
      if (!DIR_META[dir]) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      commitDirection(dir, false);
    }, true);

    // 4-Way Touch Gesture Tracking with rolling velocity buffer
    let startX = 0, startY = 0;
    let tracking = false;
    let lockedAxis = null;
    let hapticReady = false;
    let samples = [];

    const pushSample = (x, y) => {
      const t = performance.now();
      samples.push({ x, y, t });
      while (samples.length > 6 && t - samples[0].t > 95) samples.shift();
    };

    const getVelocity = () => {
      if (samples.length < 2) return { vx: 0, vy: 0 };
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = Math.max(8, last.t - first.t) / 1000;
      return {
        vx: (last.x - first.x) / dt,
        vy: (last.y - first.y) / dt,
      };
    };

    fovea.addEventListener('touchstart', (e) => {
      if (!isMobileViewport() || document.body.dataset.view !== 'drift') return;
      if (e.touches.length !== 1) return;
      if (e.target.closest('button, a, input, textarea')) return;
      if (spring.mode === 'fly') return;
      stopSpring();

      const t = e.touches[0];
      const rect = fovea.getBoundingClientRect();
      const relY = (t.clientY - rect.top) / Math.max(1, rect.height);
      spring.torqueSign = relY < 0.55 ? 1 : -0.65;

      startX = t.clientX - spring.x;
      startY = t.clientY - spring.y;
      tracking = true;
      lockedAxis = null;
      hapticReady = false;
      spring.mode = 'drag';
      samples = [];
      pushSample(t.clientX, t.clientY);
    }, { passive: true });

    fovea.addEventListener('touchmove', (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      pushSample(t.clientX, t.clientY);

      if (!lockedAxis) {
        if (Math.hypot(dx, dy) < 10) return;
        if (Math.abs(dx) >= Math.abs(dy) * 1.05) {
          lockedAxis = 'x';
        } else {
          const canScroll = trace && (trace.scrollHeight > trace.clientHeight + 6);
          const atTop = !trace || trace.scrollTop <= 2;
          const atBottom = !trace || (trace.scrollTop + trace.clientHeight >= trace.scrollHeight - 4);
          if (!canScroll || (dy > 0 && atTop) || (dy < 0 && atBottom)) {
            lockedAxis = 'y';
          } else {
            tracking = false;
            spring.mode = 'idle';
            return;
          }
        }
      }

      e.preventDefault();

      if (lockedAxis === 'x') {
        spring.x = dx;
        spring.y = dy * 0.14;
        spring.activeDir = dx > 0 ? 'kin' : 'stranger';
      } else {
        spring.x = dx * 0.14;
        spring.y = dy;
        spring.activeDir = dy < 0 ? 'deeper' : 'closer';
      }

      const dist = lockedAxis === 'x' ? Math.abs(spring.x) : Math.abs(spring.y);
      const progress = Math.min(1, dist / 84);
      spring.scale = 1 - progress * 0.03;

      const info = getDirInfo(spring.activeDir);
      const ready = dist >= 82 && Boolean(info.btn);
      setPeekDirection(spring.activeDir, ready);

      if (ready && !hapticReady) {
        hapticReady = true;
        vibrate(9);
      } else if (!ready && hapticReady) {
        hapticReady = false;
      }

      applyCardFrame(spring.x, spring.y, spring.scale, 1, spring.activeDir, progress);
    }, { passive: false });

    const finishDrag = () => {
      if (!tracking) return;
      tracking = false;
      const { vx, vy } = getVelocity();
      spring.vx = vx;
      spring.vy = vy;

      const dir = spring.activeDir;
      const dist = lockedAxis === 'x' ? Math.abs(spring.x) : (lockedAxis === 'y' ? Math.abs(spring.y) : 0);
      const axisVel = lockedAxis === 'x' ? Math.abs(vx) : (lockedAxis === 'y' ? Math.abs(vy) : 0);
      const projected = dist + axisVel * 0.14;
      const shouldCommit = dir && (dist >= 82 || (dist >= 34 && projected >= 112));

      if (shouldCommit) {
        commitDirection(dir, true);
      } else {
        startSpringTo({ tx: 0, ty: 0, tScale: 1, stiffness: 360, damping: 27, mode: 'snap' });
      }
    };

    fovea.addEventListener('touchend', finishDrag, { passive: true });
    fovea.addEventListener('touchcancel', () => {
      if (!tracking) return;
      tracking = false;
      startSpringTo({ tx: 0, ty: 0, tScale: 1, stiffness: 360, damping: 27, mode: 'snap' });
    }, { passive: true });
  }

  /* ── 4. Draggable Architectural Bottom Sheet for Keep "Specify?" ── */
  function initKeepFormBottomSheet() {
    const backdrop = document.createElement('div');
    backdrop.className = 'm-sheet-backdrop';
    backdrop.dataset.open = 'false';

    const sheet = document.createElement('div');
    sheet.className = 'm-sheet';
    sheet.dataset.open = 'false';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'Specify form');
    sheet.innerHTML = `
      <div class="m-sheet-grab" aria-hidden="true"></div>
      <div class="m-sheet-head">
        <div>
          <h3 class="m-sheet-title">SPECIFY FORM</h3>
          <p class="m-sheet-sub">Optional · auto-detected if left blank</p>
        </div>
        <button type="button" class="m-sheet-close" aria-label="Close">×</button>
      </div>
      <div class="m-sheet-list"></div>
    `;
    document.body.append(backdrop, sheet);

    const listEl = sheet.querySelector('.m-sheet-list');
    let activeDropdown = null;

    const closeSheet = () => {
      backdrop.dataset.open = 'false';
      sheet.dataset.open = 'false';
      sheet.style.transform = '';
      document.body.style.overflow = '';
      if (activeDropdown) activeDropdown.dataset.open = 'false';
      activeDropdown = null;
    };

    const openSheetFor = (dd) => {
      const opts = Array.from(dd.querySelectorAll('.keep-type-opt'));
      if (!opts.length) return;
      activeDropdown = dd;
      listEl.innerHTML = '';

      opts.forEach((origBtn) => {
        const name = origBtn.querySelector('.keep-opt-name')?.textContent?.trim() || origBtn.textContent.trim();
        const hint = origBtn.querySelector('.keep-opt-hint')?.textContent?.trim() || '';
        const selected = origBtn.getAttribute('aria-selected') === 'true';

        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'm-sheet-opt';
        b.setAttribute('aria-selected', selected ? 'true' : 'false');
        b.innerHTML = `<span class="m-sheet-opt-name"></span><span class="m-sheet-opt-hint"></span>`;
        b.querySelector('.m-sheet-opt-name').textContent = name;
        b.querySelector('.m-sheet-opt-hint').textContent = hint;
        b.addEventListener('click', () => {
          vibrate(8);
          origBtn.click();
          closeSheet();
        });
        listEl.appendChild(b);
      });

      backdrop.dataset.open = 'true';
      sheet.dataset.open = 'true';
      document.body.style.overflow = 'hidden';
    };

    backdrop.addEventListener('click', closeSheet);
    sheet.querySelector('.m-sheet-close').addEventListener('click', closeSheet);

    let dragY = 0, dragStartY = 0, dragStartT = 0, dragging = false;
    sheet.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.m-sheet-list') && listEl.scrollTop > 0) return;
      dragging = true;
      dragStartY = e.clientY;
      dragStartT = performance.now();
      dragY = 0;
      sheet.style.transition = 'none';
    });
    sheet.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dragY = e.clientY - dragStartY;
      const offset = dragY < 0 ? dragY * 0.18 : dragY;
      sheet.style.transform = `translateY(${offset}px)`;
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      const vel = dragY / Math.max(1, performance.now() - dragStartT);
      sheet.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      if (dragY > 90 || vel > 0.5) {
        closeSheet();
      } else {
        sheet.style.transform = 'translateY(0)';
      }
    };
    sheet.addEventListener('pointerup', endDrag);
    sheet.addEventListener('pointercancel', endDrag);

    document.addEventListener('click', (e) => {
      if (!isMobileViewport()) return;
      const trig = e.target.closest?.('.keep-type-trigger');
      if (!trig) return;
      const dd = trig.closest('.keep-type-dd');
      if (!dd) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      vibrate(6);
      openSheetFor(dd);
    }, true);
  }

  /* ── 5. Shadow DOM Mobile Upgrades (Architectural Trails Deck & Cosmos Header) ── */
  function initShadowDomMobileStyles() {
    const bindTrailsDeckDepth = (root) => {
      const wrap = root.querySelector('.stripwrap');
      if (!wrap || wrap.dataset.mDepthBound === '1') return;
      wrap.dataset.mDepthBound = '1';

      let raf = 0;
      const updateDepth = () => {
        raf = 0;
        if (!isMobileViewport()) {
          wrap.querySelectorAll('.sitem').forEach((el) => {
            el.style.transform = '';
            el.style.opacity = '';
          });
          return;
        }
        const wRect = wrap.getBoundingClientRect();
        const cx = wRect.left + wRect.width * 0.5;
        const maxDist = Math.max(220, wRect.width * 0.72);
        wrap.querySelectorAll('.sitem').forEach((el) => {
          const r = el.getBoundingClientRect();
          const ex = r.left + r.width * 0.5;
          const norm = Math.min(1, Math.abs(ex - cx) / maxDist);
          const sc = 1 - norm * 0.055;
          const op = 1 - norm * 0.36;
          el.style.transform = `scale(${sc.toFixed(3)})`;
          el.style.opacity = op.toFixed(3);
        });
      };

      const schedule = () => {
        if (!raf) raf = requestAnimationFrame(updateDepth);
      };
      wrap.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule, { passive: true });
      schedule();
    };

    const injectTrailsMobile = () => {
      const root = document.getElementById('trails')?.shadowRoot;
      if (!root) return;
      if (!root.getElementById('m-trails-style')) {
        const st = document.createElement('style');
        st.id = 'm-trails-style';
        st.textContent = `
          @media (max-width: 768px) {
            .seqwrap { gap: 10px !important; }
            .shead {
              gap: 8px 12px !important;
              align-items: flex-start !important;
              flex-direction: column !important;
            }
            .stabs {
              flex-wrap: nowrap !important;
              overflow-x: auto !important;
              max-width: 100% !important;
              padding-bottom: 2px;
              scrollbar-width: none;
              -webkit-overflow-scrolling: touch;
            }
            .stabs::-webkit-scrollbar { display: none; }
            .stabs button {
              flex: none !important;
              min-height: 34px !important;
              padding: 6px 10px !important;
              border-radius: 2px !important;
              font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
              font-size: 11px !important;
              letter-spacing: 0.08em !important;
              text-transform: uppercase !important;
              white-space: nowrap;
            }
            .stitle {
              font-size: clamp(24px, 7.2vw, 34px) !important;
              margin: 4px 0 2px !important;
            }
            .sbtns { gap: 8px !important; width: 100%; }
            .sbtns button {
              min-height: 36px !important;
              padding: 6px 10px !important;
              border-radius: 2px !important;
              font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
              font-size: 10.5px !important;
              letter-spacing: 0.1em !important;
              text-transform: uppercase !important;
            }
            #sQuickSearch {
              font-size: 16px !important;
              min-height: 42px !important;
              border-radius: 2px !important;
              width: 100% !important;
              box-sizing: border-box !important;
            }
            .stripwrap {
              scroll-snap-type: x mandatory !important;
              scroll-padding-inline: 12px !important;
              -webkit-overflow-scrolling: touch !important;
              overscroll-behavior-x: contain;
            }
            .strip {
              padding: 12px 32px 16px 6px !important;
              gap: 6px;
            }
            .sitem {
              width: min(82vw, 320px) !important;
              scroll-snap-align: center !important;
              padding: 16px 15px 12px !important;
              border-radius: 2px !important;
              background: rgba(8, 8, 12, 0.92) !important;
              border: 1px solid rgba(255, 255, 255, 0.22) !important;
              box-sizing: border-box;
              will-change: transform, opacity;
            }
            .sitem .ctrl { opacity: 0.9 !important; gap: 6px !important; }
            .mini-btn { min-height: 38px !important; min-width: 38px !important; padding: 8px 10px !important; border-radius: 2px !important; }
            .cut { width: 96px !important; padding: 0 8px !important; }
          }
        `;
        root.appendChild(st);
      }
      bindTrailsDeckDepth(root);
    };

    const injectCosmosMobile = () => {
      const root = document.getElementById('cosmos-head')?.shadowRoot;
      if (!root || root.getElementById('m-cosmos-style')) return;
      const st = document.createElement('style');
      st.id = 'm-cosmos-style';
      st.textContent = `
        @media (max-width: 768px) {
          .fctl {
            gap: 8px 10px !important;
            flex-wrap: wrap !important;
            align-items: center !important;
          }
          .fctl input[type="search"],
          .fctl input[type="text"] {
            font-size: 16px !important;
            min-height: 38px !important;
            border-radius: 2px !important;
          }
          .fctl button,
          .seg button {
            min-height: 36px !important;
            padding: 6px 9px !important;
            border-radius: 2px !important;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
            font-size: 11px !important;
            letter-spacing: 0.08em !important;
            text-transform: uppercase !important;
          }
          .fctl .ddmenu {
            padding: 8px 10px !important;
            max-width: calc(100vw - 24px) !important;
            border-radius: 2px !important;
            background: rgba(8, 8, 12, 0.96) !important;
            border: 1px solid rgba(255, 255, 255, 0.24) !important;
          }
          .fctl .ddmenu button { min-height: 38px !important; padding: 8px 10px !important; }
        }
      `;
      root.appendChild(st);
    };

    const scan = () => {
      injectTrailsMobile();
      injectCosmosMobile();
    };

    const obs = new MutationObserver(scan);
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-view'], childList: true, subtree: true });
    scan();
    setTimeout(scan, 600);
    setTimeout(scan, 1800);
  }

  /* ── 6. Mobile Share Card Swipe-Down-to-Close ── */
  function initMobileShareCard() {
    let startY = 0, tracking = false;
    document.addEventListener('touchstart', (e) => {
      if (!isMobileViewport()) return;
      const modal = document.getElementById('ai-holo-share');
      if (!modal || modal.dataset.open !== 'true') return;
      if (e.target.closest('.hfb-actions, .hfb-close')) return;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const modal = document.getElementById('ai-holo-share');
      if (!modal || modal.dataset.open !== 'true') return;
      const dy = (e.changedTouches[0]?.clientY || 0) - startY;
      if (dy > 90) {
        vibrate(8);
        modal.querySelector('.hfb-close')?.click();
      }
    }, { passive: true });
  }

  function boot() {
    initAsciiMotionField();
    initKeyboardVisibility();
    initDriftSwipeEngine();
    initKeepFormBottomSheet();
    initShadowDomMobileStyles();
    initMobileShareCard();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
