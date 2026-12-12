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
  return [...new Set(raw)].slice(0, 3).join(' ');
}

async function searchCommonsPhoto(query) {
  if (!query || query.length < 3) return null;
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=480&format=json`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(2800),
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

async function generateFlashLiteImage(llm, promptSubject) {
  if (!promptSubject || promptSubject.length < 3) return null;
  const cfg = llm?.config;
  if (!cfg) return null;

  const modelId = 'gemini-3.1-flash-lite-image';
  const body = {
    contents: [{
      role: 'user',
      parts: [{
        text: `High-contrast monochrome film still / woodcut-style black-and-white photograph of: ${promptSubject}. Bold clear silhouette, dramatic rim lighting on pure black background, crisp readable composition, zero text, zero watermark.`,
      }],
    }],
    generationConfig: {
      responseModalities: ['IMAGE'],
    },
  };

  try {
    let endpoint = '';
    const headers = { 'Content-Type': 'application/json' };

    if (cfg.vertex) {
      const v = cfg.vertex;
      const loc = v.location || 'global';
      const host = loc === 'global' ? 'aiplatform.googleapis.com' : `${loc}-aiplatform.googleapis.com`;
      if (v.apiKey && !v.useMetadata && !v.sa) {
        endpoint = `https://aiplatform.googleapis.com/v1/publishers/google/models/${modelId}:generateContent?key=${encodeURIComponent(v.apiKey)}`;
      } else if (v.useMetadata && v.project) {
        const tokRes = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
          headers: { 'Metadata-Flavor': 'Google' },
          signal: AbortSignal.timeout(2000),
        });
        if (!tokRes.ok) return null;
        const { access_token } = await tokRes.json();
        headers.Authorization = `Bearer ${access_token}`;
        endpoint = `https://${host}/v1/projects/${v.project}/locations/${loc}/publishers/google/models/${modelId}:generateContent`;
      } else {
        return null;
      }
    } else if (cfg.apiKey && cfg.baseUrl?.includes('googleapis.com')) {
      endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    } else {
      return null;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(7500),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const parts = j?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p) => p.inlineData?.data);
    if (!imgPart) return null;
    const mime = imgPart.inlineData.mimeType || 'image/png';
    return {
      dataUrl: `data:${mime};base64,${imgPart.inlineData.data}`,
      title: promptSubject,
      attribution: `Afterimage · ${promptSubject}`,
    };
  } catch {
    return null;
  }
}

export function createAsciiArtEngine(llm, dataDir, media = null) {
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
      // Keep disk cache compact (exclude large base64 data URIs from disk if >80 entries, keep URLs permanently)
      const entries = [...mem.entries()].slice(-200);
      for (const [k, v] of entries) {
        if (v.image_url && !v.image_url.startsWith('data:')) obj[k] = v;
      }
      writeFileSync(cachePath, JSON.stringify(obj, null, 1), 'utf8');
    } catch (e) {
      console.error('[asciiArt] cache write warning:', e.message);
    }
  }

  function cacheKey(nodeId, imageQuery, title, source) {
    return createHash('sha1')
      .update(`hyb|${nodeId}|${imageQuery}|${title}|${source}`)
      .digest('hex')
      .slice(0, 16);
  }

  /**
   * Hybrid Visual Engine (Fastest + Max Complexity):
   * 1. Exact real photograph via Wikipedia/Wikimedia using AI image_query + source + title (~250-450ms, $0)
   * 2. Wikimedia Commons concrete-keyword photograph lookup (~250ms, $0)
   * 3. Fallback for personal/abstract keeps: gemini-3.1-flash-lite-image monochrome still (~1.4s)
   * Client converts the resulting photograph/still 1:1 into complex 110x36 directional ASCII in ~5ms.
   */
  async function resolve({ node_id = '', title = '', text = '', essence = '', source = '', image_query = '', form = 'passage', force = false }) {
    const cleanQuery = String(image_query || '').trim();
    const sig = cacheKey(node_id, cleanQuery, title, source);
    if (!force && mem.has(sig)) {
      return { ...mem.get(sig), cached: true, ms: 0 };
    }
    if (inflight.has(sig)) return inflight.get(sig);

    const job = (async () => {
      const t0 = Date.now();
      let found = null;

      // Tier 1: Exact work / scene / person photograph via Wikipedia/Wikimedia
      if (media?.lookup) {
        try {
          const img = await media.lookup({
            title: cleanQuery || title || text.slice(0, 70),
            source: source || cleanQuery,
            form,
          });
          if (img?.url) {
            found = {
              url: `/api/image-proxy?url=${encodeURIComponent(img.url)}`,
              title: img.title || cleanQuery || title || 'Image',
              attribution: img.attribution || '',
            };
          }
        } catch {}
      }

      // Tier 1b: Fast Wikimedia Commons photograph using AI image_query or concrete keywords
      if (!found) {
        const kw = cleanQuery || extractVisualKeywords(title, text, essence);
        if (kw) {
          const cm = await searchCommonsPhoto(kw);
          if (cm?.url) {
            found = {
              url: `/api/image-proxy?url=${encodeURIComponent(cm.url)}`,
              title: cm.title,
              attribution: cm.attribution,
            };
          }
        }
      }

      // Tier 2: Personal / abstract keeps with no web photograph -> gemini-3.1-flash-lite-image monochrome still
      if (!found) {
        const subject = cleanQuery || essence || title || text.slice(0, 80);
        const gen = await generateFlashLiteImage(llm, subject);
        if (gen?.dataUrl) {
          found = {
            url: gen.dataUrl,
            title: gen.title,
            attribution: gen.attribution,
          };
        }
      }

      if (!found?.url) {
        return { mode: 'none', image_url: null, subject: '', attribution: '', cached: false, ms: Date.now() - t0 };
      }

      const out = {
        mode: 'image',
        image_url: found.url,
        subject: found.title,
        attribution: found.attribution,
      };
      mem.set(sig, out);
      if (mem.size > 240) mem.delete(mem.keys().next().value);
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
        image_query: raw.meta?.image_query || '',
        form: raw.form || 'passage',
        force: false,
      }).catch(() => {});
    }
  }

  return { generate: resolve, resolve, prefetchNodes };
}
