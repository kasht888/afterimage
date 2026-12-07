import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UA = 'AfterImageNeo/1.0 (local prototype; Wikimedia REST image lookup)';

const cleanQuery = (s) => String(s || '')
  .replace(/\[External[^\]]*\]/gi, '')
  .replace(/[↑↓←→]\s*(Deeper|Closer|Kin|Stranger)\s+of\s+.*$/i, '')
  .replace(/\b(Principle|Real-world specimen|Cultural lineage|Execution flip|Dialogue|External)\b/gi, '')
  .replace(/[“”"'`]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

function candidateQueries(title, source) {
  const out = [];
  const src = cleanQuery(source);
  const ttl = cleanQuery(title);
  // Prefer concrete named work / person / event from source first (strip parenthetical year if long)
  if (src && src.length >= 3) {
    out.push(src.replace(/\(\s*\d{4}[^)]*\)/g, '').trim());
    const firstPart = src.split(/[·|—–,]/)[0]?.trim();
    if (firstPart && firstPart.length >= 3) out.push(firstPart);
  }
  if (ttl && ttl.length >= 3) out.push(ttl);
  return [...new Set(out.filter((q) => q && q.length >= 3))].slice(0, 3);
}

async function fetchJSON(url, timeoutMs = 2600) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  return res.json();
}

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'film', 'movie', 'book', 'novel', 'poem', 'song', 'scene', 'story', 'work']);
const tokens = (s) => [...new Set(String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w.length >= 3 && !STOP.has(w)))];
const titleMatches = (query, pageTitle) => {
  const qt = tokens(query);
  const pt = tokens(pageTitle);
  if (!qt.length || !pt.length) return false;
  const overlap = qt.filter((w) => pt.includes(w)).length;
  return overlap >= Math.min(2, pt.length) || (pt.length === 1 && overlap === 1);
};

async function searchWikipediaImage(query) {
  const sUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json`;
  const sJson = await fetchJSON(sUrl);
  const hits = (sJson?.query?.search || []).filter((h) => titleMatches(query, h.title));
  if (!hits.length) return null;

  const titles = hits.map((h) => h.title).join('|');
  const pUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles)}&prop=pageimages|info&pithumbsize=640&inprop=url&format=json`;
  const pJson = await fetchJSON(pUrl);
  const pages = Object.values(pJson?.query?.pages || {});

  for (const hit of hits) {
    const page = pages.find((p) => p.title === hit.title && p.thumbnail?.source);
    if (page && !/\.svg(\?|$)/i.test(page.thumbnail.source)) {
      return {
        url: page.thumbnail.source,
        width: page.thumbnail.width || null,
        height: page.thumbnail.height || null,
        title: page.title,
        pageUrl: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
        attribution: `Wikipedia · ${page.title}`,
      };
    }
  }
  return null;
}

