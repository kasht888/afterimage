// Mobile UI: smooth 4-way swipe-to-peek with damped smoothing + Afterimage chromatic persistence trail
// Strictly scoped to phone (<=640px) + touch pointers — zero desktop impact.
(() => {
  const PHONE = matchMedia('(max-width: 640px)');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');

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
        reading = { box, id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientY, t: e.timeStamp, v: 0, mode: '?' };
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

    const card = document.createElement('p');
    card.className = 'ai-peek';
    card.hidden = true;
    card.setAttribute('aria-hidden', 'true');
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
      <circle class="orbit-dot" cx="23" cy="${23 - R}" r="2.2" opacity="0"/>
      <path class="orbit-core" d="M23 18.8 L24.1 21.9 L27.2 23 L24.1 24.1 L23 27.2 L21.9 24.1 L18.8 23 L21.9 21.9 Z"/>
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
      const fillAmt = Math.min(1, Math.max(0, locked ? 1 : pull * 0.35 + lock * 0.72));
      lockBar.dataset.dir = dir;
      lockBar.style.setProperty('--tone', tone);
      lockBar.style.setProperty('--fill', fillAmt.toFixed(3));
      lockBar.classList.add('on');
      lockBar.classList.toggle('locked', !!locked);

      // Position circular space timer cleanly near the active direction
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
      const showTimer = pull >= 0.28 || lock > 0.02;
      spaceTimer.classList.toggle('on', showTimer);
      spaceTimer.classList.toggle('locked', !!locked);

      const prog = Math.min(1, Math.max(0, locked ? 1 : lock));
      orbitArc.style.strokeDashoffset = (CIRC * (1 - prog)).toFixed(2);
      const ang = -Math.PI / 2 + prog * Math.PI * 2;
      orbitDot.setAttribute('cx', (23 + R * Math.cos(ang)).toFixed(2));
      orbitDot.setAttribute('cy', (23 + R * Math.sin(ang)).toFixed(2));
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
    let hintWas = null;

    const fill = (dir) => {
      const n = neighbour(dir);
      const go = n?.querySelector('.go');
      if (!go || go.disabled || !at) return false;
      card.textContent = n.querySelector('.title')?.textContent.trim() || '';
      const label = go.ariaLabel || '';
      const cut = label.indexOf(card.textContent);
      why = cut >= 0 ? label.slice(cut + card.textContent.length).replace(/^\.\s*/, '').trim() : '';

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

      Object.assign(card.style, {
        ...type,
        color: TONE[dir],
        top: `${at.top}px`,
        width: `${at.width}px`,
        left: `${at.left}px`,
      });
      card.dataset.dir = dir;
      shown = dir;
      return true;
    };

    const render = (dir, p, ms = 0, vel = 0) => {
      const f = fovea();
      if (!f) return;
      if (dir && dir !== shown && !fill(dir)) p = 0;
      dir = dir || shown;

      const t = ms ? `translate ${ms}ms ${EASE}, opacity ${ms}ms ease, filter ${ms}ms ease, text-shadow ${ms}ms ease` : 'none';
      const a = Math.min(Math.abs(p), 1);
      const b = Math.min(Math.max(0, p - 1), 1.3);
      const [x, y] = dir ? AX[dir] : [0, 0];
      const reach = x ? Math.min(240, (at?.width ?? 240) * 0.74) : 135;
      const move = Math.sign(p) * Math.pow(a, 1.15) * reach + b * (x ? 48 : 130);
      const dim = x ? Math.max(0, 1 - a * 0.88 - b * 0.9) : Math.max(0, 1 - a * 0.65 - b * 0.35);

      // Afterimage chromatic ghost persistence trail proportional to drag progress & velocity
      const ghostAmt = p > 0 ? Math.min(1, a * 0.75 + Math.abs(vel) * 40) : 0;
      const blurPx = p > 0 ? (a * 2.4 + b * 2.2).toFixed(2) : '0';
      const gx = (-x * ghostAmt * 5.5).toFixed(1);
      const gy = (-y * ghostAmt * 5.5).toFixed(1);
      const outGhost = p > 0
        ? `drop-shadow(${gx}px ${gy}px 6px rgba(90,166,242,${(ghostAmt * 0.32).toFixed(2)})) drop-shadow(${(-gx * 0.6).toFixed(1)}px ${(-gy * 0.6).toFixed(1)}px 8px rgba(242,166,90,${(ghostAmt * 0.28).toFixed(2)})) blur(${blurPx}px)`
        : '';

      const hint = f.querySelector(':scope > .hint');
      for (const el of f.children) {
        if (el !== hint) {
          Object.assign(el.style, {
            transition: t,
            translate: p ? `${(x * move).toFixed(1)}px ${(y * move).toFixed(1)}px` : '',
            opacity: p ? String(dim) : '',
            filter: p ? outGhost : '',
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
        const k = dir && p > 0 && why ? a : 0;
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
        const nb = neighbour(dir).getBoundingClientRect();
        const h = card.offsetHeight || 28;
        const y0 = y > 0 ? nb.bottom - h : nb.top;
        const y1 = y > 0 ? nb.bottom + 20 : nb.top - h - 20;
        const y2 = at?.top ?? y1;
        const top = a < 1 || !b ? y0 + (y1 - y0) * a : y1 + (y2 - y1) * Math.min(b, 1);
        shift = `0 ${(top - (at?.top ?? 0)).toFixed(1)}px`;
      }
      const inShadow = `${(-x * ghostAmt * 5).toFixed(1)}px ${(-y * ghostAmt * 5).toFixed(1)}px 12px rgba(90,166,242,${(0.32 * ghostAmt).toFixed(2)}), ${(x * ghostAmt * 3).toFixed(1)}px ${(y * ghostAmt * 3).toFixed(1)}px 16px rgba(242,166,90,${(0.32 * ghostAmt).toFixed(2)}), 0 0 18px color-mix(in srgb, ${TONE[dir]} 40%, transparent)`;
      Object.assign(card.style, {
        transition: t,
        opacity: String(p > 0 ? Math.max(0, (a - 0.14) / 0.86) : 0),
        translate: shift,
        textShadow: inShadow,
      });
      if (p <= 0) hideTimer = setTimeout(() => { card.hidden = true; shown = null; }, ms);
    };

    const reset = () => { render(null, 0); card.hidden = true; shown = null; updateLockHUD(null, 0, 0, false); };

    const commit = (dir, from = 1.1) => {
      updateLockHUD(dir, 1, 1, true);
      setTimeout(() => updateLockHUD(null, 0, 0, false), 220);
      const title = card.textContent;
      const ms = Math.round(280 + Math.max(0, 1.8 - from) * 140);
      render(dir, 2, ms, 0.014);
      setTimeout(() => {
        const f = fovea();
        const fromRect = card.getBoundingClientRect();
        if (f) Object.assign(f.style, { transition: 'none', opacity: '0' });
        neighbour(dir)?.querySelector('.go')?.click();
        reset();
        if (!f) return;
        f.getAnimations().forEach((an) => an.cancel());
        Object.assign(f.style, { opacity: '' });
        const main = mainOf(title);
        const toRect = main?.getBoundingClientRect();
        const rest = [...f.children, ...(document.getElementById('trace')?.children || [])].filter((el) => el !== main && !el.contains(main));
        for (const el of rest) Object.assign(el.style, { transition: 'none', opacity: '0', filter: 'blur(3.5px)' });
        if (main && toRect) {
          Object.assign(main.style, {
            transition: 'none',
            translate: `${(fromRect.left - toRect.left).toFixed(1)}px ${(fromRect.top - toRect.top).toFixed(1)}px`,
            color: TONE[dir],
            textShadow: '0 0 20px rgba(242,166,90,0.45), -3.5px 0 14px rgba(90,166,242,0.42)',
          });
        }
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (main) {
            Object.assign(main.style, {
              transition: `translate .62s ${EASE}, color .72s ease .08s, text-shadow .78s ease .08s`,
              translate: '',
              color: '',
              textShadow: '',
            });
          }
          for (const el of rest) {
            Object.assign(el.style, { transition: 'opacity .52s ease .1s, filter .56s ease .1s', opacity: '', filter: '' });
          }
          setTimeout(() => {
            for (const el of [main, ...rest]) {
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
        drag.sp += (target - drag.sp) * 0.18;
        render(drag.dir, drag.sp, 0, drag.v);

        // Hold-to-lock-in: charges circular space timer when peeking past threshold
        const valid = shown === drag.dir;
        if (valid && drag.sp >= 0.42) {
          const boost = 1 + Math.max(0, drag.sp - 0.85) * 0.95;
          drag.lock = Math.min(1, drag.lock + (dt / 620) * boost);
          if (drag.lock >= 1 && !drag.locked) {
            drag.locked = true;
            drag.lockedAt = now;
            if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
          }
        } else if (!drag.locked || drag.sp < 0.34) {
          drag.locked = false;
          drag.lockedAt = 0;
          drag.lock = Math.max(0, drag.lock - dt / 240);
        }

        updateLockHUD(valid ? drag.dir : null, drag.sp, drag.lock, drag.locked);

        // Auto-commit smoothly right after the lock-in pulse completes
        if (drag.locked && now - drag.lockedAt >= 130) {
          const d = drag;
          drag = null;
          stopLoop();
          swiped = performance.now();
          commit(d.dir, d.sp || d.p);
          return;
        }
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
      if (e.target.closest?.('.actions, header, .dock, .trail, .dial, .auth-backdrop, .bot-studio-backdrop, a, input')) return;
      e.stopImmediatePropagation();
      const el = mainOf('');
      const r = el?.getBoundingClientRect();
      const fr = fovea()?.getBoundingClientRect();
      const scrolled = document.getElementById('trace')?.scrollTop || 0;
      at = el && fr ? { el, top: r.top + scrolled, left: fr.left, width: fr.width } : null;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, dir: null, p: 0, sp: 0, v: 0, lastP: 0, lastT: e.timeStamp, lock: 0, locked: false, lockedAt: 0, rafT: 0 };
      document.body.classList.add('ai-dragging');
    }, true);

    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopImmediatePropagation();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (drag.moved < 8) return;
      let dir = way(dx, dy);
      let p = Math.max(Math.abs(dx), Math.abs(dy)) / unit();
      if (drag.dir && dir !== drag.dir) {
        if (p < 0.25) {
          const [ax, ay] = AX[drag.dir];
          dir = drag.dir;
          p = (dx * ax + dy * ay) / unit();
        } else {
          drag.lock = 0;
          drag.locked = false;
          drag.lockedAt = 0;
        }
      }
      const dt = Math.max(1, e.timeStamp - drag.lastT);
      drag.v = dir === drag.dir ? 0.6 * drag.v + 0.4 * ((p - drag.lastP) / dt) : 0;
      drag.lastP = p;
      drag.lastT = e.timeStamp;
      drag.dir = dir;
      drag.p = p;
      if (!rafId) rafId = requestAnimationFrame(smoothLoop);
    }, true);

    addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopImmediatePropagation();
      const d = drag;
      drag = null;
      stopLoop();
      if (d.moved < 8) { updateLockHUD(null, 0, 0, false); return; }
      swiped = e.timeStamp;
      if (d.locked || d.lock >= 0.96) {
        commit(d.dir, d.sp || d.p);
      } else {
        updateLockHUD(null, 0, 0, false);
        render(d.dir, 0, Math.round(360 + Math.min(d.sp || d.p, 1) * 140));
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
    initPhoneRead();
    initPeek();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
