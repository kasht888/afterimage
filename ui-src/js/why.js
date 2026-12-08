// Why?: the thinking behind each part of the screen, read on the part itself, as the old build had it.
// Its notes, rewritten where this build does a thing differently.
import { live } from './server.js';

const SAVED = 'afterimage.why';

// view: where it shows ('*' everywhere); sel: what it is about; root: a shadow host to look inside; open: only opened, or only not.
const NOTES = [
  { view: '*', sel: '#why-toggle', t: 'This layer', b: 'Every decision on these screens has a reason. Turn this on to read it on the element itself instead of in a separate document. Numbers follow the screen from top to bottom.' },
  { view: '*', sel: '.dock', t: 'Words in the dock, not icons', b: 'The destinations, written out. No icon set has a glyph anyone would read as “drift” or “cosmos”, and icon-only navigation hurts discoverability. The one shape is Keep: a point of light with its ghost, which is the brand mark itself.' },
  { view: 'drift', open: false, sel: '.fovea', t: 'One idea at a time', b: 'Feeds show twenty items and let you take in none. Drift shows one thought, in its native form, at reading size. The centre works like the fovea, the small part of vision where we actually see detail; everything around it is periphery.' },
  { view: 'drift', open: false, sel: '.neighbour[data-dir="deeper"]', t: 'Four neighbours, four meanings', b: 'Left is kin: the most alike. Right is a stranger: a deliberate leap. Up is deeper: the idea underneath. Down is closer: something particular. Up and down are Hayakawa’s ladder of abstraction; left and right are relevance against surprise. Every move is a small decision, so browsing becomes thinking. Arrow keys and swipes do the same, and on a phone the neighbour you pull follows your finger.' },
  { view: 'drift', open: false, sel: '.neighbour[data-dir="kin"] .title', t: 'Out of focus until you look', b: 'Neighbours sit slightly blurred, like peripheral vision. Pointing at one sharpens it and tells you why it’s connected. The screen stays calm while still promising more. Direction names never blur, so you can always read where you can go.' },
  { view: 'drift', open: false, sel: '.neighbour[data-dir="stranger"] .again', t: 'Another one', b: 'Not every link lands. Each direction can be refreshed for the next best thought there, and each one still says why. A new thought starts afresh.' },
  { view: 'drift', open: false, sel: '.hint', t: 'Every link says why', b: 'The line under the thought explains the connection you’re about to follow. If the system can’t explain a link in one sentence, it doesn’t show it. People trust connections they can read.' },
  { view: 'drift', sel: '#trace .residue', t: 'Your residue, right under the idea', b: 'The residue is why the thought exists, so it is never hidden behind a tap. It’s set in italic Literata with a small glow, in your voice, clearly apart from the author’s words.' },
  { view: 'drift', open: false, sel: '#trail .sky', t: 'Your path is a trail', b: 'Vannevar Bush imagined saving the path through ideas as a “trail” you could revisit or hand to someone. Each drift adds a star here, in the colour of the way you went. Tap one to go back, or keep the whole trail.' },
  { view: 'drift', open: false, sel: '.dial', t: 'How far the stranger goes', b: live ? 'A serendipity slider, made small. Each change makes a new stranger at that distance: near stays close to this thought, far leaps. You decide how surprising today should be.' : 'A serendipity slider, made small. Near keeps the stranger inside the same corner of your cosmos. Far lets it leap across. You decide how surprising today should be.' },
  { view: 'drift', sel: '.actions', t: 'Three actions, one primary', b: 'Open is the main action, because the next step after noticing is usually reading more. Keep and Add to trail are secondary. Nothing else competes on the screen.' },
  { view: 'drift', open: false, sel: '#trace', t: 'The afterimage on leaving', b: 'When you drift away, the thought you left slides off and leaves a brief burn of light where it was. It is the one decorative motion, and it still does a job: it marks where you came from. It switches off with reduced motion.' },
  { view: 'drift', open: true, sel: '#trace', t: 'Native form, full size', b: 'Opened, a thought shows everything its form carries: the words around a passage, the stills and cut of a scene, the drawing of a concept, the whole exchange of a dialogue. Nothing is truncated to fit a grid cell.' },
  { view: 'drift', open: true, sel: '#trace .source', t: 'Source with a locator', b: 'Author, work, year and page or timecode, in the interface face so it never competes with the idea.' },
  { view: 'drift', open: true, sel: '#note', t: 'Your residue, editable', b: 'The one thing here that is fully yours. Private, kept in this browser. Changing it later is normal; what an idea means to you changes too.' },
  { view: 'drift', open: true, sel: '#others', t: 'What stayed for others, not likes', b: 'On public thoughts you can read other people’s residues. A like says “I saw this”. A residue says what it did to someone. The only number shown is how many people kept it.' },
  { view: 'drift', open: true, sel: '#links', t: 'The four directions, as a list', b: 'The same connections as Drift, written out with their reasons so you can scan them. Choosing one drifts there.' },
  { view: 'keep', sel: '#thought', t: 'One box for everything', b: 'Capture has to cost almost nothing or ideas are lost before they’re kept. One field takes a passage, a timestamp, a line of dialogue or something that happened. No folder, no tag, no type picker first.' },
  { view: 'keep', sel: '.samples', t: 'Try a sample', b: 'Prototype helper. Each sample shows how a different form is read and placed.' },
  { view: 'keep', sel: '#found', t: 'Developing, not loading', b: 'Once kept, it says what it found: its form, its corner of your cosmos, and the four thoughts it now sits between, each with its reason. Every guess can be corrected.' },
  { view: 'keep', sel: '#forms', t: 'Change the form in one tap', b: 'Reading will sometimes be wrong. Fixing it is one tap here, not a settings page.' },
  live
    ? { view: 'keep', sel: '#essence', t: 'Essence extracted', b: 'What the reading found at the heart of it, in one line. It stays attached, so months later the reason you kept something is still there. It can’t be edited yet.' }
    : { view: 'keep', sel: '#essence', t: 'What stayed?', b: 'The one question the app asks. Optional, one line. It stops context decay, because months later the reason you kept something is still attached. It’s also the strongest signal for connections.' },
  { view: 'cosmos', sel: '.thought:not(.unkept)', t: 'A cosmos that behaves like memory', b: 'Size and brightness show how alive a thought is. Thoughts you return to shine; neglected ones dim. An archive keeps everything at the same volume, which is why archives go unvisited. The cosmos shows you what’s alive.' },
  { view: 'cosmos', sel: '.thought.unkept', t: 'Silver until it stays', b: 'Thoughts you haven’t kept shine silver, plain light. Keep one and it takes the colour of its corner. Colour means it stayed with you, so your own ideas stand out at a glance.' },
  { view: 'cosmos', sel: '.corner', t: 'Corners named in plain words', b: 'Thoughts are grouped by meaning, and each corner is named in ordinary language. Nobody has to maintain folders.' },
  { view: 'cosmos', root: '#cosmos-head', sel: '#cameBack', t: 'One came back today', b: 'A dimmed thought comes back when something new relates to it, the way a taste brings back a summer. We reward returning. There are no streaks.' },
  { view: 'cosmos', root: '#cosmos-head', sel: '#sig', t: 'Your afterimage', b: 'A small portrait made from the glow of everything you’ve kept. It could stand in for a profile photo and a follower count on shared pages, and it changes slowly as you do.' },
  { view: 'cosmos', root: '#cosmos-head', sel: '#whenSeg', t: 'Created when', b: 'Find a thought by when you made it: in the last week, month, six months or year. The rest dim, as Show dims the other forms, so you still see where it sits among them.' },
  { view: 'cosmos', root: '#cosmos-head', sel: '#zoomSeg', t: 'Three distances', b: 'Semantic zoom. Far shows the corners, middle shows titles, near shows the words themselves. Information condenses as you pull back instead of just getting smaller.' },
  { view: 'trails', root: '#trails', sel: '.strip', t: 'Side by side, in order', b: 'A thought takes meaning from what sits next to it. A trail is a horizontal strip like an edit timeline, because order is information.' },
  { view: 'trails', root: '#trails', sel: '.cut', t: 'The cut is where you think', b: 'The gap between two thoughts holds one sentence: what they mean together that neither means alone. This is where collecting turns into thinking, so it gets the most room on the screen.' },
  { view: 'trails', root: '#trails', sel: '#sSuggest', t: 'Suggestions look unfinished', b: 'A suggested cut is outlined and labelled until you accept it. It is always clear which words are yours.' },
  { view: 'trails', root: '#trails', sel: '.sitem .ctrl', t: 'Reorder without dragging', b: 'Every thought has move buttons. Dragging can be added, but it is never the only way.' },
  { view: 'trails', root: '#trails', sel: '#sView', t: 'A page, not a link', b: 'A shared trail becomes a composed page, so sending your thinking to a director or client feels like handing over a small publication.' },
  { view: 'arrive', sel: '#arrive .dark', t: 'Starting in the dark', b: 'First run opens on darkness and one line, like the moment before a film starts. It teaches the visual language in a second: ideas are light.' },
  { view: 'arrive', sel: '#seed', t: 'One memory instead of five topics', b: 'Picking interests from a grid tells the system nothing true. One thing you’ve never forgotten tells it a lot, and it’s the first thought in your cosmos.' },
  { view: 'arrive', sel: '#seed-trace', t: 'Developing, not loading', b: 'A new keep starts grey and blurred, then sharpens and takes its colour as each step finishes. Each step says what it found, so the wait shows real work and every guess can be corrected. Borrowed from the darkroom, where a print develops.' },
  { view: 'arrive', sel: '#seed-forms', t: 'Change the form in one tap', b: 'Reading will sometimes be wrong. Fixing it is one tap here, not a settings page.' },
  { view: 'arrive', sel: '#seed-stayed', t: 'What stayed?', b: 'The one question the app asks. Optional, one line. It stops context decay, because months later the reason you kept something is still attached. It’s also the strongest signal for connections.' },
  { view: 'arrive', sel: '#four', t: 'Four neighbours straight away', b: 'The first thing you see after your first keep is the compass. Choosing one is your first drift, so the core gesture is learned by doing it once.' },
];
const SCREENS = { drift: 'Drift', cosmos: 'Your cosmos', keep: 'Keep', trails: 'Trails', arrive: 'First run' };

