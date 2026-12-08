// Guide: a short tour of Drift, as the old build gave one. It starts by itself the first time, and Guide brings it back.
import { live } from './server.js';
const SEEN = 'afterimage.guided';

/** The stops, as [where, title, what to say]; `touch` changes how you are told to move. */
const STOPS = (touch) => [
  ['.fovea', 'This is Drift', 'One idea at a time, in the middle. Everything you keep becomes a thought like this one.'],
  ['.neighbour[data-dir="kin"]', 'Kin', `Something that <b>feels alike</b>. ${touch ? 'Swipe right to bring it in.' : 'Click it or press ←.'}`],
  ['.neighbour[data-dir="stranger"]', 'Stranger', `<b>A leap</b> it thinks you’ll like. ${touch ? 'Swipe left to bring it in.' : 'Click it or press →.'}`],
  ['.neighbour[data-dir="deeper"]', 'Deeper', `<b>The idea</b> underneath it. ${touch ? 'Pull down from the top.' : 'Click it or press ↑.'}`],
  ['.neighbour[data-dir="closer"]', 'Closer', `<b>Something particular</b> that holds the same idea. ${touch ? 'Pull up from the bottom.' : 'Click it or press ↓.'}`],
  ['.neighbour[data-dir="deeper"] .again', 'Another one', 'Not this one? Refresh any direction for the next best thought there, with its own reason.'],
  ['.hint', 'Why it’s connected', touch ? 'As you pull toward a neighbour, the reason shows here before you let go.' : 'Point at a neighbour and the reason shows here before you move.'],
  ['#trail', 'Your trail', 'Every step is remembered. Tap a star to go back, or keep the whole trail.'],
  ['.dial', 'How far', live ? 'How far a Stranger can travel. Change it, and a new Stranger is made at that distance.' : 'How far a Stranger can travel. Near stays in the same corner of your cosmos; far jumps across it.'],
  ['.actions', 'Open, Keep, Add', '<b>Open</b> shows the whole thought and what stayed for others. <b>Keep</b> makes it yours. <b>Add to trail</b> puts it in one of your trails.'],
  ['.dock .keep', 'Keep something', 'A line, a scene, a moment. Afterimage works out what it is and where it belongs.'],
  ['.dock [data-view="cosmos"]', 'Your cosmos', 'Everything you keep, in four corners named in plain words.'],
  ['.dock [data-view="trails"]', 'Trails', 'Put thoughts in order. The meaning lives in the cuts between them.'],
  ['#why-toggle', 'Why?', 'The thinking behind every part of the screen, whenever you want it. <b>Guide</b> brings this tour back.'],
];

const shown = (element) => {
  if (!element) return false;
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0 && getComputedStyle(element).visibility !== 'hidden';
};

/** `before()` gets Drift ready; `busy()` says something else holds the screen. */
export function createGuide({ before, busy }) {
  const root = document.createElement('div');
  root.id = 'guide';
  root.hidden = true;
  root.innerHTML = `
    <div class="hole"></div>
    <div class="card" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <p class="label count"></p>
      <h2 id="guide-title"></h2>
      <p class="body"></p>
      <div class="dots" aria-hidden="true"></div>
      <div class="say"><button class="action" type="button" data-go="back">Back</button><button class="action primary" type="button" data-go="next">Next</button><button class="action" type="button" data-go="skip">Skip</button></div>
    </div>`;
  document.body.append(root);
  const $ = (selector) => root.querySelector(selector);
  let stops = [];
  let at = 0;

  /** Cut the hole around the stop, and set the card beside it, where there is room. */
  function place() {
    if (root.hidden) return;
    const target = document.querySelector(stops[at][0]);
    if (!target) return;
    const box = target.getBoundingClientRect();
    const pad = 10;
    const x = Math.max(6, box.left - pad);
    const y = Math.max(6, box.top - pad);
    const w = Math.min(innerWidth - 6, box.right + pad) - x;
    const h = Math.min(innerHeight - 6, box.bottom + pad) - y;
    Object.assign($('.hole').style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${Math.min(18, h / 2)}px` });
    const card = $('.card');
    const gap = 14;
    const edge = 12;
    const left = Math.max(edge, Math.min(innerWidth - card.offsetWidth - edge, x + w / 2 - card.offsetWidth / 2));
    let top = y + h + gap; // below, or above, or over it if neither has room
    if (top + card.offsetHeight > innerHeight - edge) top = y - gap - card.offsetHeight >= edge ? y - gap - card.offsetHeight : Math.max(edge, innerHeight - card.offsetHeight - edge);
    Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
  }

  function show() {
    const [selector, title, body] = stops[at];
    document.querySelector(selector)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('.count').textContent = `${at + 1} of ${stops.length}`;
    $('#guide-title').textContent = title;
    $('.body').innerHTML = body; // written above, never from what is typed in
    $('.dots').innerHTML = stops.map((_, i) => `<i class="${i < at ? 'done' : i === at ? 'on' : ''}"></i>`).join('');
    $('[data-go="back"]').disabled = at === 0;
    $('[data-go="next"]').textContent = at === stops.length - 1 ? 'Done' : 'Next';
    place();
    $('[data-go="next"]').focus({ preventScroll: true });
  }

  function start() {
    before();
    (function begin(tries) {
      // From another screen, Drift takes a moment to come back (2.3 s from Cosmos); until it shows, its stops would be left out.
      if (!shown(document.querySelector('.fovea')) && tries) return setTimeout(begin, 100, tries - 1);
      stops = STOPS(matchMedia('(hover: none)').matches).filter(([selector]) => shown(document.querySelector(selector)));
      if (!stops.length) return;
      at = 0;
      root.hidden = false;
      show();
    })(40);
  }

  function end() {
    if (root.hidden) return;
    root.hidden = true;
    try { localStorage.setItem(SEEN, '1'); } catch { /* it will offer itself again next time */ }
    document.querySelector('#guide-button')?.focus({ preventScroll: true });
  }

  const next = () => { if (at < stops.length - 1) { at += 1; show(); } else end(); };
  const back = () => { if (at > 0) { at -= 1; show(); } };
  $('[data-go="next"]').addEventListener('click', next);
  $('[data-go="back"]').addEventListener('click', back);
  $('[data-go="skip"]').addEventListener('click', end);
  addEventListener('resize', () => requestAnimationFrame(place));
  // While it is up the guide has the keys, before Drift sees them.
  addEventListener('keydown', (event) => {
    if (root.hidden) return;
    if (['Tab', 'Enter', ' '].includes(event.key)) return; // moving between its buttons, and pressing them
    event.stopPropagation();
    if (event.key === 'Escape') end();
    else if (event.key === 'ArrowRight') next();
    else if (event.key === 'ArrowLeft') back();
    else return;
    event.preventDefault();
  }, true);

  return {
    start,
    on: () => !root.hidden,
    /** The first time, once Drift has settled, offer the tour by itself. */
    offer() {
      let seen = false;
      try { seen = localStorage.getItem(SEEN) === '1'; } catch { seen = true; }
      if (!seen) setTimeout(() => { if (document.body.dataset.view === 'drift' && !busy() && root.hidden) start(); }, 1800);
    },
  };
}
