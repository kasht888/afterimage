import { traces, start, starColor, corners, cornerOf, neighbour, nearStranger, another, spreadOut, FORMS } from './traces.js';
import { createTrail } from './trail.js';
import { RAMP, REACH, edgeGlow } from './glow.js';
import { createGuide } from './guide.js';
import { createWhy } from './why.js';
import { createKeeper, mineIds, note } from './keep.js';
import { createOldUi } from './old-ui.js';
import { live, canExpand, isExpanding, isRedoing, failure, forgetFailure, retry, expand, redo, sourceOf, pictureOf, cameBack } from './server.js';

const $ = (selector) => document.querySelector(selector);
const body = document.body;
if (['soft', 'live'].includes(import.meta.env.MODE)) body.classList.add('soft'); // only from npm run dev:soft, and dev:live, as the live site looks
document.querySelector('meta[name="theme-color"]').content = getComputedStyle(body).getPropertyValue('--ground').trim(); // a phone's browser bar, in the ground's colour
const neighbours = document.querySelectorAll('.neighbour');
const ids = () => Object.keys(traces);
const still = matchMedia('(prefers-reduced-motion: reduce)');

let space = null; // the stars, once they have loaded

const directions = {
  // turn: which way the camera rotates, [left, up] · forward: how much it glides ahead · slide: which side the new trace arrives from
  // star: the colour it adds to the trail
  deeper: { key: 'ArrowUp', name: 'Deeper', star: '#f7a552', turn: [0, 1], forward: 0, slide: [0, -1] },
  kin: { key: 'ArrowLeft', name: 'Kin', star: '#6fd0e8', turn: [1, 0], forward: 0.75, slide: [-1, 0] },
  stranger: { key: 'ArrowRight', name: 'Stranger', star: '#a5a6b0', turn: [-1, 0], forward: 0.75, slide: [1, 0] },
  closer: { key: 'ArrowDown', name: 'Closer', star: '#ff5b4d', turn: [0, 0], forward: 3, slide: [0, 1] },
};
const HINT = matchMedia('(hover: none)').matches
  ? 'Swipe to drift. The neighbour you pull in says why it’s connected.'
  : 'Hover a neighbour to see why it’s connected. Use the arrow keys or swipe to drift.';

const STARTED = '#ffdc5e'; // the trail's star for a thought you began from rather than drifted to

let here = mineIds().at(-1) ?? (live ? null : start); // with the server, nothing until the first keep
let steps = []; // the trail: every thought passed through, oldest first
// With the server, thoughts you kept that aren't keeps of your own are kept in this browser only (context.md, D8).
const KEPT = 'afterimage.kept';
const keptHere = () => { try { return live ? JSON.parse(localStorage.getItem(KEPT)) ?? [] : []; } catch { return []; } };
const kept = new Set([...ids().filter((id) => traces[id].kept), ...mineIds(), ...keptHere()]);
function saveKept() {
  if (live) try { localStorage.setItem(KEPT, JSON.stringify([...kept].filter((id) => traces[id] && !traces[id].mine))); } catch { /* only for now */ }
}
const old = createOldUi({ kept, jump: (id) => arriveAt(id), setDistance, setShow, setWhen, began: STARTED, cameBack: live ? cameBack : null }); // Search, Trails (which hold the sequences) and Cosmos's head

const far = () => Number($('[name=far]:checked').value);
const isCosmos = () => body.dataset.view === 'cosmos';
const isDrift = () => body.dataset.view === 'drift';
const isOpen = () => body.classList.contains('open');
const scrolls = () => document.documentElement.scrollHeight > innerHeight + 1;

// How many times each direction has been refreshed, on the thought it was refreshed on; a new thought starts afresh.
let refreshed = { at: null };
let why = null; // the Why? layer, once it is made below
const turns = () => (refreshed.at === here ? refreshed : (refreshed = { at: here, deeper: 0, kin: 0, stranger: 0, closer: 0 }));

/** The neighbour in `dir`, or another after a refresh. With How far at 1 or 2, the Stranger stays in the same corner of Cosmos. */
function towards(dir) {
  if (live) return neighbour(here, dir); // the server's; refreshing asks it for another (again, below)
  const turn = turns()[dir];
  if (dir === 'stranger' && far() <= 2) {
    const skip = [here, ...['kin', 'deeper', 'closer'].map((way) => neighbour(here, way).id)];
    const near = nearStranger(here, skip, far() + here.length + turn);
    if (near) return near;
  }
  return turn ? another(here, dir, turn) : neighbour(here, dir);
}

/* ── Drawing ── */

