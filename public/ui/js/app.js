import {
  traces,
  keepIds,
  latestKeepId,
  starColor,
  neighbour,
  canExpand,
  isExpanding,
  isExpandingStranger,
  expandError,
  clearExpandError,
  apiExpand,
  apiResynthStranger,
  apiSource,
  apiImage,
  showErrorPopup,
  availableModels,
  selectedModel,
  setSelectedModel,
} from './traces.js';
import { createTrail } from './trail.js';
import { createKeeper } from './keep.js';

const $ = (selector) => document.querySelector(selector);
const body = document.body;
const neighbours = document.querySelectorAll('.neighbour');
const ids = () => Object.keys(traces);
const still = matchMedia('(prefers-reduced-motion: reduce)');

let space = null;

const PX = {
  deeper: 'M5 2h2v1h1v1h1v1h1v1H8V5H7v5H5V5H4v1H2V5h1V4h1V3h1V2z',
  closer: 'M5 2h2v5h1V6h2v1H9v1H8v1H7v1H5V9H4V8H3V7H2V6h2v1h1V2z',
  kin: 'M5 2h1v2H5v1h5v2H5v1h1v2H5V9H4V8H3V7H2V5h1V4h1V3h1V2z',
  stranger: 'M6 2h1v1h1v1h1v1h1v2H9v1H8v1H7v1H6V8h1V7H2V5h5V4H6V2z',
  passage: 'M1 2h4v1h1v7H5V9H1V2zm1 1v5h3V3H2zm5 0h4v6H7v1H6V3h1zm1 0v5h2V3H8z',
  scene: 'M1 2h10v8H1V2zm1 1v1h1V3H2zm7 0v1h1V3H9zM4 3v6h4V3H4zM2 5v2h1V5H2zm7 0v2h1V5H9zM2 8v1h1V8H2zm7 0v1h1V8H9z',
  dialogue: 'M1 2h10v6H6v1H5v1H4V8H1V2zm1 1v4h9V3H2zm2 1h4v1H4V4zm0 2h2v1H4V6z',
  moment: 'M5 1h2v3h1v1h3v2H8v1H7v3H5V8H4V7H1V5h3V4h1V1zm0 4v2h2V5H5z',
  concept: 'M5 1h2v1h1v1h1v1h1v1h1v2h-1v1H9v1H8v1H7v1H5v-1H4V9H3V8H2V7H1V5h1V4h1V3h1V2h1V1zm0 2v1H4v1H3v2h1v1h1v1h2V8h1V7h1V5H8V4H7V3H5z',
};
const pxIcon = (name, cls = 'px-ico') => PX[name]
  ? `<svg class="${cls}" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="${PX[name]}"/></svg>`
  : '';

const directions = {
  deeper: { key: 'ArrowUp', arrow: pxIcon('deeper', 'px-ico px-dir'), name: 'Deeper', star: '#f7a552', turn: [0, 1], forward: 0, slide: [0, -1] },
  kin: { key: 'ArrowLeft', arrow: pxIcon('kin', 'px-ico px-dir'), name: 'Kin', star: '#6fd0e8', turn: [1, 0], forward: 0.75, slide: [-1, 0] },
  stranger: { key: 'ArrowRight', arrow: pxIcon('stranger', 'px-ico px-dir'), name: 'Stranger', star: '#a5a6b0', turn: [-1, 0], forward: 0.75, slide: [1, 0] },
  closer: { key: 'ArrowDown', arrow: pxIcon('closer', 'px-ico px-dir'), name: 'Closer', star: '#ff5b4d', turn: [0, 0], forward: 3, slide: [0, 1] },
};
const DIR_LABELS = { deeper: '↑ Deeper', closer: '↓ Closer', kin: '← Kin', stranger: '→ Stranger' };
const HINT = matchMedia('(pointer: coarse)').matches
  ? 'Tap any direction below or swipe to drift.'
  : 'Hover a neighbour to see why it’s connected. Use the arrow keys or swipe to drift.';
const STARTED = '#ffdc5e';

let here = latestKeepId();
let steps = [];
const sequence = new Set();

const far = () => Number($('[name=far]:checked')?.value || 4);
const isField = () => body.dataset.view === 'field';
const isDrift = () => body.dataset.view === 'drift';
const isOpen = () => body.classList.contains('open');
const scrolls = () => document.documentElement.scrollHeight > innerHeight + 1;
const trailIds = () => steps.map((s) => s.id);

/* ── Drawing ── */

