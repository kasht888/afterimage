// The live app's server, for when the page comes with window.__AI written into it (after-image.onrender.com).
// Without it, nothing here runs and the new UI shows its own sample thoughts, as the shared artifact does.
// Brought over from the live site's js/traces.js; context.md, section 2, describes the server this talks to.
import { traces, corners } from './traces.js';

const state = typeof window === 'undefined' ? null : window.__AI;
export const live = Boolean(state);

export let keepIds = []; // the user's keeps, oldest first
let cameBackNow = null; // { id, text }: Cosmos's "one came back"
let sequencesNow = []; // the server's sequences, as the old build shaped them

export const latestKeepId = () => keepIds.at(-1) ?? null;
export const cameBack = () => cameBackNow;
export const serverSequences = () => sequencesNow;

const FORMS = { passage: 'Passage', scene: 'Scene', dialogue: 'Dialogue', moment: 'Moment', concept: 'Concept' };
const REGIONS = ['outside', 'slant', 'senses', 'faces']; // in the order of `corners`: top left, top right, bottom left, bottom right

function hashOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return Math.abs(h);
}

/** A node as the server sends it (the old build's shape), as a trace this UI draws. */
export function adapt(id, raw) {
  const key = FORMS[String(raw.form).toLowerCase()] ? String(raw.form).toLowerCase() : 'passage';
  const h = hashOf(id);
  const x = typeof raw.x === 'number' ? Math.round((raw.x - 50) * 1.35) : (h % 120) - 60;
  const y = typeof raw.y === 'number' ? Math.round((50 - raw.y) * 1.25) : ((h >> 7) % 110) - 55;
  let text;
  let context = '';
  let source;
  let lines = null;
  if (key === 'dialogue' && Array.isArray(raw.lines) && raw.lines.length) {
    lines = raw.lines;
    text = lines.map(([who, line]) => (who ? `${who}: ${line}` : line)).join('\n');
    source = [raw.slug, raw.tag];
    context = raw.act || '';
  } else if (key === 'scene') {
    text = raw.say || raw.lit || raw.title || '';
    source = [raw.film, raw.tc];
  } else if (key === 'moment') {
    text = raw.body || raw.lit || raw.title || '';
    source = Array.isArray(raw.stamp) ? raw.stamp : [];
  } else {
    text = raw.lit || raw.body || raw.say || raw.title || '';
    context = raw.ctxA || '';
    source = Array.isArray(raw.src) ? raw.src : [];
  }
  source = source.filter(Boolean).map(String);
  // The server's stills and rhythm are stand-ins it gives every scene, so they aren't shown (context.md, D9).
  return {
    id,
    star: [x || 12, y || 12, ((h >> 14) % 44) - 22],
    form: FORMS[key],
    formKey: key,
    title: raw.title || text.slice(0, 48),
    text,
    context,
    lines,
    source: source.length ? source : ['Afterimage'],
    residue: raw.res || '',
    presence: typeof raw.p === 'number' ? raw.p : 0.85,
    mine: Boolean(raw.mine),
    kept: Boolean(raw.mine),
    x_open: Boolean(raw.x_open),
    show_image: raw.show_image === true,
    n: { ...raw.n },
    r: { ...raw.r },
    meta: { ...raw.meta },
    created: timeOf(raw.created ?? raw.created_at ?? raw.timestamp ?? raw.meta?.created), // for Cosmos' Created when, if the server says
  };
}

/** A time as the server may send it (ms, seconds or an ISO date) in ms, or undefined. */
function timeOf(value) {
  const ms = typeof value === 'number' ? (value < 1e12 ? value * 1000 : value) : Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
}

/** Take the whole state the server gives (window.__AI, or `ui` in an answer). */
export function applyServerState(ui) {
  if (!ui?.T) return;
  for (const id of Object.keys(traces)) if (!ui.T[id]) delete traces[id];
  for (const [id, raw] of Object.entries(ui.T)) traces[id] = adapt(id, raw);
  keepIds = Array.isArray(ui.keepIds) ? [...ui.keepIds] : Object.keys(traces).filter((id) => traces[id].mine);
  REGIONS.forEach((region, i) => { if (ui.REG?.[region]?.name) corners[i].name = ui.REG[region].name; });
  if (ui.cameBack) cameBackNow = ui.cameBack;
  if (Array.isArray(ui.SEQ)) sequencesNow = ui.SEQ;
}

/* ── Asking the server ── */

