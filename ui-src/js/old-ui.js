// Search, Trails and Cosmos's head, brought over from the old build as they were, look and all, until they are designed for this one.
// Each sits in a shadow root with the old stylesheet, so neither build's CSS can reach the other's.
import css from '../css/old.css?raw';
import { traces, starColor, cornerOf, neighbour, FORMS } from './traces.js';
import { RAMP, REACH, edgeGlow } from './glow.js';
import { live, serverSequences } from './server.js';
import { slide } from './trail.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const words = (s) => (s || '').trim().split(/\s+/).length;
const title = ({ title: short, text }) => short ?? (text.length > 60 ? `${text.slice(0, 58).trimEnd()}…` : text); // the old short title; a new keep has only its words
const by = ({ source }) => source[0];

// The old Search's meanings, word for word.
const SYN = { faces: ['face', 'faces', 'kuleshov', 'dreyer', 'cut'], memory: ['memory', 'remember', 'madeleine', 'taste', 'past'], slant: ['slant', 'truth', 'indirect', 'answer'], trains: ['local', 'train', 'dadar', 'tram'], sea: ['sea', 'water', 'shore'], city: ['street', 'road', 'lane', 'city', 'bandra', 'delhi'] };

/** `kept` is the set of kept thought ids; `jump(id)` lands on a thought in Drift; `setDistance`, `setShow` and `setWhen` take Cosmos's head's choices;
    `began` is the trail's colour for a thought begun from; `cameBack()`, with the server, gives its { id, text } for Cosmos's head. */
