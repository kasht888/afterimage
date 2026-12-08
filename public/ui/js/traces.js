// Live data bridge between the new Afterimage UI and the server's 4-lens synthesis API.

export const FORMS = ['Passage', 'Scene', 'Dialogue', 'Moment', 'Concept'];
const FORM_CAP = { passage: 'Passage', scene: 'Scene', dialogue: 'Dialogue', moment: 'Moment', concept: 'Concept' };

export const traces = {};
export let keepIds = [];

// Converter is always ON by default
export const converterOn = () => true;
export function setConverter() { return true; }

// Model selection (persisted per browser in localStorage)
const MODEL_KEY = 'afterimage_model';
export let availableModels = [];
let currentModel = '';
try { currentModel = localStorage.getItem(MODEL_KEY) || ''; } catch {}
export const selectedModel = () => currentModel;
export function setSelectedModel(id) {
  currentModel = String(id || '').trim();
  try { localStorage.setItem(MODEL_KEY, currentModel); } catch {}
  return currentModel;
}

function hashNum(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function adaptNode(id, raw) {
  const fKey = String(raw.form || 'passage').toLowerCase();
  const form = FORM_CAP[fKey] || 'Passage';
  const h = hashNum(id);
  const sx = typeof raw.x === 'number' ? Math.round((raw.x - 50) * 1.35) : ((h % 120) - 60);
  const sy = typeof raw.y === 'number' ? Math.round((50 - raw.y) * 1.25) : (((h >> 7) % 110) - 55);
  const sz = (((h >> 14) % 44) - 22);

  let text = '';
  let context = '';
  let source = [];
  let lines = null;

  if (fKey === 'dialogue' && Array.isArray(raw.lines) && raw.lines.length) {
    lines = raw.lines;
    text = raw.lines.map((l) => (l[0] ? `${l[0]}: ${l[1]}` : l[1])).join('\n');
    source = [raw.slug, raw.tag].filter(Boolean);
    context = raw.act || '';
  } else if (fKey === 'scene') {
    text = raw.say || raw.lit || raw.title || '';
    source = [raw.film, raw.tc].filter(Boolean);
  } else if (fKey === 'moment') {
    text = raw.body || raw.lit || raw.title || '';
    source = Array.isArray(raw.stamp) ? raw.stamp.filter(Boolean) : [];
  } else {
    text = raw.lit || raw.body || raw.say || raw.title || '';
    context = raw.ctxA || '';
    source = Array.isArray(raw.src) ? raw.src.filter(Boolean) : [];
  }

  return {
    id,
    star: [sx || 12, sy || 12, sz],
    form,
    formKey: fKey,
    title: raw.title || text.slice(0, 48),
    text,
    context,
    lines,
    source: source.length ? source : ['Afterimage'],
    residue: raw.res || '',
    mine: Boolean(raw.mine),
    x_open: Boolean(raw.x_open),
    show_image: Boolean(raw.show_image),
    n: { ...(raw.n || {}) },
    r: { ...(raw.r || {}) },
    meta: raw.meta ? { ...raw.meta } : {},
  };
}

export function applyServerState(ui) {
  if (!ui || !ui.T) return;
  if (Array.isArray(ui.models) && ui.models.length) {
    availableModels = ui.models;
    const validIds = new Set(availableModels.map((m) => m.id));
    if (currentModel && !validIds.has(currentModel)) setSelectedModel('');
  }
  for (const k of Object.keys(traces)) {
    if (!ui.T[k]) delete traces[k];
  }
  for (const [id, raw] of Object.entries(ui.T)) {
    traces[id] = adaptNode(id, raw);
  }
  keepIds = Array.isArray(ui.keepIds) ? [...ui.keepIds] : Object.keys(traces).filter((k) => /^k_/.test(k));
}

export function mergeExpandedNodes(parentId, result) {
  if (result?.nodes) {
    for (const [nid, raw] of Object.entries(result.nodes)) {
      traces[nid] = adaptNode(nid, raw);
    }
  }
  if (result?.node && traces[parentId]) {
    traces[parentId].n = { ...(result.node.n || {}) };
    traces[parentId].r = { ...(result.node.r || {}) };
    traces[parentId].x_open = false;
  }
}

export function mergeStrangerNode(parentId, result) {
  if (result?.stranger_id && result?.node) {
    traces[result.stranger_id] = adaptNode(result.stranger_id, result.node);
    if (traces[parentId]) {
      traces[parentId].n = { ...traces[parentId].n, stranger: result.stranger_id };
      traces[parentId].r = { ...traces[parentId].r, stranger: result.reason || '' };
    }
  }
}

export const starColor = (t) => {
  const [x, y] = t?.star || [12, 12];
  return y > 0 ? (x < 0 ? '#ff6fb8' : '#2bd9bd') : (x < 0 ? '#cf7dff' : '#ffb454');
};

export function latestKeepId() {
  return keepIds.length ? keepIds[keepIds.length - 1] : null;
}

export function neighbour(id, dir) {
  const t = traces[id];
  if (!t || !t.n || !t.n[dir]) return { id: null, why: '' };
  return { id: t.n[dir], why: (t.r && t.r[dir]) || '' };
}

// ---------- API calls ----------

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Server returned ${res.status}`);
  return json;
}

const inflightExpand = new Map();
const inflightStranger = new Map();
const expandErrors = new Map();
const imgCache = new Map();
const srcCache = new Map();

export const canExpand = (id) => Boolean(id && traces[id] && traces[id].x_open && !expandErrors.has(id));
export const isExpanding = (id) => inflightExpand.has(id);
export const isExpandingStranger = (id) => inflightStranger.has(id);
export const expandError = (id) => expandErrors.get(id) || '';
export const clearExpandError = (id) => { if (id) expandErrors.delete(id); };

export async function apiKeep(rawKeep) {
  const out = await api('POST', '/api/keeps', { raw_keep: rawKeep, convert: converterOn(), model: selectedModel() });
  applyServerState(out.ui);
  return out;
}

export async function apiSetForm(keepId, formLabel) {
  const form = String(formLabel || 'passage').toLowerCase();
  const out = await api('POST', '/api/keeps/form', { keep_id: keepId, form });
  applyServerState(out.ui);
  return out;
}

function nodeSnapshot(id) {
  const t = traces[id];
  if (!t) return null;
  return {
    title: t.title || '',
    lit: t.text || '',
    src: Array.isArray(t.source) ? t.source : [],
    form: t.formKey || 'passage',
    meta: t.meta || {},
  };
}

export function apiExpand(nodeId, trail, far, force = false, prefetch = false) {
  if (!nodeId || !traces[nodeId]) return Promise.resolve(null);
  if (!force && !traces[nodeId].x_open) return Promise.resolve({ id: nodeId, already: true });
  if (inflightExpand.has(nodeId)) return inflightExpand.get(nodeId);
  if (!prefetch) expandErrors.delete(nodeId);
  const p = api('POST', '/api/drift/expand', {
    node_id: nodeId,
    node_snapshot: nodeSnapshot(nodeId),
    trail,
    far,
    convert: converterOn(),
    force: Boolean(force),
    model: selectedModel(),
    prefetch: Boolean(prefetch),
  }).then((r) => {
    mergeExpandedNodes(nodeId, r);
    inflightExpand.delete(nodeId);
    return r;
  }, (err) => {
    inflightExpand.delete(nodeId);
    if (!prefetch) expandErrors.set(nodeId, err.message || 'Synthesis paused');
    throw err;
  });
  inflightExpand.set(nodeId, p);
  return p;
}

export function apiResynthStranger(nodeId, trail, far) {
  if (!nodeId || !traces[nodeId]) return Promise.resolve(null);
  const p = api('POST', '/api/drift/stranger', {
    node_id: nodeId,
    node_snapshot: nodeSnapshot(nodeId),
    trail,
    far,
    convert: converterOn(),
    model: selectedModel(),
  }).then((r) => {
    mergeStrangerNode(nodeId, r);
    if (inflightStranger.get(nodeId) === p) inflightStranger.delete(nodeId);
    return r;
  }, (err) => {
    if (inflightStranger.get(nodeId) === p) inflightStranger.delete(nodeId);
    throw err;
  });
  inflightStranger.set(nodeId, p);
  return p;
}

export async function apiSource(id, t) {
  if (!id || !t) return null;
  const rawSrc = t.meta?.source || t.source?.[0] || '';
  if (t.mine || /^k_/.test(id)) {
    if (!rawSrc || /^k_\d+$/i.test(rawSrc) || /Afterimage|Kept|Dialogue ·|Scene ·/i.test(rawSrc)) return null;
  }
  if (srcCache.has(id)) return srcCache.get(id);
  try {
    const q = t.title || '';
    const r = await api('GET', `/api/source?q=${encodeURIComponent(q)}&src=${encodeURIComponent(rawSrc)}&form=${encodeURIComponent(t.formKey || '')}`);
    const val = r?.url ? r : null;
    srcCache.set(id, val);
    return val;
  } catch {
    srcCache.set(id, null);
    return null;
  }
}

export async function apiImage(id, t) {
  if (!id || !t || t.mine || /^k_/.test(id) || t.show_image !== true) return null;
  if (imgCache.has(id)) return imgCache.get(id);
  try {
    const q = t.title || '';
    const src = t.meta?.source || t.source?.[0] || '';
    const r = await api('GET', `/api/image?q=${encodeURIComponent(q)}&src=${encodeURIComponent(src)}`);
    const val = r?.url ? r : null;
    imgCache.set(id, val);
    return val;
  } catch {
    imgCache.set(id, null);
    return null;
  }
}

// Hydrate immediately from server-injected window.__AI
if (typeof window !== 'undefined' && window.__AI) {
  applyServerState(window.__AI);
}

// ---------- User-friendly Error Popup ----------

function friendlyReason(raw) {
  const msg = String(raw?.message || raw || '').trim();
  if (/Daily limit reached/i.test(msg)) return { reason: msg, showDetail: false };
  if (/503|high demand|overloaded/i.test(msg)) return { reason: 'The AI model is temporarily overloaded due to high demand. Wait a few seconds and try again.', showDetail: true };
  if (/429|rate.?limit|quota/i.test(msg)) return { reason: 'We hit a temporary API rate limit. Give it a few seconds and try again.', showDetail: true };
  if (/timeout|aborted/i.test(msg)) return { reason: 'The AI took too long to respond and timed out. Try again — it usually succeeds on the next attempt.', showDetail: true };
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return { reason: 'Could not reach the server. Check your internet connection or wait a moment if the server is waking up.', showDetail: false };
  if (/not in enum|missing|expected|JSON/i.test(msg)) return { reason: 'The AI returned an unexpected response format. Try again to generate a fresh reading.', showDetail: true };
  return { reason: msg || 'An unexpected error interrupted synthesis. Please try again.', showDetail: false };
}

let activeRetry = null;
let popupWired = false;

export function hideErrorPopup() {
  const modal = document.getElementById('err-modal');
  if (modal) modal.hidden = true;
  activeRetry = null;
}

export function showErrorPopup(title, err, onRetry = null) {
  const modal = document.getElementById('err-modal');
  if (!modal) return;
  if (!popupWired) {
    popupWired = true;
    document.getElementById('err-close')?.addEventListener('click', hideErrorPopup);
    document.getElementById('err-retry')?.addEventListener('click', () => {
      const fn = activeRetry;
      hideErrorPopup();
      if (fn) fn();
    });
    modal.addEventListener('click', (e) => { if (e.target === modal) hideErrorPopup(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) hideErrorPopup(); });
  }
  const rawMsg = String(err?.message || err || '').trim();
  const { reason, showDetail } = friendlyReason(err);
  document.getElementById('err-title').textContent = title || 'Synthesis failed';
  document.getElementById('err-reason').textContent = reason;
  const detailEl = document.getElementById('err-detail');
  if (detailEl) {
    detailEl.textContent = rawMsg;
    detailEl.hidden = !showDetail || !rawMsg || rawMsg === reason;
  }
  const retryBtn = document.getElementById('err-retry');
  activeRetry = typeof onRetry === 'function' ? onRetry : null;
  if (retryBtn) retryBtn.hidden = !activeRetry;
  modal.hidden = false;
}
