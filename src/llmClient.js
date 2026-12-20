import { createHash, createSign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function parseVertexServiceAccount(rootDir) {
  const rawEnv = (process.env.VERTEX_SERVICE_ACCOUNT_JSON || '').trim();
  const pathEnv = (process.env.VERTEX_SERVICE_ACCOUNT_PATH || '').trim();
  let raw = '';
  if (rawEnv) {
    raw = rawEnv.startsWith('{') ? rawEnv : Buffer.from(rawEnv, 'base64').toString('utf8');
  } else if (pathEnv) {
    const full = existsSync(pathEnv) ? pathEnv : join(rootDir, pathEnv);
    if (existsSync(full)) raw = readFileSync(full, 'utf8');
  }
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw);
    if (!sa.client_email || !sa.private_key) return null;
    sa.private_key = String(sa.private_key).replace(/\\n/g, '\n');
    return sa;
  } catch {
    return null;
  }
}

export function loadEnv(rootDir) {
  const envFile = join(rootDir, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const vertexUseMetadata = process.env.VERTEX_USE_METADATA === '1' || (Boolean(process.env.K_SERVICE) && process.env.VERTEX_USE_METADATA !== '0');
  const vertexApiKey = (process.env.VERTEX_API_KEY || '').trim();
  const vertexSA = parseVertexServiceAccount(rootDir);
  const vertexProject = (process.env.VERTEX_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || vertexSA?.project_id || '').trim();
  const vertexLocation = (process.env.VERTEX_LOCATION || 'global').trim();
  const vertexModels = (process.env.VERTEX_MODELS || 'gemini-3.5-flash-lite')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const useVertex = Boolean(vertexUseMetadata || vertexApiKey || (vertexSA && vertexProject));

  const model = useVertex
    ? vertexModels[0]
    : (process.env.LLM_MODEL || 'gemini-flash-lite-latest').trim();
  const baseUrl = (process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1').trim().replace(/\/+$/, '');
  const defaultFallbacks = baseUrl.includes('groq.com')
    ? 'openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b'
    : baseUrl.includes('googleapis.com')
      ? 'gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-3.1-flash-lite'
      : '';
  const fallbacks = (process.env.LLM_FALLBACK_MODELS ?? defaultFallbacks)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const models = useVertex
    ? vertexModels.map((m) => `vertex:${m}`)
    : [...new Set([model, ...fallbacks])];
  const groqBackupKey = (process.env.GROQ_BACKUP_API_KEY || (useVertex || baseUrl.includes('googleapis.com') ? (process.env.GROQ_API_KEY || '') : '')).trim();
  const cerebrasApiKey = (process.env.CEREBRAS_API_KEY || '').trim();
  const cerebrasModels = (process.env.CEREBRAS_MODELS || 'gpt-oss-120b,llama-3.3-70b')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    apiKey: (process.env.LLM_API_KEY || process.env.GROQ_API_KEY || '').trim(),
    groqBackupKey,
    cerebrasApiKey,
    cerebrasModels,
    vertex: useVertex ? { useMetadata: vertexUseMetadata, apiKey: vertexApiKey || null, sa: vertexSA, project: vertexProject, location: vertexLocation, models: vertexModels } : null,
    provider: useVertex ? 'vertex' : cerebrasApiKey ? 'cerebras' : (baseUrl.includes('groq.com') ? 'groq' : 'openai-compat'),
    model,
    models,
    baseUrl,
    reasoning: (process.env.LLM_REASONING || 'minimal').trim(),
    rpm: Number(process.env.LLM_RPM || (useVertex ? 120 : 15)),
    tpm: Number(process.env.LLM_TPM || (useVertex ? 1000000 : 250000)),
    otpm: Number(process.env.LLM_OTPM || 0),
    cache: process.env.LLM_CACHE !== '0',
  };
}

function schemaToCompactHint(schema) {
  if (!schema || typeof schema !== 'object') return 'any';
  if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join('|');
  if (schema.type === 'array') return `[${schemaToCompactHint(schema.items)}]`;
  if (schema.type === 'object' && schema.properties) {
    const entries = Object.entries(schema.properties).map(([k, v]) => `${k}:${schemaToCompactHint(v)}`);
    return `{${entries.join(',')}}`;
  }
  return Array.isArray(schema.type) ? schema.type.join('|') : (schema.type || 'string');
}

function coerceEnum(val, allowed) {
  const s = String(val || '').toLowerCase().trim();
  const exact = allowed.find((a) => a.toLowerCase() === s);
  if (exact) return exact;
  if (allowed.includes('passage') && allowed.includes('scene') && allowed.includes('dialogue')) {
    if (/film|movie|cinema|shot|clip|video|visual|art|painting|photo/.test(s)) return 'scene';
    if (/dialog|speech|script|conversation|line|quote|play|exchange/.test(s)) return 'dialogue';
    if (/moment|memory|story|event|anecdote|vignette|life|experience/.test(s)) return 'moment';
    if (/concept|idea|theory|principle|rule|law|philosophy|aphorism/.test(s)) return 'concept';
    return 'passage';
  }
  return allowed[0];
}

const CRITICAL_KEYS = new Set(['deeper', 'closer', 'kin', 'stranger', 'title', 'text', 'essence']);

export function validateSchema(schema, value, path = '$') {
  const types = [].concat(schema.type || []);
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (types.length && !types.includes(actual)) {
    throw new Error(`${path}: expected ${types.join(' or ')}, got ${actual}`);
  }
  if (actual === 'object') {
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) {
        if (!schema.properties?.[k]) delete value[k];
      }
    }
    for (const req of schema.required || []) {
      if (req in value && value[req] !== undefined) continue;
      const sub = schema.properties?.[req];
      if (!sub || CRITICAL_KEYS.has(req)) {
        throw new Error(`${path}.${req} missing`);
      }
      const subTypes = [].concat(sub.type || []);
      if (sub.enum) value[req] = sub.enum[0];
      else if (subTypes.includes('string')) value[req] = '';
      else if (subTypes.includes('boolean')) value[req] = false;
      else if (subTypes.includes('array')) value[req] = [];
      else if (subTypes.includes('object')) {
        value[req] = {};
      } else {
        throw new Error(`${path}.${req} missing`);
      }
    }
    for (const [k, sub] of Object.entries(schema.properties || {})) {
      if (!(k in value)) continue;
      if (value[k] === null && [].concat(sub.type || []).includes('string')) value[k] = '';
      if (value[k] === null && [].concat(sub.type || []).includes('array')) value[k] = [];
      if (value[k] === null && [].concat(sub.type || []).includes('boolean')) value[k] = false;
      if (sub.enum && !sub.enum.includes(value[k])) value[k] = coerceEnum(value[k], sub.enum);
      validateSchema(sub, value[k], `${path}.${k}`);
    }
  }
  if (actual === 'array' && schema.items) {
    value.forEach((item, i) => {
      if (schema.items.enum && !schema.items.enum.includes(item)) value[i] = coerceEnum(item, schema.items.enum);
      validateSchema(schema.items, value[i], `${path}[${i}]`);
    });
  }
  return value;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Multi-model, multi-provider OpenAI-compatible JSON client.
 * Spreads concurrent users across ALL healthy models (Gemini + Groq backup pool)
 * using least-loaded selection with non-blocking waits so multiple visitors never queue behind 1 model.
 */
