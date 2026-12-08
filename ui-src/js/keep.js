// The Keep page: write something down, see what it is and what it connects to, adjust it.
import { traces, neighbour, starColor, cornerOf, arrange, formOf, FORMS } from './traces.js';
import { live, keepIds, keep as keepOnServer, setForm } from './server.js';

const $ = (selector) => document.querySelector(selector);
const STORE = 'afterimage.thoughts';

/* ── Saving: in this browser only ── */

const usable = (thought) => thought && /^mine-\d+$/.test(thought.id) && typeof thought.text === 'string' && FORMS.includes(thought.form)
  && ['residue', 'from', 'when'].every((key) => typeof thought[key] === 'string');

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE));
    return Array.isArray(list) ? list.filter(usable) : null;
  } catch { return null; }
}

let mine = live ? [] : read() ?? []; // oldest first, each { id, text, form, residue, from, when }; with the server, they are kept there
let unsaved = false; // the browser refused, so the only full copy is here

const settle = () => arrange(mine.map(({ from, when, ...thought }) => ({ ...thought, source: from ? [from, when] : [when], created: Number(thought.id.slice(5)) }))); // its id is mine-<when it was kept>
if (!live) settle();

/** Change the list and save it. False if the browser refused. */
function store(change) {
  mine = change(unsaved ? mine : read() ?? mine); // read again first: another tab may have kept something since
  settle();
  try {
    localStorage.setItem(STORE, JSON.stringify(mine));
    unsaved = false;
  } catch { unsaved = true; }
  return !unsaved;
}

export const mineIds = () => (live ? [...keepIds] : mine.map(({ id }) => id));

/* ── What stayed for you, on thoughts that aren't your own: saved in this browser too ── */

const NOTES = 'afterimage.notes';
const notes = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTES));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch { return {}; }
})();
// Put back on their thoughts, and again whenever the server sends its thoughts afresh.
const applyNotes = () => { for (const [id, text] of Object.entries(notes)) if (traces[id] && !mine.some((each) => each.id === id) && typeof text === 'string') traces[id].residue = text; };
applyNotes();

/** What stayed for you, on any thought. False if the browser would not save it. */
export function note(id, text) {
  if (mine.some((each) => each.id === id)) return store((list) => list.map((each) => (each.id === id ? { ...each, residue: text } : each)));
  traces[id].residue = text;
  notes[id] = text;
  try {
    localStorage.setItem(NOTES, JSON.stringify(notes));
    return true;
  } catch { return false; }
}

// The old build's samples, each as the form it shows off (they don't all read as that form on their own).
const SAMPLES = {
  Passage: 'Call me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.',
  Scene: 'Sunrise (Murnau, 1927) 00:41:10 — the tram ride into the city. The couple sit in silence while the fields outside turn into streets.',
  Dialogue: 'MOTHER: Did you eat?\nSON: (beat) I’m fine.\nMOTHER: That’s not what I asked.',
  Moment: 'Power cut on results night. The whole building came out onto the stairs, every face lit by a phone, like a choir waiting to start.',
};

/** Keep `text` as a thought of your own. */
function add(text) {
  const now = new Date();
  const id = `mine-${now.getTime()}`;
  const when = now.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const form = Object.keys(SAMPLES).find((name) => SAMPLES[name] === text) ?? formOf(text);
  const saved = store((list) => [...list, { id, text, form, residue: '', from: '', when }]);
  return { id, saved };
}

/* ── The page ── */

const LABELS = live // the server's four mean a little more than likeness (context.md, D7)
  ? { deeper: 'Deeper · The idea beneath it', closer: 'Closer · Same feeling, same technique', kin: 'Kin · Same feeling, different angle', stranger: 'Stranger · Key element missing' } // the live app's words
  : { deeper: 'Deeper · The idea beneath it', closer: 'Closer · Something particular', kin: 'Kin · The most like it', stranger: 'Stranger · The least like it' };
const SAVED = live ? '' : 'Saved in this browser the moment you press Keep.'; // with the server it says where it was saved, once it is
const NOT_SAVED = 'This browser would not save it, so it will be gone when you close the page.';