export function createOldUi({ kept, jump, setDistance, setShow, setWhen, began, cameBack = null }) {
  const screenRoot = document.querySelector('#trails').attachShadow({ mode: 'open' });
  screenRoot.innerHTML = `<style>${css}</style><section class="screen" id="s-sequences" aria-label="Trails"></section>`;
  const overlayRoot = document.querySelector('#old-overlays').attachShadow({ mode: 'open' });
  overlayRoot.innerHTML = `<style>${css}</style>
<div class="overlay" id="search" hidden role="dialog" aria-modal="true" aria-label="Search your cosmos">
  <div class="sbox">
    <label class="sr" for="q">Search by words or meaning</label>
    <input id="q" type="search" placeholder="faces, the sea, a feeling…" autocomplete="off">
    <div class="shint">Searches words and meaning. Try “faces”, “memory”, “slant”, “trains”. Esc to close.</div>
    <ul class="results" id="results"></ul>
  </div>
</div>
<div class="overlay" id="pick" hidden role="dialog" aria-modal="true" aria-label="Add a trace to this trail">
  <div class="picker"><h3>Add a trace</h3><ul class="results" id="pickList"></ul><div><button class="act" type="button" id="pickClose">Done</button></div></div>
</div>
<div class="toast hide" id="toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => overlayRoot.querySelector(s);
  const $$ = (s, r) => [...r.querySelectorAll(s)];
  const el = screenRoot.querySelector('#s-sequences');
  // changed: the screen fades away at whichever edge has more beyond it, rather than cutting words off there, as asked
  // Each fade grows with what is beyond that edge, up to 140px, so it comes in as you scroll instead of all at once.
  function fadeEdges() {
    const beyond = el.scrollHeight - el.clientHeight - el.scrollTop;
    el.style.setProperty('--above', `${Math.min(140, Math.max(0, el.scrollTop))}px`);
    el.style.setProperty('--below', `${Math.min(140, Math.max(0, beyond < 2 ? 0 : beyond))}px`);
  }
  el.addEventListener('scroll', fadeEdges, { passive: true });
  new ResizeObserver(fadeEdges).observe(el);

  let toastTimer = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hide'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hide'), 2600); }

  /* ── Traces, drawn the old way ── */

  const own = (id) => starColor(traces[id]); // a thought's colour, kept or not (the old t.glow)
  const gl = (id) => (kept.has(id) ? own(id) : 'var(--silver)'); // silver until it stays with you

  function renderTrace(id, mode, g = gl(id)) {
    const t = traces[id];
    const mini = mode === 'mini';
    const form = t.form.toLowerCase();
    const mine = kept.has(id);
    const lab = `<div class="form">${t.form}${mine ? '<span class="kept">● kept</span>' : '<span class="pub">not kept yet</span>'}</div>`;
    const src = `<div class="src"><b>${esc(t.source[0])}</b>${t.source.slice(1).map((x) => `<span>${esc(x)}</span>`).join('')}</div>`;
    const res = t.residue && mine ? `<p class="res">${esc(t.residue)}</p>` : '';
    const spans = t.source.map((x) => `<span>${esc(x)}</span>`).join('');
    let h;
    // Outside a passage, context holds the old build's full words (its body, say or lit), which its cards showed.
    const full = esc(t.context || t.text);
    if (form === 'passage') h = lab + (t.context && !mini ? `<p class="ctx before">${esc(t.context)}</p>` : '') + `<p class="lit">${esc(t.text)}</p>` + (t.after && !mini ? `<p class="ctx after">${esc(t.after)}</p>` : '') + src + res;
    else if (form === 'scene') h = `${lab}<div class="tc">${spans}</div>${t.frames ? `<div class="frames" aria-hidden="true">${t.frames.map((b) => `<div class="frame" style="background:${b}"></div>`).join('')}</div>` : ''}${t.rhythm ? `<div class="rhythm" aria-hidden="true">${[...t.rhythm].map((v) => `<i${v >= 8 ? ' class="t"' : ''} style="height:${v * 10}%"></i>`).join('')}</div>` : ''}<p class="say">${full}</p>${res}`;
    else if (form === 'dialogue') h = `${lab}<p class="slug">${esc(t.source.join(' · '))}</p>${t.context && !mini ? `<p class="direction">${esc(t.context)}</p>` : ''}<p class="line turn">${esc(t.text)}</p><p class="tag">Turn</p>${res}`;
    else if (form === 'moment') h = `${lab}<div class="stamp">${spans}</div><p class="body">${full}</p>${res}`;
    else h = `${lab}${t.diagram || ''}<p class="lit">${full}</p>${src}${res}`;
    const aph = form === 'passage' && !t.context && words(t.text) <= 18;
    return `<article class="trace ${form}${mini ? ' mini' : ''}${aph ? ' aph' : ''}${t.bw ? ' bw' : ''}" style="--glow:${g};--ghost:${g};--glow2:${g};--p:.85"><span class="aglow" aria-hidden="true"></span>${h}</article>`;
  }

  // A card's glow, drawn as Drift's neighbours glow: characters densest in the middle, thinning out, over a soft haze.
  function fillGlow(box) {
    const cols = Math.round(box.offsetWidth / 4.8); // an 8px monospace character is about 4.8px wide
    const rows = Math.round(box.offsetHeight / 8);
    let text = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) / cols * 2 - 1;
        const y = (r + 0.5) / rows * 2 - 1;
        const d = Math.min(x * x + y * y, 1);
        const light = Math.exp(-2.2 * d) * (1 - d); // the same falloff as Drift's glows
        text += RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor(light * RAMP.length + Math.random() - 0.5)))];
      }
      text += '\n';
    }
    box.textContent = text;
  }
  const glowAll = () => $$('.aglow', el).forEach(fillGlow);
  addEventListener('resize', glowAll); // the cards change width with the window
  // They flicker as a neighbour's glow does, only while Trails can be seen, and not at all with motion reduced.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (document.body.dataset.view === 'trails' && !document.hidden) glowAll(); }, 140);

  /* ── Trails ── */

  // Each card glows in the colour of how it came from the one before, as Drift colours its four directions.
  const WAYS = ['deeper', 'kin', 'stranger', 'closer'];
  /** How the `i`th thought of a sequence came from the one before: the way its trail went, or else the map's link; a leap if neither. */
  function relation(q, i) {
    const [a, b] = [q.items[i - 1], q.items[i]];
    const went = q.ways?.[`${a}>${b}`];
    return WAYS.includes(went) ? went : WAYS.find((dir) => neighbour(a, dir).id === b) ?? 'stranger';
  }
  const tint = (q, i) => (i ? `var(--${relation(q, i)})` : began); // the first was begun from

  // The old build's two sequences, word for word; hauz, dual and wedding are scan, stance and pheras here.
  const SAMPLES = [
    { title: 'Faces only', meta: 'For the interrogation rewrite · 4 traces', items: ['joan', 'kuleshov', 'potemkin', 'scan'],
      cuts: [{ t: 'Both refuse the wide shot. The meaning lives in the face.' }, { t: 'Kuleshov explains why Dreyer works: the face is blank until the cut fills it.' }, { t: 'Both stretch a single moment far past real time.', ai: 1 }, { t: '' }] },
    { title: 'The narrator who watches', meta: 'Second novel, chapter one · 5 traces', items: ['woolf', 'stance', 'pheras', 'overheard', 'whitman'],
      cuts: [{ t: 'Woolf names the feeling; the concept explains it.' }, { t: 'The theory, caught in the wild at my sister’s wedding.' }, { t: '' }, { t: 'Both perform a self while living it.' }] },
  ];
  // With the server, sequences start from its own and are kept in this browser (context.md, D6); without it, the old build's two.
  const SAVED = 'afterimage.sequences';
  const saved = () => { try { const list = JSON.parse(localStorage.getItem(SAVED)); return Array.isArray(list) && list.length ? list : null; } catch { return null; } };
  const SEQ = live ? saved() ?? structuredClone(serverSequences()) : SAMPLES;
  if (!SEQ.length) SEQ.push({ title: 'Living Synthesis', meta: '0 traces', items: [], cuts: [] });
  for (const q of SEQ) for (let i = q.items.length - 1; i >= 0; i--) if (!traces[q.items[i]]) take(q, i); // gone from the server
  function saveSequences() {
    if (live) try { localStorage.setItem(SAVED, JSON.stringify(SEQ)); } catch { /* only for now */ }
  }
  const S = { seq: 0, view: 'strip' };
  const recount = (q) => { q.meta = q.meta.replace(/\d+ traces/, `${q.items.length} traces`); };

  function renderSeq() {
    saveSequences(); // it is drawn again after every change
    const q = SEQ[S.seq];
    const tabs = `<div class="stabs">${SEQ.map((s, i) => `<button class="chip" type="button" data-sq="${i}" aria-pressed="${i === S.seq}">${esc(s.title)}</button>`).join('')}</div>`;
    const head = `<div class="shead"><div>${tabs}${S.view === 'print' ? '' : `<h2 class="stitle">${esc(q.title)}</h2><div class="smeta">${esc(q.meta)}</div>`}</div>`
      + `<div class="sbtns"><button class="act" type="button" id="sAdd">Add a trace</button><button class="act" type="button" id="sSuggest">Suggest a cut</button><button class="act" type="button" id="sSearch">Search</button><button class="act primary" type="button" id="sView">${S.view === 'strip' ? 'View as a page' : 'Back to the strip'}</button></div></div>`;
    if (S.view === 'print') {
      let g = `<div class="print"><div class="ph"><h2>${esc(q.title)}</h2><div class="smeta">A trail by Ira · ${q.items.length} traces · shared ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div><div class="pgrid">`;
      q.items.forEach((id, i) => {
        const alt = i % 2 ? ' alt' : '';
        g += `<div class="pi${alt}">${renderTrace(id, 'full', tint(q, i))}</div>`;
        const c = q.cuts[i];
        // changed: a CUT label over each cut, and pressing it edits it as in the strip; an unwritten one can be written here too, and a suggested one shows with Accept and Dismiss, as asked
        if (c && c.t) g += `<div class="pc${alt}${c.ai ? ' ai' : ''}" style="--g:${own(id)}"><span class="lab">${c.ai ? 'Suggested cut' : 'Cut'}</span><button class="note" type="button" data-cut="${i}" aria-label="Edit cut: ${esc(c.t)}">${esc(c.t)}</button>${c.ai ? `<div class="aib"><button class="mini-btn" type="button" data-acc="${i}">Accept</button><button class="mini-btn" type="button" data-dis="${i}">Dismiss</button></div>` : ''}</div>`;
        else if (i < q.items.length - 1) g += `<div class="pc${alt}" style="--g:${own(id)}"><button class="mini-btn" type="button" data-cut="${i}" aria-label="Write the cut between these two traces">Write the cut</button></div>`;
      });
      g += '</div></div>';
      el.innerHTML = `<div style="display:flex;flex-direction:column;gap:6px">${head}${g}</div>`;
    } else {
      let s = '<div class="strip" id="strip">';
      q.items.forEach((id, i) => {
        s += `<div class="sitem">${renderTrace(id, 'mini', tint(q, i))}<div class="ctrl"><button class="mini-btn" type="button" data-mv="${i}" data-d="-1" aria-label="Move earlier"${i === 0 ? ' disabled' : ''}>←</button><button class="mini-btn" type="button" data-mv="${i}" data-d="1" aria-label="Move later"${i === q.items.length - 1 ? ' disabled' : ''}>→</button><button class="mini-btn" type="button" data-rm="${i}" aria-label="Remove from trail">Remove</button></div></div>`; // changed: the moves and Remove sit beneath the thought, as asked
        if (i < q.items.length - 1) {
          const c = q.cuts[i] || { t: '' };
          if (c.t) s += `<div class="cut${c.ai ? ' ai' : ''}" style="--g:${own(id)}"><span class="lab">Cut</span><button class="note" type="button" data-cut="${i}" aria-label="Edit cut: ${esc(c.t)}">${esc(c.t)}</button>${c.ai ? `<div class="aib"><button class="mini-btn" type="button" data-acc="${i}">Accept</button><button class="mini-btn" type="button" data-dis="${i}">Dismiss</button></div>` : ''}</div>`;
          else s += `<div class="cut empty"><button class="add" type="button" data-cut="${i}" aria-label="Write the cut between these two traces">+</button></div>`;
        }
      });
      s += '<div class="endcap"><button class="act" type="button" id="sAdd2">+ Add a trace</button></div></div>';
      el.innerHTML = `<div class="seqwrap">${head}<div class="stripwrap">${s}</div></div>`;
      slide(el.querySelector('.stripwrap')); // sideways by wheel, trackpad or drag; no scrollbar
    }
    glowAll();
    fadeEdges(); // the page and the strip are not the same height
    const on = (selector, handler) => $$(selector, el).forEach((b) => b.addEventListener('click', () => handler(b)));
    on('[data-sq]', (b) => { S.seq = +b.dataset.sq; renderSeq(); });
    on('#sView', () => { S.view = S.view === 'strip' ? 'print' : 'strip'; renderSeq(); });
    on('#sSearch', openSearch);
    on('#sAdd, #sAdd2', openPicker);
    on('#sSuggest', () => {
      const i = q.cuts.findIndex((c, ix) => ix < q.items.length - 1 && !c.t);
      if (i < 0) { toast('Every cut is written. Nothing to suggest.'); return; }
      const a = traces[q.items[i]];
      const b = traces[q.items[i + 1]];
      q.cuts[i] = { t: `Both ${cornerOf(a) === cornerOf(b) ? `sit in “${cornerOf(a).name.toLowerCase()}”` : 'reach for the same thing from different sides'}: ${a.residue ? a.residue.split(/[.!?]/)[0].toLowerCase() : 'one shows, one explains'}.`, ai: 1 };
      renderSeq(); // changed: the page shows suggestions now, so it stays on the page
      toast('Suggestion added. Accept or dismiss it.');
    });
    on('[data-mv]', (b) => {
      const i = +b.dataset.mv;
      const j = i + +b.dataset.d;
      if (j < 0 || j >= q.items.length) return;
      [q.items[i], q.items[j]] = [q.items[j], q.items[i]];
      renderSeq();
    });
    on('[data-rm]', (b) => { take(q, +b.dataset.rm); renderSeq(); toast('Removed from the trail.'); });
    on('[data-acc]', (b) => { q.cuts[+b.dataset.acc].ai = 0; renderSeq(); toast('Cut accepted. It’s yours now.'); });
    on('[data-dis]', (b) => { q.cuts[+b.dataset.dis] = { t: '' }; renderSeq(); });
    on('[data-cut]', (b) => {
      const i = +b.dataset.cut;
      const cut = b.closest('.cut, .pc'); // in the strip, or on the page
      cut.classList.remove('empty', 'ai');
      if (cut.matches('.cut')) cut.style.width = '220px';
      cut.innerHTML = `<span class="lab">Cut</span><label class="sr" for="cutEd">What do these two mean together?</label><textarea id="cutEd" placeholder="What do these two mean together?">${esc(q.cuts[i].t || '')}</textarea><div class="aib side"><button class="mini-btn" type="button" id="cutSave">Save</button></div>`;
      const ta = el.querySelector('#cutEd');
      glowWhileWriting(ta);
      ta.focus();
      const save = () => { q.cuts[i] = { t: ta.value.trim() }; renderSeq(); };
      el.querySelector('#cutSave').addEventListener('click', save);
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); }
        if (e.key === 'Escape') { e.stopPropagation(); renderSeq(); }
      });
    });
  }

  /** Take the item at `i` out of sequence `q`, with the cut after it. */
  function take(q, i) {
    q.items.splice(i, 1);
    q.cuts.splice(Math.min(i, q.cuts.length - 1), 1);
    recount(q);
  }

  function add(q, id) {
    q.items.push(id);
    while (q.cuts.length < q.items.length) q.cuts.push({ t: '' });
    while (q.cuts.length > q.items.length) q.cuts.pop();
    recount(q);
  }

  function openPicker() {
    const q = SEQ[S.seq];
    const list = $('#pickList');
    list.innerHTML = Object.keys(traces).filter((k) => !q.items.includes(k)).map((k) => { const t = traces[k]; return `<li><button type="button" data-id="${k}" style="--g:${gl(k)}"><i></i><span><b>${esc(title(t))}</b><small>${t.form} · ${esc(by(t))}</small></span></button></li>`; }).join('') || '<li class="sample-note">Every trace is already in this trail.</li>';
    $$('button', list).forEach((b) => b.addEventListener('click', () => { add(q, b.dataset.id); b.closest('li').remove(); renderSeq(); toast(`Added to “${q.title}”.`); }));
    $('#pick').hidden = false;
    list.querySelector('button')?.focus();
  }

  /* ── Search ── */

  function openSearch() {
    $('#search').hidden = false;
    const q = $('#q');
    q.value = '';
    renderResults('');
    setTimeout(() => q.focus(), 30);
  }

  // A field glows in soft white characters while it is written in, as Keep's fields do: the search box and a cut being written.
  function glowWhileWriting(field) {
    const glow = Object.assign(document.createElement('span'), { className: 'sglow' });
    glow.setAttribute('aria-hidden', 'true');
    field.after(glow);
    let shimmer = 0;
    const draw = () => {
      if (!field.isConnected) { clearInterval(shimmer); return; } // a cut's field goes when the sequence redraws
      const { text, width, height } = edgeGlow(field.offsetWidth, field.offsetHeight);
      Object.assign(glow.style, { left: `${field.offsetLeft - REACH}px`, top: `${field.offsetTop - REACH}px`, width: `${width}px`, height: `${height}px` });
      glow.textContent = text;
    };
    field.addEventListener('focus', () => {
      draw();
      glow.classList.add('on');
      clearInterval(shimmer);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) shimmer = setInterval(draw, 140);
    });
    field.addEventListener('blur', () => { clearInterval(shimmer); glow.classList.remove('on'); });
  }
  glowWhileWriting($('#q'));

  function closeOverlays() { $('#search').hidden = true; $('#pick').hidden = true; }

  function renderResults(query) {
    const s = query.toLowerCase().trim();
    const list = $('#results');
    const ids = Object.keys(traces).filter((k) => {
      if (!s) return true;
      const blob = JSON.stringify(traces[k]).toLowerCase();
      return blob.includes(s) || Boolean(SYN[s]?.some((w) => blob.includes(w)));
    });
    list.innerHTML = ids.length ? ids.map((k) => { const t = traces[k]; return `<li><button type="button" data-id="${k}" style="--g:${gl(k)}"><i></i><span><b>${esc(title(t))}</b><small>${t.form} · ${esc(by(t))}${t.residue ? ` · “${esc(t.residue.slice(0, 60))}${t.residue.length > 60 ? '…' : ''}”` : ''}</small></span></button></li>`; }).join('') : `<li class="sample-note" style="padding:12px 10px">Nothing matches “${esc(query)}” yet. Try a feeling or a place.</li>`;
    $$('button', list).forEach((b) => b.addEventListener('click', () => { closeOverlays(); jump(b.dataset.id); }));
  }

  $('#q').addEventListener('input', (e) => renderResults(e.target.value));
  $('#pickClose').addEventListener('click', closeOverlays);
  $$('.overlay', overlayRoot).forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) closeOverlays(); }));

  /* ── Cosmos's head: what is in it, the one that came back, and Distance and Show ── */

  const headRoot = document.querySelector('#cosmos-head').attachShadow({ mode: 'open' });
  const seg = (id, items) => `<span class="seg" id="${id}">${items.map(([value, label]) => `<button type="button" data-v="${value}">${label}</button>`).join('')}</span>`;
  headRoot.innerHTML = `<style>${css}</style><div class="fhead">
  <div><h2>Your cosmos</h2><div class="fstats"></div></div>
  <button class="returned" type="button" id="cameBack"><canvas class="sig" id="sig" width="240" height="136" aria-hidden="true"></canvas><div><b>One came back today</b><span>“And suddenly the memory revealed itself.” It relates to the moment you kept on Thursday.</span></div></button>
  <div class="fctl"><span>Distance ${seg('zoomSeg', [['regions', 'Regions'], ['titles', 'Titles'], ['words', 'Words']])}</span><span>Show <span class="segbox">${seg('formSeg', [['all', 'All'], ...FORMS.map((form) => [form, form])])}</span></span><span id="when">Created when <span class="segbox">${seg('whenSeg', [['all', 'Any time'], ['week', 'Last week'], ['month', 'Last month'], ['half', 'Last 6 months'], ['year', 'Last year']])}</span></span><button class="act" type="button" id="headSearch">Search</button></div>
</div>`;
  const inHead = (s) => [...headRoot.querySelectorAll(s)];
  // "One came back": the server says which; without it, the old build's.
  const came = () => cameBack?.() ?? { id: 'proust', text: '“And suddenly the memory revealed itself.” It relates to the moment you kept on Thursday.' };
  inHead('#cameBack')[0].addEventListener('click', () => { if (traces[came().id]) jump(came().id); });
  for (const b of inHead('#zoomSeg button')) b.addEventListener('click', () => setDistance(b.dataset.v));
  for (const b of inHead('#formSeg button')) b.addEventListener('click', () => setShow(b.dataset.v));
  for (const b of inHead('#whenSeg button')) b.addEventListener('click', () => setWhen(b.dataset.v));
  inHead('#headSearch')[0].addEventListener('click', () => openSearch());

  let day = false; // Daylight
  // The old signature: every thought's colour, blurred, where it sits.
  function drawSig(c) {
    const x = c.getContext('2d');
    const { width: w, height: h } = c;
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, w, h);
    if (day) { x.fillStyle = '#E1E0E8'; x.fillRect(0, 0, w, h); } // by night no ground of its own: only the colours, fading out (css/old.css)
    x.globalCompositeOperation = day ? 'multiply' : 'lighter';
    for (const t of Object.values(traces)) {
      const cx = (0.5 + t.star[0] / 210) * w; // its place in the old build's field, from its star
      const cy = (0.5 - t.star[1] / 200) * h;
      const r = 18 + (t.presence ?? 0.85) * 34;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `${starColor(t)}${day ? '88' : '66'}`);
      g.addColorStop(1, `${starColor(t)}00`);
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.fill();
    }
  }

  return {
    /** Daylight on or off, for the old screens too. */
    setDay(on) {
      day = on;
      for (const host of ['#trails', '#old-overlays', '#cosmos-head']) document.querySelector(host).classList.toggle('daylight', on);
      glowAll();
    },
    /** Cosmos's head, kept up to date: how many thoughts, how many fading, and which Distance and Show. */
    head({ count, fading, distance, show, when, dated }) {
      inHead('.fstats')[0].innerHTML = `<span>${count} traces</span><span>4 regions</span><span>${fading} fading</span>`;
      for (const b of inHead('#zoomSeg button')) b.ariaPressed = String(b.dataset.v === distance);
      for (const b of inHead('#formSeg button')) b.ariaPressed = String(b.dataset.v === show);
      for (const b of inHead('#whenSeg button')) b.ariaPressed = String(b.dataset.v === when);
      inHead('#when')[0].style.display = dated ? '' : 'none'; // nothing says when it was made: nothing to choose by
      const { id, text } = came();
      inHead('#cameBack span')[0].textContent = text;
      inHead('#cameBack')[0].style.display = traces[id] ? '' : 'none'; // nothing has come back yet
      drawSig(inHead('#sig')[0]);
    },
    /** Draw Trails as it is shown, scrolled to the top, with focus on its title, as the old screens did. */
    showSequences() {
      renderSeq();
      el.scrollTop = 0;
      const h = el.querySelector('h2, .trace');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    },
    search: openSearch,
    close: closeOverlays,
    busy: () => !$('#search').hidden || !$('#pick').hidden, // an overlay is open, and the keys are its own
    has: (id) => SEQ[S.seq].items.includes(id), // in the sequence being worked on
    /** Add to the sequence being worked on, or take it out again. */
    toggle(id) {
      const q = SEQ[S.seq];
      const i = q.items.indexOf(id);
      if (i < 0) add(q, id);
      else take(q, i);
      saveSequences();
    },
    /** A trail kept as a sequence of its own, as the old trail did. `ways` holds how each step went, as 'from>to': direction. */
    keepTrail(ids, ways = {}) {
      SEQ.push({ title: `Trail, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, meta: `Kept from a drift · ${ids.length} traces`, items: ids, ways, cuts: ids.slice(1).map(() => ({ t: '' })) });
      S.seq = SEQ.length - 1;
      S.view = 'strip';
      saveSequences();
      toast('Trail kept.');
    },
    /** A thought of your own was removed: take it out of every sequence. */
    forget(id) {
      for (const q of SEQ) for (let i = q.items.indexOf(id); i >= 0; i = q.items.indexOf(id)) take(q, i);
      saveSequences();
    },
  };
}