async function api(method, path, body) {
  const res = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Server returned ${res.status}`);
  return json;
}

const expanding = new Map(); // node id → its four directions being made
const redoing = new Map(); // `${id} ${dir}` → one direction being made again
const failed = new Map(); // node id → { message, again }: what went wrong, and how to try it again
const pictures = new Map();
const sources = new Map();

/** Its four directions haven't been made yet, and nothing has gone wrong asking for them. */
export const canExpand = (id) => Boolean(traces[id]?.x_open && !failed.has(id));
export const isExpanding = (id) => expanding.has(id);
export const isRedoing = (id, dir) => redoing.has(`${id} ${dir}`);
export const failure = (id) => failed.get(id)?.message ?? '';
/** Leaving a thought forgets what failed there, so coming back to it tries again by itself, as in the live app. */
export const forgetFailure = (id) => failed.delete(id);
/** Try what failed on this thought again. Resolves when it is done. */
export function retry(id) {
  const { again } = failed.get(id) ?? {};
  failed.delete(id);
  return again ? again() : Promise.resolve(null);
}

function remember(id, again) {
  return (error) => {
    failed.set(id, { message: error.message || 'Synthesis paused', again });
    throw error;
  };
}

/** Make this thought's four directions, once (or again, with `force`). */
export function expand(id, trail, far, force = false) {
  if (!traces[id]) return Promise.resolve(null);
  if (!force && !traces[id].x_open) return Promise.resolve(null);
  if (expanding.has(id)) return expanding.get(id);
  failed.delete(id);
  const asked = api('POST', '/api/drift/expand', { node_id: id, trail, far, convert: true, force })
    .then((answer) => {
      for (const [nid, raw] of Object.entries(answer?.nodes ?? {})) traces[nid] = adapt(nid, raw);
      if (answer?.node && traces[id]) Object.assign(traces[id], { n: { ...answer.node.n }, r: { ...answer.node.r }, x_open: false });
      return answer;
    }, remember(id, () => expand(id, trail, far, force)))
    .finally(() => expanding.delete(id));
  expanding.set(id, asked);
  return asked;
}

/** Another thought in one direction. Stranger has its own call, which also takes How far.
    shortcut: the server can only make all four again at once, so for Deeper, Closer and Kin only that direction's answer is
    taken (the server still saves all four); give it a call for one direction when it has one. */
export function redo(id, dir, trail, far) {
  const key = `${id} ${dir}`;
  if (!traces[id]) return Promise.resolve(null);
  if (redoing.has(key)) return redoing.get(key);
  failed.delete(id);
  const asked = (dir === 'stranger'
    ? api('POST', '/api/drift/stranger', { node_id: id, trail, far, convert: true }).then((answer) => {
      if (answer?.stranger_id && answer.node) {
        traces[answer.stranger_id] = adapt(answer.stranger_id, answer.node);
        traces[id].n = { ...traces[id].n, stranger: answer.stranger_id };
        traces[id].r = { ...traces[id].r, stranger: answer.reason || '' };
      }
      return answer;
    })
    : api('POST', '/api/drift/expand', { node_id: id, trail, far, convert: true, force: true }).then((answer) => {
      const nid = answer?.node?.n?.[dir];
      if (!nid || !answer.nodes?.[nid]) throw new Error(`No new ${dir} came back`);
      traces[nid] = adapt(nid, answer.nodes[nid]);
      traces[id].n = { ...traces[id].n, [dir]: nid };
      traces[id].r = { ...traces[id].r, [dir]: answer.node.r?.[dir] || '' };
      return answer;
    }))
    .catch(remember(id, () => redo(id, dir, trail, far)))
    .finally(() => redoing.delete(key));
  redoing.set(key, asked);
  return asked;
}

/** Keep something. Resolves to the new keep's id. */
export async function keep(text) {
  const answer = await api('POST', '/api/keeps', { raw_keep: text, convert: true });
  applyServerState(answer.ui);
  return answer.keep.keep_id;
}

/** Say what form a keep is. */
export async function setForm(id, form) {
  const answer = await api('POST', '/api/keeps/form', { keep_id: id, form: String(form).toLowerCase() });
  applyServerState(answer.ui);
}

// Where a keep's words come from: only worth asking about when it names something outside the app.
const ownSource = (id, source) => !source || /^k_\d+$/i.test(source) || /Afterimage|Kept|Dialogue ·|Scene ·/i.test(source);

/** A link to read more, as { url, label }, or null. */
export async function sourceOf(id) {
  const t = traces[id];
  const source = t?.meta?.source || t?.source[0] || '';
  if (!t || ((t.mine || /^k_/.test(id)) && ownSource(id, source))) return null;
  if (!sources.has(id)) sources.set(id, api('GET', `/api/source?q=${encodeURIComponent(t.title)}&src=${encodeURIComponent(source)}&form=${encodeURIComponent(t.formKey)}`).then((r) => (r?.url ? r : null), () => null));
  return sources.get(id);
}

/** A picture for it, as { url, title, attribution }, or null. Only for thoughts that aren't yours and are marked for one. */
export async function pictureOf(id) {
  const t = traces[id];
  if (!t || t.mine || /^k_/.test(id) || !t.show_image) return null;
  if (!pictures.has(id)) pictures.set(id, api('GET', `/api/image?q=${encodeURIComponent(t.title)}&src=${encodeURIComponent(t.meta?.source || t.source[0] || '')}`).then((r) => (r?.url ? r : null), () => null));
  return pictures.get(id);
}

if (live) applyServerState(state);
