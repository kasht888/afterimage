import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const UA = 'AfterImageNeo/1.0 (Wikimedia Commons relevant photograph lookup)';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'what', 'when', 'where',
  'your', 'their', 'there', 'here', 'have', 'been', 'were', 'they', 'them', 'then', 'than', 'just', 'like', 'very',
  'some', 'more', 'most', 'only', 'also', 'even', 'much', 'such', 'same', 'other', 'each', 'make', 'made', 'said',
  'says', 'keep', 'kept', 'drift', 'passage', 'scene', 'dialogue', 'moment', 'concept', 'feeling', 'thought', 'idea',
  'underneath', 'both', 'instance', 'leap', 'always', 'never', 'still', 'being', 'between', 'through', 'against',
]);

function extractVisualKeywords(title, text, essence) {
  const raw = `${title || ''} ${essence || ''} ${text || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const unique = [...new Set(raw)];
  return unique.slice(0, 3).join(' ');
}

async function searchCommonsPhoto(query) {
  if (!query || query.length < 3) return null;
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=480&format=json`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const pages = Object.values(j?.query?.pages || {});
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      const mime = String(info?.mime || '');
      const imgUrl = info?.thumburl || info?.url || '';
      if (imgUrl && /^image\/(jpeg|png|webp)$/i.test(mime) && !/\.svg(\?|$)/i.test(imgUrl)) {
        const cleanTitle = String(p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 60);
        return {
          url: imgUrl,
          title: cleanTitle || query,
          attribution: `Wikimedia · ${cleanTitle || query}`,
        };
      }
    }
  } catch {}
  return null;
}

export function createAsciiArtEngine(_llm, dataDir, media = null) {
  const cachePath = join(dataDir, 'ascii_cache.json');
  const mem = new Map();
  const inflight = new Map();

  if (existsSync(cachePath)) {
    try {
      const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        if (v && v.mode === 'image' && v.image_url) mem.set(k, v);
      }
    } catch {}
  }

  function persist() {
    try {
      mkdirSync(dirname(cachePath), { recursive: true });
      const obj = {};
      const entries = [...mem.entries()].slice(-240);
      for (const [k, v] of entries) obj[k] = v;
      writeFileSync(cachePath, JSON.stringify(obj, null, 1), 'utf8');
    } catch (e) {
      console.error('[asciiArt] cache write warning:', e.message);
    }
  }

  function cacheKey(nodeId, title, source, text) {
    return createHash('sha1')
      .update(`imgonly|${nodeId}|${title}|${source}|${String(text || '').slice(0, 120)}`)
      .digest('hex')
      .slice(0, 16);
  }

  /**
   * Pure web-image resolver (ZERO LLM generation):
   * 1. Exact work/scene/person photograph via Wikipedia/Wikimedia (media.lookup)
   * 2. Fast concrete-keyword photograph fallback via Wikimedia Commons
   * Returns { mode: 'image', image_url, subject, attribution } or { mode: 'none' }
   */
  async function resolve({ node_id = '', title = '', text = '', essence = '', source = '', form = 'passage', force = false }) {
    const sig = cacheKey(node_id, title, source, text);
    if (!force && mem.has(sig)) {
      return { ...mem.get(sig), cached: true, ms: 0 };
    }
    if (inflight.has(sig)) return inflight.get(sig);

    const job = (async () => {
      const t0 = Date.now();
      let found = null;

      // 1. Primary: exact work / author / film / artwork photograph
      if (media?.lookup) {
        try {
          const img = await media.lookup({ title: title || text.slice(0, 70), source, form });
          if (img?.url) {
            found = {
              url: img.url,
              title: img.title || title || 'Image',
              attribution: img.attribution || '',
            };
          }
        } catch {}
      }

      // 2. Fallback: fast Wikimedia Commons photograph by concrete visual keywords
      if (!found) {
        const kw = extractVisualKeywords(title, text, essence);
        if (kw) found = await searchCommonsPhoto(kw);
      }

      if (!found?.url) {
        return { mode: 'none', image_url: null, subject: '', attribution: '', cached: false, ms: Date.now() - t0 };
      }

      const out = {
        mode: 'image',
        image_url: `/api/image-proxy?url=${encodeURIComponent(found.url)}`,
        subject: found.title,
        attribution: found.attribution,
      };
      mem.set(sig, out);
      persist();
      return { ...out, cached: false, ms: Date.now() - t0 };
    })().finally(() => inflight.delete(sig));

    inflight.set(sig, job);
    return job;
  }

  /** Background 1-step-ahead prefetch for upcoming Keep/Drift nodes. */
  function prefetchNodes(nodeMap = {}) {
    const entries = Object.entries(nodeMap || {}).slice(0, 5);
    for (const [id, raw] of entries) {
      if (!raw || typeof raw !== 'object') continue;
      const src = Array.isArray(raw.src) ? raw.src[0] : (raw.film || raw.slug || '');
      resolve({
        node_id: id,
        title: raw.title || '',
        text: raw.lit || raw.body || raw.say || '',
        essence: raw.res || raw.meta?.why || '',
        source: src || '',
        form: raw.form || 'passage',
        force: false,
      }).catch(() => {});
    }
  }

  return { generate: resolve, resolve, prefetchNodes };
}
