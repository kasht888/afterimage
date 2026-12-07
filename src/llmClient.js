import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadEnv(rootDir) {
  const envFile = join(rootDir, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const model = (process.env.LLM_MODEL || 'qwen/qwen3.8-27b').trim();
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
  return {
    apiKey: (process.env.LLM_API_KEY || process.env.GROQ_API_KEY || '').trim(),
    groqBackupKey: (process.env.GROQ_BACKUP_API_KEY || (baseUrl.includes('googleapis.com') ? (process.env.GROQ_API_KEY || '') : '')).trim(),
    model,
    models,
    baseUrl,
    reasoning: (process.env.LLM_REASONING || 'none').trim(),
    rpm: Number(process.env.LLM_RPM || 30),
    tpm: Number(process.env.LLM_TPM || 8000),
    otpm: Number(process.env.LLM_OTPM || 1000),
    cache: process.env.LLM_CACHE !== '0',
  };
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
    return 'passage'; // song, poem, lyric, book, essay, prose, etc.
  }
  return allowed[0];
}

export function validateSchema(schema, value, path = '$') {
  const types = [].concat(schema.type || []);
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (types.length && !types.includes(actual)) {
    throw new Error(`${path}: expected ${types.join(' or ')}, got ${actual}`);
  }
  if (actual === 'object') {
    for (const req of schema.required || []) {
      if (!(req in value)) throw new Error(`${path}.${req} missing`);
    }
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) {
        if (!schema.properties?.[k]) delete value[k];
      }
    }
    for (const [k, sub] of Object.entries(schema.properties || {})) {
      if (!(k in value)) continue;
      if (value[k] === null && [].concat(sub.type || []).includes('string')) value[k] = '';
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
 * OpenAI-compatible JSON client.
 * Each model has its OWN rate bucket (Groq limits RPM / TPM / TPD per model), so when the
 * preferred model's per-minute budget is full, the call goes to the next model that has room
 * right now instead of sitting idle. TPD (daily) 429s put a model on cooldown.
 */
export function createLLMClient(rootDir) {
  const cfg = loadEnv(rootDir);
  const cacheDir = join(rootDir, '.cache', 'llm');
  const windows = new Map(); // model -> slots[]
  const waiters = new Set();
  const cooldownUntil = new Map();
  let paceChain = Promise.resolve();

  const isGroq = cfg.baseUrl.includes('groq.com');
  const isGemini = cfg.baseUrl.includes('googleapis.com');
  const isOss = (m) => /gpt-oss/i.test(m);
  const isQwen38 = (m) => /qwen3\.8/i.test(m);
  const win = (m) => { if (!windows.has(m)) windows.set(m, []); return windows.get(m); };
  const available = (list, now = Date.now()) => list.filter((m) => (cooldownUntil.get(m) || 0) <= now);
  const outFor = (m, maxTokens) => {
    if (isQwen38(m) && cfg.otpm) return Math.min(maxTokens, Math.max(250, cfg.otpm - 80));
    if (isOss(m)) return Math.min(1300, maxTokens + 180);
    return maxTokens;
  };

  function notifyWaiters() {
    for (const fn of waiters) fn();
    waiters.clear();
  }

  function fits(m, estIn, maxOut, now) {
    const slots = win(m);
    while (slots.length && now - slots[0].t >= 60000) slots.shift();
    if (!slots.length) return { ok: true, wait: 0 };
    const usedTotal = slots.reduce((a, x) => a + x.tokens, 0);
    const usedOut = slots.reduce((a, x) => a + x.outTokens, 0);
    const otpmLimit = isQwen38(m) ? cfg.otpm : 0;
    const okRpm = slots.length < Math.max(1, Math.floor(cfg.rpm * 0.9));
    const okTpm = usedTotal + estIn + maxOut <= Math.floor(cfg.tpm * 0.85);
    const okOtpm = !otpmLimit || usedOut + maxOut <= Math.max(maxOut, otpmLimit - 40);
    return { ok: okRpm && okTpm && okOtpm, wait: Math.max(500, 60000 - (now - slots[0].t) + 150) };
  }

  /** Reserve a slot on the first candidate model with room; otherwise wait for the soonest window. */
  function acquireSlot(estIn, maxTokens, candidates) {
    const run = paceChain.then(async () => {
      for (;;) {
        const now = Date.now();
        let soonest = 15000;
        const open = available(candidates, now);
        if (!open.length) {
          const until = Math.min(...candidates.map((m) => cooldownUntil.get(m) || 0));
          await sleep(Math.min(15000, Math.max(300, until - now)));
          continue;
        }
        for (const m of open) {
          const maxOut = outFor(m, maxTokens);
          const f = fits(m, estIn, maxOut, now);
          if (f.ok) {
            const slot = { t: now, model: m, tokens: estIn + maxOut, outTokens: maxOut, maxOut, settled: false };
            win(m).push(slot);
            return slot;
          }
          soonest = Math.min(soonest, f.wait);
        }
        const inFlight = [...windows.values()].some((s) => s.some((x) => !x.settled));
        if (inFlight) await Promise.race([sleep(soonest), new Promise((r) => waiters.add(r))]);
        else await sleep(soonest);
      }
    });
    paceChain = run.catch(() => {});
    return run;
  }

  async function callOnce({ candidates, system, user, schemaName, schema, maxTokens, effort, temp, strict = true }) {
    if (!cfg.apiKey) {
      throw new Error('LLM_API_KEY is missing in .env. Set LLM_API_KEY (or GROQ_API_KEY) and restart.');
    }
    const estIn = Math.ceil((system.length + user.length) / 4);
    const slot = await acquireSlot(estIn, maxTokens, candidates);
    const model = slot.model;

    try {
      const sysPrompt = strict
        ? system
        : `${system}\n\nReturn ONLY a single valid JSON object matching this JSON Schema exactly (all required fields present, no extra keys):\n${JSON.stringify(schema)}`;

      const body = {
        model,
        temperature: temp,
        max_completion_tokens: slot.maxOut,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: user },
        ],
        response_format: strict
          ? { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } }
          : { type: 'json_object' },
      };
      if (isGroq) {
        body.reasoning_effort = isQwen38(model) ? 'none' : (isOss(model) && effort === 'none' ? 'low' : effort);
        if (isQwen38(model)) body.reasoning_format = 'parsed';
      } else if (isGemini) {
        if (/3\.(1|5)-flash-lite/i.test(model)) {
          body.reasoning_effort = (effort === 'none' || effort === 'minimal' || !effort) ? 'minimal' : effort;
        } else if (/3\.5-flash$/i.test(model)) {
          body.reasoning_effort = effort === 'minimal' ? 'none' : effort;
        }
      }

      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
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
        const err = new Error(`LLM HTTP ${res.status} (${model}): ${text.slice(0, 300)}`);
        err.status = res.status;
        err.model = model;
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
      return { data: JSON.parse(cleaned), model, usage: json.usage || null };
    } catch (err) {
      if (!err.status) { slot.tokens = 0; slot.outTokens = 0; }
      err.model = err.model || model;
      throw err;
    } finally {
      slot.settled = true;
      notifyWaiters();
    }
  }

  async function callGroqBackup({ system, user, schema, maxTokens, temp }) {
    if (!cfg.groqBackupKey) return null;
    const groqModels = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
    const sysPrompt = `${system}\n\nReturn ONLY a single valid JSON object matching this JSON Schema exactly (all required fields present, no extra keys):\n${JSON.stringify(schema)}`;
    for (const gm of groqModels) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.groqBackupKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: gm,
            temperature: temp,
            max_completion_tokens: Math.min(1300, maxTokens + 150),
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: user },
            ],
            response_format: { type: 'json_object' },
          }),
          signal: AbortSignal.timeout(14000),
        });
        if (!res.ok) continue;
        const json = await res.json();
        const content = json.choices?.[0]?.message?.content;
        if (!content) continue;
        const cleaned = String(content).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
        const parsed = JSON.parse(cleaned);
        validateSchema(schema, parsed);
        return { data: parsed, cached: false, model: `groq:${gm}`, usage: json.usage || null };
      } catch {}
    }
    return null;
  }

  async function askJSON({ task, system, user, schema, maxTokens = 650, effort = cfg.reasoning, temperature = 0.5, models, skipCache = false }) {
    const prefer = models && models.length ? models : cfg.models;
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
    let curStrict = !isGemini;
    let curMax = maxTokens;

    for (let attempt = 0; ; attempt++) {
      const soonestOpen = Math.min(...prefer.map((m) => cooldownUntil.get(m) || 0));
      if (soonestOpen > Date.now() + 70000) {
        const mins = Math.ceil((soonestOpen - Date.now()) / 60000);
        throw Object.assign(new Error(`All configured models are rate-limited by the provider right now. Try again in about ${mins} min.`), { status: 429 });
      }
      try {
        const res = await callOnce({
          candidates: prefer, system, user, schemaName: task, schema,
          maxTokens: curMax, effort: curEffort, temp: curTemp, strict: curStrict,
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

        if (rateLimit && e.model) {
          const isDaily = e.status === 429 && (/per day|PerDay|TPD|RPD|exceeded your current quota/i.test(e.message) || (e.retryAfter || 0) > 65);
          const waitMs = e.status === 503 ? 1500 : Math.max(isDaily ? 10 * 60 * 1000 : 3000, (e.retryAfter || 5) * 1000);
          cooldownUntil.set(e.model, Date.now() + waitMs);
        }
        if ((rateLimit || timeout) && attempt >= 1 && cfg.groqBackupKey) {
          const backup = await callGroqBackup({ system, user, schema, maxTokens: curMax, temp: curTemp });
          if (backup) return backup;
        }
        if (attempt >= 4 || (!truncated && !badJson && !schemaMismatch && !rateLimit && !timeout)) throw e;
        if (rateLimit && prefer.every((m) => (cooldownUntil.get(m) || 0) > Date.now() + 70000)) throw e;
        if (truncated) {
          curEffort = isGemini ? 'minimal' : 'low';
          curStrict = false;
          curMax = Math.max(curMax, 1400);
          curTemp = 0.4;
        } else if (badJson || schemaMismatch) {
          curStrict = false;
          curEffort = isGemini ? 'minimal' : 'low';
          curMax = Math.max(curMax, 1300);
          curTemp = Math.max(0.3, curTemp);
        }
      }
    }
  }

  return { config: cfg, askJSON };
}
