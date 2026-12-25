// Ultra-fast (~250ms) web search helper for non-Vertex providers (Cerebras / Groq / AI Studio).
// Supports Serper.dev (real Google Search JSON) or Tavily via env vars SERPER_API_KEY / TAVILY_API_KEY.

const CACHE = new Map();
const MAX_CACHE = 300;

export function webSearchProvider() {
  if ((process.env.SERPER_API_KEY || '').trim()) return 'serper';
  if ((process.env.TAVILY_API_KEY || '').trim()) return 'tavily';
  return null;
}

function putCache(key, val) {
  if (CACHE.size >= MAX_CACHE) {
    const first = CACHE.keys().next().value;
    if (first !== undefined) CACHE.delete(first);
  }
  CACHE.set(key, val);
}

/**
 * Fetch top 3 concise web snippets in ~200-350ms (hard 1800ms timeout, never throws).
 * Returns a compact string ready to inject as WEB_GROUNDING, or '' if unavailable.
 */
export async function fastWebGround(query) {
  const provider = webSearchProvider();
  const q = String(query || '').trim().slice(0, 220);
  if (!provider || q.length < 4) return '';

  const cacheKey = `${provider}:${q.toLowerCase()}`;
  if (CACHE.has(cacheKey)) return CACHE.get(cacheKey);

  try {
    let lines = [];
    if (provider === 'serper') {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': process.env.SERPER_API_KEY.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q, num: 4 }),
        signal: AbortSignal.timeout(1800),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.knowledgeGraph?.title) {
          lines.push(`KG: ${j.knowledgeGraph.title}${j.knowledgeGraph.type ? ` (${j.knowledgeGraph.type})` : ''} — ${j.knowledgeGraph.description || ''}`);
        }
        if (j.answerBox?.answer || j.answerBox?.snippet) {
          lines.push(`Answer: ${j.answerBox.title || ''} — ${j.answerBox.answer || j.answerBox.snippet}`);
        }
        for (const r of (j.organic || []).slice(0, 3)) {
          lines.push(`${r.title}: ${(r.snippet || '').slice(0, 140)}`);
        }
      }
    } else if (provider === 'tavily') {
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY.trim(),
          query: q,
          search_depth: 'basic',
          max_results: 3,
          include_answer: true,
        }),
        signal: AbortSignal.timeout(1800),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.answer) lines.push(`Answer: ${String(j.answer).slice(0, 180)}`);
        for (const r of (j.results || []).slice(0, 3)) {
          lines.push(`${r.title}: ${String(r.content || '').slice(0, 140)}`);
        }
      }
    }
    const out = lines.filter(Boolean).join('\n').slice(0, 520);
    putCache(cacheKey, out);
    return out;
  } catch {
    return '';
  }
}

const SKIP_ARTICLE_HOSTS = /(^|\.)(google\.|wikipedia\.org|wikimedia\.org|wikiquote\.org|wiktionary\.org|wikidata\.org|imdb\.com|amazon\.|goodreads\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|tiktok\.com|pinterest\.|youtube\.com|youtu\.be|spotify\.com|apple\.com)/i;

/**
 * Find a direct readable article, magazine piece, blog post, or discussion thread URL
 * when SERPER_API_KEY or TAVILY_API_KEY is configured. Returns { url, title, host } or null.
 */
export async function searchWebArticle(query, form = '') {
  const provider = webSearchProvider();
  const q = String(query || '').trim().slice(0, 180);
  if (!provider || q.length < 3) return null;

  const f = String(form || '').toLowerCase();
  const suffix = (f === 'scene' || f === 'dialogue')
    ? 'essay OR analysis OR magazine OR forum OR discussion -site:wikipedia.org'
    : 'essay OR article OR magazine OR forum OR discussion -site:wikipedia.org -filetype:pdf';
  const fullQ = `${q} ${suffix}`;
  const cacheKey = `art:${provider}:${fullQ.toLowerCase()}`;
  if (CACHE.has(cacheKey)) return CACHE.get(cacheKey);

  try {
    let items = [];
    if (provider === 'serper') {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': process.env.SERPER_API_KEY.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: fullQ, num: 6 }),
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const j = await res.json();
        items = (j.organic || []).map((r) => ({ url: r.link, title: r.title }));
      }
    } else if (provider === 'tavily') {
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY.trim(),
          query: fullQ,
          search_depth: 'basic',
          max_results: 6,
          include_answer: false,
        }),
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const j = await res.json();
        items = (j.results || []).map((r) => ({ url: r.url, title: r.title }));
      }
    }

    let picked = null;
    for (const it of items) {
      if (!it.url || !/^https?:\/\//i.test(it.url)) continue;
      try {
        const host = new URL(it.url).hostname.replace(/^www\./, '');
        if (SKIP_ARTICLE_HOSTS.test(host)) continue;
        picked = { url: it.url, title: String(it.title || q).slice(0, 56), host };
        break;
      } catch {}
    }
    putCache(cacheKey, picked);
    return picked;
  } catch {
    return null;
  }
}
