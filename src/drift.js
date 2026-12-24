import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { convertLensCards } from './converter.js';
import { loadSkills } from './skillLoader.js';
import { scrubSlop, SLOP_COGNITIVE_STANCE } from './slopFilter.js';
import { applyConvertedTrace, synthesisToUiState } from './uiAdapter.js';

// ---------- Drift store: every node re-synthesised while drifting (data/drift.json) ----------

export function createDriftStore(rootDir, customFilePath = null) {
  const filePath = customFilePath || (process.env.DRIFT_FILE ? join(rootDir, process.env.DRIFT_FILE) : join(rootDir, 'data', 'drift.json'));
  const empty = () => ({ version: 1, nodes: {}, links: {}, converted: {}, stage1Images: {}, stage1Forms: {} });
  let cached = null;
  let cachedMtime = 0;

  const read = () => {
    if (!existsSync(filePath)) return empty();
    try {
      const mt = statSync(filePath).mtimeMs;
      if (cached && mt === cachedMtime) return cached;
      const d = JSON.parse(readFileSync(filePath, 'utf8'));
      cached = {
        version: 1,
        nodes: d.nodes || {},
        links: d.links || {},
        converted: d.converted || {},
        stage1Images: d.stage1Images || {},
        stage1Forms: d.stage1Forms || {},
      };
      cachedMtime = mt;
      return cached;
    } catch {
      return empty();
    }
  };

  const write = (data) => {
    const normData = {
      version: 1,
      nodes: data.nodes || {},
      links: data.links || {},
      converted: data.converted || {},
      stage1Images: data.stage1Images || {},
      stage1Forms: data.stage1Forms || {},
    };
    cached = normData;
    const payload = JSON.stringify(normData, null, 1);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, payload, 'utf8');
        try { cachedMtime = statSync(filePath).mtimeMs; } catch { cachedMtime = Date.now(); }
        return;
      } catch (e) {
        if (attempt === 1) console.error('[driftStore] write warning:', e.message);
      }
    }
  };

  const saveConverted = (keepId, cards) => {
    const d = read();
    d.converted[keepId] = cards;
    write(d);
  };

  const saveStage1Images = (keepId, map) => {
    const d = read();
    d.stage1Images[keepId] = map;
    write(d);
  };

  const saveStage1Forms = (keepId, map) => {
    const d = read();
    d.stage1Forms[keepId] = map;
    write(d);
  };

  const saveStage1Meta = (keepId, { images, forms }) => {
    const d = read();
    if (images) d.stage1Images[keepId] = images;
    if (forms) d.stage1Forms[keepId] = forms;
    write(d);
  };

  return { filePath, read, write, saveConverted, saveStage1Images, saveStage1Forms, saveStage1Meta, reset: () => write(empty()) };
}

// ---------- Schemas ----------

const obj = (properties) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });
const str = { type: 'string' };
const bool = { type: 'boolean' };
const arr = (items) => ({ type: 'array', items });
const LENSES = ['deeper', 'closer', 'kin', 'stranger'];
const FORMS = ['passage', 'scene', 'dialogue', 'moment', 'concept'];
const formEnum = { type: 'string', enum: FORMS };

const EXPAND_SCHEMA = obj({
  current_reading: obj({
    essence: str,
    base_proposition: str,
    feeling_tension: str,
  }),
  deeper: obj({ form: formEnum, title: str, text: str, source: str, why: str, base_proposition: str, image_query: str, show_image: bool }),
  closer: obj({ form: formEnum, title: str, text: str, source: str, why: str, image_query: str, show_image: bool }),
  kin: obj({ form: formEnum, title: str, text: str, source: str, why: str, feeling_tension: str, image_query: str, show_image: bool }),
  stranger: obj({ form: formEnum, title: str, text: str, source: str, why: str, divergent_axes: arr(str), image_query: str, show_image: bool }),
});

const STRANGER_ONLY_SCHEMA = obj({
  stranger: obj({
    form: formEnum,
    title: str,
    text: str,
    source: str,
    why: str,
    divergent_axes: arr(str),
    image_query: str,
    show_image: bool,
  }),
});