// Thoughts are typed in by hand, so nothing in them may be read as HTML.
const safe = (text) => text.replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt(0)};`);

const said = ({ form }) => (form === 'Dialogue' ? ' said' : ''); // dialogue is set in Courier, as a script would be
const named = (trace) => (live ? trace.title || trace.text : trace.text); // the server's words can run long; its titles don't
// Words that only repeat the thought say nothing new, so they are left out, as the live app did.
const plain = (text) => String(text ?? '').replace(/^(underneath|an instance|both|a leap):\s*/i, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const repeats = (part, ...others) => !part || others.some((other) => plain(part) === plain(other));
// A dialogue from the server comes as lines, each with who says it; the turn is the line that lands.
const lines = (trace) => `<div class="lines said">${trace.lines.map(([who, line, turn]) => `<p${turn ? ' class="turn"' : ''}>${who ? `<span class="speaker">${safe(String(who))}</span> ` : ''}${safe(String(line))}</p>`).join('')}</div>`;
const short = (trace) => trace.form === 'Passage' && !trace.context && trace.text.trim().split(/\s+/).length <= 18; // an aphorism
const drawTrace = (trace, isKept) => `
    <p class="form label">${trace.form}${short(trace) ? ' · short' : ''}${isKept ? ' <span class="kept-tag">● Kept</span>' : ' <span class="unkept-tag">Not kept yet</span>'}</p>
    ${trace.frames ? `<div class="frames${trace.bw ? ' bw' : ''}" aria-hidden="true">${trace.frames.map((still) => `<span style="background: ${still}"></span>`).join('')}</div>` : ''}
    ${trace.rhythm ? `<div class="rhythm" aria-hidden="true" style="--thought: ${starColor(trace)}">${[...trace.rhythm].map((shot) => `<i${shot >= 8 ? ' class="held"' : ''} style="height: ${shot * 10}%"></i>`).join('')}</div>` : ''}
    ${trace.diagram ? `<div class="drawing" style="--thought: ${starColor(trace)}">${trace.diagram}</div>` : ''}
    ${repeats(trace.context, trace.text) ? '' : `<p class="context${said(trace)}">${safe(trace.context)}</p>`}
    ${trace.lines?.length ? lines(trace) : `<blockquote class="${trace.text.length > 260 ? 'long' : ''}${said(trace)}">${safe(trace.text)}</blockquote>`}
    ${trace.after ? `<p class="context${said(trace)}">${safe(trace.after)}</p>` : ''}
    <p class="source">${trace.source.map((part) => `<span>${safe(part)}</span>`).join(' ')}</p>
    ${repeats(trace.residue, trace.text, trace.context) ? '' : `<p class="residue">${safe(trace.residue)}</p>`}`;

function renderTrace() {
  $('#trace').innerHTML = drawTrace(traces[here], kept.has(here));
  $('#trace').scrollTop = 0;
  $('#edit').hidden = !traces[here].mine || live; // the server can't change a keep's words yet (context.md, D4)
  $('#refresh-all').hidden = !live;
  $('#kept').hidden = Boolean(traces[here].mine); // always kept, until removed on the Keep page
  $('#kept').textContent = kept.has(here) ? 'Kept' : 'Keep';
  $('#kept').classList.toggle('dot', kept.has(here));
  $('#sequence').textContent = old.has(here) ? 'In trail' : 'Add to trail';
  const whole = steps.every(({ id }) => old.has(id));
  $('#keep-trail').hidden = steps.length < 2;
  $('#keep-trail').textContent = whole ? 'Trail kept' : 'Keep trail';
  $('#keep-trail').classList.toggle('dot', whole);
  if (live) { showArrival(); showMedia(here); }
  else readMore(traces[here]);
}

/** Without the server, Read more goes to a sample's own link, or looks up where your own thought is from. */
function readMore(t) {
  const url = t.more ?? (t.mine && t.source.length > 1 ? `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(t.source[0])}` : null);
  $('#read-more').hidden = !url;
  if (url) Object.assign($('#read-more'), { href: url, title: t.more ? 'Read more on Wikipedia' : `Look up “${t.source[0]}”` });
}

/* ── With the server: how you got here, a link to read more, and a picture, as the live app showed them ── */

const WAYS = { deeper: '↑ Deeper', closer: '↓ Closer', kin: '← Kin', stranger: '→ Stranger' };
function showArrival() {
  const t = traces[here];
  const at = steps.length - 1;
  let how = '';
  let why = '';
  if (at > 0) {
    const before = traces[steps[at - 1].id];
    const way = WAYS[steps[at].way] ? steps[at].way : t.meta?.lens || '';
    how = `${WAYS[way] || way || 'Moved'}${before ? ` from “${before.title}”` : ''}`;
    why = (before && way && before.r?.[way]) || t.meta?.why || '';
  } else if (t.mine) how = 'Trail origin · Your keep';
  if (why && plain([t.text, t.context, t.residue, t.title].filter(Boolean).join(' ')).includes(plain(why))) why = ''; // the card says it already
  $('#arrival').innerHTML = `<span class="how">${safe(how)}</span>${why ? `<span class="why">${safe(why)}</span>` : ''}`;
  $('#arrival').hidden = !how && !why;
}
function showMedia(id) {
  const more = $('#read-more');
  const figure = $('#trace-img');
  more.hidden = figure.hidden = true;
  more.removeAttribute('href');
  figure.classList.remove('loaded');
  figure.replaceChildren();
  const shown = () => here === id && isDrift(); // answers come late: only for the thought still shown
  sourceOf(id).then((found) => {
    if (!found || !shown()) return;
    Object.assign(more, { href: found.url, title: found.label || 'Read more' });
    more.hidden = false;
  });
  pictureOf(id).then((found) => {
    if (!found || !shown()) return;
    const picture = Object.assign(new Image(), { alt: found.title || traces[id].title, decoding: 'async', referrerPolicy: 'no-referrer' });
    picture.onload = () => {
      if (!shown()) return;
      figure.replaceChildren(picture, ...(found.attribution ? [Object.assign(document.createElement('figcaption'), { textContent: found.attribution })] : []));
      figure.hidden = false;
      requestAnimationFrame(() => figure.classList.add('loaded'));
    };
    picture.src = found.url;
  });
}

const trailIds = () => steps.map(({ id }) => id);
/** Wait for the server, showing that it is working, then show what came back if that thought is still the one shown. */
function synth(asking, at) {
  renderNeighbours();
  showHint();
  asking.catch(() => {}).finally(() => { // a failure shows in the hint, with Retry
    drawThoughts();
    if (here !== at || !traces[at]) return;
    renderNeighbours();
    showHint();
    shimmer();
    if (isOpen()) renderAbout();
  });
}

// Each neighbour: its name with a refresh beside it, and the thought itself, which drifts there.
const REFRESH = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/></svg>';
for (const box of neighbours) {
  const { name } = directions[box.dataset.dir];
  box.innerHTML = `
    <span class="ascii" aria-hidden="true"></span>
    <span class="label">${name}<button class="again" type="button" aria-label="Another ${name.toLowerCase()} thought" title="Another ${name.toLowerCase()} thought">${REFRESH}</button></span>
    <button class="go" type="button"><span class="title"></span><span class="meta"></span></button>`;
}

// With the server, a direction can be waiting for it: its four not made yet, or one being made again.
const waiting = (dir) => live && (isExpanding(here) || canExpand(here) || isRedoing(here, dir));

function renderNeighbours() {
  for (const box of neighbours) {
    const { dir } = box.dataset;
    const { name } = directions[dir];
    const busy = waiting(dir);
    const { id, why } = busy ? {} : towards(dir);
    const t = traces[id];
    box.classList.toggle('loading', busy);
    box.querySelector('.go').disabled = !t;
    box.querySelector('.again').disabled = busy;
    box.querySelector('.go').ariaLabel = t ? `${name}: ${named(t)}. ${why}` : `${name}: ${busy ? 'synthesising' : 'nothing here yet'}`;
    box.querySelector('.title').textContent = busy ? 'Synthesising…' : t ? named(t) : '—';
    box.querySelector('.meta').textContent = busy ? (dir === 'stranger' ? `How far · ${far()}/5` : `Applying ${name} rules`) : !t ? '' : live ? `${t.form} · ${t.source[0]}` : t.source[0];
  }
}

/** Another thought in `dir`, for when this one doesn't speak. */
function again(dir) {
  if (live) synth(redo(here, dir, trailIds(), far()), here); // the server makes another
  else {
    turns()[dir] += 1;
    renderNeighbours();
    showHint();
    shimmer();
  }
  if (!still.matches) $(`.neighbour[data-dir="${dir}"] .again svg`).animate([{ rotate: '0turn' }, { rotate: '1turn' }], { duration: 500, easing: 'cubic-bezier(.16, 1, .3, 1)' });
}

// While the server works on this thought, or after it failed, the hint says so, as the live app's did.
const retrying = Object.assign(document.createElement('button'), { type: 'button', className: 'retry', textContent: 'Retry' });
retrying.addEventListener('click', () => synth(retry(here), here));
function serverSays() {
  if (isExpanding(here) || canExpand(here)) return 'Synthesising four fresh directions from here…';
  if (isRedoing(here, 'stranger')) return `Re-synthesising Stranger at distance ${far()}/5…`;
  const dir = ['deeper', 'kin', 'closer'].find((way) => isRedoing(here, way));
  return dir ? `Synthesising another ${directions[dir].name.toLowerCase()} thought…` : '';
}

function showHint() {
  const busy = live && traces[here] ? serverSays() || (failure(here) && `Synthesis paused · ${failure(here)} `) : '';
  if (busy) {
    $('#hint').textContent = busy;
    if (failure(here) && !serverSays()) $('#hint').append(retrying);
    $('.hint').classList.add('lit');
    $('.hint').style.setProperty('--ghost', '');
    return;
  }
  const near = $('.neighbour:hover') ?? $('.neighbour:has(:focus-visible)');
  const line = near ? towards(near.dataset.dir).why : pointedAt && `Back to: ${pointedAt.text.length > 60 ? `${pointedAt.text.slice(0, 58).trimEnd()}…` : pointedAt.text}`;
  $('#hint').textContent = line || HINT;
  $('.hint').classList.toggle('lit', Boolean(line));
  $('.hint').style.setProperty('--ghost', near ? `var(--${near.dataset.dir})` : pointedAt?.color ?? ''); // lit in the colour of what it explains
}

function render() {
  if (!traces[here]) return; // nothing kept yet, with the server: First run is showing
  renderTrace();
  renderNeighbours();
  showHint();
  shimmer();
  if (live && canExpand(here)) synth(expand(here, trailIds(), far()), here); // its four haven't been made yet
  why?.place();
}

/* ── The glows in characters ── */

let shimmering = 0;

/** Fill `box` with characters, densest in the middle, thinning out as the glow does. Random, so each fill flickers. */
function drawGlow(box) {
  const cols = Math.round(box.offsetWidth / 4.8); // an 8px monospace character is about 4.8px wide
  const rows = Math.round(box.offsetHeight / 8);
  let text = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) / cols * 2 - 1;
      const y = (r + 0.5) / rows * 2 - 1;
      const d = Math.min(x * x + y * y, 1);
      const light = Math.exp(-2.2 * d) * (1 - d); // a gentle falloff that reaches the edge of the glow, and fades to nothing there
      text += RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor(light * RAMP.length + Math.random() - 0.5)))];
    }
    text += '\n';
  }
  box.textContent = text;
}

/** Light up the neighbour being pointed at, and keep it flickering until it isn't. */
function shimmer() {
  clearInterval(shimmering);
  const box = ($('.neighbour:hover') ?? $('.neighbour:has(:focus-visible)'))?.querySelector('.ascii');
  if (!box) return;
  drawGlow(box);
  if (!still.matches) shimmering = setInterval(drawGlow, 140, box);
}

// The one behind the thought is always on, so it flickers more slowly, and only while it can be seen.
drawGlow($('.glow .ascii'));
if (!still.matches) setInterval(() => { if (isDrift() && !document.hidden) drawGlow($('.glow .ascii')); }, 300);

// The fields you write in glow in characters while written in: densest at the edge, thinning out, nothing over the words.
const fieldGlow = Object.assign(document.createElement('span'), { className: 'ascii field-glow' });
fieldGlow.setAttribute('aria-hidden', 'true');
const GLOWING = '#keeping :is(textarea, input), #about textarea, #arrive :is(textarea, input)';
let glowing = null; // the field it is around
let fieldShimmer = 0;

function glowAround(field) {
  if (!field.offsetParent) return; // hidden since it was focused
  const { text, width, height } = edgeGlow(field.offsetWidth, field.offsetHeight);
  if (fieldGlow.parentElement !== field.offsetParent) field.offsetParent.append(fieldGlow); // placed against what the field is, so it scrolls with it
  Object.assign(fieldGlow.style, { left: `${field.offsetLeft - REACH}px`, top: `${field.offsetTop - REACH}px`, width: `${width}px`, height: `${height}px` });
  fieldGlow.textContent = text;
}
function glow(field) {
  clearInterval(fieldShimmer);
  glowing = field;
  fieldGlow.classList.toggle('on', Boolean(field));
  if (!field) return;
  glowAround(field);
  if (!still.matches) fieldShimmer = setInterval(() => glowAround(field), 140);
}
addEventListener('focusin', (event) => { if (event.target.matches?.(GLOWING)) glow(event.target); });
addEventListener('focusout', (event) => { if (event.target === glowing) glow(null); });
const pulled = new ResizeObserver(() => { if (glowing) glowAround(glowing); }); // the boxes can be pulled taller
for (const box of document.querySelectorAll('textarea')) pulled.observe(box);
addEventListener('resize', () => { if (glowing) glowAround(glowing); });

/* ── The trail ── */

let pointedAt = null; // the trail star under the mouse
const trail = createTrail($('#trail'), {
  pick: goBack,
  point(step) { pointedAt = step === steps.at(-1) ? null : step; showHint(); },
});

function leaveStar(way, color) {
  steps = [...steps, { id: here, way, color, text: named(traces[here]) }];
  trail.show(steps);
}

function goBack(step) {
  if (!isDrift()) setView('drift');
  if (step === steps.at(-1)) return;
  if (live) forgetFailure(here); // coming back to it tries again
  steps = steps.slice(0, steps.indexOf(step) + 1);
  here = step.id;
  pointedAt = null;
  trail.show(steps);
  render();
  if (still.matches) return;
  space?.glide(-far() * 2);
  arrival({ scale: 1.04 }, { duration: 700 }, $('.fovea'));
}

/* ── Moving between traces ── */

// Only one arrival plays at a time: an older one would hide the words again.
function stopArrival() {
  for (const element of [$('#drift'), $('.fovea')]) for (const animation of element.getAnimations()) if (!(animation instanceof CSSTransition)) animation.cancel();
}

/** Bring Drift in from `from`: all of it, or with `element`, only that (a drift moves only the thought in the middle). */
function arrival(from, options, element = $('#drift')) {
  stopArrival();
  element.animate([{ opacity: 0, ...from }, {}], { easing: 'cubic-bezier(.16, 1, .3, 1)', ...options });
}

const AFTERIMAGE = 300; // ms the thought being left takes to go; the next one waits for it

/** The thought being left slides away from where the next one comes from, and leaves a brief burn where it was. */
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
  fade(copy('burn'), [{ opacity: 0.4 }, { opacity: 0.4, offset: 0.33, easing: 'ease-out' }, { opacity: 0 }], { duration: AFTERIMAGE }); // held 100ms, then gone
}

const BOOM = ' .·:-=+*#@';

/** One frame of a little explosion, `p` from 0 to 1: a fireball that swells and collapses, sparks thrown out as
    streaks that cool to dots, and a few wisps of smoke where they passed. */
function boomFrame(p, sparks, cols, rows) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(' '));
  const put = (u, v, ch) => {
    const row = grid[Math.round((v + 1) / 2 * (rows - 1))];
    const c = Math.round((u + 1) / 2 * (cols - 1));
    if (row && c >= 0 && c < cols) row[c] = ch;
  };
  const reach = 1 - (1 - p) ** 3; // thrown fast, slowing as they go
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1) * 2 - 1;
      const v = r / (rows - 1) * 2 - 1;
      const d = Math.hypot(u, v);
      const fireball = 0.42 * Math.sin(Math.PI * Math.min(p / 0.5, 1)); // swells, then collapses by halfway
      if (d < fireball) grid[r][c] = BOOM[Math.max(1, Math.ceil((1 - d / fireball) * (1 - p) * 1.4 * (BOOM.length - 1)))];
      else if (p > 0.3 && Math.abs(d - reach * 0.55) < 0.12 && Math.random() < 0.35 * (1 - p)) grid[r][c] = Math.random() < 0.5 ? '.' : '·';
    }
  }
  for (const { angle, speed, streak } of sparks) {
    if (p > 0.8 + speed * 0.15) continue; // the slow ones burn out first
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
    return { angle, speed: 0.55 + Math.random() * 0.45, streak: '-\\|/'[Math.round(angle / (Math.PI / 4)) % 4] }; // y points down
  });
}

/** A little explosion of characters at (x, y), in the colour of `dir`. */
function boom(x, y, dir) {
  const COLS = 15;
  const ROWS = 9; // 8px characters are 4.8px wide, so this is about as tall as it is wide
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

/** Drift to the neighbour in `dir`. `at` is where it was clicked; otherwise the burst starts from the middle of it. */
function go(dir, at) {
  const next = towards(dir).id;
  if (!traces[next] || waiting(dir)) return; // nothing there yet, or the server is still making it
  const { turn, forward, slide } = directions[dir];
  if (at && !still.matches) boom(at.x, at.y, dir); // only where it was clicked: not for a swipe or a key
  const shown = getComputedStyle($('.fovea')).opacity > 0.5; // pressed again before the last one arrived: nothing to leave
  if (!still.matches && shown) leaveAfterimage(slide);
  if (live) forgetFailure(here); // coming back to it tries again
  here = next;
  leaveStar(dir, directions[dir].star);
  render();
  if (still.matches) return;
  space?.rotate(...turn.map((way) => way * far() * 4.5));
  space?.glide(far() * forward);
  // Only the thought in the middle moves; the neighbours stay put. (transform, as the middle already has a translate of its own)
  arrival({ transform: `translate(${slide[0] * 90}px, ${slide[1] * 60}px)`, filter: 'blur(6px)' }, { duration: 600, delay: shown ? AFTERIMAGE : 0, fill: 'backwards' }, $('.fovea'));
}

const DIVE = 3000; // ms, as long as the camera's flight from Cosmos into a thought

/** Coming back from Cosmos, the star flown into opens up into the glow of characters behind the words. */
function diveIntoStar() {
  if (!space?.spot() || still.matches) return; // no stars, or it's behind the camera
  const glow = $('.glow');
  const box = glow.getBoundingClientRect();
  const rest = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10); // the camera's own easing
  let star = rest;
  const begun = performance.now();
  requestAnimationFrame(function follow(now) {
    const t = Math.min((now - begun) / DIVE, 1);
    // The glow sits on the star being flown into, small or the thought's own, until the last stretch carries it to
    // where it rests behind the words.
    star = space.spot() ?? star;
    const home = Math.max(0, (t - 0.75) / 0.25);
    const stay = 1 - home * home * (3 - 2 * home);
    glow.style.translate = `${(star.x - rest.x) * stay}px ${(star.y - rest.y) * stay}px`;
    glow.style.scale = 1 / (1 + 45 * (1 - smoother(t))); // something flown at grows as 1 / distance
    if (t < 1 && body.dataset.view === 'drift') requestAnimationFrame(follow);
    else glow.style.translate = glow.style.scale = '';
  });
  $('.glow .ascii').animate([{ color: starColor(traces[here]) }, { color: starColor(traces[here]), offset: 0.55 }, {}], { duration: DIVE, easing: 'ease-in' });
}

function setView(view, star = false) {
  if (view === 'drift' && !traces[here]) { view = 'arrive'; arrive(); } // nothing kept yet, with the server: begin with First run
  setOpen(false);
  const diving = view === 'drift' && body.dataset.view === 'cosmos';
  body.dataset.from = body.dataset.view;
  stopArrival(); // or it would hold the text on screen in Cosmos
  body.dataset.view = view;
  if (location.hash !== `#${view}`) try { history.replaceState(null, '', `#${view}`); } catch { /* a sandboxed frame may refuse; the view still changes */ }
  for (const button of thoughts) button.classList.remove('named');
  for (const button of document.querySelectorAll('.dock [data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  space?.setCalm(view !== 'cosmos');
  space?.setAwake(true); // Drift hides the stars, but only once the flight in has been seen
  if (view === 'cosmos') space?.leave(ids().indexOf(here));
  else if (view === 'trails' && body.dataset.from === 'cosmos') space?.away(); // out, not in, while the stars fade
  else space?.enter(ids().indexOf(here), star);
  if (diving) diveIntoStar();
  why?.place();
}

/* ── Opened: everything about the thought, as the old build's open page had it ── */

function renderAbout() {
  const trace = traces[here];
  $('#note').value = trace.residue ?? '';
  $('#note-said').textContent = '';
  $('#copied').textContent = '';
  $('#others').innerHTML = trace.others
    ? `<p class="count"><strong>${trace.keptBy.toLocaleString('en-GB')}</strong> people kept this</p>
       <ul class="others">${trace.others.map(([name, said]) => `<li><b>@${safe(name)}</b> ${safe(said)}</li>`).join('')}</ul>`
    : `<p class="quiet">${live && !trace.mine ? 'Nobody else’s notes on it yet.' : 'Private trace. Only you can see it.'}</p>`;
  $('#links').innerHTML = ['kin', 'stranger', 'deeper', 'closer'].map((dir) => {
    const { id, why } = towards(dir);
    if (!traces[id] || waiting(dir)) return ''; // with the server, not made yet
    return `<li><button type="button" data-dir="${dir}" style="--near: var(--${dir})"><span class="label">${directions[dir].name}</span><span class="title">${safe(named(traces[id]))}</span><small>${safe(why)}</small></button></li>`;
  }).join('');
}

$('#note').addEventListener('change', (event) => {
  const saved = note(here, event.target.value.trim());
  $('#note-said').textContent = saved ? 'Saved.' : 'This browser would not save it, so it will be gone when you close the page.';
  renderTrace(); // the note under the thought changes with it
});
$('#links').addEventListener('click', (event) => {
  const link = event.target.closest('button');
  if (!link) return;
  setOpen(false);
  go(link.dataset.dir);
});
$('#copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(`${location.href.split('#')[0]}#thought/${encodeURIComponent(here)}`);
    $('#copied').textContent = 'Link copied.';
  } catch { $('#copied').textContent = 'Copy not available here.'; }
});

