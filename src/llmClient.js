import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadEnv(rootDir) {
  const envFile = join(rootDir, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const model = (process.env.LLM_MODEL || 'gemini-flash-lite-latest').trim();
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
  const models = [...new Set([model, ...fallbacks])];
  const groqBackupKey = (process.env.GROQ_BACKUP_API_KEY || (baseUrl.includes('googleapis.com') ? (process.env.GROQ_API_KEY || '') : '')).trim();
  return {
    apiKey: (process.env.LLM_API_KEY || process.env.GROQ_API_KEY || '').trim(),
    groqBackupKey,
    model,
    models,
    baseUrl,
    reasoning: (process.env.LLM_REASONING || 'minimal').trim(),
    rpm: Number(process.env.LLM_RPM || 15),
    tpm: Number(process.env.LLM_TPM || 250000),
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

  const isGroqEntry = (m) => m.startsWith('groq:') || cfg.baseUrl.includes('groq.com');
  const isGeminiEntry = (m) => !m.startsWith('groq:') && cfg.baseUrl.includes('googleapis.com');
  const rawModel = (m) => (m.startsWith('groq:') ? m.slice(5) : m);
  const isOss = (m) => /gpt-oss/i.test(m);
  const isQwen38 = (m) => /qwen3\.8/i.test(m);
  const win = (m) => { if (!windows.has(m)) windows.set(m, []); return windows.get(m); };
  const available = (list, now = Date.now()) => list.filter((m) => (cooldownUntil.get(m) || 0) <= now);

  // Combine primary models + Groq pool into one load-balanced pool when GROQ_BACKUP_API_KEY is set
  const groqPool = cfg.groqBackupKey && !cfg.baseUrl.includes('groq.com')
    ? ['groq:openai/gpt-oss-120b', 'groq:openai/gpt-oss-20b']
    : [];
  const defaultPool = [...cfg.models, ...groqPool];

  const outFor = (m, maxTokens) => {
    const rm = rawModel(m);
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

  function fits(m, estIn, maxOut, now) {
    const slots = pruneAndCount(m, now);
    if (!slots.length) return { ok: true, wait: 0, load: 0 };
    const usedTotal = slots.reduce((a, x) => a + x.tokens, 0);
    const usedOut = slots.reduce((a, x) => a + x.outTokens, 0);
    const rpmCap = isGroqEntry(m) ? 26 : Math.max(1, Math.floor(cfg.rpm * 0.9));
    const tpmCap = isGroqEntry(m) ? 6800 : Math.floor(cfg.tpm * 0.85);
    const otpmLimit = isQwen38(rawModel(m)) ? cfg.otpm : 0;
    const okRpm = slots.length < rpmCap;
    const okTpm = usedTotal + estIn + maxOut <= tpmCap;
    const okOtpm = !otpmLimit || usedOut + maxOut <= Math.max(maxOut, otpmLimit - 40);
    const active = slots.filter((x) => !x.settled).length;
    return {
      ok: okRpm && okTpm && okOtpm,
      wait: Math.max(400, 60000 - (now - slots[0].t) + 150),
      load: active * 10 + slots.length,
    };
  }

  /** Non-blocking least-loaded slot reservation across all candidate models. */
  async function acquireSlot(estIn, maxTokens, candidates) {
    for (;;) {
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
        const f = fits(m, estIn, maxOut, now);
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

  async function callOnce({ candidates, system, user, schemaName, schema, maxTokens, effort, temp, strict = false }) {
    const estIn = Math.ceil((system.length + user.length) / 4);
    const slot = await acquireSlot(estIn, maxTokens, candidates);
    const poolId = slot.model;
    const model = rawModel(poolId);
    const useGroq = poolId.startsWith('groq:');
    const endpoint = useGroq ? 'https://api.groq.com/openai/v1' : cfg.baseUrl;
    const apiKey = useGroq ? cfg.groqBackupKey : cfg.apiKey;

    if (!apiKey) {
      slot.settled = true;
      notifyWaiters();
      throw new Error('LLM_API_KEY is missing in .env.');
    }

    try {
      const useStrict = strict && !isGeminiEntry(poolId) && !useGroq;
      const sysPrompt = useStrict
        ? system
        : `${system}\n\nReturn ONLY one valid JSON object matching this exact shape (all keys required):\n${schemaToCompactHint(schema)}`;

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
      if (isGroqEntry(poolId)) {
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

  async function askJSON({ task, system, user, schema, maxTokens = 650, effort = cfg.reasoning, temperature = 0.5, models, skipCache = false }) {
    const prefer = models && models.length ? models : defaultPool;
    const cacheFileFor = (model) => {
      const cacheKey = createHash('sha256')
        .update(JSON.stringify({ model, baseUrl: cfg.baseUrl, task, system, user, schema, temperature }))
        .digest('hex')
        .slice(0, 32);
      return join(cacheDir, `${cacheKey}.json`);
    };
    if (cfg.cache && !skipCache) {
      const open = available(prefer);
      const cacheList = open.length ? [open[0]] : prefer;
      for (const m of cacheList) {
        const f = cacheFileFor(m);
        if (existsSync(f)) return { data: JSON.parse(readFileSync(f, 'utf8')), cached: true, model: m };
      }
    }

    let curEffort = effort;
    let curTemp = temperature;
    let curMax = maxTokens;

    for (let attempt = 0; ; attempt++) {
      const soonestOpen = Math.min(...prefer.map((m) => cooldownUntil.get(m) || 0));
      if (soonestOpen > Date.now() + 70000) {
        const mins = Math.ceil((soonestOpen - Date.now()) / 60000);
        throw Object.assign(new Error(`All configured models are rate-limited right now. Try again in about ${mins} min.`), { status: 429 });
      }
      try {
        const res = await callOnce({
          candidates: prefer, system, user, schemaName: task, schema,
          maxTokens: curMax, effort: curEffort, temp: curTemp, strict: false,
        });
        validateSchema(schema, res.data);
        if (cfg.cache) {
          mkdirSync(cacheDir, { recursive: true });
          writeFileSync(cacheFileFor(res.model), JSON.stringify(res.data), 'utf8');
        }
        return { data: res.data, cached: false, model: res.model, usage: res.usage };
      } catch (e) {
        const truncated = e.status === 400 && /max completion tokens reached|truncated/i.test(e.message);
        const badJson = (e.status === 400 && /generat\w* JSON|json_validate|expected schema/i.test(e.message)) || e instanceof SyntaxError;
        const schemaMismatch = /:\s*(expected|missing|unexpected|not in enum)/i.test(e.message);
        const rateLimit = e.status === 429 || e.status === 503;
        const timeout = /timeout|aborted/i.test(e.message || '') || e.name === 'TimeoutError';

        if ((rateLimit || timeout) && e.model) {
          const isDaily = e.status === 429 && (/per day|PerDay|TPD|RPD|exceeded your current quota/i.test(e.message) || (e.retryAfter || 0) > 65);
          const waitMs = (e.status === 503 || timeout) ? 15000 : Math.max(isDaily ? 10 * 60 * 1000 : 3000, (e.retryAfter || 5) * 1000);
          cooldownUntil.set(e.model, Date.now() + waitMs);
        }
        if (attempt >= 4 || (!truncated && !badJson && !schemaMismatch && !rateLimit && !timeout)) throw e;
        if (rateLimit && prefer.every((m) => (cooldownUntil.get(m) || 0) > Date.now() + 70000)) throw e;
        if (truncated || badJson || schemaMismatch) {
          curMax = Math.max(curMax, 1250);
          curTemp = 0.4;
        }
      }
    }
  }

  return { config: cfg, askJSON };
}