async function searchCommonsImage(query) {
  const cUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=5&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&format=json`;
  const cJson = await fetchJSON(cUrl);
  const pages = Object.values(cJson?.query?.pages || {});
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime || '');
    const url = info.thumburl || info.url;
    if (!url || !/^image\/(jpeg|png|webp)$/i.test(mime)) continue;
    const label = String(page.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
    if (!titleMatches(query, label)) continue;
    return {
      url,
      width: info.thumbwidth || null,
      height: info.thumbheight || null,
      title: label,
      pageUrl: info.descriptionurl || '',
      attribution: `Wikimedia Commons · ${label.slice(0, 48)}`,
    };
  }
  return null;
}

export function createMediaFetcher(rootDir) {
  const cacheDir = join(rootDir, '.cache', 'img');
  const MAX_CACHE = 400;
  const mem = new Map();
  const inflight = new Map();
  const lruSet = (map, k, v) => {
    if (map.has(k)) map.delete(k);
    map.set(k, v);
    if (map.size > MAX_CACHE) map.delete(map.keys().next().value);
  };

  async function lookup({ title = '', source = '' }) {
    const queries = candidateQueries(title, source);
    if (!queries.length) return { url: null, cached: false };

    const key = createHash('sha256').update(queries.join('|').toLowerCase()).digest('hex').slice(0, 24);
    if (mem.has(key)) return { ...mem.get(key), cached: true };

    const cacheFile = join(cacheDir, `${key}.json`);
    if (existsSync(cacheFile)) {
      try {
        const hit = JSON.parse(readFileSync(cacheFile, 'utf8'));
        mem.set(key, hit);
        return { ...hit, cached: true };
      } catch {}
    }

    if (inflight.has(key)) return inflight.get(key);

    const job = (async () => {
      let found = null;
      for (const q of queries) {
        try {
          found = await searchWikipediaImage(q);
          if (found) break;
        } catch {}
      }
      if (!found && queries[0]) {
        try {
          found = await searchCommonsImage(queries[0]);
        } catch {}
      }
      const result = found || { url: null };
      lruSet(mem, key, result);
      try {
        mkdirSync(cacheDir, { recursive: true });
        writeFileSync(cacheFile, JSON.stringify(result), 'utf8');
      } catch {}
      return { ...result, cached: false };
    })().finally(() => inflight.delete(key));

    inflight.set(key, job);
    return job;
  }

  const srcMem = new Map();
  const srcInflight = new Map();

  async function searchOpenAlex(query) {
    const u = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=3&select=title,doi,open_access,primary_location`;
    const json = await fetchJSON(u, 2200);
    const works = (json?.results || []).filter((w) => w.title && titleMatches(query, w.title));
    for (const w of works) {
      const url = w.open_access?.oa_url || w.primary_location?.landing_page_url || w.doi;
      if (url && /^https?:\/\//i.test(url) && !/wikipedia\.org/i.test(url)) {
        return { url, label: `Read paper · ${String(w.title).slice(0, 48)}` };
      }
    }
    return null;
  }

  async function searchOpenLibrary(query) {
    const u = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=3&fields=key,title,author_name`;
    const json = await fetchJSON(u, 2200);
    const docs = (json?.docs || []).filter((d) => d.key && d.title && titleMatches(query, d.title));
    if (docs.length) {
      const d = docs[0];
      return {
        url: `https://openlibrary.org${d.key}`,
        label: `Read work · ${String(d.title).slice(0, 48)}`,
      };
    }
    return null;
  }

  async function lookupSource({ title = '', source = '', form = '' }) {
    const queries = candidateQueries(title, source);
    if (!queries.length) return { url: null, label: '' };
    const f = String(form || '').toLowerCase();
    const key = createHash('sha256').update(`src2|${f}|${queries.join('|').toLowerCase()}`).digest('hex').slice(0, 24);
    if (srcMem.has(key)) return srcMem.get(key);
    if (srcInflight.has(key)) return srcInflight.get(key);

    const job = (async () => {
      // Run OpenAlex and Open Library in parallel (max ~2.2s instead of sequential 18s!)
      const q0 = queries[0];
      const [oaRes, olRes] = await Promise.allSettled([searchOpenAlex(q0), searchOpenLibrary(q0)]);
      const hit = (oaRes.status === 'fulfilled' && oaRes.value)
        || (olRes.status === 'fulfilled' && olRes.value);
      if (hit) {
        lruSet(srcMem, key, hit);
        return hit;
      }

      let fallback;
      if (f === 'concept') {
        fallback = {
          url: `https://scholar.google.com/scholar?q=${encodeURIComponent(q0)}`,
          label: `Read deeper · ${q0.slice(0, 40)}`,
        };
      } else if (f === 'scene' || f === 'dialogue') {
        fallback = {
          url: `https://www.google.com/search?q=${encodeURIComponent(`${q0} film analysis OR essay -site:wikipedia.org`)}`,
          label: `Read essay · ${q0.slice(0, 40)}`,
        };
      } else {
        fallback = {
          url: `https://www.google.com/search?q=${encodeURIComponent(`${q0} essay OR criticism OR article -site:wikipedia.org`)}`,
          label: `Read article · ${q0.slice(0, 40)}`,
        };
      }
      lruSet(srcMem, key, fallback);
      return fallback;
    })().finally(() => srcInflight.delete(key));

    srcInflight.set(key, job);
    return job;
  }

  async function lookupQuoteContext(rawText) {
    const q = String(rawText || '').replace(/[“”"'`]/g, '').replace(/\s+/g, ' ').trim();
    if (!q || q.length < 6 || q.length > 180) return [];
    // Skip clearly private personal diary entries
    if (/\b(my grandmother|my grandfather|my mom|my dad|yesterday I|last night I|at 2am)\b/i.test(q)) return [];
    const results = [];
    try {
      const wq = `https://en.wikiquote.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`"${q.slice(0, 90)}"`)}&srlimit=3&format=json`;
      const j = await fetchJSON(wq);
      for (const h of (j?.query?.search || []).slice(0, 2)) {
        const snippet = String(h.snippet || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        results.push({ source: 'Wikiquote', title: h.title, snippet: snippet.slice(0, 180) });
      }
    } catch {}
    if (!results.length) {
      try {
        const wp = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${q.slice(0, 80)} video game OR film OR quote`)}&srlimit=3&format=json`;
        const j = await fetchJSON(wp);
        for (const h of (j?.query?.search || []).slice(0, 2)) {
          const snippet = String(h.snippet || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
          results.push({ source: 'Wikipedia', title: h.title, snippet: snippet.slice(0, 180) });
        }
      } catch {}
    }
    return results;
  }

  return { lookup, lookupSource, lookupQuoteContext };
}
