import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { searchWebArticle } from './webSearch.js';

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

const decodeHtml = (s) => String(s || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'film', 'movie', 'book', 'novel', 'poem', 'song', 'scene', 'story', 'work', 'how', 'why', 'what', 'when', 'where', 'your', 'our', 'their', 'not', 'but']);
const tokens = (s) => [...new Set(String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w.length >= 3 && !STOP.has(w)))];
const titleMatches = (query, pageTitle) => {
  const qt = tokens(query);
  const pt = tokens(pageTitle);
  if (!qt.length || !pt.length) return false;
  const overlap = qt.filter((w) => pt.includes(w)).length;
  const need = Math.min(2, qt.length, pt.length);
  return overlap >= need && (overlap / Math.min(qt.length, pt.length) >= 0.5 || overlap >= 2);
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

  const SKIP_HOST = /(^|\.)(wikipedia\.org|arxiv\.org|doi\.org|pubmed\.|ncbi\.nlm\.|springer\.|sciencedirect\.|wiley\.|researchgate\.|academia\.edu|jstor\.org\/stable|pdf$)/i;

  async function searchHackerNews(query) {
    const u = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=6`;
    const json = await fetchJSON(u, 2200);
    const hits = (json?.hits || []).filter((h) => h.title && titleMatches(query, h.title));
    // Prefer real essays/blogs/magazine articles linked from HN, or active HN discussion threads
    for (const h of hits) {
      const title = decodeHtml(h.title).slice(0, 52);
      if (h.url && /^https?:\/\//i.test(h.url) && !/\.pdf(\?|$)/i.test(h.url)) {
        try {
          const host = new URL(h.url).hostname.replace(/^www\./, '');
          if (!SKIP_HOST.test(host)) {
            return { url: h.url, label: `${host} · ${title}` };
          }
        } catch {}
      }
      if (h.objectID && (Number(h.num_comments) || 0) >= 8) {
        return {
          url: `https://news.ycombinator.com/item?id=${h.objectID}`,
          label: `Hacker News thread · ${title}`,
        };
      }
    }
    return null;
  }

  async function searchMagazineWP(siteName, endpoint, query) {
    const u = `${endpoint}?search=${encodeURIComponent(query)}&per_page=3&_fields=title,link`;
    const json = await fetchJSON(u, 2200);
    if (!Array.isArray(json)) return null;
    for (const post of json) {
      const title = decodeHtml(post?.title?.rendered || '');
      const url = post?.link;
      if (url && title && titleMatches(query, title)) {
        return { url, label: `${siteName} · ${title.slice(0, 46)}` };
      }
    }
    return null;
  }

  async function searchArena(query) {
    const u = `https://api.are.na/v2/search?q=${encodeURIComponent(query)}&per=4`;
    const json = await fetchJSON(u, 2200);
    for (const b of (json?.blocks || [])) {
      const bUrl = b?.source?.url;
      const title = decodeHtml(b?.title || b?.generated_title || '');
      if (bUrl && /^https?:\/\//i.test(bUrl) && !/\.pdf(\?|$)/i.test(bUrl) && titleMatches(query, `${title} ${bUrl}`)) {
        try {
          const host = new URL(bUrl).hostname.replace(/^www\./, '');
          if (!SKIP_HOST.test(host)) return { url: bUrl, label: `${host} · ${(title || query).slice(0, 46)}` };
        } catch {}
      }
    }
    for (const ch of (json?.channels || [])) {
      const slug = ch?.slug;
      const userSlug = ch?.user?.slug;
      const title = decodeHtml(ch?.title || '');
      if (slug && userSlug && title && titleMatches(query, title)) {
        return {
          url: `https://www.are.na/${encodeURIComponent(userSlug)}/${encodeURIComponent(slug)}`,
          label: `Are.na channel · ${title.slice(0, 46)}`,
        };
      }
    }
    return null;
  }

  async function searchArchive(query) {
    const u = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=mediatype&rows=4&output=json`;
    const json = await fetchJSON(u, 2200);
    const docs = json?.response?.docs || [];
    for (const d of docs) {
      const title = decodeHtml(Array.isArray(d.title) ? d.title[0] : d.title);
      if (d.identifier && title && titleMatches(query, title)) {
        return {
          url: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
          label: `Internet Archive · ${title.slice(0, 46)}`,
        };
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
        label: `Open Library · ${String(d.title).slice(0, 46)}`,
      };
    }
    return null;
  }

  async function searchOpenAlex(query) {
    const u = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=3&select=title,doi,open_access,primary_location`;
    const json = await fetchJSON(u, 2200);
    const works = (json?.results || []).filter((w) => w.title && titleMatches(query, w.title));
    for (const w of works) {
      const url = w.open_access?.oa_url || w.primary_location?.landing_page_url || w.doi;
      if (url && /^https?:\/\//i.test(url) && !/wikipedia\.org/i.test(url)) {
        return { url, label: `Read essay/paper · ${String(w.title).slice(0, 44)}` };
      }
    }
    return null;
  }

  async function lookupSource({ title = '', source = '', form = '', filter = 'personal' }) {
    const queries = candidateQueries(title, source);
    if (!queries.length) return { url: null, label: '' };
    const f = String(form || '').toLowerCase();
    const flt = ['personal', 'mixed', 'academic'].includes(filter) ? filter : 'personal';
    const key = createHash('sha256').update(`src5|${flt}|${f}|${queries.join('|').toLowerCase()}`).digest('hex').slice(0, 24);
    if (srcMem.has(key)) return srcMem.get(key);
    if (srcInflight.has(key)) return srcInflight.get(key);

    const job = (async () => {
      const q0 = queries[0];
      const qAlt = queries[1] || q0;
      const isFilmish = flt !== 'academic' && (f === 'scene' || f === 'dialogue' || /\b(film|movie|dir\.|cinema|episode|series)\b/i.test(`${source} ${title}`));

      const buildFallback = () => {
        if (flt === 'academic') {
          return {
            url: `https://openalex.org/works?search=${encodeURIComponent(q0)}`,
            label: `Explore papers on OpenAlex · ${q0.slice(0, 36)}`,
          };
        }
        if (isFilmish) {
          return {
            url: `https://letterboxd.com/search/${encodeURIComponent(q0)}/`,
            label: `Explore on Letterboxd · ${q0.slice(0, 38)}`,
          };
        }
        if (f === 'concept') {
          return {
            url: `https://aeon.co/search?q=${encodeURIComponent(q0)}`,
            label: `Read essays on Aeon · ${q0.slice(0, 38)}`,
          };
        }
        if (f === 'moment') {
          return {
            url: `https://www.are.na/search/${encodeURIComponent(q0)}`,
            label: `Explore on Are.na · ${q0.slice(0, 38)}`,
          };
        }
        return {
          url: `https://substack.com/search/${encodeURIComponent(q0)}`,
          label: `Read essays & blogs on Substack · ${q0.slice(0, 36)}`,
        };
      };

      // Fan out in parallel and return the FIRST real hit immediately (hard 650ms cap)
      const tasks = flt === 'academic'
        ? [
            searchOpenAlex(q0),
            searchMagazineWP('JSTOR Daily', 'https://daily.jstor.org/wp-json/wp/v2/posts', q0),
            searchArchive(q0),
            searchOpenLibrary(q0),
          ]
        : [
            searchWebArticle(q0, f).then((r) => (r ? { url: r.url, label: `${r.host} · ${r.title.slice(0, 46)}` } : null)),
            searchMagazineWP('The Marginalian', 'https://www.themarginalian.org/wp-json/wp/v2/posts', q0),
            searchMagazineWP('JSTOR Daily', 'https://daily.jstor.org/wp-json/wp/v2/posts', q0),
            searchMagazineWP('Lit Hub', 'https://lithub.com/wp-json/wp/v2/posts', q0),
            searchHackerNews(q0),
            searchArena(qAlt),
            searchArchive(q0),
            searchOpenLibrary(q0),
            ...(f === 'concept' || flt === 'mixed' ? [searchOpenAlex(q0)] : []),
          ];

      let deadlineTimer;
      const firstHit = await Promise.race([
        Promise.any(
          tasks.map((p) => p.then((r) => {
            if (r && r.url) return r;
            throw new Error('empty');
          }))
        ).catch(() => null),
        new Promise((resolve) => {
          deadlineTimer = setTimeout(() => resolve(null), 650);
        }),
      ]).finally(() => clearTimeout(deadlineTimer));

      const result = firstHit || buildFallback();
      lruSet(srcMem, key, result);
      return result;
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