function setOpen(open) {
  if (open === isOpen()) return;
  if (open) renderAbout();
  body.classList.toggle('open', open);
  why?.place();
  $('#open').textContent = open ? 'Close' : 'Open';
  $('#open').setAttribute('aria-expanded', open);
  if (!still.matches) space?.glide(open ? 8 : -8);
}

function firstRun() {
  here = mineIds().at(-1) ?? (live ? null : start); // your latest keep, once there is one
  if (!here) return visit('arrive'); // with the server and nothing kept yet, begin by keeping something
  setView('drift');
  steps = [];
  leaveStar('start', STARTED);
  render();
  setOff();
  if (still.matches) return;
  arrival({ scale: 0.94 }, { duration: 1600, delay: 300, fill: 'backwards' });
}

function setOff() {
  space?.home();
  if (!still.matches) space?.glide(40);
}

function toggle(set) {
  if (!set.delete(here)) set.add(here);
  saveKept();
  renderTrace();
  drawThoughts(); // silver until kept
}

/* ── Thoughts in Cosmos ── */

let show = 'all'; // Cosmos's Show: every form, or one
const vividness = ({ presence = 0.85 }) => (presence >= 0.8 ? 'Vivid · returned to often' : presence >= 0.5 ? 'Steady'
  : presence >= 0.3 ? 'Fading · not opened in weeks' : 'Faint · waiting to come back'); // the old build's words; a new keep starts at .85, as there