export function createLLMClient(rootDir) {
  const cfg = loadEnv(rootDir);
  const cacheDir = join(rootDir, '.cache', 'llm');
  const windows = new Map(); // poolId -> slots[]
  const waiters = new Set();
  const cooldownUntil = new Map();
  let liveInFlight = 0;
  const memCache = new Map(); // fast RAM LRU cache (zero disk I/O)
  const MEM_CACHE_MAX = 400;
  const putMem = (k, v) => {
    if (memCache.size >= MEM_CACHE_MAX) {
      const first = memCache.keys().next().value;
      if (first !== undefined) memCache.delete(first);
    }
    memCache.set(k, v);
  };

  const isVertexEntry = (m) => m.startsWith('vertex:');
  const isCerebrasEntry = (m) => m.startsWith('cerebras:') || (!isVertexEntry(m) && !m.startsWith('groq:') && cfg.baseUrl.includes('cerebras.ai'));
  const isGroqEntry = (m) => m.startsWith('groq:') || (!isVertexEntry(m) && !isCerebrasEntry(m) && cfg.baseUrl.includes('groq.com'));
  const isGeminiEntry = (m) => !isGroqEntry(m) && !isVertexEntry(m) && !isCerebrasEntry(m) && cfg.baseUrl.includes('googleapis.com');
  const rawModel = (m) => (m.startsWith('groq:') ? m.slice(5) : m.startsWith('vertex:') ? m.slice(7) : m.startsWith('cerebras:') ? m.slice(9) : m);
  const isOss = (m) => /gpt-oss/i.test(m);
  const isQwen38 = (m) => /qwen3\.8/i.test(m);
  const win = (m) => { if (!windows.has(m)) windows.set(m, []); return windows.get(m); };
  const available = (list, now = Date.now()) => list.filter((m) => (cooldownUntil.get(m) || 0) <= now);

  // Zero-dependency Google OAuth2 token: Cloud Run Metadata Server OR Service Account JWT (cached ~50 min)
  let vertexToken = null;
  let vertexTokenExp = 0;
  let vertexTokenInflight = null;
  let resolvedVertexProject = cfg.vertex?.project || '';

  const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  async function getVertexProject() {
    if (resolvedVertexProject) return resolvedVertexProject;
    if (cfg.vertex?.useMetadata) {
      const res = await fetch('http://metadata.google.internal/computeMetadata/v1/project/project-id', {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        resolvedVertexProject = (await res.text()).trim();
        return resolvedVertexProject;
      }
    }
    throw new Error('VERTEX_PROJECT_ID is missing.');
  }

  async function getVertexAccessToken() {
    const now = Date.now();
    if (vertexToken && now < vertexTokenExp - 120000) return vertexToken;
    if (vertexTokenInflight) return vertexTokenInflight;
    vertexTokenInflight = (async () => {
      try {
        if (cfg.vertex?.useMetadata && !cfg.vertex?.sa) {
          const res = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
            headers: { 'Metadata-Flavor': 'Google' },
            signal: AbortSignal.timeout(5000),
          });
          if (!res.ok) {
            const text = await res.text();
            throw Object.assign(new Error(`GCP Metadata Token HTTP ${res.status}: ${text.slice(0, 200)}`), { status: res.status });
          }
          const json = await res.json();
          vertexToken = json.access_token;
          vertexTokenExp = Date.now() + (Number(json.expires_in) || 3600) * 1000;
          return vertexToken;
        }
        if (!cfg.vertex?.sa) throw new Error('VERTEX_SERVICE_ACCOUNT_JSON is missing.');
        const sa = cfg.vertex.sa;
        const iat = Math.floor(Date.now() / 1000);
        const header = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
        const payload = b64u(JSON.stringify({
          iss: sa.client_email,
          scope: 'https://www.googleapis.com/auth/cloud-platform',
          aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
          iat,
          exp: iat + 3600,
        }));
        const unsigned = `${header}.${payload}`;
        const signer = createSign('RSA-SHA256');
        signer.update(unsigned);
        const sig = b64u(signer.sign(sa.private_key));
        const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion: `${unsigned}.${sig}`,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
          const text = await res.text();
          throw Object.assign(new Error(`Vertex OAuth HTTP ${res.status}: ${text.slice(0, 240)}`), { status: res.status });
        }
        const json = await res.json();
        vertexToken = json.access_token;
        vertexTokenExp = Date.now() + (Number(json.expires_in) || 3600) * 1000;
        return vertexToken;
      } finally {
        vertexTokenInflight = null;
      }
    })();
    return vertexTokenInflight;
  }

  // Combine primary models + Cerebras (sub-1s!) + Groq backup pool
  const cerebrasPool = cfg.cerebrasApiKey
    ? cfg.cerebrasModels.map((m) => `cerebras:${m}`)
    : [];
  const groqPool = cfg.groqBackupKey && !cfg.baseUrl.includes('groq.com')
    ? ['groq:openai/gpt-oss-120b', 'groq:openai/gpt-oss-20b']
    : [];
  // On non-Vertex hosts (Render), put ultra-fast Cerebras FIRST when configured; on Vertex, keep Vertex primary
  const defaultPool = cfg.vertex
    ? [...cfg.models, ...cerebrasPool, ...groqPool]
    : [...cerebrasPool, ...cfg.models, ...groqPool];

  const outFor = (m, maxTokens) => {
    const rm = rawModel(m);
    if (/hydrogen/i.test(rm)) return Math.max(4096, maxTokens + 2400);
    if (/3\.5-flash$/i.test(rm)) return Math.max(2048, maxTokens + 1200);
    if (/3\.5-flash-lite/i.test(rm)) return Math.max(1450, maxTokens + 750);
    if (isVertexEntry(m)) return Math.max(1200, maxTokens + 450);
    if (isQwen38(rm) && cfg.otpm) return Math.min(maxTokens, Math.max(250, cfg.otpm - 80));
    if (isOss(rm)) return Math.min(1300, maxTokens + 180);
    return maxTokens;
  };

  function notifyWaiters() {
    for (const fn of waiters) fn();
    waiters.clear();
  }

  function pruneAndCount(m, now) {
    const slots = win(m);
    while (slots.length && now - slots[0].t >= 60000) slots.shift();
    return slots;
  }

  function fits(m, estIn, maxOut, now, lowPriority = false) {
    const slots = pruneAndCount(m, now);
    if (!slots.length) return { ok: true, wait: 0, load: 0 };
    const usedTotal = slots.reduce((a, x) => a + x.tokens, 0);
    const usedOut = slots.reduce((a, x) => a + x.outTokens, 0);
    const baseRpm = isVertexEntry(m) ? Math.max(60, Math.floor(cfg.rpm * 0.9)) : isCerebrasEntry(m) ? 28 : isGroqEntry(m) ? 26 : Math.max(1, Math.floor(cfg.rpm * 0.9));
    // Reserve ~28% RPM headroom for live user clicks so background prefetches never cause 429s
    const rpmCap = lowPriority ? Math.max(1, Math.floor(baseRpm * 0.72)) : baseRpm;
    const tpmCap = isVertexEntry(m) ? Math.max(800000, Math.floor(cfg.tpm * 0.85)) : isCerebrasEntry(m) ? 55000 : isGroqEntry(m) ? 6800 : Math.floor(cfg.tpm * 0.85);
    const otpmLimit = isQwen38(rawModel(m)) ? cfg.otpm : 0;
    const okRpm = slots.length < rpmCap;
    const okTpm = usedTotal + estIn + maxOut <= tpmCap;
    const okOtpm = !otpmLimit || usedOut + maxOut <= Math.max(maxOut, otpmLimit - 40);
    const active = slots.filter((x) => !x.settled).length;
    return {
      ok: okRpm && okTpm && okOtpm,
      wait: Math.max(400, 60000 - (now - slots[0].t) + 150),
      load: active * 10 + (slots.length >= Math.floor(rpmCap * 0.6) ? slots.length : 0),
    };
  }

  /** Non-blocking least-loaded slot reservation across all candidate models. */
  async function acquireSlot(estIn, maxTokens, candidates, lowPriority = false) {
    for (;;) {
      // Yield politely when a live user action (Keep / Drift / Stranger) is waiting for capacity
      if (lowPriority && liveInFlight > 0) {
        await Promise.race([sleep(280), new Promise((r) => waiters.add(r))]);
        continue;
      }
      const now = Date.now();
      let soonest = 8000;
      const open = available(candidates, now);
      if (!open.length) {
        const until = Math.min(...candidates.map((m) => cooldownUntil.get(m) || 0));
        await sleep(Math.min(8000, Math.max(250, until - now)));
        continue;
      }
      // Pick the least-loaded ready model (spreads concurrent users evenly across all free buckets!)
      let best = null;
      for (const m of open) {
        const maxOut = outFor(m, maxTokens);
        const f = fits(m, estIn, maxOut, now, lowPriority);
        if (f.ok) {
          if (!best || f.load < best.load) best = { model: m, maxOut, load: f.load };
        } else {
          soonest = Math.min(soonest, f.wait);
        }
      }
      if (best) {
        const slot = { t: now, model: best.model, tokens: estIn + best.maxOut, outTokens: best.maxOut, maxOut: best.maxOut, settled: false };
        win(best.model).push(slot);
        return slot;
      }
      const inFlight = [...windows.values()].some((s) => s.some((x) => !x.settled));
      if (inFlight) await Promise.race([sleep(Math.min(soonest, 2000)), new Promise((r) => waiters.add(r))]);
      else await sleep(Math.min(soonest, 2000));
    }
  }

  async function callOnce({ candidates, system, user, schemaName, schema, maxTokens, effort, temp, strict = false, ground = false, lowPriority = false }) {
    const estIn = Math.ceil((system.length + user.length) / 4);
    const slot = await acquireSlot(estIn, maxTokens, candidates, lowPriority);
    const poolId = slot.model;
    const model = rawModel(poolId);
    const useVertex = isVertexEntry(poolId);
    const useCerebras = poolId.startsWith('cerebras:');
    const useGroq = poolId.startsWith('groq:');

    try {
      const useStrict = strict && !useVertex && !isGeminiEntry(poolId) && !useGroq && !useCerebras;
      const sysPrompt = useStrict
        ? system
        : `${system}\n\nReturn ONLY one valid JSON object matching this exact shape (all keys required):\n${schemaToCompactHint(schema)}`;

      if (useVertex) {
        let url;
        const headers = { 'Content-Type': 'application/json' };
        if (cfg.vertex.apiKey) {
          url = `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent`;
          headers['x-goog-api-key'] = cfg.vertex.apiKey;
        } else {
          const [token, project] = await Promise.all([getVertexAccessToken(), getVertexProject()]);
          const loc = cfg.vertex.location || 'global';
          const host = loc === 'global' ? 'aiplatform.googleapis.com' : `${loc}-aiplatform.googleapis.com`;
          url = `https://${host}/v1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(loc)}/publishers/google/models/${encodeURIComponent(model)}:generateContent`;
          headers.Authorization = `Bearer ${token}`;
        }
        const generationConfig = {
          temperature: temp,
          maxOutputTokens: slot.maxOut,
          responseMimeType: 'application/json',
        };
        if (/hydrogen/i.test(model)) {
          generationConfig.thinkingConfig = { thinkingLevel: 'LOW' };
        } else if (/3\.5-flash/i.test(model)) {
          generationConfig.thinkingConfig = { thinkingLevel: effort === 'minimal' ? 'MINIMAL' : 'LOW' };
        } else if (/3\.1-flash/i.test(model)) {
          generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
        } else if (/2\.5-flash/i.test(model) && (effort === 'none' || effort === 'minimal' || !effort)) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }
        const timeoutMs = /hydrogen/i.test(model) ? 28000 : ground ? 20000 : 12000;
        const vertexBody = {
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig,
        };
        if (ground && process.env.VERTEX_GROUNDING !== '0') {
          vertexBody.tools = [{ googleSearch: {} }];
        }
        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(vertexBody),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!res.ok) {
          const text = await res.text();
          if (res.status === 401) { vertexToken = null; vertexTokenExp = 0; }
          if (res.status !== 429) { slot.tokens = 0; slot.outTokens = 0; }
          const headerRetry = Number(res.headers.get('retry-after')) || null;
          const err = new Error(`Vertex HTTP ${res.status} (${poolId}): ${text.slice(0, 300)}`);
          err.status = res.status;
          err.model = poolId;
          err.retryAfter = headerRetry;
          throw err;
        }

        const json = await res.json();
        const u = json.usageMetadata;
        if (u) {
          slot.tokens = (u.promptTokenCount || 0) + (u.candidatesTokenCount || 0);
          slot.outTokens = u.candidatesTokenCount || 0;
        }
        const parts = json.candidates?.[0]?.content?.parts || [];
        const content = parts.map((p) => p.text || '').join('').trim();
        if (!content) throw new Error(`Vertex returned empty content (${json.candidates?.[0]?.finishReason || 'unknown'})`);
        const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
        return {
          data: JSON.parse(cleaned),
          model: poolId,
          usage: u ? { prompt_tokens: u.promptTokenCount || 0, completion_tokens: u.candidatesTokenCount || 0 } : null,
        };
      }

      const endpoint = useCerebras ? 'https://api.cerebras.ai/v1' : useGroq ? 'https://api.groq.com/openai/v1' : cfg.baseUrl;
      const apiKey = useCerebras ? cfg.cerebrasApiKey : useGroq ? cfg.groqBackupKey : cfg.apiKey;
      if (!apiKey) throw new Error('LLM_API_KEY is missing in .env.');

      const body = {
        model,
        temperature: temp,
        max_completion_tokens: slot.maxOut,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: user },
        ],
        response_format: useStrict
          ? { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } }
          : { type: 'json_object' },
      };
      if (isCerebrasEntry(poolId)) {
        if (isOss(model)) body.reasoning_effort = 'low';
      } else if (isGroqEntry(poolId)) {
        body.reasoning_effort = isQwen38(model) ? 'none' : (isOss(model) && (effort === 'none' || effort === 'minimal') ? 'low' : effort);
        if (isQwen38(model)) body.reasoning_format = 'parsed';
      } else if (isGeminiEntry(poolId)) {
        if (/3\.(1|5)-flash-lite/i.test(model)) {
          body.reasoning_effort = (effort === 'none' || effort === 'minimal' || !effort) ? 'minimal' : effort;
        } else if (/3\.5-flash$/i.test(model)) {
          body.reasoning_effort = effort === 'minimal' ? 'none' : effort;
        }
      }

      const res = await fetch(`${endpoint}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(14000),
      });

      if (!res.ok) {
        const text = await res.text();
        if (res.status !== 429) { slot.tokens = 0; slot.outTokens = 0; }
        const m = text.match(/try again in (?:(\d+)m)?([0-9.]+)s/i);
        const headerRetry = Number(res.headers.get('retry-after')) || null;
        const err = new Error(`LLM HTTP ${res.status} (${poolId}): ${text.slice(0, 300)}`);
        err.status = res.status;
        err.model = poolId;
        err.retryAfter = headerRetry || (m ? Math.ceil(Number(m[1] || 0) * 60 + Number(m[2])) : null);
        throw err;
      }

      const json = await res.json();
      if (json.usage) {
        slot.tokens = (json.usage.prompt_tokens || 0) + (json.usage.completion_tokens || 0);
        slot.outTokens = json.usage.completion_tokens || 0;
      }
      const content = json.choices?.[0]?.message?.content;
      if (!content) throw new Error('LLM returned empty content');
      const cleaned = String(content).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
      return { data: JSON.parse(cleaned), model: poolId, usage: json.usage || null };
    } catch (err) {
      if (!err.status) { slot.tokens = 0; slot.outTokens = 0; }
      err.model = err.model || poolId;
      throw err;
    } finally {
      slot.settled = true;
      notifyWaiters();
    }
  }

  async function askJSON({ task, system, user, schema, maxTokens = 650, effort = cfg.reasoning, temperature = 0.5, models, skipCache = false, ground = false, lowPriority = false }) {
    const prefer = models && models.length ? models : defaultPool;
    const cacheKeyFor = (model) => createHash('sha256')
      .update(JSON.stringify({ model, baseUrl: cfg.baseUrl, task, system, user, schema, temperature }))
      .digest('hex')
      .slice(0, 32);
    const cacheFileFor = (key) => join(cacheDir, `${key}.json`);
    if (cfg.cache && !skipCache) {
      const open = available(prefer);
      const cacheList = open.length ? [open[0]] : prefer;
      for (const m of cacheList) {
        const key = cacheKeyFor(m);
        if (memCache.has(key)) return { data: memCache.get(key), cached: true, model: m };
        const f = cacheFileFor(key);
        if (existsSync(f)) {
          const parsed = JSON.parse(readFileSync(f, 'utf8'));
          putMem(key, parsed);
          return { data: parsed, cached: true, model: m };
        }
      }
    }

    let curEffort = effort;
    let curTemp = temperature;
    let curMax = maxTokens;
    let curGround = ground;
    if (!lowPriority) liveInFlight++;

    try {
      for (let attempt = 0; ; attempt++) {
        const soonestOpen = Math.min(...prefer.map((m) => cooldownUntil.get(m) || 0));
        if (soonestOpen > Date.now() + 70000) {
          const mins = Math.ceil((soonestOpen - Date.now()) / 60000);
          throw Object.assign(new Error(`All configured models are rate-limited right now. Try again in about ${mins} min.`), { status: 429 });
        }
        try {
          const res = await callOnce({
            candidates: prefer, system, user, schemaName: task, schema,
            maxTokens: curMax, effort: curEffort, temp: curTemp, strict: false, ground: curGround, lowPriority,
          });
          validateSchema(schema, res.data);
          if (cfg.cache) {
            const key = cacheKeyFor(res.model);
            putMem(key, res.data);
            mkdirSync(cacheDir, { recursive: true });
            writeFileSync(cacheFileFor(key), JSON.stringify(res.data), 'utf8');
          }
          return { data: res.data, cached: false, model: res.model, usage: res.usage };
        } catch (e) {
          const truncated = (e.status === 400 && /max completion tokens reached|truncated/i.test(e.message)) || /MAX_TOKENS/i.test(e.message || '');
          const badJson = (e.status === 400 && /generat\w* JSON|json_validate|expected schema/i.test(e.message)) || e instanceof SyntaxError;
          const schemaMismatch = /:\s*(expected|missing|unexpected|not in enum)/i.test(e.message);
          const toolUnsupported = curGround && e.status === 400 && /tool|search|mime_type|grounding/i.test(e.message || '');
          const notFound = e.status === 404;
          const rateLimit = e.status === 429 || e.status === 503;
          const timeout = /timeout|aborted/i.test(e.message || '') || e.name === 'TimeoutError';

          if (toolUnsupported) { curGround = false; continue; }
          if ((rateLimit || timeout || notFound) && e.model) {
            const isDaily = e.status === 429 && (/per day|PerDay|TPD|RPD|exceeded your current quota/i.test(e.message) || (e.retryAfter || 0) > 65);
            const waitMs = notFound ? 30 * 60 * 1000 : (e.status === 503 || timeout) ? 15000 : Math.max(isDaily ? 10 * 60 * 1000 : 3000, (e.retryAfter || 5) * 1000);
            cooldownUntil.set(e.model, Date.now() + waitMs);
          }
          const maxAttempts = lowPriority ? 1 : 4;
          if (attempt >= maxAttempts || (!truncated && !badJson && !schemaMismatch && !rateLimit && !timeout && !notFound)) throw e;
          if (rateLimit && prefer.every((m) => (cooldownUntil.get(m) || 0) > Date.now() + 70000)) throw e;
          if (truncated || badJson || schemaMismatch) {
            curMax = Math.max(curMax, 1250);
            curTemp = 0.4;
          }
        }
      }
    } finally {
      if (!lowPriority) {
        liveInFlight = Math.max(0, liveInFlight - 1);
        notifyWaiters();
      }
    }
  }

  const FRIENDLY_LABELS = {
    'vertex:gemini-3.5-flash': 'Gemini 3.5 Flash',
    'vertex:gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
    'vertex:gemini-4-hydrogen': 'Gemini 4 Hydrogen',
    'cerebras:gpt-oss-120b': 'Cerebras GPT-OSS 120B',
    'cerebras:llama-3.3-70b': 'Cerebras Llama 3.3 70B',
    'cerebras:qwen-3.8-27b': 'Cerebras Qwen 3.8 27B',
    'gemini-flash-lite-latest': 'Flash-Lite Latest',
    'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
    'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
    'groq:openai/gpt-oss-120b': 'Groq GPT-OSS 120B',
    'groq:openai/gpt-oss-20b': 'Groq GPT-OSS 20B',
  };

  function labelFor(id) {
    if (FRIENDLY_LABELS[id]) return FRIENDLY_LABELS[id];
    return id.replace(/^(vertex|groq|cerebras):/, '');
  }

  function listModels() {
    const unique = [...new Set(defaultPool)];
    return [
      { id: '', label: `Auto (${labelFor(defaultPool[0] || cfg.model)})` },
      ...unique.map((id) => ({ id, label: labelFor(id) })),
    ];
  }

  function resolveModels(preferred) {
    const p = String(preferred || '').trim();
    if (!p) return null;
    const allowed = new Set(listModels().map((m) => m.id).filter(Boolean));
    if (!allowed.has(p)) return null;
    return [p, ...defaultPool.filter((m) => m !== p)];
  }

  function resolveFastDriftModels(preferred) {
    const explicit = resolveModels(preferred);
    if (explicit) return explicit;
    if ((cerebrasPool.length || groqPool.length) && cfg.vertex) {
      return [...cerebrasPool, ...groqPool, ...cfg.models];
    }
    return null;
  }

  function resolvePrefetchModels(preferred) {
    if (cfg.vertex && cfg.models.length) {
      const fastVertex = cfg.models.find((m) => /lite/i.test(m)) || cfg.models[0];
      return [fastVertex, ...defaultPool.filter((m) => m !== fastVertex)];
    }
    return resolveFastDriftModels(preferred);
  }

  return { config: cfg, askJSON, listModels, resolveModels, resolveFastDriftModels, resolvePrefetchModels };
}
