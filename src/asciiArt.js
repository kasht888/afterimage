import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ASCII_MODELS = [
  { id: 'flash-lite', label: '3.5 Flash Lite', candidates: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'] },
  { id: 'flash-38', label: '3.8 Flash', candidates: ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'] },
  { id: 'omni-flash', label: 'Omni 1.2 Flash', candidates: ['gemini-omni-1.2-flash', 'gemini-omni-1.1-flash', 'gemini-3.5-flash-lite'] },
];

const ASCII_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    subject: { type: 'string' },
    frame: { type: 'string' },
  },
  required: ['subject', 'frame'],
};

const COLS = 58;
const ROWS = 18;

function normalizeFrame(raw) {
  const lines = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const sliced = lines.slice(0, ROWS);
  while (sliced.length < ROWS) sliced.push('');
  return sliced
    .map((l) => {
      const clean = l.slice(0, COLS);
      return clean + ' '.repeat(Math.max(0, COLS - clean.length));
    })
    .join('\n');
}

export function createAsciiArtEngine(llm, dataDir, media = null) {
  const cachePath = join(dataDir, 'ascii_cache.json');
  const mem = new Map();
  const inflight = new Map();

  if (existsSync(cachePath)) {
    try {
      const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        if (v && (v.image_url || (Array.isArray(v.frames) && v.frames.length))) mem.set(k, v);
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

  function resolveCandidates(modelKey) {
    const spec = ASCII_MODELS.find((m) => m.id === modelKey) || ASCII_MODELS[0];
    const useVertex = Boolean(llm.config?.vertex);
    return {
      spec,
      models: spec.candidates.map((m) => (useVertex ? `vertex:${m}` : m)),
    };
  }

  function cacheKey(mode, modelId, nodeId, title, text) {
    return createHash('sha1')
      .update(`v3|${mode}|${modelId}|${nodeId}|${title}|${String(text || '').slice(0, 160)}`)
      .digest('hex')
      .slice(0, 16);
  }

  async function resolve({ node_id = '', title = '', text = '', essence = '', source = '', form = 'passage', mode = 'image', model = 'flash-lite', force = false }) {
    const { spec, models } = resolveCandidates(model);
    const sig = cacheKey(mode, mode === 'image' ? 'img' : spec.id, node_id, title, text);

    if (!force && mem.has(sig)) {
      return { ...mem.get(sig), cached: true, ms: 0 };
    }
    if (inflight.has(sig)) return inflight.get(sig);

    const job = (async () => {
      const t0 = Date.now();

      // 1. In 'image' mode (default), resolve real associated photograph first for 1:1 high-detail ASCII
      if (mode === 'image' && media?.lookup) {
        try {
          const img = await media.lookup({ title: title || text.slice(0, 70), source, form });
          if (img?.url) {
            const out = {
              mode: 'image',
              image_url: `/api/image-proxy?url=${encodeURIComponent(img.url)}`,
              subject: img.title || title || 'Image',
              attribution: img.attribution || '',
              model_id: 'image',
            };
            mem.set(sig, out);
            persist();
            return { ...out, cached: false, ms: Date.now() - t0 };
          }
        } catch (err) {
          console.error('[asciiArt] image lookup warning:', err.message);
        }
      }

      // 2. Ultra-fast single-frame complex, densely shaded 58x18 LLM ASCII (animated smoothly on client -> ~3x faster!)
      const res = await llm.askJSON({
        task: 'afterimage_keep_complex_ascii_v3',
        maxTokens: 760,
        effort: 'minimal',
        temperature: 0.62,
        models,
        skipCache: Boolean(force),
        ground: false,
        system: `You are a master editorial ASCII illustrator creating COMPLEX, HIGH-DETAIL, DENSELY SHADED monochrome ASCII art for Afterimage.
NEVER draw simple, sparse, or childish stick figures or empty doodles.

STRICT CRAFT RULES:
- Return ONE single high-detail frame in "frame": 16-18 lines tall, 52-58 characters wide.
- Use rich layered tonal shading from deep shadow to bright highlight (" .\`':;,-~=+*x#%@&") plus crisp structural strokes ("/ \\ | _ ( ) [ ] < > ^").
- Render a CONCRETE, RECOGNIZABLE, CINEMATIC visual scene or object representing the Keep with foreground, midground, and atmospheric background shading (like a woodcut engraving or film still converted to ASCII).
- At least 40% of the canvas must carry intentional tonal shading, contours, and texture.
- NEVER draw a rectangular border box around the art. NEVER write words or labels inside the ASCII art.
- "subject": 3-6 words naming the concrete scene depicted.`,
        user: `KEEP TO RENDER AS COMPLEX 58x18 SHADED ASCII:
Title: ${title || '(untitled)'}
Text: ${String(text || '').slice(0, 260)}
Essence: ${String(essence || '').slice(0, 160)}
Source: ${source || ''}
Form: ${form}

Return JSON: { "subject": "...", "frame": "..." }`,
        schema: ASCII_SCHEMA,
      });

      const norm = normalizeFrame(res.data?.frame || '');
      if (!norm.trim()) throw new Error('Model returned empty ASCII frame.');

      const out = {
        mode: 'llm',
        subject: String(res.data?.subject || title || 'Visual echo').slice(0, 64),
        fps: 5,
        frames: [norm],
        model_id: spec.id,
        model_label: spec.label,
        model_used: res.model || models[0],
      };
      mem.set(sig, out);
      persist();
      return { ...out, cached: false, ms: Date.now() - t0 };
    })().finally(() => inflight.delete(sig));

    inflight.set(sig, job);
    return job;
  }

  /** Background 1-step-ahead prefetch for upcoming Keep/Drift nodes (matches 4-direction prefetching). */
  function prefetchNodes(nodeMap = {}, model = 'flash-lite') {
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
        mode: 'image',
        model,
        force: false,
      }).catch(() => {});
    }
  }

  return { models: ASCII_MODELS, generate: resolve, resolve, prefetchNodes };
}
