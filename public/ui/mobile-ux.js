// Mobile UI: smooth 4-way swipe-to-peek with damped smoothing + Afterimage chromatic persistence trail
// Strictly scoped to phone (<=640px) + touch pointers — zero desktop impact.
(() => {
  const PHONE = matchMedia('(max-width: 640px)');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');

  // Tactile haptics for native Capacitor app (iOS/Android) + mobile web/PWA
  let lastHapticAt = 0;
  function haptic(kind = 'tick') {
    if (REDUCE.matches) return;
    const now = performance.now();
    if (kind === 'tick' && now - lastHapticAt < 45) return;
    lastHapticAt = now;
    try {
      const cap = window.Capacitor?.Plugins?.Haptics;
      if (cap) {
        if (kind === 'lock') { cap.impact?.({ style: 'MEDIUM' }); return; }
        if (kind === 'commit') { cap.impact?.({ style: 'HEAVY' }); return; }
        if (kind === 'mid') { cap.impact?.({ style: 'LIGHT' }); return; }
        if (cap.selectionChanged) { cap.selectionChanged(); return; }
        cap.impact?.({ style: 'LIGHT' });
        return;
      }
    } catch {}
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (kind === 'lock') navigator.vibrate([12, 22, 16]);
        else if (kind === 'commit') navigator.vibrate(18);
        else if (kind === 'mid') navigator.vibrate(9);
        else navigator.vibrate(7);
      }
    } catch {}
  }
  window.__AI_HAPTIC = haptic;

  function initPhoneRead() {
    let reading = null;
    let fling = 0;
    const atDrift = () => document.body.dataset.view === 'drift' && PHONE.matches;

    addEventListener('pointerdown', (e) => {
      cancelAnimationFrame(fling);
      reading = null;
      if (e.pointerType !== 'touch' || !atDrift()) return;
      const box = e.target.closest?.('#trace');
      if (box && box.scrollHeight > box.clientHeight + 8) {
        reading = { box, id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientY, t: e.timeStamp, v: 0, mode: '?', accScroll: 0 };
      }
    }, true);

    addEventListener('pointermove', (e) => {
      if (!reading || e.pointerId !== reading.id) return;
      const { box } = reading;
      if (reading.mode === '?') {
        const dx = e.clientX - reading.x;
        const dy = e.clientY - reading.y;
        if (Math.hypot(dx, dy) <= 10) return;
        // Only hijack as inner scroll if the user can actually scroll #trace further in that vertical direction
        const canScrollDir = dy < 0
          ? (box.scrollTop + box.clientHeight < box.scrollHeight - 2)
          : (box.scrollTop > 2);
        reading.mode = Math.abs(dy) > Math.abs(dx) && canScrollDir ? 'scroll' : 'drift';
        if (reading.mode === 'scroll') {
          haptic('tick');
          dispatchEvent(new PointerEvent('pointercancel', {
            pointerId: e.pointerId, pointerType: 'touch',
            clientX: reading.x, clientY: reading.y, bubbles: true,
          }));
        }
      }
      if (reading.mode !== 'scroll') return;
      e.stopImmediatePropagation();
      const step = e.clientY - reading.last;
      box.scrollTop -= step;
      reading.accScroll += Math.abs(step);
      if (reading.accScroll >= 140) {
        reading.accScroll = 0;
        haptic('tick');
      }
      const dt = Math.max(8, e.timeStamp - reading.t);
      reading.v = 0.7 * reading.v + 0.3 * (step / dt);
      reading.last = e.clientY;
      reading.t = e.timeStamp;
    }, true);

    const lift = (e) => {
      if (!reading || e.pointerId !== reading.id) return;
      if (reading.mode === 'scroll') {
        e.stopImmediatePropagation();
        const { box } = reading;
        const rawV = (e.type === 'pointercancel' || REDUCE.matches) ? 0 : reading.v * 13;
        let v = Math.max(-24, Math.min(24, rawV));
        let then = performance.now();
        const coast = (now) => {
          const k = Math.min(2, (now - then) / 16);
          then = now;
          box.scrollTop -= v * k;
          v *= Math.pow(0.925, k);
          if (Math.abs(v) > 0.25) fling = requestAnimationFrame(coast);
        };
        fling = requestAnimationFrame(coast);
      }
      reading = null;
    };
    addEventListener('pointerup', lift, true);
    addEventListener('pointercancel', (e) => { if (e.isTrusted) lift(e); }, true);
  }

  function initPeek() {
    const AX = { kin: [1, 0], stranger: [-1, 0], deeper: [0, 1], closer: [0, -1] };
    const OPP = { kin: 'stranger', stranger: 'kin', deeper: 'closer', closer: 'deeper' };
    const TONE = {
      deeper: 'var(--deeper, #d1ae6d)',
      closer: 'var(--closer, #d16d6d)',
      kin: 'var(--kin, #6fc3d9)',
      stranger: '#f3f1ec',
    };
    const EASE = 'cubic-bezier(.22, .84, .32, 1)';

    let geo = {};
    const card = document.createElement('p');
    card.className = 'ai-peek';
    card.hidden = true;
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML = '<span class="ai-peek-line"></span><span class="ai-peek-src"></span>';
    const line = card.firstChild, src = card.lastChild;
    document.body.append(card);

    // Directional lock-in fill bar + circular celestial space timer
    const R = 18;
    const CIRC = 2 * Math.PI * R;
    const lockBar = document.createElement('div');
    lockBar.className = 'ai-lock-bar';
    lockBar.setAttribute('aria-hidden', 'true');
    lockBar.innerHTML = '<div class="track"></div><div class="fill"></div>';
    document.body.append(lockBar);

    const spaceTimer = document.createElement('div');
    spaceTimer.className = 'ai-space-timer';
    spaceTimer.setAttribute('aria-hidden', 'true');
    spaceTimer.innerHTML = `<svg viewBox="0 0 46 46">
      <circle class="orbit-bg" cx="23" cy="23" r="${R}"/>
      <circle class="orbit-arc" cx="23" cy="23" r="${R}" stroke-dasharray="${CIRC.toFixed(2)}" stroke-dashoffset="${CIRC.toFixed(2)}"/>
      <rect class="orbit-dot" x="21.5" y="${(23 - R - 1.5).toFixed(1)}" width="3" height="3" shape-rendering="crispEdges" opacity="0"/>
      <g class="orbit-core" shape-rendering="crispEdges">
        <path class="px-star" d="M22 18h2v2h-2zM21 20h4v2h-4zM18 22h10v2h-10zM21 24h4v2h-4zM22 26h2v2h-2z"/>
        <rect class="px-hot" x="22" y="22" width="2" height="2"/>
      </g>
    </svg>`;
    document.body.append(spaceTimer);
    const orbitArc = spaceTimer.querySelector('.orbit-arc');
    const orbitDot = spaceTimer.querySelector('.orbit-dot');

    const updateLockHUD = (dir, pull, lock, locked) => {
      if (!dir || pull <= 0.08) {
        lockBar.classList.remove('on', 'locked');
        spaceTimer.classList.remove('on', 'locked');
        orbitArc.style.strokeDashoffset = CIRC.toFixed(2);
        orbitDot.setAttribute('opacity', '0');
        return;
      }
      const tone = TONE[dir] || '#f3f1ec';
      const prog = Math.min(1, Math.max(0, locked ? 1 : lock));
      lockBar.dataset.dir = dir;
      lockBar.style.setProperty('--tone', tone);
      lockBar.style.setProperty('--fill', prog.toFixed(3));
      lockBar.classList.add('on');
      lockBar.classList.toggle('locked', !!locked);

      // Position circular space progress indicator cleanly near the active direction
      const pos = dir === 'deeper'
        ? { left: '50%', top: '146px' }
        : dir === 'closer'
          ? { left: '50%', top: `${innerHeight - 146}px` }
          : dir === 'kin'
            ? { left: '56px', top: '50%' }
            : { left: `${innerWidth - 56}px`, top: '50%' };
      spaceTimer.style.left = pos.left;
      spaceTimer.style.top = pos.top;
      spaceTimer.style.setProperty('--tone', tone);
      const showTimer = pull >= 0.14 || prog > 0.02;
      spaceTimer.classList.toggle('on', showTimer);
      spaceTimer.classList.toggle('locked', !!locked);

      orbitArc.style.strokeDashoffset = (CIRC * (1 - prog)).toFixed(2);
      const ang = -Math.PI / 2 + prog * Math.PI * 2;
      orbitDot.setAttribute('x', (23 + R * Math.cos(ang) - 1.5).toFixed(1));
      orbitDot.setAttribute('y', (23 + R * Math.sin(ang) - 1.5).toFixed(1));
      orbitDot.setAttribute('opacity', prog > 0.02 ? '1' : '0');
    };

    const neighbour = (dir) => document.querySelector(`#drift .neighbour[data-dir="${dir}"]`);
    const fovea = () => document.querySelector('#drift .fovea');
    const mainOf = (title) => {
      const trace = document.getElementById('trace');
      const said = (el) => el.textContent.replace(/\s+/g, ' ').trim();
      const like = title
        ? [...(trace?.querySelectorAll('blockquote, p, h1, h2, h3, .lines') || [])].filter((el) => said(el).startsWith(title))
        : [];
      like.sort((x, y) => said(x).length - said(y).length);
      return like[0] || trace?.querySelector('blockquote, .lines') || trace;
    };
    const unit = () => Math.min(innerWidth, innerHeight) * 0.34;

    let shown = null;
    let hideTimer = 0;
    let hintTimer = 0;
    let at = null;
    let why = '';
    let peekTitle = '';
    let hintWas = null;

    const fill = (dir) => {
      const n = neighbour(dir);
      const go = n?.querySelector('.go');
      if (!go || go.disabled || !at) return false;
      peekTitle = n.querySelector('.title')?.textContent.trim() || '';
      const label = go.ariaLabel || '';
      const cut = label.indexOf(peekTitle);
      why = cut >= 0 ? label.slice(cut + peekTitle.length).replace(/^\.\s*/, '').trim() : '';
      // The pull shows why the neighbour is connected (the line hover shows on web), then what it is.
      line.textContent = why || peekTitle;
      src.textContent = why ? peekTitle : (n.querySelector('.meta')?.textContent.trim() || '');
      card.classList.toggle('is-why', !!why);

      const [kind = 'plain', said = ''] = (n.dataset.look || 'plain').split(' ');
      const trace = document.getElementById('trace');
      const probe = document.createElement(kind === 'lines' ? 'div' : 'blockquote');
      probe.className = `${kind === 'plain' ? '' : kind} ${said}`.trim();
      probe.innerHTML = kind === 'lines' ? '<p>x</p>' : 'x';
      probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
      trace?.append(probe);
      const cs = getComputedStyle(kind === 'lines' ? probe.firstChild : probe);
      const type = { font: cs.font, letterSpacing: cs.letterSpacing };
      probe.remove();

      const curMain = at.el, curSrc = trace?.querySelector(':scope > .source');
      if (curSrc) {
        const ss = getComputedStyle(curSrc);
        const gap = curMain ? curSrc.getBoundingClientRect().top - curMain.getBoundingClientRect().bottom : 8;
        Object.assign(src.style, { font: ss.font, letterSpacing: ss.letterSpacing, color: ss.color, marginTop: `${Math.max(4, Math.round(gap))}px` });
      }
      Object.assign(card.style, {
        ...type,
        color: TONE[dir],
        top: `${at.top}px`,
        width: `${at.width}px`,
        left: `${at.left}px`,
      });
      card.style.textShadow = `0 0 18px color-mix(in srgb, ${TONE[dir]} 40%, transparent)`;
      card.dataset.dir = dir;
      shown = dir;
      card.hidden = false;
      const f0 = fovea();
      const hint0 = f0?.querySelector(':scope > .hint');
      const acts0 = f0?.querySelector(':scope > .actions');
      // floor: the Closer preview rises to sit just above the hint and action row, never behind them.
      // The hint grows upward when it swaps to the longer "why" line, so measure that line first.
      let floor = null;
      if (hint0) {
        const hr = hint0.getBoundingClientRect();
        const ghost = hint0.cloneNode(true);
        (ghost.querySelector('#hint') || ghost).textContent = '';
        ghost.removeAttribute('id');
        ghost.querySelector('#hint')?.removeAttribute('id');
        ghost.style.cssText = `position:fixed;left:-9999px;top:0;width:${hr.width}px;visibility:hidden;pointer-events:none;translate:none;opacity:0`;
        hint0.parentNode.append(ghost);
        const tall = Math.max(hr.height, ghost.getBoundingClientRect().height);
        ghost.remove();
        floor = hr.bottom - tall - 14;
      } else if (acts0) {
        floor = acts0.getBoundingClientRect().top - 14;
      }
      geo = { nb: neighbour(dir).getBoundingClientRect(), h: card.offsetHeight || 28, floor };
      return true;
    };

    const render = (dir, p, ms = 0, vel = 0) => {
      const f = fovea();
      if (!f) return;
      if (dir && dir !== shown && !fill(dir)) p = 0;
      dir = dir || shown;

      const t = ms ? `translate ${ms}ms ${EASE}, opacity ${ms}ms ease` : 'none';
      const a = Math.min(Math.abs(p), 1);
      const b = Math.min(Math.max(0, p - 1), 1.3);
      const [x, y] = dir ? AX[dir] : [0, 0];
      const reach = x ? Math.min(240, (at?.width ?? 240) * 0.74) : 135;
      const move = Math.sign(p) * Math.pow(a, 1.15) * reach + b * (x ? 48 : 130);
      const dim = x ? Math.max(0, 1 - a * 0.88 - b * 0.9) : Math.max(0, 1 - a * 0.8 - b * 0.2);
      const acts = f.querySelector(':scope > .actions');


      const hint = f.querySelector(':scope > .hint');
      for (const el of f.children) {
        if (el !== hint && el !== acts) {
          Object.assign(el.style, {
            transition: t,
            translate: p ? `${(x * move).toFixed(1)}px ${(y * move).toFixed(1)}px` : '',
            opacity: p ? String(dim) : '',
            filter: '',
          });
        }
      }

      const hintText = hint?.querySelector('#hint') || hint;
      const toWhy = (on) => {
        if (on && hintWas === null) {
          hintWas = hintText.textContent;
          hintText.textContent = why;
          hint.classList.add('lit');
          hint.style.setProperty('--ghost', `var(--${dir})`);
        }
        if (!on && hintWas !== null) {
          hintText.textContent = hintWas;
          hintWas = null;
          hint.classList.remove('lit');
          hint.style.removeProperty('--ghost');
        }
      };

      clearTimeout(hintTimer);
      if (hint) {
        const k = 0; // the connection line now lives in the pulled card, so the hint keeps its own text
        if (k >= 0.2) {
          toWhy(true);
          Object.assign(hint.style, { transition: t, opacity: String((k - 0.2) / 0.8) });
        } else if (k > 0) {
          toWhy(false);
          Object.assign(hint.style, { transition: t, opacity: String(1 - k / 0.2) });
        } else if (hintWas !== null && ms) {
          Object.assign(hint.style, { transition: `opacity ${ms * 0.4}ms ease`, opacity: '0' });
          hintTimer = setTimeout(() => {
            toWhy(false);
            Object.assign(hint.style, { transition: `opacity ${ms * 0.6}ms ease`, opacity: '' });
          }, ms * 0.4);
        } else {
          toWhy(false);
          Object.assign(hint.style, { transition: t, opacity: '' });
        }
      }

      for (const d of Object.keys(OPP)) {
        const n = neighbour(d);
        if (n) Object.assign(n.style, { transition: t, opacity: dir && d === OPP[dir] && p > 0 ? String(1 - a) : '' });
      }
      for (const d of Object.keys(OPP)) {
        const n = neighbour(d);
        if (!n) continue;
        const lit = dir === d && p > 0 ? Math.min(1, a + b) : 0;
        n.classList.toggle('ai-peeked', lit > 0);
        if (lit) n.style.setProperty('--peek', lit.toFixed(3));
        else n.style.removeProperty('--peek');
      }

      clearTimeout(hideTimer);
      if (!dir) return;
      card.hidden = false;
      let shift;
      if (x) {
        shift = `${(-x * (1 - a) * reach).toFixed(1)}px 0`;
      } else {
        const nb = geo.nb || neighbour(dir).getBoundingClientRect();
        const h = geo.h || card.offsetHeight || 28;
        const up = y < 0 && geo.floor != null;
        const y0 = y > 0 ? nb.bottom - h : up ? geo.floor - h * 0.45 : nb.top;
        const y1 = y > 0 ? nb.bottom + 20 : up ? geo.floor - h : nb.top - h - 20;
        const y2 = at?.top ?? y1;
        const top = a < 1 || !b ? y0 + (y1 - y0) * a : y1 + (y2 - y1) * Math.min(b, 1);
        shift = `0 ${(top - (at?.top ?? 0)).toFixed(1)}px`;
      }
      Object.assign(card.style, {
        transition: t,
        opacity: String(p > 0 ? Math.max(0, (a - 0.14) / 0.86) : 0),
        translate: shift,
      });
      if (p <= 0) hideTimer = setTimeout(() => { card.hidden = true; shown = null; }, ms);
    };

    const reset = () => { render(null, 0); card.hidden = true; shown = null; updateLockHUD(null, 0, 0, false); };

    const commit = (dir, from = 1.1) => {
      updateLockHUD(dir, 1, 1, true);
      setTimeout(() => updateLockHUD(null, 0, 0, false), 220);
      const title = peekTitle;
      const ms = Math.round(280 + Math.max(0, 1.8 - from) * 140);
      render(dir, 2, ms, 0.014);
      setTimeout(() => {
        const f = fovea();
        const fromRect = line.getBoundingClientRect();
        const srcRect = src.textContent ? src.getBoundingClientRect() : null;
        if (f) Object.assign(f.style, { transition: 'none', opacity: '0' });
        neighbour(dir)?.querySelector('.go')?.click();
        reset();
        if (!f) return;
        f.getAnimations().forEach((an) => an.cancel());
        Object.assign(f.style, { opacity: '' });
        const main = mainOf(title);
        const toRect = main?.getBoundingClientRect();
        const newSrc = srcRect ? document.querySelector('#trace > .source') : null;
        const stay = [f.querySelector(':scope > .actions'), f.querySelector(':scope > .hint')];
        const rest = [...f.children, ...(document.getElementById('trace')?.children || [])].filter((el) => el !== main && !el.contains(main) && el !== newSrc && !stay.includes(el));
        const [cx, cy] = AX[dir] || [0, 0];
        const from = `${-cx * 28}px ${-cy * 28}px`;
        if (newSrc) { const r = newSrc.getBoundingClientRect(); Object.assign(newSrc.style, { transition: 'none', translate: `${(srcRect.left - r.left).toFixed(1)}px ${(srcRect.top - r.top).toFixed(1)}px` }); }
        for (const el of rest) Object.assign(el.style, { transition: 'none', opacity: '0', translate: from });
        if (main && toRect) {
          Object.assign(main.style, {
            transition: 'none',
            translate: `${(fromRect.left - toRect.left).toFixed(1)}px ${(fromRect.top - toRect.top).toFixed(1)}px`,
            color: TONE[dir],
            textShadow: '0 0 20px rgba(242,166,90,0.45), -3.5px 0 14px rgba(90,166,242,0.42)',
          });
        }
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (newSrc) Object.assign(newSrc.style, { transition: `translate .62s ${EASE}`, translate: '' });
          if (main) {
            Object.assign(main.style, {
              transition: `translate .62s ${EASE}, color .72s ease .08s, text-shadow .78s ease .08s`,
              translate: '',
              color: '',
              textShadow: '',
            });
          }
          for (const el of rest) {
            Object.assign(el.style, { transition: `opacity .46s ease .1s, translate .56s ${EASE} .06s`, opacity: '', translate: '' });
          }
          setTimeout(() => {
            for (const el of [main, newSrc, ...rest]) {
              if (!el) continue;
              el.style.transition = '';
              el.style.filter = '';
            }
          }, 960);
        }));
      }, ms - 24);
    };

    const way = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'stranger' : 'kin') : (dy < 0 ? 'closer' : 'deeper'));
    const mine = (e) => e.pointerType === 'touch' && PHONE.matches && document.body.dataset.view === 'drift';

    let drag = null;
    let swiped = -1e9;
    let rafId = 0;

    const stopLoop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
      document.body.classList.remove('ai-dragging');
    };

    const smoothLoop = (now) => {
      rafId = 0;
      if (!drag) return;
      const dt = Math.min(50, Math.max(4, now - (drag.rafT || now)));
      drag.rafT = now;
      if (drag.dir) {
        const target = drag.p > 2 ? 2 + (drag.p - 2) * 0.22 : Math.max(drag.p, -0.14);
        drag.sp += (target - drag.sp) * (1 - Math.exp(-dt / 30));
        render(drag.dir, drag.sp, 0, drag.v);

        // Pure distance-based progression (0 -> 1 strictly tracks how far the finger swiped)
        const valid = shown === drag.dir;

        // Emit mobile peek intent once per gesture so Smart 2-Turns-Ahead warms this direction's next turn
        if (valid && drag.sp >= 0.14 && !drag.peekEmitted) {
          drag.peekEmitted = true;
          try { window.dispatchEvent(new CustomEvent('ai:peek', { detail: { dir: drag.dir } })); } catch {}
        }

        const START_P = 0.10;
        const LOCK_P = 0.85;
        const prog = valid
          ? Math.min(1, Math.max(0, (drag.sp - START_P) / (LOCK_P - START_P)))
          : 0;
        drag.lock = prog;
        if (valid && prog >= 0.5 && !drag.midHaptic) {
          drag.midHaptic = true;
          haptic('mid');
        } else if (prog < 0.35) {
          drag.midHaptic = false;
        }
        if (valid && prog >= 0.99) {
          if (!drag.locked) {
            drag.locked = true;
            drag.lockedAt = now;
            haptic('lock');
          }
        } else if (drag.locked && prog < 0.82) {
          drag.locked = false;
          drag.lockedAt = 0;
        }

        updateLockHUD(valid ? drag.dir : null, drag.sp, drag.lock, drag.locked);
      }
      if (drag) rafId = requestAnimationFrame(smoothLoop);
    };

    addEventListener('click', (e) => {
      if (e.isTrusted && e.timeStamp - swiped < 420) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);

    addEventListener('pointerdown', (e) => {
      if (!mine(e)) return;
      if (drag && e.pointerId !== drag.id) {
        if (drag.dir) render(drag.dir, 0, 280);
        drag = null;
        stopLoop();
      }
      if (e.target.closest?.('.actions, header, .dock, #ai-filter-pill, .trail, .dial, .auth-backdrop, .bot-studio-backdrop, a, input')) return;
      e.stopImmediatePropagation();
      const el = mainOf('');
      const r = el?.getBoundingClientRect();
      const fr = fovea()?.getBoundingClientRect();
      const scrolled = document.getElementById('trace')?.scrollTop || 0;
      at = el && fr ? { el, top: r.top + scrolled, left: fr.left, width: fr.width } : null;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, dir: null, p: 0, sp: 0, v: 0, lastP: 0, lastT: e.timeStamp, lock: 0, locked: false, lockedAt: 0, peekEmitted: false, midHaptic: false, rafT: 0 };
      document.body.classList.add('ai-dragging');
    }, true);

    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopImmediatePropagation();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      const dist = Math.hypot(dx, dy);
      drag.moved = Math.max(drag.moved, dist);
      // Lock strictly to one direction after a clean 14px deadzone so diagonal drift never causes misswipes
      if (!drag.dir) {
        if (dist < 14) return;
        drag.dir = way(dx, dy);
        haptic('tick');
      }
      const [ax, ay] = AX[drag.dir];
      const p = (dx * ax + dy * ay) / unit();
      const dt = Math.max(1, e.timeStamp - drag.lastT);
      drag.v = 0.6 * drag.v + 0.4 * ((p - drag.lastP) / dt);
      drag.lastP = p;
      drag.lastT = e.timeStamp;
      drag.p = p;
      if (!rafId) rafId = requestAnimationFrame(smoothLoop);
    }, true);

    addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopImmediatePropagation();
      const d = drag;
      drag = null;
      stopLoop();
      if (!d.dir || d.moved < 14) { updateLockHUD(null, 0, 0, false); return; }
      swiped = e.timeStamp;
      if (d.locked || d.lock >= 0.95 || (shown === d.dir && d.p >= 0.90)) {
        haptic('commit');
        commit(d.dir, d.sp || d.p);
      } else {
        updateLockHUD(null, 0, 0, false);
        render(d.dir, 0, Math.round(320 + Math.min(Math.max(0, d.sp || d.p), 1) * 140));
      }
    }, true);

    addEventListener('pointercancel', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopImmediatePropagation();
      const d = drag;
      drag = null;
      stopLoop();
      updateLockHUD(null, 0, 0, false);
      render(d.dir, 0, 420);
    }, true);

    new MutationObserver(reset).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });

    // Prevent browser pull-to-refresh on downward swipes anywhere on #drift (including DEEPER/CLOSER/trace)
    document.addEventListener('touchmove', (e) => {
      if (PHONE.matches && document.body.dataset.view === 'drift' && e.target.closest?.('#drift') && !e.target.closest?.('.actions, .dial, header, .dock, .trail, a, input')) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  function boot() {
    initPeek();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

// Layout options for the phone drift controls while the placement is being chosen: ?mctl=b
(() => {
  const m = new URLSearchParams(location.search).get('mctl');
  if (m) document.documentElement.dataset.mctl = m;
})();

// Cosmos on phones: the how-to line leaves after the first touch on the sky.
(() => {
  const phone = () => window.matchMedia('(max-width: 640px)').matches;
  const boot = () => {
    let seen = false;
    try { seen = localStorage.getItem('afterimage.cosmosHintSeen') === '1'; } catch {}
    if (seen) document.body.classList.add('ai-hint-seen');
    document.addEventListener('pointerdown', (ev) => {
      if (seen || !phone() || document.body.dataset.view !== 'cosmos') return;
      if (ev.target.closest?.('.dock, header, #ai-cosmos-rail, #ai-cosmos-layer-toggle')) return;
      seen = true;
      document.body.classList.add('ai-hint-seen');
      try { localStorage.setItem('afterimage.cosmosHintSeen', '1'); } catch {}
    }, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

// Mobile soft-keyboard guard: hide floating bottom dock while typing on Android/iOS
// and cleanly reset viewport scroll/layout when the keyboard closes so the dock & meadow never shift.
(() => {
  const PHONE = window.matchMedia('(max-width: 640px)');
  const isField = (el) => Boolean(el && el.matches && el.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="range"]), textarea, [contenteditable="true"]'));
  let restH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  let wasKbd = false;
  let settleTimers = [];

  const clearSettles = () => {
    settleTimers.forEach((id) => clearTimeout(id));
    settleTimers = [];
  };

  const resetViewport = () => {
    if (!PHONE.matches) return;
    try {
      if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
      if (document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
      if (document.body.scrollTop) document.body.scrollTop = 0;
    } catch {}
  };

  const syncKeyboard = () => {
    if (!PHONE.matches) {
      document.body.classList.remove('ai-kbd-open');
      wasKbd = false;
      return;
    }
    const vv = window.visualViewport;
    const curH = vv ? vv.height : window.innerHeight;
    const active = document.activeElement;
    const typing = isField(active);

    if (!typing && curH > restH - 40) restH = Math.max(restH, curH);
    else if (curH > restH) restH = curH;

    const kbdOpen = typing && (restH - curH > 110);
    document.body.classList.toggle('ai-kbd-open', kbdOpen);

    if (wasKbd && !kbdOpen) {
      clearSettles();
      resetViewport();
      settleTimers.push(setTimeout(resetViewport, 140));
      settleTimers.push(setTimeout(resetViewport, 340));
    }
    wasKbd = kbdOpen;
  };

  document.addEventListener('focusin', (ev) => {
    if (!PHONE.matches || !isField(ev.target)) return;
    setTimeout(syncKeyboard, 80);
    setTimeout(syncKeyboard, 260);
  }, true);

  document.addEventListener('focusout', (ev) => {
    if (!PHONE.matches || !isField(ev.target)) return;
    clearSettles();
    settleTimers.push(setTimeout(() => {
      syncKeyboard();
      resetViewport();
    }, 100));
    settleTimers.push(setTimeout(() => {
      syncKeyboard();
      resetViewport();
    }, 320));
  }, true);

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncKeyboard, { passive: true });
    window.visualViewport.addEventListener('scroll', () => {
      if (!document.body.classList.contains('ai-kbd-open')) resetViewport();
    }, { passive: true });
  }
  window.addEventListener('resize', syncKeyboard, { passive: true });
  window.addEventListener('orientationchange', () => {
    restH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    setTimeout(() => { syncKeyboard(); resetViewport(); }, 260);
  });
})();

// Dock on phones: Keep joins Drift, Cosmos and Trails in the one pill, so the four places read as
// one group and the account orb stands apart. Desktop keeps Keep as its own orb.
(() => {
  const mq = window.matchMedia('(max-width: 640px)');
  const apply = () => {
    const dock = document.querySelector('.dock');
    const ways = dock?.querySelector('.ways');
    const keep = dock?.querySelector('.keep');
    if (!dock || !ways || !keep) return false;
    const joined = keep.parentElement === ways;
    if (mq.matches && !joined) ways.appendChild(keep);
    else if (!mq.matches && joined) dock.appendChild(keep);
    document.body.classList.toggle('ai-dock-joined', mq.matches);
    if (mq.matches !== joined) window.dispatchEvent(new Event('resize'));
    centre();
    return true;
  };

  // The account circle and the tab pill are centred on the screen as one pair; their spacing is kept.
  let shift = 0;
  const centre = () => {
    const ways = document.querySelector('.dock .ways');
    const bar = document.querySelector('header .auth-bar');
    const orb = bar?.querySelector('.auth-profile-trigger, .auth-btn') || bar;
    if (!mq.matches || !ways || !orb) { shift = 0; document.body.style.removeProperty('--ai-dock-shift'); return; }
    const a = orb.getBoundingClientRect();
    const b = ways.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const next = shift + (document.documentElement.clientWidth / 2 - (a.left + b.right) / 2);
    if (Math.abs(next) > 40 || Math.abs(next - shift) < 0.25) return;
    shift = next;
    document.body.style.setProperty('--ai-dock-shift', `${shift.toFixed(1)}px`);
  };
  window.addEventListener('resize', () => requestAnimationFrame(centre), { passive: true });

  // Hold or drag across the tab pill (and the Open | Academic switch): a label pops over the option
  // under the finger, and letting go opens it. Phones only.
  const tip = document.createElement('div');
  tip.id = 'ai-scrub-tip';
  tip.setAttribute('aria-hidden', 'true');
  let scrub = null;
  let blockClick = 0;
  const labelOf = (b) => b.dataset.lensTip || (b.getAttribute('aria-label') || '').split(/\s[—-]\s/)[0];
  const isOn = (b) => b.hasAttribute('aria-current') || b.getAttribute('aria-checked') === 'true';
  // The glass highlight rides with the finger: the dock's is two CSS variables, the lens switch's is a span.
  const glide = (root, b) => {
    if (!b || !b.offsetWidth) return;
    if (root.id === 'ai-filter-pill') {
      const th = root.querySelector('.ai-fp-thumb');
      if (!th) return;
      th.style.width = `${b.offsetWidth}px`;
      th.style.height = `${b.offsetHeight}px`;
      th.style.transform = `translate3d(${b.offsetLeft}px, ${b.offsetTop}px, 0)`;
    } else {
      root.style.setProperty('--thumb-x', `${b.offsetLeft}px`);
      root.style.setProperty('--thumb-w', `${b.offsetWidth}px`);
    }
  };
  const aim = (x) => {
    let best = null, d = 1e9;
    for (const b of scrub.btns) {
      const r = b.getBoundingClientRect();
      const dist = Math.abs(x - (r.left + r.width / 2));
      if (dist < d) { d = dist; best = b; }
    }
    if (best === scrub.hot) return;
    scrub.hot?.classList.remove('ai-scrub-hot');
    scrub.hot = best;
    best.classList.add('ai-scrub-hot');
    glide(scrub.root, best);
    const r = best.getBoundingClientRect();
    tip.textContent = labelOf(best);
    if (!tip.isConnected) document.body.appendChild(tip);
    const half = tip.offsetWidth / 2;
    const cx = Math.min(document.documentElement.clientWidth - half - 8, Math.max(half + 8, r.left + r.width / 2));
    tip.style.left = `${cx.toFixed(1)}px`;
    tip.style.top = `${(r.top - 12).toFixed(1)}px`;
    tip.classList.add('on');
    try { if (scrub.live) navigator.vibrate?.(6); } catch {}
    scrub.live = true;
  };
  const endScrub = (go) => {
    if (!scrub) return;
    const s = scrub;
    scrub = null;
    clearTimeout(s.timer);
    s.hot?.classList.remove('ai-scrub-hot');
    tip.classList.remove('on');
    s.root.classList.remove('ai-scrubbing');
    if (!s.live) return;
    blockClick = performance.now();
    if (go && s.hot && !isOn(s.hot)) { blockClick = 0; s.hot.click(); blockClick = performance.now(); }
    // Not switching (cancelled, same tab, or the tab refused): the highlight goes home
    const home = s.btns.find(isOn);
    if (home && home !== s.hot) glide(s.root, home);
    else if (!go && home) glide(s.root, home);
  };
  addEventListener('pointerdown', (e) => {
    if (!mq.matches || e.pointerType !== 'touch' || scrub) return;
    const root = e.target.closest?.('.dock .ways, #ai-filter-pill');
    if (!root) return;
    const btns = [...root.querySelectorAll('button')];
    if (btns.length < 2) return;
    scrub = { id: e.pointerId, root, btns, x: e.clientX, live: false, hot: null, timer: 0 };
    scrub.timer = setTimeout(() => { if (scrub) { scrub.root.classList.add('ai-scrubbing'); aim(scrub.x); } }, 260);
  }, true);
  addEventListener('pointermove', (e) => {
    if (!scrub || e.pointerId !== scrub.id) return;
    if (!scrub.live && Math.abs(e.clientX - scrub.x) < 10) return;
    clearTimeout(scrub.timer);
    scrub.root.classList.add('ai-scrubbing');
    aim(e.clientX);
  }, true);
  addEventListener('pointerup', (e) => { if (scrub && e.pointerId === scrub.id) endScrub(true); }, true);
  addEventListener('pointercancel', (e) => { if (scrub && e.pointerId === scrub.id) endScrub(false); }, true);
  addEventListener('click', (e) => {
    if (blockClick && e.isTrusted && performance.now() - blockClick < 450 && e.target.closest?.('.dock .ways, #ai-filter-pill')) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);

  const boot = () => { if (!apply()) setTimeout(boot, 120); else { setTimeout(centre, 500); setTimeout(centre, 1800); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
  mq.addEventListener?.('change', apply);
})();

// Home-screen app (iOS): flag it so the stylesheet can stretch the page to the full screen.
// ?vdebug=1 prints the viewport numbers on screen, for checking a real phone.
(() => {
  const standalone = window.navigator.standalone === true
    || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (standalone) document.documentElement.classList.add('ai-standalone');
  if (!/[?&]vdebug=1/.test(location.search)) return;
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:99999;margin:0;padding:6px 8px;'
    + 'font:11px/1.35 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.72);border-radius:8px;pointer-events:none;';
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;';
  const probeTop = document.createElement('div');
  probeTop.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;';
  const draw = () => {
    const r = probe.getBoundingClientRect();
    box.textContent = [
      'standalone ' + standalone,
      'screen ' + screen.width + 'x' + screen.height,
      'inner ' + innerWidth + 'x' + innerHeight,
      'html ' + document.documentElement.clientHeight + ' body ' + document.body.clientHeight,
      'visual ' + Math.round(window.visualViewport?.height || 0),
      'safe top ' + probeTop.offsetHeight + ' bottom ' + probe.offsetHeight,
      'fixed bottom edge ' + Math.round(r.bottom),
    ].join('\n');
  };
  const mount = () => { document.body.append(probe, probeTop, box); draw(); setInterval(draw, 800); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount, { once: true });
})();