const seen = (element) => {
  if (!element) return false;
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0 && getComputedStyle(element).visibility !== 'hidden';
};

export function createWhy() {
  const panel = document.createElement('aside');
  panel.id = 'why-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Why: the thinking behind this screen');
  panel.innerHTML = '<p class="label" id="why-screen"></p><ol id="why-notes"></ol>';
  document.body.append(panel);
  let on = false;
  try { on = localStorage.getItem(SAVED) === '1'; } catch { /* starts off */ }
  let marks = [];
  let shownKey = '';
  let ticking = 0;

  const find = ({ root, sel }) => (root ? document.querySelector(root)?.shadowRoot : document)?.querySelector(sel);
  const mark = (element, lit) => { element.style.outline = lit ? '1px dashed currentColor' : ''; element.style.outlineOffset = lit ? '4px' : ''; };

  /** Number what this screen has notes for, in the panel and on the screen. */
  function place() {
    for (const { button, element } of marks) { button.remove(); mark(element, false); }
    marks = [];
    if (!on) { panel.hidden = true; shownKey = ''; return; }
    const view = document.body.dataset.view;
    const opened = document.body.classList.contains('open');
    const here = NOTES.filter((note) => (note.view === '*' || note.view === view) && (note.open === undefined || note.open === opened))
      .map((note) => ({ note, element: find(note) })).filter(({ element }) => seen(element))
      .sort((a, b) => a.element.getBoundingClientRect().top - b.element.getBoundingClientRect().top); // top to bottom, as the old notes ran
    const key = view + opened + here.map(({ note }) => note.t).join('|');
    if (key !== shownKey) { // only when the notes change, so the panel keeps its place while you read
      shownKey = key;
      panel.querySelector('#why-screen').textContent = `${SCREENS[view] ?? view} · ${here.length} notes`;
      const list = panel.querySelector('#why-notes');
      list.replaceChildren(...here.map(({ note }, i) => {
        const item = document.createElement('li');
        item.id = `why-note-${i}`;
        item.innerHTML = `<h4><span>${i + 1}</span></h4><p></p>`;
        item.querySelector('h4').append(note.t);
        item.querySelector('p').textContent = note.b;
        return item;
      }));
    }
    panel.hidden = false;
    const taken = [];
    here.forEach(({ note, element }, i) => {
      const box = element.getBoundingClientRect();
      let x = Math.max(6, Math.min(innerWidth - 28, box.left - 10));
      let y = Math.max(6, Math.min(innerHeight - 28, box.top - 10));
      while (taken.some(([tx, ty]) => Math.abs(tx - x) < 24 && Math.abs(ty - y) < 24)) x += 26; // no two on top of each other
      taken.push([x, y]);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'why-mark';
      button.textContent = i + 1;
      button.ariaLabel = `Why note ${i + 1}: ${note.t}`;
      Object.assign(button.style, { left: `${x}px`, top: `${y}px` });
      button.addEventListener('pointerenter', () => mark(element, true));
      button.addEventListener('pointerleave', () => mark(element, false));
      button.addEventListener('click', () => {
        for (const item of panel.querySelectorAll('li')) item.classList.toggle('lit', item.id === `why-note-${i}`);
        panel.querySelector(`#why-note-${i}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      document.body.append(button);
      marks.push({ button, element });
    });
  }

  function toggle(force = !on) {
    on = force;
    try { localStorage.setItem(SAVED, on ? '1' : '0'); } catch { /* only for now */ }
    clearInterval(ticking);
    if (on) ticking = setInterval(place, 600); // the screen moves (drifts, flights), so the numbers follow it
    place();
    return on;
  }
  addEventListener('resize', () => requestAnimationFrame(place));

  toggle(on);
  return { toggle, place, on: () => on };
}
