// Zero-dependency Essence-Based Affinity Mapping Engine for Cosmos & Social Trail Matching.
// Groups thoughts and trails by underlying essence (feeling tension, base proposition, residue),
// never by raw exact-word search.

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about',
  'have', 'has', 'had', 'were', 'was', 'are', 'been', 'being', 'will', 'would', 'could',
  'should', 'just', 'like', 'more', 'most', 'some', 'such', 'only', 'also', 'very', 'than',
  'then', 'when', 'where', 'what', 'which', 'while', 'who', 'how', 'why', 'not', 'but',
  'out', 'off', 'all', 'any', 'can', 'her', 'his', 'him', 'she', 'they', 'them', 'their',
  'our', 'your', 'you', 'its', 'one', 'two', 'still', 'even', 'much', 'way', 'through',
  'between', 'after', 'before', 'without', 'within', 'there', 'here', 'each', 'other',
  'same', 'own', 'thing', 'things', 'something', 'someone', 'nothing', 'everything',
  'underneath', 'instance', 'both', 'leap', 'kept', 'afterimage',
]);

function stem(word) {
  let w = String(word || '').toLowerCase();
  if (w.length > 5 && w.endsWith('ingly')) w = w.slice(0, -5);
  else if (w.length > 5 && w.endsWith('ness')) w = w.slice(0, -4);
  else if (w.length > 5 && w.endsWith('ment')) w = w.slice(0, -4);
  else if (w.length > 4 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ion')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('ly')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1);
  return w;
}

export function extractEssenceTokens(text) {
  const raw = String(text || '').toLowerCase().match(/[a-z]{3,}/g) || [];
  const out = [];
  for (const w of raw) {
    if (STOP.has(w)) continue;
    const s = stem(w);
    if (s.length >= 3 && !STOP.has(s)) out.push(s);
  }
  return out;
}

function toFreqMap(tokens) {
  const m = new Map();
  for (const t of tokens) m.set(t, (m.get(t) || 0) + 1);
  return m;
}

export function essenceSimilarity(textA, textB) {
  const a = toFreqMap(extractEssenceTokens(textA));
  const b = toFreqMap(extractEssenceTokens(textB));
  if (!a.size || !b.size) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, va] of a) {
    normA += va * va;
    const vb = b.get(k);
    if (vb) dot += va * vb;
  }
  for (const vb of b.values()) normB += vb * vb;
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Repositions Cosmos stars (`T`) so spatial proximity reflects underlying essence similarity
 * (TF-IDF cosine similarity + deterministic force-directed layout), and surfaces cross-trail
 * affinity links between traces from different keeps/dates.
 */
export function applyEssenceAffinityLayout(T) {
  const ids = Object.keys(T || {});
  if (ids.length < 3) return [];

  // Build essence text per node (prioritize essence, feeling tension, base proposition)
  const docTokens = new Map();
  const df = new Map();
  for (const id of ids) {
    const n = T[id];
    const essenceText = [
      n.res || '',
      n.res || '', // double-weight essence
      n.meta?.feeling || '',
      n.meta?.base || '',
      n.meta?.why || '',
      n.title || '',
    ].join(' ');
    const toks = extractEssenceTokens(essenceText);
    const freq = toFreqMap(toks);
    docTokens.set(id, freq);
    for (const term of freq.keys()) df.set(term, (df.get(term) || 0) + 1);
  }

  // TF-IDF normalized vectors
  const N = ids.length;
  const vecs = new Map();
  for (const id of ids) {
    const freq = docTokens.get(id);
    const v = new Map();
    let mag = 0;
    for (const [term, tf] of freq) {
      const idf = Math.log(1 + N / (1 + (df.get(term) || 1)));
      const w = tf * idf;
      v.set(term, w);
      mag += w * w;
    }
    mag = Math.sqrt(mag) || 1;
    for (const [term, w] of v) v.set(term, w / mag);
    vecs.set(id, v);
  }

  const cos = (idA, idB) => {
    const a = vecs.get(idA);
    const b = vecs.get(idB);
    if (!a?.size || !b?.size) return 0;
    let dot = 0;
    for (const [k, va] of a) {
      const vb = b.get(k);
      if (vb) dot += va * vb;
    }
    return dot;
  };

  // Compute strong essence edges (capped per node so layout stays clean and fast)
  const edges = [];
  const crossLinks = [];
  for (let i = 0; i < ids.length; i++) {
    const a = ids[i];
    const rootA = T[a].meta?.root || a;
    for (let j = i + 1; j < ids.length; j++) {
      const b = ids[j];
      const sim = cos(a, b);
      if (sim >= 0.16) {
        edges.push([i, j, sim]);
        const rootB = T[b].meta?.root || b;
        if (sim >= 0.28 && rootA !== rootB) {
          crossLinks.push({ a, b, sim: Number(sim.toFixed(3)) });
        }
      }
    }
  }

  // Deterministic initial positions on a smooth organic disc (no rigid grid/circle)
  const pos = ids.map((id) => {
    const n = T[id];
    const baseX = typeof n.x === 'number' ? n.x : (16 + hash01(`${id}:x`) * 68);
    const baseY = typeof n.y === 'number' ? n.y : (16 + hash01(`${id}:y`) * 68);
    return { x: baseX, y: baseY, vx: 0, vy: 0 };
  });

  // 22 iterations of light force-directed clustering: essence neighbors pull closer, all stars repel gently
  const ITERS = 22;
  for (let it = 0; it < ITERS; it++) {
    const cool = 1 - it / (ITERS + 4);
    for (let i = 0; i < ids.length; i++) {
      pos[i].vx *= 0.6;
      pos[i].vy *= 0.6;
    }
    // Repulsion so stars stay legible
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const dx = pos[j].x - pos[i].x;
        const dy = pos[j].y - pos[i].y;
        const d2 = dx * dx + dy * dy + 12;
        const d = Math.sqrt(d2);
        const rep = (48 / d2) * cool;
        const fx = (dx / d) * rep;
        const fy = (dy / d) * rep;
        pos[i].vx -= fx;
        pos[i].vy -= fy;
        pos[j].vx += fx;
        pos[j].vy += fy;
      }
    }
    // Essence attraction
    for (const [i, j, sim] of edges) {
      const dx = pos[j].x - pos[i].x;
      const dy = pos[j].y - pos[i].y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const ideal = Math.max(8, 28 * (1 - sim));
      const pull = ((d - ideal) * 0.08 * sim) * cool;
      const fx = (dx / d) * pull;
      const fy = (dy / d) * pull;
      pos[i].vx += fx;
      pos[i].vy += fy;
      pos[j].vx -= fx;
      pos[j].vy -= fy;
    }
    // Soft gravity toward center + clamp inside [10, 90]
    for (let i = 0; i < ids.length; i++) {
      pos[i].vx += (50 - pos[i].x) * 0.008;
      pos[i].vy += (50 - pos[i].y) * 0.008;
      pos[i].x = Math.max(10, Math.min(90, pos[i].x + Math.max(-4.5, Math.min(4.5, pos[i].vx))));
      pos[i].y = Math.max(12, Math.min(88, pos[i].y + Math.max(-4.5, Math.min(4.5, pos[i].vy))));
    }
  }

  for (let i = 0; i < ids.length; i++) {
    T[ids[i]].x = Math.round(pos[i].x * 10) / 10;
    T[ids[i]].y = Math.round(pos[i].y * 10) / 10;
  }

  crossLinks.sort((x, y) => y.sim - x.sim);
  return crossLinks.slice(0, 24);
}
