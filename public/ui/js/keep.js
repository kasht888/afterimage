// The Keep page: submit a prompt to the live 4-lens synthesis pipeline, inspect the AI-selected form & 4 directions, adjust form if desired.
import { traces, neighbour, starColor, FORMS, apiKeep, apiSetForm, showErrorPopup } from './traces.js';

const $ = (selector) => document.querySelector(selector);

const LABELS = {
  deeper: 'Deeper · The idea beneath it',
  closer: 'Closer · Same feeling, same technique',
  kin: 'Kin · Same feeling, different angle',
  stranger: 'Stranger · Key element missing',
};

export function createKeeper({ draw, safe, changed, done }) {
  const form = $('#keep-form');
  const thought = $('#thought');
  const keepBtn = $('#keep-button');
  let draft = null;
  let busy = false;

  const say = (text) => { $('#keep-note').textContent = text; };

  $('#forms').replaceChildren(...FORMS.map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'action';
    button.textContent = name;
    button.addEventListener('click', async () => {
      if (!draft || busy) return;
      for (const b of $('#forms').children) b.setAttribute('aria-pressed', b === button);
      $('#change').textContent = `Not a ${name.toLowerCase()}? Change it:`;
      try {
        await apiSetForm(draft, name);
        changed();
        showResult();
        say(`Changed to ${name}.`);
      } catch (err) {
        say(err.message || 'Could not update form.');
        showErrorPopup('Could not change form', err);
      }
    });
    return button;
  }));

  function showLoading(text) {
    $('#result').hidden = false;
    $('#preview').innerHTML = `<p class="form label">Reading…</p><blockquote>${safe(text)}</blockquote>`;
    $('#preview').style.setProperty('--tint', '#ffdc5e');
    $('#found').innerHTML = [
      ['Reading its form & context', 'Synthesising…', 'var(--ember)'],
      [LABELS.deeper, '…', 'var(--deeper)'],
      [LABELS.closer, '…', 'var(--closer)'],
      [LABELS.kin, '…', 'var(--kin)'],
      [LABELS.stranger, '…', 'var(--stranger)'],
    ].map(([label, value, color], i) => `<li style="--i: ${i}; --star-color: ${color}"><strong>${label}</strong><span>${value}</span></li>`).join('');
    $('#change').textContent = '';
    $('#forms').hidden = true;
    $('#essence').textContent = '';
    $('#done').disabled = true;
  }

  function showResult() {
    const it = draft ? traces[draft] : null;
    $('#result').hidden = !it;
    if (!it) return;
    $('#preview').innerHTML = draw(it, true);
    $('#preview').style.setProperty('--tint', starColor(it));
    $('#found').innerHTML = [
      ['Reading its form', `<span>${safe(it.form)}</span>`, 'var(--ember)'],
      ...['deeper', 'closer', 'kin', 'stranger'].map((dir) => {
        const { id, why } = neighbour(draft, dir);
        const nb = id ? traces[id] : null;
        return [
          LABELS[dir],
          `<span>${safe(nb?.title || nb?.text || '…')}</span>${why ? `<small>${safe(why)}</small>` : ''}`,
          `var(--${dir})`,
        ];
      }),
    ].map(([label, value, color], i) => `<li style="--i: ${i}; --star-color: ${color}"><strong>${label}</strong>${value}</li>`).join('');
    $('#change').textContent = `Not a ${it.form.toLowerCase()}? Change it:`;
    $('#forms').hidden = false;
    for (const button of $('#forms').children) button.setAttribute('aria-pressed', button.textContent === it.form);
    $('#essence').textContent = it.residue || '';
    $('#done').disabled = false;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const text = thought.value.trim();
    if (!text) { thought.value = ''; thought.focus(); return; }

    busy = true;
    keepBtn.disabled = true;
    keepBtn.textContent = 'Synthesising…';
    say('Synthesising four directions…');
    showLoading(text);
    $('#result').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

    try {
      const res = await apiKeep(text);
      draft = res.keep.keep_id;
      say(`Saved as ${draft}.`);
      changed(draft);
      showResult();
    } catch (err) {
      say(err.message || 'Could not save keep.');
      $('#result').hidden = true;
      showErrorPopup('Could not keep this thought', err, () => form.requestSubmit());
    } finally {
      busy = false;
      keepBtn.disabled = false;
      keepBtn.textContent = 'Keep';
    }
  });

  thought.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) form.requestSubmit();
  });

  $('#done').addEventListener('click', () => {
    if (draft) done(draft);
  });

  function open() {
    draft = null;
    thought.value = '';
    $('#result').hidden = true;
    say('');
    $('#keeping').scrollTop = 0;
    thought.focus({ preventScroll: true });
  }

  return { open };
}