const LENS_UI = {
  deeper: { form: 'concept', glow: 'lilac', reg: 'outside', label: 'Deeper', arrow: '↑', spot: [22, 26] },
  closer: { form: 'passage', glow: 'moss', reg: 'faces', label: 'Closer', arrow: '↓', spot: [72, 74] },
  kin: { form: 'passage', glow: 'ember', reg: 'senses', label: 'Kin', arrow: '←', spot: [26, 72] },
  stranger: { form: 'passage', glow: 'tide', reg: 'slant', label: 'Stranger', arrow: '→', spot: [75, 24] },
};

const clip = (s, n = 48) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function strangerDialRule(far) {
  const n = Math.min(5, Math.max(1, Number(far) || 2));
  switch (n) {
    case 1:
      return 'HOW FAR = 1/5 (VERY NEAR): Stay in almost the EXACT same scene, world, and medium as CURRENT/ROOT, changing ONLY ONE thing — remove or invert its key element. Everything else should feel nearly identical.';
    case 2:
      return 'HOW FAR = 2/5 (NEAR): Stay in the same general domain or neighboring medium, keeping the familiar setup intact while the key element is missing or inverted (flip at most 1 axis).';
    case 3:
      return 'HOW FAR = 3/5 (MIDDLE): Moderate leap — shift 1–2 axes (e.g. different era, tone, or medium) while keeping the missing-element contrast sharp and immediately recognizable.';
    case 4:
      return 'HOW FAR = 4/5 (FAR): Strong leap — lock the underlying base_proposition and flip at least 2 of [domain, tone, medium, framing] into a contrasting world where the key element is missing or inverted.';
    default:
      return 'HOW FAR = 5/5 (VERY FAR): Maximum leap — jump to a radically distant domain, era, and medium (flip 3–4 of [domain, tone, medium, framing]) for a wild, unexpected structural mirror where the key element is missing or inverted.';
  }
}

function continuationRule(cameFrom, streak) {
  switch (cameFrom) {
    case 'deeper':
      return `The user is CLIMBING (moved Deeper ${streak}× in a row). The new DEEPER must go one rung above CURRENT NODE's named principle — still specific, look-up-able, and tethered to the root territory. Never collapse into vague words ("memory", "time", "the human condition").`;
    case 'closer':
      return `The user is GROUNDING (moved Closer ${streak}× in a row). The new CLOSER must be an even more specific real scene, passage, song, or documented specimen creating the same feeling with the same technique — narrower than CURRENT NODE.`;
    case 'kin':
      return `The user is FOLLOWING A FEELING (moved Kin ${streak}× in a row). The new KIN must carry CURRENT NODE's felt tension into a new domain AND consider a different form (story/passage, film scene, dialogue, moment, or concept) that has NOT appeared on the path.`;
    case 'stranger':
      return `The user is CHASING SURPRISE (moved Stranger ${streak}× in a row). The new STRANGER must obey the HOW FAR dial strictly and land in a domain that has NOT appeared on the path.`;
    default:
      return 'Synthesize fresh external directions from CURRENT NODE. Never output any of the user\'s own keeps.';
  }
}

const cleanAbstractEyes = (s) => String(s || '').replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,/g, ',').trim();