// Created when: only the thoughts made in the last week, month, six months or year stand out; one with no date isn't found by it.
let when = 'all';
const SINCE = { week: 7, month: 30, half: 182, year: 365 }; // days
const outside = (id) => when !== 'all' && !(traces[id].created >= Date.now() - SINCE[when] * 86400000);
const hidden = (id) => (show !== 'all' && traces[id].form !== show) || outside(id);
const madeOn = ({ created }) => (created ? `<br>Made ${new Date(created).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : '');
// As the old build: a thought you haven't kept is silver, and one you return to shines brighter than one fading.
const SILVER = '#d9d9de';
const shade = (id) => (kept.has(id) ? starColor(traces[id]) : SILVER);
let fresh = null; // the thought kept last, ringed in Cosmos
const stars = () => {
  const spots = spreadOut(ids().map((id) => traces[id].star)); // spread out in Cosmos, none crowding another
  return ids().map((id, i) => ({ at: spots[i], color: shade(id), dim: hidden(id), light: traces[id].presence ?? 0.85 }));
};
let thoughts = []; // a button over each star
const placeAt = ([x, y]) => `translate(calc(50vw + ${x * 0.42}vmin), calc(50vh - ${y * 0.42}vmin))`; // until the stars take over
const names = corners.map(({ name, at }) => {
  const element = document.createElement('p');
  element.className = 'corner';
  element.textContent = name;
  element.style.transform = placeAt(at);
  return { at, element };
});

function drawThoughts() {
  thoughts = ids().map((id) => {
    const { text, title = text, context, form, source, star: [x, y] } = traces[id];
    const button = document.createElement('button');
    button.className = ['thought', hidden(id) && 'dim', id === fresh && 'fresh', !kept.has(id) && 'unkept'].filter(Boolean).join(' ');
    button.style.setProperty('--thought', shade(id));
    button.style.transform = placeAt([x, y]);
    // words: what Distance's Words shows, as the old build did: what was said, or what happened.
    // card: what the old build showed on hover. Titles and Words show the rest.
    button.innerHTML = `<span><span class="title">${safe(title)}</span><span class="words${said(traces[id])}">${safe(form === 'Moment' ? context || text : text)}</span><span class="meta">${safe(source[0])}</span></span>`
      + `<small class="card"><b>${safe(title)}</b>${form} · ${safe(source[0])}<br>${vividness(traces[id])}${madeOn(traces[id])}</small>`;
    button.ariaLabel = `${title}. ${form}. ${vividness(traces[id])}`; // as the old build had it
    button.addEventListener('click', () => {
      // Without a mouse there is no hover, so the first tap shows the title and the second flies in.
      if (matchMedia('(hover: none)').matches && !button.classList.contains('named')) {
        for (const other of thoughts) other.classList.toggle('named', other === button);
        return;
      }
      arriveAt(id, true); // into this star itself
    });
    return button;
  });
  names.forEach(({ element }, i) => { element.textContent = corners[i].name; }); // the server renames them as your cosmos grows
  $('#thoughts').replaceChildren(...thoughts, ...names.map(({ element }) => element));
  space?.setThoughts(stars(), thoughts, names);
  old.head({ count: ids().length, fading: ids().filter((id) => (traces[id].presence ?? 0.85) < 0.5).length, distance, show, when, dated: ids().some((id) => traces[id].created) });
}

/* Cosmos's options, from the old build. Distance: how near to look, and so what each star shows. Show: which forms stand out. */
const NEAR = { regions: 1, titles: 1, words: 1.8 }; // the old build's Titles came in a little too, but here that hides the lowest names behind the dock
let distance = 'regions';
function setDistance(value) {
  distance = value;
  if (value === 'regions') delete body.dataset.distance;
  else body.dataset.distance = value;
  space?.setNear(NEAR[value]);
  drawThoughts();
}
function setShow(value) {
  show = value;
  drawThoughts();
}
function setWhen(value) {
  when = value;
  drawThoughts();
}

/** Land on a thought without drifting there from a neighbour. */
function arriveAt(id, star = false) {
  if (id !== here) {
    here = id;
    leaveStar('start', STARTED);
  }
  render();
  setView('drift', star);
}

/* ── Keeping something new ── */

const keeper = createKeeper({
  draw: drawTrace,
  safe,
  changed(removed) {
    for (const id of mineIds()) kept.add(id);
    if (removed) {
      kept.delete(removed);
      old.forget(removed);
      steps = steps.filter(({ id }) => id !== removed);
      if (!steps.length) steps = [{ id: start, way: 'start', color: STARTED, text: traces[start].text }];
      here = steps.at(-1).id;
    }
    steps.forEach((step) => { step.text = traces[step.id] ? named(traces[step.id]) : step.text; });
    trail.show(steps);
    drawThoughts();
    render();
  },
  done(id) {
    const isNew = id !== here; // not one that was only being edited
    fresh = id;
    drawThoughts();
    if (live && isNew) { steps = []; here = id; leaveStar('start', STARTED); } // a new keep starts a new trail, as the live app did
    arriveAt(id);
    if (!isNew || !space || still.matches) return;
    body.classList.add('rushing');
    setTimeout(() => body.classList.remove('rushing'), 1300); // the stars fade as the words arrive
    space.setAwake(true);
    space.rush();
    arrival({ scale: 0.7, visibility: 'hidden' }, { duration: 1000, delay: 1400, fill: 'backwards' }); // the words come as the stars slow down; all in about 2.4s
  },
});

/* ── Buttons ── */

for (const box of neighbours) {
  const { dir } = box.dataset;
  box.querySelector('.go').addEventListener('click', (event) => go(dir, event.detail ? { x: event.clientX, y: event.clientY } : null)); // detail is 0 from the keyboard
  box.querySelector('.again').addEventListener('click', () => again(dir));
  for (const type of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) box.addEventListener(type, () => { showHint(); shimmer(); });
}
function visit(view) {
  setView(view);
  if (view === 'keep') keeper.open();
  if (view === 'trails') old.showSequences();
  if (view === 'arrive') arrive();
}

/* ── First run: one thing you've never forgotten, then the four that belong near it, as the old build began ── */

const NOTED = live // the server's four mean a little more than likeness (context.md, D7)
  ? { kin: 'same feeling, different angle', stranger: 'key element missing', deeper: 'the idea beneath it', closer: 'same feeling, same technique' } // the live app's words
  : { kin: 'feels alike', stranger: 'a leap', deeper: 'the idea beneath it', closer: 'something particular' };
let developing = 0; // the next step of a thought developing
let run = 0; // which First run this is: a late answer from the server is for an earlier one if this has moved on
function arrive() {
  clearTimeout(developing);
  run += 1;
  $('#seed').value = '';
  $('#seed-note').textContent = '';
  $('#four').hidden = $('#develop').hidden = true;
  $('#seed-form').hidden = false;
  $('#arrive').scrollTop = 0;
  setTimeout(() => $('#seed').focus({ preventScroll: true }), still.matches ? 0 : 2400); // once the question has come
}
$('#seed-example').addEventListener('click', () => { $('#seed').value = 'My grandmother said goodnight in two languages, Punjabi first and then English, as if the second one was for the house.'; $('#seed').focus(); });
$('#seed-skip').addEventListener('click', () => visit('drift'));
$('#seed-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('#seed').value.trim();
  if (!text) { $('#seed-note').textContent = 'Write one thing first. It can be short.'; $('#seed').focus(); return; }
  const mine = ++run;
  $('#seed-note').textContent = '';
  $('#seed-form').hidden = true;
  // With the server this takes a while, so it develops while the server works; without it, at once.
  const keeping = Promise.resolve().then(() => keeper.keep(text)).then(({ id, saved }) => {
    if (mine !== run) return null;
    fresh = id;
    drawThoughts();
    if (!saved) $('#seed-note').textContent = 'This browser would not save it, so it will be gone when you close the page.';
    return id;
  });
  keeping.catch((error) => {
    if (mine !== run) return;
    clearTimeout(developing);
    $('#develop').hidden = true;
    $('#seed-form').hidden = false;
    $('#seed-note').textContent = error.message || 'It could not be kept. Try again.';
  });
  develop(text, keeping, mine);
});

// Before its four, the thought develops, as the old build's did: the card comes clear while what was found is ticked off.
const clip = (text) => `“${safe(text.slice(0, 40))}${text.length > 40 ? '…' : ''}”`;
const finding = (t) => [
  ['Reading the form', t.form, 'var(--ember)'],
  ['Looking for the source', { Moment: 'Your moment, no source needed', Dialogue: 'Written or overheard, no source needed' }[t.form]
    ?? ((live && safe(t.source.filter((part) => !/^k_\d+$|^Afterimage$/.test(part)).slice(0, 2).join(', '))) || 'No source found · add one'), 'var(--ember)'], // with the server, what it found
  ['Finding the line', t.form === 'Moment' ? 'Time and date stamped' : clip(t.form === 'Dialogue' ? t.text.trim().split('\n').pop() : t.text), 'var(--ember)'],
  ['Choosing a glow', `Its corner’s: ${cornerOf(t).name}`, starColor(t)],
];
function showSeed(id) {
  const t = traces[id];
  $('#seed-trace').innerHTML = drawTrace(t, true);
  $('#seed-trace').style.setProperty('--tint', starColor(t));
  $('#seed-change').textContent = `Not a ${t.form.toLowerCase()}? Change it:`;
  for (const button of $('#seed-forms').children) button.ariaPressed = String(button.textContent === t.form);
}
/** `text` develops while `kept` (its id, once kept) comes; the last step waits for it. `mine` is this First run's number. */
function develop(text, kept, mine) {
  $('#develop').dataset.id = '';
  $('#seed-trace').innerHTML = `<p class="form label">Reading…</p><blockquote>${safe(text)}</blockquote>`; // the words as written, until the thought comes
  $('#seed-trace').style.removeProperty('--tint');
  $('#seed-trace').classList.add('raw');
  $('#seed-trace').classList.remove('ghosting');
  $('#seed-steps').innerHTML = ['Reading the form', 'Looking for the source', 'Finding the line', 'Choosing a glow'].map((label) => `<li><strong>${label}</strong><span>…</span></li>`).join('');
  $('#seed-stayed').value = '';
  $('#seed-after').hidden = true;
  $('#develop').hidden = false;
  const steps = [...$('#seed-steps').children];
  const ready = kept.then((id) => {
    if (!id || mine !== run) return null;
    $('#develop').dataset.id = id;
    showSeed(id);
    finding(traces[id]).forEach(([, value, color], i) => { steps[i].style.setProperty('--star-color', color); steps[i].querySelector('span').innerHTML = value; });
    return id;
  });
  ready.catch(() => {}); // a keep that failed is shown by the form
  (function step(i) {
    steps[i].className = 'run';
    const shown = new Promise((resolve) => { developing = setTimeout(resolve, still.matches ? 60 : 620); });
    (i === steps.length - 1 ? Promise.all([shown, ready]) : shown).then(([, id] = []) => {
      if (mine !== run || (i === steps.length - 1 && !id)) return;
      steps[i].className = 'ok';
      if (i < steps.length - 1) return step(i + 1);
      $('#seed-trace').classList.remove('raw');
      if (!still.matches) $('#seed-trace').classList.add('ghosting');
      $('#seed-after').hidden = false;
      $('#seed-stayed').focus({ preventScroll: true });
      why?.place();
    }, () => {}); // a keep that failed brings the form back (above)
  })(0);
}
$('#seed-forms').append(...FORMS.map((form) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'action', textContent: form });
  button.addEventListener('click', () => {
    const id = $('#develop').dataset.id;
    if (!id) return;
    Promise.resolve().then(() => keeper.change(id, { form })).then(() => showSeed(id), (error) => { $('#seed-change').textContent = error.message || 'The form could not be changed.'; });
  });
  return button;
}));
$('#seed-next').addEventListener('click', () => {
  const id = $('#develop').dataset.id;
  if (!traces[id]) return; // not kept (yet)
  const stayed = $('#seed-stayed').value.trim();
  if (stayed) note(id, stayed);
  $('#develop').hidden = true;
  $('#four .four').innerHTML = ['kin', 'stranger', 'deeper', 'closer'].map((dir) => {
    const near = traces[neighbour(id, dir).id];
    if (!near) return ''; // the server hasn't made it
    return `<li><button type="button" data-dir="${dir}" style="--near: var(--${dir})"><span class="label">${directions[dir].name} · ${NOTED[dir]}</span><span class="title">${safe(named(near))}</span><span class="meta">${safe(near.source[0])}</span></button></li>`;
  }).join('');
  $('#four').hidden = false;
  $('#four').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' });
  $('#four').dataset.from = id;
  why?.place();
});
$('#four').addEventListener('click', (event) => {
  const choice = event.target.closest('button');
  if (!choice) return;
  arriveAt($('#four').dataset.from); // your first thought starts the trail, and your choice is the first drift
  go(choice.dataset.dir);
});

/* ── Guide and Why?, as the old build had them ── */

why = createWhy();
$('#why-toggle').ariaPressed = String(why.on());
$('#why-toggle').addEventListener('click', () => { $('#why-toggle').ariaPressed = String(why.toggle()); });
const guide = createGuide({ before: () => { setOpen(false); if (!isDrift()) setView('drift'); }, busy: () => old.busy() || isOpen() });
$('#guide-button').addEventListener('click', () => (traces[here] ? guide.start() : visit('arrive'))); // its tour is of a thought
$('#first-run').addEventListener('click', () => visit('arrive'));

/* ── Kept from the old build, but used nowhere until it is wanted: Daylight (setDay below). To bring it back, give it
   a way in that calls setDay(on). ── */

function setDay(on) {
  body.classList.toggle('daylight', on);
  old.setDay(on);
  drawThoughts(); // Cosmos's portrait is drawn for the ground it is on
  try { localStorage.setItem('afterimage.day', on ? '1' : '0'); } catch { /* only for now */ }
}
for (const button of document.querySelectorAll('.dock [data-view]')) button.addEventListener('click', () => visit(button.dataset.view));
$('.brand').addEventListener('click', () => { if (!isDrift()) setView('drift'); });
for (const input of document.querySelectorAll('[name=far]')) {
  input.addEventListener('change', () => {
    if (live) { if (traces[here]) synth(redo(here, 'stranger', trailIds(), far()), here); return; } // only Stranger changes, as in the live app
    renderNeighbours();
    shimmer();
    $('#hint').textContent = far() <= 2 ? 'Strangers stay close: the same corner of your cosmos.' : 'Strangers come from further away.';
    $('.hint').classList.remove('lit');
  });
}
$('#edit').addEventListener('click', () => { setView('keep'); keeper.open(here); });
// With the server: all four directions made again, as the live app's Refresh did.
$('#refresh-all').addEventListener('click', () => {
  if (!traces[here] || isExpanding(here)) return;
  traces[here].x_open = true; // if it fails, coming back here tries again
  synth(expand(here, trailIds(), far(), true), here);
});
$('#open').addEventListener('click', () => setOpen(!isOpen()));
$('#kept').addEventListener('click', () => toggle(kept));
$('#sequence').addEventListener('click', () => { old.toggle(here); renderTrace(); });
$('#keep-trail').addEventListener('click', () => {
  const ids = [...new Set(steps.map(({ id }) => id))];
  if (!ids.every(old.has)) { // as the old trail did: a sequence of its own, everything in it kept, and off to Trails
    old.keepTrail(ids, Object.fromEntries(steps.slice(1).map((step, k) => [`${steps[k].id}>${step.id}`, step.way]))); // how each step went
    for (const id of ids) kept.add(id);
    saveKept();
  }
  renderTrace();
  visit('trails');
});

function paintStars() {
  space?.setColor(getComputedStyle(body).getPropertyValue('--star').trim());
}

/* ── Keys ── */

addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (old.busy()) { if (event.key === 'Escape') old.close(); return; } // Search or the picker is open: the keys are theirs
  if (event.key === 'Escape' && why?.on()) { $('#why-toggle').ariaPressed = String(why.toggle(false)); return; }
  if (event.key === 'Escape') return isOpen() ? setOpen(false) : setView('drift');
  if (event.composedPath()[0].matches?.('input, textarea')) return; // typing, here or inside Trails
  if (event.key === '/' && ['cosmos', 'trails'].includes(body.dataset.view)) { event.preventDefault(); return old.search(); } // where Search is
  if (!isDrift()) return;
  if (event.key === 'Backspace' && !isOpen() && steps.length > 1) { event.preventDefault(); return goBack(steps.at(-2)); } // one step back along the trail
  if (event.key === 'Enter' && event.target === body) return setOpen(true);
  const dir = Object.keys(directions).find((name) => directions[name].key === event.code);
  if (!dir) return;
  event.preventDefault();
  if (!event.repeat && !isOpen()) go(dir);
});

/* ── Mouse, scroll and touch ── */

addEventListener('pointermove', (event) => {
  // A finger has no hover, so with Words close up, where it last touched is where Cosmos looks.
  if (event.pointerType === 'mouse' || (isCosmos() && body.dataset.distance === 'words')) space?.setPointer(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
});

addEventListener('wheel', (event) => {
  if (['keep', 'trails', 'arrive'].includes(body.dataset.view) || old.busy()) return; // those pages scroll, and so does Search
  if (!isCosmos() && scrolls() && !event.ctrlKey) return; // so do small windows
  const long = event.target.closest('#trace');
  if (long && long.scrollHeight > long.clientHeight + 1) return; // and a thought too long to fit
  if (event.target.closest('#about, #trail')) return; // and the opened panel, and the trail, which slides (js/trail.js)
  event.preventDefault();
  if (isCosmos()) { // the wheel zooms, and a trackpad's pinch (which comes as the wheel with ctrl) too
    space?.zoom(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 16 : 1) * (event.ctrlKey ? 0.005 : 0.0006))); // gently: a wheel notch is about 6%
    return;
  }
  if (isDrift() && !event.ctrlKey) { if (!isOpen()) wheelSwipe(event); return; } // a pinch still flies
  const unit = event.deltaMode === 1 ? 16 : 1; // Firefox counts lines
  const amount = Math.hypot(event.deltaX, event.deltaY) * unit * (event.ctrlKey ? 0.15 : 0.02);
  if (amount) space?.push(event.deltaX, 0, event.deltaY, amount);
}, { passive: false });

// A trackpad's two-finger swipe drifts as a finger does: the thought follows it, and stopping past the line drifts.
let wheeled = null; // how far this swipe has gone, { dx, dy }
let wheelEnd = 0;
let coasting = false; // after a drift the trackpad keeps sending the swipe's momentum: that isn't a new swipe
let coastEnd = 0;
function wheelSwipe(event) {
  const unit = event.deltaMode === 1 ? 16 : 1; // Firefox counts lines
  if (coasting) {
    clearTimeout(coastEnd);
    coastEnd = setTimeout(() => { coasting = false; }, 180);
    return;
  }
  wheeled ??= { dx: 0, dy: 0 };
  wheeled.dx -= event.deltaX * unit; // the thought moves with the fingers
  wheeled.dy -= event.deltaY * unit;
  const { dx, dy } = wheeled;
  const dir = swiped(dx, dy);
  if (Math.hypot(dx, dy) > 10) {
    $('#hint').textContent = towards(dir).why;
    $('.hint').classList.add('lit');
    $('.hint').style.setProperty('--ghost', `var(--${dir})`);
    if (!still.matches) pull(dx, dy);
  }
  clearTimeout(wheelEnd);
  wheelEnd = setTimeout(() => { // the fingers have stopped
    const drifts = Math.max(Math.abs(dx), Math.abs(dy)) >= reach();
    wheeled = null;
    showHint();
    letGo(drifts);
    if (!drifts) return;
    coasting = true;
    coastEnd = setTimeout(() => { coasting = false; }, 180);
    go(dir);
  }, 140);
}

// Two fingers pinch Cosmos in and out, and it looks towards where they are.
const pinching = new Map();
addEventListener('pointerdown', (event) => { if (event.pointerType === 'touch' && isCosmos()) pinching.set(event.pointerId, { x: event.clientX, y: event.clientY }); });
addEventListener('pointermove', (event) => {
  const before = pinching.get(event.pointerId);
  if (!before) return;
  const now = { x: event.clientX, y: event.clientY };
  pinching.set(event.pointerId, now);
  if (pinching.size !== 2) return;
  const other = [...pinching].find(([id]) => id !== event.pointerId)[1];
  const spread = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
  space?.zoom(spread ** 0.6); // gentler than the fingers' own spread
  space?.setPointer((now.x + other.x) / innerWidth - 1, 1 - (now.y + other.y) / innerHeight);
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (event) => pinching.delete(event.pointerId));

const pointers = new Map();
let swipe = null;

addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !isDrift() || old.busy() || event.target.closest('button, input, fieldset, .sky')) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  swipe = pointers.size === 1 ? { x: event.clientX, y: event.clientY } : null;
  if (!swipe) letGo(); // a second finger: no longer a swipe
});

addEventListener('pointermove', (event) => {
  const before = pointers.get(event.pointerId);
  if (!before) return;
  const now = { x: event.clientX, y: event.clientY };
  const dx = now.x - before.x;
  const dy = now.y - before.y;
  pointers.set(event.pointerId, now);
  if (swipe && Math.hypot(now.x - swipe.x, now.y - swipe.y) > 10) { // say why the neighbour being pulled in is connected, before letting go
    const dir = swiped(now.x - swipe.x, now.y - swipe.y);
    $('#hint').textContent = towards(dir).why;
    $('.hint').classList.add('lit');
    $('.hint').style.setProperty('--ghost', `var(--${dir})`);
    if (!still.matches) pull(now.x - swipe.x, now.y - swipe.y);
  }
  if (pointers.size < 2) return;
  // Two fingers: spreading them flies forward, sliding them moves sideways.
  const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
  const spread = Math.hypot(now.x - other.x, now.y - other.y) - Math.hypot(before.x - other.x, before.y - other.y);
  const amount = Math.hypot(dx / 2, dy / 2, spread);
  if (amount) space?.push(-dx / 2, dy / 2, -spread, amount * 0.12);
});

// Swiping left pulls in what is on the right.
const swiped = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'stranger' : 'kin') : (dy < 0 ? 'closer' : 'deeper'));

// As the old build: the thought follows your finger and the neighbour being pulled leans in and sharpens. Past the line,
// letting go drifts; before it, everything springs back.
const reach = () => Math.max(70, Math.min(130, Math.min(innerWidth, innerHeight) * 0.18)); // the line, in px
const LEAN = { kin: [1, 0], stranger: [-1, 0], deeper: [0, 1], closer: [0, -1] }; // the way each neighbour comes in

function pull(dx, dy) {
  const across = Math.abs(dx) > Math.abs(dy);
  const along = across ? dx : dy;
  const k = Math.abs(along) / reach();
  const moved = Math.sign(along) * (k <= 1 ? Math.abs(along) : reach() + (Math.abs(along) - reach()) * 0.35); // heavier past the line
  const dir = swiped(dx, dy);
  Object.assign($('.fovea').style, { transition: 'none', transform: `translate${across ? 'X' : 'Y'}(${moved}px)`, opacity: Math.max(0.22, 1 - Math.min(k, 1) * 0.6), filter: `blur(${Math.min(k, 1) * 2.5}px)` });
  for (const box of neighbours) {
    const on = box.dataset.dir === dir && k > 0.05;
    const [x, y] = LEAN[box.dataset.dir];
    box.classList.toggle('pulled', on);
    Object.assign(box.style, { transition: 'none', transform: on ? `translate(${x * Math.min(k, 1.25) * 40}px, ${y * Math.min(k, 1.25) * 26}px)` : '' });
  }
}

/** Let the pull go: springing back, or at once when it drifts and the arrival takes over. */
function letGo(drifting = false) {
  const back = drifting || still.matches ? 'none' : 'transform .45s cubic-bezier(.2, .9, .25, 1.2), opacity .35s, filter .35s';
  for (const element of [$('.fovea'), ...neighbours]) Object.assign(element.style, { transition: back, transform: '', opacity: '', filter: '' });
  for (const box of neighbours) box.classList.remove('pulled');
  setTimeout(() => { for (const element of [$('.fovea'), ...neighbours]) element.style.transition = ''; }, 500);
}

function lift(event) {
  if (!pointers.delete(event.pointerId) || pointers.size) return;
  const from = swipe;
  swipe = null;
  showHint(); // the pull's reason goes; a drift writes its own
  const dx = event.clientX - (from?.x ?? 0);
  const dy = event.clientY - (from?.y ?? 0);
  const drifts = Boolean(from) && event.type !== 'pointercancel' && !isOpen() && Math.max(Math.abs(dx), Math.abs(dy)) >= reach();
  letGo(drifts);
  if (drifts) go(swiped(dx, dy));
}
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);

const renamed = (hash) => ({ field: 'cosmos', sequences: 'trails' })[hash] ?? hash; // Cosmos was Field and Trails was Trails: old links still open them
const opening = renamed(location.hash.slice(1)); // read before firstRun writes #drift
drawThoughts();
firstRun();
const views = ['drift', 'cosmos', 'keep', 'trails', 'arrive'];
/** A link to a thought (Copy link): land on it, opened. */
function follow(hash) {
  const id = decodeURIComponent(hash.slice('thought/'.length));
  if (!hash.startsWith('thought/') || !traces[id]) return false;
  arriveAt(id);
  setOpen(true);
  return true;
}
if (!follow(opening) && opening !== 'drift' && views.includes(opening)) visit(opening);
if (traces[here]) guide.offer();
addEventListener('hashchange', () => {
  const view = renamed(location.hash.slice(1));
  if (!follow(view) && views.includes(view) && view !== body.dataset.view) visit(view);
});

/* ── The stars: most of the download, so they come after the words ── */

// Cosmos's cluster fits between its head and its hint, whatever their size.
const fit = () => space?.setRoom($('#cosmos-head').getBoundingClientRect().bottom, innerHeight - $('.cosmos-hint').getBoundingClientRect().top);
new ResizeObserver(fit).observe($('#cosmos-head'));
addEventListener('resize', fit);

import('./space.js').then(({ createSpace }) => {
  space = createSpace($('#space'));
  fit();
  space.setThoughts(stars(), thoughts, names);
  space.setCalm(!isCosmos());
  paintStars();
  setOff();
  if (isCosmos()) space.leave(ids().indexOf(here));
  space.setAwake(!isDrift());
  $('#space').classList.add('ready');
  // Once the stars have faded out of sight, stop drawing them.
  $('#space').addEventListener('transitionend', (event) => {
    if (event.propertyName === 'opacity') space.setAwake(getComputedStyle(event.target).opacity !== '0');
  });
}).catch((error) => {
  body.classList.add('starless');
  console.error('No stars (WebGL is off, or they did not load); everything else still works.', error);
});