const safe = (text) => String(text ?? '').replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt(0)};`);
const normCmp = (s) => String(s || '').replace(/^(underneath|an instance|both|a leap):\s*/i, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const parseDialogueLines = (trace) => {
  if (Array.isArray(trace.lines) && trace.lines.length) {
    const hasSpeaker = trace.lines.some((l) => l[0]);
    if (hasSpeaker) return trace.lines;
  }
  const rawParts = String(trace.text || '').split(/\n|\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
  let fallbackSpeaker = '';
  const srcJoined = (trace.source || []).join(' · ');
  const mAttr = srcJoined.match(/·\s*([A-Za-z][A-Za-z .'-]{1,24})(?:\s*$|\s*·)/);
  if (mAttr && !/^(external|deeper|closer|kin|stranger|keep|dialogue|k_\d+)/i.test(mAttr[1].trim())) {
    fallbackSpeaker = mAttr[1].trim();
  }
  const lines = rawParts.map((part, idx) => {
    const m = part.match(/^([A-Za-z][A-Za-z0-9 .’'-]{0,22}):\s*(.+)$/);
    if (m) return [m[1].trim(), m[2].trim()];
    return [idx === 0 ? fallbackSpeaker : '', part];
  });
  if (lines.length) lines[lines.length - 1].push(1);
  return lines;
};

const drawTrace = (trace, isKept) => {
  if (!trace) return '';
  const fk = trace.formKey || 'passage';
  const isDupNav = (s) => /^[↑↓←→]\s*(deeper|closer|kin|stranger)\s+of\b/i.test(String(s || '').trim());
  const srcParts = (trace.source || []).filter((s) => s && !isDupNav(s));
  const showCtx = trace.context && normCmp(trace.context) !== normCmp(trace.text);
  const showRes = trace.residue && normCmp(trace.residue) !== normCmp(trace.text) && normCmp(trace.residue) !== normCmp(trace.context);
  const keptBadge = isKept ? ' <span class="kept-tag">● Kept</span>' : '';
  let bodyHtml = '';

  if (fk === 'dialogue') {
    const lines = parseDialogueLines(trace);
    bodyHtml = `<div class="dialogue-script">${lines.map((l) =>
      `<div class="d-cue${l[2] ? ' turn' : ''}">${l[0] ? `<span class="speaker">${safe(l[0])}</span>` : ''}<p class="d-speech">${safe(l[1])}</p></div>`
    ).join('')}</div>`;
  } else if (fk === 'scene') {
    const slug = srcParts.slice(0, 2).join('  ·  ');
    bodyHtml = `<div class="scene-frame">${slug ? `<p class="scene-slug">${safe(slug)}</p>` : ''}<p class="scene-body${trace.text.length > 260 ? ' long' : ''}">${safe(trace.text)}</p></div>`;
  } else if (fk === 'moment') {
    const stamp = srcParts.join(' · ');
    bodyHtml = `<div class="moment-note">${stamp ? `<p class="moment-stamp">${safe(stamp)}</p>` : ''}<p class="moment-body${trace.text.length > 260 ? ' long' : ''}">${safe(trace.text)}</p></div>`;
  } else if (fk === 'concept') {
    const showHeading = trace.title && normCmp(trace.title) !== normCmp(trace.text);
    bodyHtml = `<div class="concept-card">${showHeading ? `<h3 class="concept-title">${safe(trace.title)}</h3><hr class="concept-rule" />` : ''}<p class="concept-body${trace.text.length > 260 ? ' long' : ''}">${safe(trace.text)}</p></div>`;
  } else {
    bodyHtml = `<blockquote class="passage-quote${trace.text.length > 260 ? ' long' : ''}">${safe(trace.text)}</blockquote>`;
  }

  const showFooterSrc = fk !== 'scene' && fk !== 'moment';
  return `
    <p class="form label">${pxIcon(fk, 'px-ico px-form')}${safe(trace.form)}${keptBadge}</p>
    ${bodyHtml}
    ${showCtx ? `<p class="context">${safe(trace.context)}</p>` : ''}
    ${showFooterSrc && srcParts.length ? `<p class="source">${srcParts.map((part) => `<span>${safe(part)}</span>`).join(' ')}</p>` : ''}
    ${showRes ? `<p class="residue">${safe(trace.residue)}</p>` : ''}`;
};

function renderArrival(trace) {
  const box = $('#arrival');
  if (!box || !trace) return;
  const idx = steps.length - 1;
  let how = '';
  let why = '';
  if (idx > 0) {
    const prevStep = steps[idx - 1];
    const curStep = steps[idx];
    const prev = traces[prevStep.id];
    const dir = curStep.way && DIR_LABELS[curStep.way] ? curStep.way : (trace.meta?.lens || '');
    how = `${dir ? (DIR_LABELS[dir] || dir) : 'Moved'}${prev ? ` from “${prev.title}”` : ''}`;
    why = (prev && dir && prev.r?.[dir]) || trace.meta?.why || '';
  } else if (trace.mine) {
    how = 'Trail origin · Your keep';
  }
  const cardNorm = normCmp([trace.text, trace.context, trace.residue, trace.title].filter(Boolean).join(' '));
  const whyNorm = normCmp(why);
  if (whyNorm && cardNorm.includes(whyNorm)) why = '';
  if (!how && !why) { box.hidden = true; box.innerHTML = ''; return; }
  box.innerHTML = `<span class="arr-how">${safe(how)}</span>${why ? `<span class="arr-why">${safe(why)}</span>` : ''}`;
  box.hidden = false;
}

function loadMediaAndSource(id, trace) {
  const readMore = $('#read-more');
  if (readMore) { readMore.hidden = true; readMore.removeAttribute('href'); }
  const fig = $('#trace-img');
  if (fig) { fig.hidden = true; fig.classList.remove('loaded'); fig.innerHTML = ''; }
  if (!id || !trace) return;

  apiSource(id, trace).then((info) => {
    if (!info || !info.url || !isDrift() || here !== id || !readMore) return;
    readMore.href = info.url;
    readMore.title = info.label || 'Read more';
    readMore.hidden = false;
  });

  apiImage(id, trace).then((img) => {
    if (!img || !img.url || !isDrift() || here !== id || !fig) return;
    const im = new Image();
    im.alt = img.title || trace.title || '';
    im.decoding = 'async';
    im.referrerPolicy = 'no-referrer';
    im.onload = () => {
      if (!isDrift() || here !== id) return;
      fig.innerHTML = '';
      fig.appendChild(im);
      if (img.attribution) {
        const cap = document.createElement('figcaption');
        cap.textContent = img.attribution;
        fig.appendChild(cap);
      }
      fig.hidden = false;
      requestAnimationFrame(() => fig.classList.add('loaded'));
    };
    im.onerror = () => { fig.hidden = true; };
    im.src = img.url;
  });
}

function renderTrace() {
  const t = here ? traces[here] : null;
  if (!t) return;
  $('#trace').innerHTML = drawTrace(t, Boolean(t.mine));
  $('#trace').scrollTop = 0;
  renderArrival(t);
  loadMediaAndSource(here, t);
  $('#sequence').textContent = sequence.has(here) ? 'In sequence' : 'Add to sequence';
  const whole = steps.length > 0 && steps.every(({ id }) => sequence.has(id));
  $('#keep-trail').hidden = steps.length < 2;
  $('#keep-trail').textContent = whole ? 'Trail kept as a sequence' : 'Keep trail as a sequence';
  $('#keep-trail').classList.toggle('dot', whole);
}

function renderNeighbours() {
  const expAll = isExpanding(here) || canExpand(here);
  const expStr = isExpandingStranger(here);
  for (const button of neighbours) {
    const dir = button.dataset.dir;
    const { name, arrow } = directions[dir];
    if (expAll || (dir === 'stranger' && expStr)) {
      button.disabled = true;
      button.classList.add('loading');
      button.innerHTML = `
        <span class="ascii" aria-hidden="true"></span>
        <span class="label">${name} <kbd aria-hidden="true">${arrow}</kbd></span>
        <span class="title">Synthesising…</span>
        <span class="meta">${dir === 'stranger' && expStr ? `How far · ${far()}/5` : `Applying ${name} rules`}</span>`;
      continue;
    }
    const { id } = neighbour(here, dir);
    const nb = id ? traces[id] : null;
    if (!nb) {
      button.disabled = true;
      button.classList.remove('loading');
      button.innerHTML = `
        <span class="ascii" aria-hidden="true"></span>
        <span class="label">${name} <kbd aria-hidden="true">${arrow}</kbd></span>
        <span class="title">—</span>
        <span class="meta"></span>`;
      continue;
    }
    button.disabled = false;
    button.classList.remove('loading');
    button.innerHTML = `
      <span class="ascii" aria-hidden="true"></span>
      <span class="label">${name} <kbd aria-hidden="true">${arrow}</kbd></span>
      <span class="title">${safe(nb.title || nb.text)}</span>
      <span class="meta">${safe(nb.form)} · ${safe(nb.source[0] || '')}</span>`;
  }
}

function showHint() {
  const err = expandError(here);
  if (isExpanding(here)) {
    $('#hint').textContent = 'Synthesising four fresh directions from here…';
    $('.hint').classList.add('lit');
    return;
  }
  if (isExpandingStranger(here)) {
    $('#hint').textContent = `Re-synthesising Stranger at distance ${far()}/5…`;
    $('.hint').classList.add('lit');
    return;
  }
  if (err) {
    $('#hint').innerHTML = `Synthesis paused · ${safe(err)} <button type="button" class="retry-inline" id="retry-exp">Retry</button>`;
    $('.hint').classList.add('lit');
    $('#retry-exp')?.addEventListener('click', () => {
      clearExpandError(here);
      maybeExpand(here);
    });
    return;
  }
  const near = $('.neighbour:hover') ?? $('.neighbour:focus-visible');
  const line = near && !near.disabled
    ? neighbour(here, near.dataset.dir).why
    : pointedAt && `Back to: ${pointedAt.text.length > 60 ? `${pointedAt.text.slice(0, 58).trimEnd()}…` : pointedAt.text}`;
  $('#hint').textContent = line || HINT;
  $('.hint').classList.toggle('lit', Boolean(line));
}

function maybeExpand(id) {
  if (!id || !canExpand(id)) return;
  const curId = id;
  apiExpand(curId, trailIds(), far(), false).then(() => {
    markThoughtsDirty();
    if (isDrift() && here === curId) {
      renderNeighbours();
      showHint();
      prefetchAhead(curId);
    }
  }, (err) => {
    if (isDrift() && here === curId) {
      renderNeighbours();
      showHint();
      showErrorPopup('Could not synthesise next directions', err, () => {
        clearExpandError(curId);
        maybeExpand(curId);
      });
    }
  });
  renderNeighbours();
  showHint();
}

let prefetchGen = 0;
let prefetchKick = null;
let prefetchCenter = null;

// Silently pre-synthesise all 4 immediate neighbours in parallel 1 step ahead on fast 3.5-flash-lite
function prefetchAhead(centerId, allowOffDrift = false) {
  if (!centerId || !traces[centerId]) return;
  if (centerId === prefetchCenter && !allowOffDrift) return; // keep Keep-screen prefetch running when clicking Done!
  prefetchCenter = centerId;
  const gen = ++prefetchGen;
  clearTimeout(prefetchKick);
  prefetchKick = setTimeout(async () => {
    if (gen !== prefetchGen) return;
    if (!allowOffDrift && (!isDrift() || here !== centerId)) return;
    const dirs = ['deeper', 'closer', 'kin', 'stranger'];
    const targets = dirs
      .map((d) => neighbour(centerId, d).id)
      .filter((nid) => nid && canExpand(nid) && !isExpanding(nid));
    if (!targets.length) return;
    const baseTrail = allowOffDrift ? [centerId] : trailIds();
    const curFar = far();
    await Promise.all(targets.map((nid) =>
      apiExpand(nid, [...baseTrail, nid], curFar, false, true).then(() => {
        markThoughtsDirty();
        if (isDrift() && here === nid) { renderNeighbours(); showHint(); }
      }, () => {})
    ));
  }, 80);
}

function render() {
  if (!here || !traces[here]) {
    setView('keep');
    keeper.open();
    return;
  }
  renderTrace();
  renderNeighbours();
  showHint();
  shimmer();
  maybeExpand(here);
  if (!canExpand(here) && !isExpanding(here)) prefetchAhead(here);
}

/* ── The glows in characters ── */

const RAMP = ' .·:-=+';
const glowCache = new WeakMap();

function drawGlow(box) {
  if (!box) return;
  const cols = Math.floor(box.offsetWidth / 5.4);
  const rows = Math.floor(box.offsetHeight / 8);
  if (cols <= 0 || rows <= 0) return;
  const prev = glowCache.get(box);
  if (prev && prev.cols === cols && prev.rows === rows) return;
  const maxIdx = RAMP.length - 1;
  const lines = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) / rows * 2 - 1;
    const yy = y * y;
    let rowStr = '';
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) / cols * 2 - 1;
      const d = Math.min(x * x + yy, 1);
      // Deterministic smooth dither (zero flicker / zero line-wrap glitch)
      const h = ((Math.imul(r * 374761393 + c * 668265263, 1274126177) >>> 0) % 1000) / 1000;
      const light = Math.exp(-2.2 * d) * (1 - d) * RAMP.length - 0.5;
      const idx = Math.floor(light + h);
      rowStr += RAMP[idx <= 0 ? 0 : idx >= maxIdx ? maxIdx : idx];
    }
    lines[r] = rowStr;
  }
  box.textContent = lines.join('\n');
  glowCache.set(box, { cols, rows });
}

function shimmer() {
  const box = ($('.neighbour:hover') ?? $('.neighbour:focus-visible'))?.querySelector('.ascii');
  if (box) drawGlow(box);
}

function drawBoxDither(box) {
  if (!box) return;
  const cols = Math.floor(box.offsetWidth / 5.4);
  const rows = Math.floor(box.offsetHeight / 8);
  if (cols <= 0 || rows <= 0) return;
  const prev = glowCache.get(box);
  if (prev && prev.cols === cols && prev.rows === rows) return;
  const maxIdx = RAMP.length - 1;
  const lines = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const ny = Math.abs((r + 0.5) / rows * 2 - 1);
    let rowStr = '';
    for (let c = 0; c < cols; c++) {
      const nx = Math.abs((c + 0.5) / cols * 2 - 1);
      // Soft rectangular halo peaking near the textbox border and fading smoothly outward
      const edge = Math.max(nx, ny);
      const dist = Math.abs(edge - 0.72) * 2.6;
      const strength = Math.max(0, 1 - dist * dist);
      const h = ((Math.imul(r * 374761393 + c * 668265263, 1274126177) >>> 0) % 1000) / 1000;
      const idx = Math.floor(strength * (RAMP.length - 1) - 0.3 + h * 0.85);
      rowStr += RAMP[idx <= 0 ? 0 : idx >= maxIdx ? maxIdx : idx];
    }
    lines[r] = rowStr;
  }
  box.textContent = lines.join('\n');
  glowCache.set(box, { cols, rows });
}

drawGlow($('.glow .ascii'));
drawBoxDither($('.thought-dither'));
addEventListener('resize', () => {
  drawGlow($('.glow .ascii'));
  drawBoxDither($('.thought-dither'));
});

/* ── The trail ── */

let pointedAt = null;
const trail = createTrail($('#trail'), {
  pick: goBack,
  point(step) { pointedAt = step === steps.at(-1) ? null : step; showHint(); },
});

function leaveStar(way, color) {
  if (!here || !traces[here]) return;
  steps = [...steps, { id: here, way, color, text: traces[here].title || traces[here].text }];
  trail.show(steps);
}

function goBack(step) {
  if (!isDrift()) setView('drift');
  if (step === steps.at(-1)) return;
  clearExpandError(here);
  steps = steps.slice(0, steps.indexOf(step) + 1);
  here = step.id;
  pointedAt = null;
  trail.show(steps);
  render();
  if (still.matches) return;
  space?.glide(-far() * 2);
  arrival({ scale: 1.04 }, { duration: 700 });
}

/* ── Moving between traces ── */

function stopArrival() {
  for (const animation of $('#drift').getAnimations()) if (!(animation instanceof CSSTransition)) animation.cancel();
}

function arrival(from, options) {
  stopArrival();
  $('#drift').animate([{ opacity: 0, ...from }, {}], { easing: 'cubic-bezier(.16, 1, .3, 1)', ...options });
}

const AFTERIMAGE = 300;

function leaveAfterimage(slide) {
  const from = $('#trace');
  const { left, top, width, height } = from.getBoundingClientRect();
  const copy = (className) => {
    const ghost = from.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.removeAttribute('aria-live');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className = `trace afterimage ${className}`;
    Object.assign(ghost.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    body.append(ghost);
    return ghost;
  };
  const away = `${-slide[0] * 90}px ${-slide[1] * 60}px`;
  const fade = (ghost, frames, options) => ghost.animate(frames, { fill: 'forwards', ...options }).finished.then(() => ghost.remove());
  fade(copy('moving'), [{}, { opacity: 0, translate: away }], { duration: AFTERIMAGE, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  fade(copy('burn'), [{ opacity: 0.4 }, { opacity: 0.4, offset: 0.33, easing: 'ease-out' }, { opacity: 0 }], { duration: AFTERIMAGE });
}

const BOOM = ' .·:-=+*#@';

function boomFrame(p, sparks, cols, rows) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(' '));
  const put = (u, v, ch) => {
    const row = grid[Math.round((v + 1) / 2 * (rows - 1))];
    const c = Math.round((u + 1) / 2 * (cols - 1));
    if (row && c >= 0 && c < cols) row[c] = ch;
  };
  const reach = 1 - (1 - p) ** 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1) * 2 - 1;
      const v = r / (rows - 1) * 2 - 1;
      const d = Math.hypot(u, v);
      const fireball = 0.42 * Math.sin(Math.PI * Math.min(p / 0.5, 1));
      if (d < fireball) grid[r][c] = BOOM[Math.max(1, Math.ceil((1 - d / fireball) * (1 - p) * 1.4 * (BOOM.length - 1)))];
      else if (p > 0.3 && Math.abs(d - reach * 0.55) < 0.12 && Math.random() < 0.35 * (1 - p)) grid[r][c] = Math.random() < 0.5 ? '.' : '·';
    }
  }
  for (const { angle, speed, streak } of sparks) {
    if (p > 0.8 + speed * 0.15) continue;
    const u = Math.cos(angle) * speed * reach;
    const v = Math.sin(angle) * speed * reach;
    if (p < 0.45) put(u * 0.82, v * 0.82, '·');
    put(u, v, p < 0.35 ? streak : p < 0.6 ? '*' : p < 0.8 ? '+' : '.');
  }
  return grid.map((row) => row.join('')).join('\n');
}

function sparksFor(count = 12) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i + Math.random() * 0.6) / count * Math.PI * 2;
    return { angle, speed: 0.55 + Math.random() * 0.45, streak: '-\\|/'[Math.round(angle / (Math.PI / 4)) % 4] };
  });
}

function boom(x, y, dir) {
  const COLS = 15;
  const ROWS = 9;
  const burst = document.createElement('div');
  burst.className = 'ascii boom';
  burst.setAttribute('aria-hidden', 'true');
  Object.assign(burst.style, { left: `${x - COLS * 2.4}px`, top: `${y - ROWS * 4}px`, color: `var(--${dir})` });
  body.append(burst);
  const sparks = sparksFor();
  const start = performance.now();
  requestAnimationFrame(function frame(now) {
    const p = Math.min((now - start) / 550, 1);
    burst.textContent = boomFrame(p, sparks, COLS, ROWS);
    burst.style.opacity = 1 - p ** 3;
    if (p < 1) requestAnimationFrame(frame);
    else burst.remove();
  });
}

function go(dir, at) {
  if (!here || isExpanding(here) || (dir === 'stranger' && isExpandingStranger(here))) return;
  const next = neighbour(here, dir).id;
  if (!next || !traces[next]) return;
  const fromId = here;
  const fromTitle = traces[fromId]?.title || '';
  const toTitle = traces[next]?.title || '';
  fetch('/api/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ type: 'direction', dir, from_id: fromId, from_title: fromTitle, to_id: next, to_title: toTitle, trail_len: steps.length + 1, far: far(), model: selectedModel() }),
  }).catch(() => {});
  clearExpandError(here);
  const { turn, forward, slide } = directions[dir];
  if (!still.matches) {
    const box = $(`.neighbour[data-dir="${dir}"]`).getBoundingClientRect();
    boom(at?.x ?? box.left + box.width / 2, at?.y ?? box.top + box.height / 2, dir);
  }
  const shown = getComputedStyle($('#drift')).opacity > 0.5;
  if (!still.matches && shown) leaveAfterimage(slide);
  here = next;
  leaveStar(dir, directions[dir].star);
  render();
  if (still.matches) return;
  space?.rotate(...turn.map((way) => way * far() * 4.5));
  space?.glide(far() * forward);
  arrival({ translate: `${slide[0] * 90}px ${slide[1] * 60}px`, filter: 'blur(6px)' }, { duration: 600, delay: shown ? AFTERIMAGE : 0, fill: 'backwards' });
}

const DIVE = 3000;

function diveIntoStar() {
  const label = thoughts[ids().indexOf(here)];
  if (!space || !label || label.hidden || still.matches) return;
  const glow = $('.glow');
  const box = glow.getBoundingClientRect();
  const rest = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  let star = rest;
  const begun = performance.now();
  requestAnimationFrame(function follow(now) {
    const t = Math.min((now - begun) / DIVE, 1);
    const at = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(label.style.transform);
    if (at && !label.hidden) star = { x: +at[1], y: +at[2] };
    const home = Math.max(0, (t - 0.75) / 0.25);
    const stay = 1 - home * home * (3 - 2 * home);
    glow.style.translate = `${(star.x - rest.x) * stay}px ${(star.y - rest.y) * stay}px`;
    glow.style.scale = 1 / (1 + 45 * (1 - smoother(t)));
    if (t < 1 && body.dataset.view === 'drift') requestAnimationFrame(follow);
    else glow.style.translate = glow.style.scale = '';
  });
  $('.glow .ascii').animate([{ color: starColor(traces[here]) }, { color: starColor(traces[here]), offset: 0.55 }, {}], { duration: DIVE, easing: 'ease-in' });
}

function setView(view) {
  setOpen(false);
  if (view === 'drift' && (!here || !traces[here])) view = 'keep';
  if (view === 'drift' && body.dataset.view === 'field') diveIntoStar();
  body.dataset.from = body.dataset.view;
  stopArrival();
  body.dataset.view = view;
  for (const button of thoughts) button.classList.remove('named');
  for (const button of document.querySelectorAll('.dock [data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  space?.setCalm(view !== 'field');
  space?.setAwake(true);
  if (view === 'field') {
    if (thoughtsDirty) drawThoughts();
    space?.leave(Math.max(0, ids().indexOf(here)));
  } else {
    if (view === 'keep') requestAnimationFrame(() => drawBoxDither($('.thought-dither')));
    space?.enter(Math.max(0, ids().indexOf(here)));
  }
}

function setOpen(open) {
  if (open === isOpen()) return;
  body.classList.toggle('open', open);
  $('#open').textContent = open ? 'Close' : 'Open';
  $('#open').setAttribute('aria-expanded', open);
  if (!still.matches) space?.glide(open ? 8 : -8);
}

function setOff() {
  space?.home();
  if (!still.matches) space?.glide(40);
}

/* ── Thoughts in Field ── */

const stars = () => ids().map((id) => ({ at: traces[id].star, color: starColor(traces[id]) }));
let thoughts = [];
let thoughtsDirty = true;

function markThoughtsDirty() {
  thoughtsDirty = true;
  if (isField()) drawThoughts();
}

function drawThoughts() {
  thoughtsDirty = false;
  thoughts = ids().map((id) => {
    const { title, text, source, star: [x, y] } = traces[id];
    const button = document.createElement('button');
    button.className = 'thought';
    button.style.setProperty('--thought', starColor(traces[id]));
    button.style.transform = `translate(calc(50vw + ${x * 0.42}vmin), calc(50vh - ${y * 0.42}vmin))`;
    button.innerHTML = `<span><span class="title">${safe(title || text)}</span><span class="meta">${safe(source[0] || '')}</span></span>`;
    button.addEventListener('click', () => {
      if (matchMedia('(hover: none)').matches && !button.classList.contains('named')) {
        for (const other of thoughts) other.classList.toggle('named', other === button);
        return;
      }
      arriveAt(id, false);
    });
    return button;
  });
  $('#thoughts').replaceChildren(...thoughts);
  if (thoughts.length) space?.setThoughts(stars(), thoughts);
}

function arriveAt(id, resetTrail = false) {
  if (!id || !traces[id]) return;
  if (resetTrail) steps = [];
  if (id !== here || resetTrail) {
    here = id;
    leaveStar('start', STARTED);
  }
  render();
  setView('drift');
}

/* ── Keeping something new ── */

const keeper = createKeeper({
  draw: drawTrace,
  safe,
  changed(newKeepId) {
    markThoughtsDirty();
    if (newKeepId) prefetchAhead(newKeepId, true);
    if (isDrift() && here && traces[here]) render();
  },
  done(id) {
    // Always reset trail on a new Keep!
    arriveAt(id, true);
    if (!space || still.matches) return;
    body.classList.add('rushing');
    setTimeout(() => body.classList.remove('rushing'), 2600);
    space.setAwake(true);
    space.rush();
    arrival({ scale: 0.7, visibility: 'hidden' }, { duration: 1800, delay: 2900, fill: 'backwards' });
  },
});

/* ── Buttons & Controls ── */

let prefetchTimer = null;
function schedulePrefetch(dir) {
  clearTimeout(prefetchTimer);
  prefetchTimer = setTimeout(() => {
    if (!isDrift() || !here || isExpanding(here)) return;
    const nextId = neighbour(here, dir).id;
    if (!nextId || !canExpand(nextId) || isExpanding(nextId)) return;
    apiExpand(nextId, [...trailIds(), nextId], far(), false, true).then(() => {
      markThoughtsDirty();
      if (isDrift() && here === nextId) { renderNeighbours(); showHint(); }
    }, () => {});
  }, 220);
}

for (const button of neighbours) {
  button.addEventListener('click', (event) => {
    clearTimeout(prefetchTimer);
    go(button.dataset.dir, event.detail ? { x: event.clientX, y: event.clientY } : null);
  });
  button.addEventListener('pointerenter', () => { showHint(); shimmer(); schedulePrefetch(button.dataset.dir); });
  button.addEventListener('pointerleave', () => { clearTimeout(prefetchTimer); showHint(); shimmer(); });
  for (const type of ['focus', 'blur']) button.addEventListener(type, () => { showHint(); shimmer(); });
}

for (const button of document.querySelectorAll('.dock [data-view]')) {
  button.addEventListener('click', () => {
    const v = button.dataset.view;
    if (v === 'keep') { setView('keep'); keeper.open(); return; }
    setView(v);
  });
}

$('#open').addEventListener('click', () => setOpen(!isOpen()));

$('#refresh').addEventListener('click', () => {
  if (!here || !traces[here] || isExpanding(here)) return;
  const curId = here;
  traces[curId].x_open = true;
  clearExpandError(curId);
  apiExpand(curId, trailIds(), far(), true).then(() => {
    markThoughtsDirty();
    if (isDrift() && here === curId) { renderNeighbours(); showHint(); }
  }, (err) => {
    if (isDrift() && here === curId) {
      renderNeighbours();
      showHint();
      showErrorPopup('Could not refresh directions', err, () => $('#refresh').click());
    }
  });
  renderNeighbours();
  showHint();
});

// How far (1-5) dial re-synthesises ONLY Stranger
for (const radio of document.querySelectorAll('[name=far]')) {
  radio.addEventListener('change', () => {
    if (!isDrift() || !here || !traces[here]) return;
    const curId = here;
    apiResynthStranger(curId, trailIds(), far()).then(() => {
      markThoughtsDirty();
      if (isDrift() && here === curId) { renderNeighbours(); showHint(); }
    }, (err) => {
      if (isDrift() && here === curId) {
        renderNeighbours();
        showHint();
        showErrorPopup('Could not refresh Stranger', err, () => radio.dispatchEvent(new Event('change')));
      }
    });
    renderNeighbours();
    showHint();
  });
}

$('#sequence').addEventListener('click', () => {
  if (!here) return;
  if (!sequence.delete(here)) sequence.add(here);
  renderTrace();
});

$('#keep-trail').addEventListener('click', () => {
  const whole = steps.every(({ id }) => sequence.has(id));
  for (const { id } of steps) whole ? sequence.delete(id) : sequence.add(id);
  renderTrace();
});

function paintStars() {
  space?.setColor(getComputedStyle(body).getPropertyValue('--star').trim());
}

/* ── Keys ── */

addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Escape') return isOpen() ? setOpen(false) : (here ? setView('drift') : null);
  const dir = Object.keys(directions).find((name) => directions[name].key === event.code);
  if (!dir || !isDrift() || event.target.matches('input, textarea')) return;
  event.preventDefault();
  if (!event.repeat && !isOpen()) go(dir);
});

/* ── Mouse, scroll and touch ── */

addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') space?.setPointer(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
});

addEventListener('wheel', (event) => {
  if (body.dataset.view === 'keep') return;
  if (!isField() && scrolls() && !event.ctrlKey) return;
  const long = event.target.closest('#trace');
  if (long && long.scrollHeight > long.clientHeight + 1) return;
  event.preventDefault();
  if (isField()) return;
  const unit = event.deltaMode === 1 ? 16 : 1;
  const amount = Math.hypot(event.deltaX, event.deltaY) * unit * (event.ctrlKey ? 0.15 : 0.02);
  if (amount) space?.push(event.deltaX, 0, event.deltaY, amount);
}, { passive: false });

const pointers = new Map();
let swipe = null;

addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !isDrift() || event.target.closest('button, a, input, fieldset, .sky')) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  swipe = pointers.size === 1 ? { x: event.clientX, y: event.clientY } : null;
});

addEventListener('pointermove', (event) => {
  const before = pointers.get(event.pointerId);
  if (!before) return;
  const now = { x: event.clientX, y: event.clientY };
  const dx = now.x - before.x;
  const dy = now.y - before.y;
  pointers.set(event.pointerId, now);
  if (pointers.size < 2) return;
  const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
  const spread = Math.hypot(now.x - other.x, now.y - other.y) - Math.hypot(before.x - other.x, before.y - other.y);
  const amount = Math.hypot(dx / 2, dy / 2, spread);
  if (amount) space?.push(-dx / 2, dy / 2, -spread, amount * 0.12);
});

function lift(event) {
  if (!pointers.delete(event.pointerId) || pointers.size) return;
  if (!swipe || event.type === 'pointercancel' || isOpen()) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return;
  if (Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 'stranger' : 'kin');
  else go(dy < 0 ? 'closer' : 'deeper');
}
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);

/* ── Boot ── */

const modelSelect = $('#model-select');
if (modelSelect) {
  const list = availableModels.length ? availableModels : [{ id: '', label: 'Auto' }];
  modelSelect.replaceChildren(...list.map((m) => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label;
    return opt;
  }));
  modelSelect.value = selectedModel();
  modelSelect.addEventListener('change', () => setSelectedModel(modelSelect.value));
}

drawThoughts();
if (here && traces[here]) {
  setView('drift');
  steps = [];
  leaveStar('start', STARTED);
  render();
  setOff();
  if (!still.matches) arrival({ scale: 0.94 }, { duration: 1200, delay: 200, fill: 'backwards' });
} else {
  setView('keep');
  keeper.open();
}

/* ── 3D Starfield (Three.js bundle) ── */

import('./space.js').then(({ createSpace }) => {
  space = createSpace($('#space'));
  if (thoughts.length) space.setThoughts(stars(), thoughts);
  space.setCalm(!isField());
  paintStars();
  setOff();
  if (isField() && thoughts.length) space.leave(Math.max(0, ids().indexOf(here)));
  space.setAwake(!isDrift());
  $('#space').classList.add('ready');
  $('#space').addEventListener('transitionend', (event) => {
    if (event.propertyName === 'opacity') space.setAwake(getComputedStyle(event.target).opacity !== '0');
  });
}).catch((error) => {
  body.classList.add('starless');
  console.error('No stars (WebGL off or unavailable); everything else still works.', error);
});