function buildTraceNode({ lens, item, convCard, id, node, base, feeling, domain, rootKeep, depth, T }) {
  const L = LENS_UI[lens];
  const cardTitle = cleanAbstractEyes(convCard?.title || item.title);
  const chosenForm = FORMS.includes(item.form) ? item.form : L.form;
  let nid = `x_${hash(`${id}|${lens}|${norm(cardTitle)}`)}`;
  if (T[nid]) nid = `x_${hash(`${id}|${lens}|${norm(cardTitle)}|${Date.now()}`)}`;
  const h = parseInt(hash(nid), 16);
  const angle = (h % 360) * Math.PI / 180;
  const x = Math.round(Math.min(92, Math.max(8, L.spot[0] + Math.cos(angle) * 10)));
  const y = Math.round(Math.min(90, Math.max(10, L.spot[1] + Math.sin(angle) * 9)));
  const srcLabel = cleanAbstractEyes(item.source || '') || cardTitle;
  const metaSub = `${L.arrow} ${L.label} of “${clip(node.title, 32)}”`;

  const traceNode = {
    form: chosenForm,
    glow: L.glow,
    glow2: 'bone',
    p: 0.72,
    mine: false,
    reg: L.reg,
    x,
    y,
    res: '',
    title: clip(cardTitle, 64),
    n: {},
    r: {},
    x_open: true,
    show_image: Boolean(item.show_image),
    meta: {
      lens,
      root: node.meta?.root || rootKeep?.keep_id || null,
      parent: id,
      depth,
      text: cleanAbstractEyes(convCard?.text || item.text),
      why: cleanAbstractEyes(item.why),
      base,
      feeling,
      domain,
      image_query: String(item.image_query || '').trim(),
      axes: lens === 'stranger' ? item.divergent_axes : undefined,
      source: srcLabel,
    },
  };

  if (chosenForm === 'dialogue') {
    const rawLines = String(item.text || '').split(/\n|\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
    const lines = rawLines.map((l) => {
      const m = l.match(/^([A-Za-z][A-Za-z .’'-]{0,22}):\s*(.*)$/);
      return m ? [m[1].trim(), m[2].trim()] : ['', l];
    });
    if (lines.length) lines[lines.length - 1].push(1);
    Object.assign(traceNode, { lines, slug: srcLabel, act: '', tag: '' });
  } else if (chosenForm === 'scene') {
    Object.assign(traceNode, {
      film: srcLabel,
      tc: '',
      frames: 'joan',
      bw: 0,
      rhythm: '1111111111111191111111111111111111111191111111111111',
      say: item.text,
    });
  } else if (chosenForm === 'moment') {
    Object.assign(traceNode, { stamp: [srcLabel], body: item.text });
  } else {
    Object.assign(traceNode, { lit: item.text, src: [srcLabel] });
  }

  if (convCard) applyConvertedTrace(traceNode, convCard, srcLabel, metaSub);
  return { nid, traceNode };
}

// ---------- Drift engine ----------

export function createDrift(rootDir, store, driftStore, llm, feedbackStore = null) {
  const inflight = new Map();
  let writeQueue = Promise.resolve();
  const QUALITY = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'].filter((m) => llm.config.models.includes(m));

  const uiState = () => synthesisToUiState(store.read(), driftStore.read());

  function arrival(T, trail, nodeId) {
    const path = (Array.isArray(trail) ? trail : []).filter((id) => T[id]);
    if (path[path.length - 1] !== nodeId) path.push(nodeId);
    const dirs = [];
    for (let i = 1; i < path.length; i++) {
      const prev = T[path[i - 1]];
      const d = LENSES.find((l) => prev?.n?.[l] === path[i]) || '';
      dirs.push(d);
    }
    const cameFrom = dirs[dirs.length - 1] || '';
    let streak = 0;
    for (let i = dirs.length - 1; i >= 0 && dirs[i] && dirs[i] === cameFrom; i--) streak++;
    const parentId = path.length > 1 ? path[path.length - 2] : null;
    return { path, dirs, cameFrom, streak, parentId };
  }

  function nodeSourceOf(n) {
    if (!n) return '';
    return String(n.meta?.source || n.src?.[0] || n.film || n.slug || n.stamp?.[0] || '').trim();
  }

  function formatAvoidEntry(n) {
    if (!n) return '';
    const title = clip(n.title || '', 52);
    const src = clip(nodeSourceOf(n), 56);
    if (title && src && norm(src) !== norm(title) && norm(src) !== 'principle') {
      return `${title} [${src}]`;
    }
    return title || src;
  }

  function buildAvoidList(doc, T, path, node, rejected = []) {
    const userKeepTitles = doc.ledger.map((k) => clip(k.raw_keep, 48));
    const rejectedEntries = (Array.isArray(rejected) ? rejected : []).map((r) => {
      const t = clip(r?.title || '', 52);
      const s = clip(r?.source || '', 56);
      return t && s && norm(s) !== norm(t) ? `${t} [${s}]` : (t || s);
    });
    return [...new Set([
      ...path.map((pid) => formatAvoidEntry(T[pid])),
      ...Object.values(node.n || {}).map((nid) => formatAvoidEntry(T[nid])),
      ...rejectedEntries,
      ...userKeepTitles,
    ].filter(Boolean))].slice(-40);
  }

  async function expand({ node_id, node_snapshot = null, trail = [], far = 2, convert = false, force = false, model = '', prefetch = false, feedback_entry = null, filter = 'open' }) {
    const cleanFilter = filter === 'academic' ? 'academic' : 'open';
    const key = `exp:${String(node_id || '')}:${convert ? 1 : 0}:${force ? 1 : 0}:${cleanFilter}:${feedback_entry ? feedback_entry.id : ''}`;
    if (inflight.has(key)) return inflight.get(key);
    const job = runExpand(String(node_id || ''), trail, far, Boolean(convert), Boolean(force), model, Boolean(prefetch), node_snapshot, feedback_entry, cleanFilter).finally(() => inflight.delete(key));
    inflight.set(key, job);
    return job;
  }

  function hydrateMissingNode(T, id, snap) {
    if (T[id]) return T[id];
    if (!snap || typeof snap !== 'object' || (!snap.title && !snap.lit)) return null;
    const hydrated = {
      id,
      form: FORMS.includes(snap.form) ? snap.form : 'passage',
      title: String(snap.title || snap.lit || 'Untitled').slice(0, 120),
      lit: String(snap.lit || snap.title || '').slice(0, 500),
      src: Array.isArray(snap.src) ? snap.src.slice(0, 4).map(String) : [],
      n: {},
      r: {},
      x_open: true,
      meta: snap.meta && typeof snap.meta === 'object' ? snap.meta : {},
    };
    T[id] = hydrated;
    return hydrated;
  }

  async function runExpand(id, trail, far, convert, force, model = '', prefetch = false, nodeSnapshot = null, feedbackEntry = null, filter = 'personal') {
    const ui = uiState();
    const T = ui.T;
    const node = hydrateMissingNode(T, id, nodeSnapshot);
    if (!node) throw Object.assign(new Error(`Unknown node "${id}".`), { status: 404 });
    if (!force && !node.x_open) {
      const existingNodes = {};
      for (const nid of Object.values(node.n || {})) {
        if (nid && T[nid]) existingNodes[nid] = T[nid];
      }
      return { id, already: true, node: { n: node.n, r: node.r, res: node.res || '' }, nodes: existingNodes };
    }

    const doc = store.read();
    const meta = node.meta || {};
    const rootKeep = doc.ledger.find((k) => k.keep_id === (meta.root || id)) || doc.ledger[doc.ledger.length - 1] || null;
    const { path, cameFrom, streak, parentId } = arrival(T, trail, id);
    const parent = parentId ? T[parentId] : null;
    const pathTitles = path.map((pid) => `${T[pid].title}${T[pid].meta?.lens ? ` (${T[pid].meta.lens})` : ''}`);
    const usedDomains = [...new Set(path.map((pid) => T[pid].meta?.domain).filter(Boolean))];
    const prevLink = driftStore.read().links?.[id] || null;
    const prevRejected = Array.isArray(prevLink?.rejected) ? prevLink.rejected : [];
    const curShownByLens = [];
    for (const l of LENSES) {
      const cnid = node.n?.[l];
      const cn = cnid ? T[cnid] : null;
      if (cn) {
        curShownByLens.push({
          lens: l,
          title: clip(cn.title || '', 60),
          source: clip(nodeSourceOf(cn), 64),
          snippet: clip(cn.meta?.text || cn.lit || cn.say || cn.body || '', 80),
        });
      }
    }
    const allRejected = force
      ? [...prevRejected, ...curShownByLens].slice(-24)
      : prevRejected;
    const avoid = buildAvoidList(doc, T, path, node, allRejected);

    const skills = loadSkills(rootDir);
    const filterRule = filter === 'academic'
      ? 'ACADEMIC FILTER (STRICT): Surface ONLY peer-reviewed research papers, scholarly monographs, book chapters, journal articles, and canonical theoretical frameworks (with exact author, title, journal/publisher, and year). No pop-culture filler.'
      : '';
    const deeperToneNote = cameFrom === 'deeper'
      ? 'VOICE REGISTER: The user just swiped DEEPER, so you can lean slightly more analytical and conceptual while still staying crisp, clear, and readable (never pretentious jargon).'
      : 'VOICE REGISTER: Default everyday voice. Be direct, blunt, grounded, and conversational, like a sharp friend talking out loud. Do NOT sound academic, poetic, or pseudo-intellectual. Only the DEEPER card itself should name a formal concept/theory, and still explain it simply.';
    const system = `You are the After Image drift synthesiser. Obey all four skills (live from skills/*/SKILL.md):
[DEEPER ↑]\n${skills.deeper.compact}
[CLOSER ↓]\n${skills.closer.compact}
[KIN ←]\n${skills.kin.compact}
[STRANGER →]\n${skills.stranger.compact}
${filterRule ? `${filterRule}\n` : ''}Order: read CURRENT NODE first -> DEEPER -> CLOSER, KIN, STRANGER from it.
CRITICAL: Suggest ONLY real external cultural works (books, essays, magazine articles, poems, songs/albums, paintings/artworks, photography, architecture, design, thinkers/concepts, real historical events, video games, and occasionally films/TV). NEVER output any of the user's own keeps.
MEDIUM DIVERSITY (STRICT): Use AT MOST ONE film or TV show across all 4 directions! The other 3 directions MUST come from varied non-film media (literature/books/essays, music/songs/albums, visual art/photography/architecture, history/science/psychology, articles, or games). Do NOT default to movies.
ANTI-CLICHÉ & CONCRETE DETAIL: Don't match on surface words alone, point to what's actually happening beneath it. HARD BAN on overused defaults: NEVER pick Blade Runner, Blade Runner 2049, The Matrix, 1984, The Great Gatsby, Fight Club, Inception, Interstellar, Her, Black Mirror, Eternal Sunshine, Sisyphus, Hamlet, Romeo & Juliet, Ratatouille, Cinema Paradiso, or Eat Drink Man Woman (unless the user explicitly brought them up). ALWAYS name the exact work title, creator, and year, and describe the specific moment, line, chapter, lyric, brushwork, or event in real concrete detail.
${deeperToneNote}
WRITING STYLE (Direct, unpretentious, human):
- Tone: Direct, plainspoken, casual. Say the thing straight without dressing it up or trying to sound profound.
- Strictly ban pseudo-intellectual AI words & phrasing: NEVER use "quietly", "liminal", "dissonance", "fracture", "performative", "existential", "architecture of", "choreography of", "curated", "ephemeral", "elevate", "unlock", "game-changing", "delve", "tapestry", "testament", "underscores", "highlights", "reveals", "evokes", "juxtaposition", "profound", "poignant", "visceral", "cognitive", "mechanism", "paradigm", "systemic", "nuanced", "in essence", "mirroring", "echoes the", "tension between", "not just X, but Y".
- Punctuation: STRICTLY NO em dashes (—) or en dashes (–). Use commas, full stops, or two shorter sentences. Use natural contractions ("don't", "can't", "it's").
- Image queries: English only, concrete visual words, never reference audio.`;

    const currentText = clip([node.lit || node.body || node.say || (node.lines || []).map((l) => l.slice(0, 2).join(': ')).join(' / '), node.ctxA || ''].filter(Boolean).join(' '), 220);
    const feedbackCtx = feedbackStore?.buildPromptContext?.(id, feedbackEntry) || '';
    const refreshBlock = force && allRejected.length
      ? `\n\nREFRESH OVERRIDE (CRITICAL): The user explicitly hit REFRESH to see COMPLETELY NEW options. Every single direction — especially CLOSER — MUST pick a TOTALLY DIFFERENT real cultural work, creator, director, author, song, book, artwork, or historical event than anything in REJECTED PREVIOUS OPTIONS below. DO NOT rephrase, rewrite, or pick another scene/line from the same work, author, film, or example! Switch to a genuinely different medium, era, and creator.\nREJECTED PREVIOUS OPTIONS (BANNED works & examples): ${JSON.stringify(allRejected.slice(-16))}`
      : '';
    const user = `ROOT KEEP: ${JSON.stringify(rootKeep ? { keep: clip(rootKeep.raw_keep, 120), base: rootKeep.base_proposition, feeling: rootKeep.feeling_tension } : null)}
CURRENT: ${JSON.stringify({ title: node.title, text: currentText, src: node.src?.[0] || node.film || node.slug || '', via: meta.lens || 'keep', base: meta.base || rootKeep?.base_proposition || '', feeling: meta.feeling || rootKeep?.feeling_tension || '' })}
ARRIVAL: ${cameFrom ? `${cameFrom.toUpperCase()} from "${clip(parent?.title || '', 40)}"` : 'direct'}.
RULE: ${continuationRule(cameFrom, streak)}
${strangerDialRule(far)}
PATH: ${JSON.stringify(pathTitles.slice(-6))} | USED DOMAINS: ${JSON.stringify(usedDomains.slice(-6))}
AVOID WORKS & TITLES (never repeat or rephrase any of these works/sources/titles or any user keep): ${JSON.stringify(avoid)}${refreshBlock}${feedbackCtx ? `\n\n${feedbackCtx}` : ''}

Rules:
- current_reading.essence: 8-18 words, open-ended thread, hunch, or lingering question — NEVER a closed verdict or neat summary; leave room for the thought to keep wandering.
- title: 3-8 words ALWAYS naming the real work/piece/concept title itself (e.g. "Invisible Cities, Marco Polo's Bridge" or "Nighthawks, the Diner Without a Door" — NEVER a vague title that omits the work's name, and must NOT be identical to text).
- text: 2-3 concrete, detailed sentences (35-65 words) giving the actual quote, lyric, specific chapter/moment, visual detail, or real event so the reader immediately gets the substance and context (never a vague 1-line stub).
- source: MANDATORY full attribution with title, creator, and year ("Author, Book/Essay Title (Year)" / "Artist, Artwork Title (Year)" / "Musician, Song Title (Year)" / "Director, Film Title (Year)" / "Thinker, Concept Name (Year)") — NEVER leave blank, NEVER write generic words like "Scene" or "Book", NEVER invent a fake work.
- why: <=22 words explaining the exact link cleanly; image_query: 3-5 concrete visual words naming the exact work/scene/object to photograph.
- form (for ALL 4 directions — deeper, closer, kin, stranger): pick the best native form ("passage" | "scene" | "dialogue" | "moment" | "concept") and actively vary forms across the 4 directions (use "scene" at most ONCE; mix passage, moment, concept, and dialogue naturally — if "dialogue", format text as 2-3 real lines separated by " | " like "SPEAKER: line | SPEAKER2: line").
- DEEPER: real named concept/principle/thinker you could look up (never vague words like "memory" or "time") + own noun-scrubbed base_proposition; why MUST start with "Underneath:".
- CLOSER: specific real passage, song, artwork, essay, historical moment, or scene creating the SAME feeling with the SAME technique/device, ZERO hypotheticals; why MUST start with "An instance:".
- KIN: nearest neighbour reaching the SAME feeling/topic through a DIFFERENT device/angle (distinct from Closer), topic-scrubbed "[State A] against/under [Force B]", NO lazy adjectives; why MUST start with "Both:".
- STRANGER: obey the HOW FAR dial strictly — everything matches EXCEPT the key element (name what is missing or flipped); list flipped axes in divergent_axes; why MUST start with "A leap:".
- show_image: DO NOT add images constantly. Set show_image=true ONLY for visually iconic paintings/artworks, photography, architecture, films/scenes, or documented visual artifacts (at most 1-2 of the 4 cards; almost always false for Deeper principles/concepts).`;

    const res = await llm.askJSON({
      task: 'afterimage_drift_expand_deep_v9',
      maxTokens: 920,
      effort: prefetch ? 'minimal' : 'low',
      temperature: force ? 0.88 : 0.58,
      models: (prefetch ? llm.resolvePrefetchModels?.(model) : llm.resolveFastDriftModels?.(model)) || (QUALITY.length ? QUALITY : undefined),
      skipCache: force,
      ground: false,
      lowPriority: prefetch,
      system,
      user,
      schema: EXPAND_SCHEMA,
    });
    const out = res.data;
    const convResult = null;

    const depth = (meta.depth || 0) + 1;
    const newNodes = {};
    const n = {};
    const r = {};
    const reading = {
      ...out.current_reading,
      essence: scrubSlop(out.current_reading?.essence || ''),
      base_proposition: scrubSlop(out.current_reading?.base_proposition || '', { preserveAcademic: true }),
      feeling_tension: scrubSlop(out.current_reading?.feeling_tension || ''),
    };

    LENSES.forEach((lens) => {
      const rawItem = out[lens];
      const keepAcad = lens === 'deeper' || filter === 'academic';
      const item = {
        ...rawItem,
        title: scrubSlop(rawItem.title, { isTitle: true }),
        text: scrubSlop(rawItem.text, { preserveAcademic: keepAcad }),
        why: scrubSlop(rawItem.why, { preserveAcademic: keepAcad }),
        source: scrubSlop(rawItem.source, { isTitle: true }),
      };
      const base = lens === 'deeper' ? scrubSlop(item.base_proposition, { preserveAcademic: true }) : reading.base_proposition;
      const feeling = lens === 'kin' ? scrubSlop(item.feeling_tension) : reading.feeling_tension;
      const domain = lens === 'stranger' ? item.domain : (reading.execution_signature?.domain || '');
      const { nid, traceNode } = buildTraceNode({
        lens,
        item,
        convCard: convResult?.cards?.[lens],
        id,
        node,
        base,
        feeling,
        domain,
        rootKeep,
        depth,
        T,
      });
      newNodes[nid] = traceNode;
      n[lens] = nid;
      r[lens] = `${item.why}${lens === 'stranger' && item.divergent_axes?.length ? ` (flips ${item.divergent_axes.join(' + ')})` : ''}`;
    });

    const p = writeQueue.then(() => {
      const data = driftStore.read();
      Object.assign(data.nodes, newNodes);
      data.links[id] = {
        n,
        r,
        at: new Date().toISOString(),
        came_from: cameFrom,
        reading,
        rejected: allRejected.slice(-24),
      };
      driftStore.write(data);
    });
    writeQueue = p.catch((e) => console.error(e));
    await p;

    return { id, came_from: cameFrom, streak, model: res.model, cached: res.cached, reading, node: { n, r, res: reading?.essence || '' }, nodes: newNodes };
  }

  /** Re-synthesise ONLY the Stranger direction when the user adjusts the "How far" (1–5) dial. */
  async function resynthStranger({ node_id, node_snapshot = null, trail = [], far = 2, convert = false, model = '' }) {
    const id = String(node_id || '');
    const key = `stranger:${id}:${far}:${convert ? 1 : 0}:${model}`;
    if (inflight.has(key)) return inflight.get(key);
    const job = runResynthStranger(id, trail, far, Boolean(convert), model, node_snapshot).finally(() => inflight.delete(key));
    inflight.set(key, job);
    return job;
  }

  async function runResynthStranger(id, trail, far, convert, model = '', nodeSnapshot = null) {
    const ui = uiState();
    const T = ui.T;
    const node = hydrateMissingNode(T, id, nodeSnapshot);
    if (!node) throw Object.assign(new Error(`Unknown node "${id}".`), { status: 404 });

    const doc = store.read();
    const meta = node.meta || {};
    const rootKeep = doc.ledger.find((k) => k.keep_id === (meta.root || id)) || doc.ledger[doc.ledger.length - 1] || null;
    const { path } = arrival(T, trail, id);
    const prevLink = driftStore.read().links?.[id] || null;
    const prevRejected = Array.isArray(prevLink?.rejected) ? prevLink.rejected : [];
    const curStranger = node.n?.stranger ? T[node.n.stranger] : null;
    const allRejected = curStranger
      ? [...prevRejected, { lens: 'stranger', title: clip(curStranger.title || '', 60), source: clip(nodeSourceOf(curStranger), 64) }].slice(-24)
      : prevRejected;
    const avoid = buildAvoidList(doc, T, path, node, allRejected);
    const skills = loadSkills(rootDir);

    const currentText = clip([node.lit || node.body || node.say || (node.lines || []).map((l) => l.slice(0, 2).join(': ')).join(' / '), node.ctxA || ''].filter(Boolean).join(' '), 220);
    const system = `You are the After Image Stranger synthesiser. Obey the Stranger skill (live from skills/stranger/SKILL.md):
[STRANGER →]\n${skills.stranger.compact}
CRITICAL: Output ONLY a real external cultural work (essay, magazine piece, film, TV episode, video game, book, poem, song, art, scene, dialogue, real event). NEVER output any of the user's own keeps.
ANTI-CLICHÉ: NEVER default to Blade Runner, Blade Runner 2049, The Matrix, 1984, Gatsby, Fight Club, Inception, Interstellar, Her, Black Mirror, Eternal Sunshine, Sisyphus, Hamlet, Ratatouille, Cinema Paradiso, or Eat Drink Man Woman.
${SLOP_COGNITIVE_STANCE}`;

    const feedbackCtx = feedbackStore?.buildPromptContext?.(id) || '';
    const user = `ORIGINAL ROOT KEEP: ${JSON.stringify(rootKeep ? { keep: clip(rootKeep.raw_keep, 120), base: rootKeep.base_proposition, feeling: rootKeep.feeling_tension } : null)}
CURRENT NODE: ${JSON.stringify({ title: node.title, text: currentText, base: meta.base || rootKeep?.base_proposition || '', feeling: meta.feeling || rootKeep?.feeling_tension || '' })}
${strangerDialRule(far)}
AVOID TITLES (never repeat previous Stranger or any user keep): ${JSON.stringify(avoid)}${feedbackCtx ? `\n\n${feedbackCtx}` : ''}

Rules:
- form: best native form ("passage" | "scene" | "dialogue" | "moment" | "concept").
- title: 3-7 words naming the real work/idea; text: 1-2 crisp sentences (<=30 words, if dialogue use "SPEAKER: line | SPEAKER2: line"); source: real attribution ("Author, Work (year)" / "Film (dir, year)" / "Event, year") — NEVER fabricate; why: <=18 words starting with "A leap:" naming what is missing or flipped; image_query: 3-5 concrete visual words naming the exact work/scene/object.
- show_image: true ONLY for a visually iconic film/scene, painting/artwork, photograph, or architecture; otherwise false.`;

    const res = await llm.askJSON({
      task: 'afterimage_stranger_dial_v5',
      maxTokens: 260,
      effort: llm.config.reasoning || 'minimal',
      temperature: 0.78,
      models: llm.resolveFastDriftModels?.(model) || (QUALITY.length ? QUALITY : undefined),
      skipCache: true,
      ground: false,
      system,
      user,
      schema: STRANGER_ONLY_SCHEMA,
    });
    const rawItem = res.data.stranger;
    const item = {
      ...rawItem,
      title: scrubSlop(rawItem.title, { isTitle: true }),
      text: scrubSlop(rawItem.text),
      why: scrubSlop(rawItem.why),
      source: scrubSlop(rawItem.source, { isTitle: true }),
    };
    const convCard = null;

    const depth = (meta.depth || 0) + 1;
    const { nid, traceNode } = buildTraceNode({
      lens: 'stranger',
      item,
      convCard,
      id,
      node,
      base: meta.base || rootKeep?.base_proposition || '',
      feeling: meta.feeling || rootKeep?.feeling_tension || '',
      domain: item.domain,
      rootKeep,
      depth,
      T,
    });
    const reasonText = `${item.why}${item.divergent_axes?.length ? ` (flips ${item.divergent_axes.join(' + ')})` : ''}`;

    const p = writeQueue.then(() => {
      const data = driftStore.read();
      data.nodes[nid] = traceNode;
      const existing = data.links[id] || { n: {}, r: {} };
      data.links[id] = {
        ...existing,
        n: { ...(existing.n || {}), stranger: nid },
        r: { ...(existing.r || {}), stranger: reasonText },
        rejected: allRejected.slice(-24),
        far,
        at: new Date().toISOString(),
      };
      driftStore.write(data);
    });
    writeQueue = p.catch((e) => console.error(e));
    await p;

    return {
      id,
      far,
      model: res.model,
      stranger_id: nid,
      reason: reasonText,
      node: traceNode,
    };
  }

  return { expand, resynthStranger };
}