/** `draw(trace)` gives a trace's HTML and `safe` escapes text; `changed(removedId)` runs after every save, `done(id)` on the way out. */
export function createKeeper({ draw, safe, changed, done }) {
  const form = $('#keep-form');
  const thought = $('#thought');
  const remove = $('#remove');
  let draft = null; // the id being worked on, once kept

  const say = (text) => { $('#keep-note').textContent = text; };
  const current = () => (live ? traces[draft] : mine.find(({ id }) => id === draft));
  let busy = false; // the server is reading it

  // The server writes the essence and can't yet take where it's from, or remove a keep (context.md, D4).
  if (live) {
    $('#essence').readOnly = true;
    $('label[for="essence"]').textContent = 'Essence extracted';
    for (const element of [$('label[for="from"]'), $('#from'), remove]) element.hidden = true;
  }

  $('#forms').append(...FORMS.map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'action';
    button.textContent = name;
    button.addEventListener('click', () => edit({ form: name }));
    return button;
  }));
  for (const button of document.querySelectorAll('[data-sample]')) {
    button.addEventListener('click', () => { thought.value = SAMPLES[button.dataset.sample]; thought.focus(); });
  }

  function show() {
    const it = current();
    $('#result').hidden = !it;
    $('#keep-button').textContent = it && !live ? 'Keep changes' : 'Keep';
    if (!it) return;
    if (live) $('#essence').value = it.residue;
    $('#preview').innerHTML = draw(traces[draft], true);
    $('#preview').style.setProperty('--tint', starColor(traces[draft]));
    $('#found').innerHTML = [['Reading its form', `<span>${it.form}</span>`, 'var(--ember)'], ['Its corner of your cosmos', `<span>${cornerOf(traces[draft]).name}</span>`, starColor(traces[draft])], ...['deeper', 'closer', 'kin', 'stranger'].map((dir) => {
      const { id, why } = neighbour(draft, dir);
      const t = traces[id];
      return [LABELS[dir], t ? `<span>${safe(live ? t.title || t.text : t.text)}</span><small>${safe(why)}</small>` : '<span>…</span>', `var(--${dir})`];
    })].map(([label, value, color], i) => `<li style="--i: ${i}; --star-color: ${color}"><strong>${label}</strong>${value}</li>`).join('');
    $('#change').textContent = `Not a ${it.form.toLowerCase()}? Change it:`;
    for (const button of $('#forms').children) button.setAttribute('aria-pressed', button.textContent === it.form);
  }

  function edit(change) {
    if (live) return reform(change.form);
    const saved = store((list) => list.map((each) => (each.id === draft ? { ...each, ...change } : each)));
    say(saved ? SAVED : NOT_SAVED);
    changed();
    show();
  }

  /** With the server: say what form it is, and show what it makes of that. */
  async function reform(name) {
    if (busy) return;
    busy = true;
    say(`Changing it to ${name.toLowerCase()}…`);
    try {
      await setForm(draft, name);
      applyNotes();
      changed();
      show();
      say(`Changed to ${name.toLowerCase()}.`);
    } catch (error) {
      say(error.message || 'The form could not be changed.');
    } finally { busy = false; }
  }

  /** With the server: keep it there. While it reads it, the card waits in grey and the four rows wait. */
  async function keepThere(text) {
    if (busy) return;
    busy = true;
    $('#keep-button').disabled = true;
    $('#keep-button').textContent = 'Synthesising…';
    say('Synthesising four directions…');
    $('#result').hidden = false;
    $('#preview').innerHTML = `<p class="form label">Reading…</p><blockquote>${safe(text)}</blockquote>`;
    $('#preview').style.setProperty('--tint', '#ffdc5e');
    $('#found').innerHTML = [['Reading its form & context', 'var(--ember)', 'Synthesising…'], ['Its corner of your cosmos', 'var(--ember)'], ...['deeper', 'closer', 'kin', 'stranger'].map((dir) => [LABELS[dir], `var(--${dir})`])]
      .map(([label, color, value = '…'], i) => `<li style="--i: ${i}; --star-color: ${color}"><strong>${label}</strong><span>${value}</span></li>`).join('');
    $('#change').textContent = '';
    $('#forms').hidden = true;
    $('#essence').value = '';
    $('#done').disabled = true;
    $('#result').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    try {
      draft = await keepOnServer(text);
      applyNotes();
      say(`Saved as ${draft}.`);
      changed();
      show();
    } catch (error) {
      say(error.message || 'It could not be kept.');
      $('#result').hidden = true;
    } finally {
      busy = false;
      $('#keep-button').disabled = false;
      $('#keep-button').textContent = 'Keep';
      $('#forms').hidden = false;
      $('#done').disabled = false;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = thought.value.trim();
    if (!text) { thought.value = ''; thought.focus(); return; }
    if (live) return keepThere(text);
    if (current()) return edit({ text });
    const { id, saved } = add(text);
    draft = id;
    say(saved ? SAVED : NOT_SAVED);
    $('#essence').value = $('#from').value = '';
    changed();
    show();
    $('#result').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  thought.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) form.requestSubmit(); });
  thought.addEventListener('input', () => {
    say(thought.value.length >= thought.maxLength ? `That is as much as one thought can hold: ${thought.maxLength} characters.` : SAVED);
  });
  $('#essence').addEventListener('change', (event) => edit({ residue: event.target.value.trim() }));
  $('#from').addEventListener('change', (event) => edit({ from: event.target.value.trim() }));
  $('#done').addEventListener('click', () => done(draft));

  // Removing can't be undone, so it takes two presses.
  const calm = () => { remove.textContent = 'Remove'; remove.classList.remove('sure'); };
  remove.addEventListener('blur', calm);
  remove.addEventListener('click', () => {
    if (!remove.classList.contains('sure')) {
      remove.classList.add('sure');
      remove.textContent = 'Remove for good?';
      return;
    }
    const gone = draft;
    store((list) => list.filter(({ id }) => id !== gone));
    open();
    say('Removed.');
    changed(gone);
  });

  /** Start afresh, or go back to a thought already kept. */
  function open(id = null) {
    draft = id;
    const it = current();
    thought.value = it?.text ?? '';
    $('#essence').value = it?.residue ?? '';
    $('#from').value = it?.from ?? '';
    say(SAVED);
    calm();
    show();
    $('#keeping').scrollTop = 0;
    thought.focus({ preventScroll: true });
  }

  /** Keep `text` from somewhere else, as First run does. Gives its id, and whether it was saved; with the server, a promise of them. */
  function keep(text) {
    if (live) return keepOnServer(text).then((id) => { applyNotes(); changed(); return { id, saved: true }; });
    const kept = add(text);
    changed();
    return kept;
  }

  /** Change a thought kept from somewhere else, as First run changes its form. False if the browser would not save it; with the
      server, a promise. */
  function change(id, it) {
    if (live) return setForm(id, it.form).then(() => { applyNotes(); changed(); return true; });
    const saved = store((list) => list.map((each) => (each.id === id ? { ...each, ...it } : each)));
    changed();
    return saved;
  }

  return { open, keep, change };
}
