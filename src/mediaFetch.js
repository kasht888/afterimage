import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { searchWebArticle } from './webSearch.js';

const UA = 'AfterimageReader/1.0 (+https://afterimage.web.app; mailto:hello@afterimage.web.app)';
const CONTACT_MAIL = 'hello@afterimage.web.app';

const cleanQuery = (s) => String(s || '')
  .replace(/\[External[^\]]*\]/gi, '')
  .replace(/[↑↓←→]\s*(Deeper|Closer|Kin|Stranger)\s+of\s+.*$/i, '')
  .replace(/\b(Principle|Real-world specimen|Cultural lineage|Execution flip|Dialogue|External)\b/gi, '')
  .replace(/[“”"'`]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const stripParensYear = (s) => String(s || '')
  .replace(/\(\s*(?:dir\.?|directed by|ed\.?|trans\.?)?\s*[^)]*\d{4}[^)]*\)/gi, '')
  .replace(/\(\s*\d{4}[^)]*\)/g, '')
  .replace(/\s+/g, ' ')
  .trim();

function candidateQueries(title, source) {
  const out = [];
  const srcRaw = cleanQuery(source);
  const srcNoYr = stripParensYear(srcRaw);
  const ttl = stripParensYear(cleanQuery(title));

  // Prefer the concrete named work from "Author, Work Title (Year)" or "Work Title (dir. Name, Year)"
  if (srcNoYr && srcNoYr.length >= 3) {
    const parts = srcNoYr.split(/[,|—–·]/).map((p) => p.trim()).filter((p) => p.length >= 3);
    if (parts.length >= 2) {
      // Second part is usually the work title ("Gaston Bachelard, The Poetics of Space")
      out.push(parts[1]);
      out.push(`${parts[1]} ${parts[0]}`);
      out.push(parts[0]);
    }
    out.push(srcNoYr);
  }
  if (ttl && ttl.length >= 3) {
    out.push(ttl);
  }
  // Keep concise queries first and deduplicate case-insensitively
  const seen = new Set();
  const deduped = [];
  for (const q of out) {
    const norm = q.replace(/\s+/g, ' ').trim().slice(0, 96);
    if (norm.length < 3) continue;
    const k = norm.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    deduped.push(norm);
  }
  return deduped.slice(0, 4);
}

async function fetchJSON(url, timeoutMs = 3000) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      Accept: 'application/json',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  return res.json();
}

async function fetchText(url, timeoutMs = 3000) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      Accept: 'application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.5',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return '';
  return res.text();
}

const decodeHtml = (s) => String(s || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => {
    const cp = Number(n);
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
  })
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
    const cp = parseInt(h, 16);
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
  })
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&hellip;/g, '…').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
  .replace(/\s+/g, ' ')
  .trim();

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about',
  'film', 'movie', 'book', 'novel', 'poem', 'song', 'scene', 'story', 'work', 'essay',
  'how', 'why', 'what', 'when', 'where', 'your', 'our', 'their', 'not', 'but', 'its',
  'dir', 'directed', 'chapter', 'edition', 'vol', 'part',
]);
const tokens = (s) => [...new Set(
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP.has(w))
)];

const titleMatches = (query, pageTitle) => {
  const qt = tokens(query);
  const pt = tokens(pageTitle);
  if (!qt.length || !pt.length) return false;
  const overlap = qt.filter((w) => pt.includes(w)).length;
  if (qt.length === 1) return overlap === 1 && pt.length <= 5;
  const need = Math.min(2, qt.length, pt.length);
  return overlap >= need && (overlap / Math.min(qt.length, pt.length) >= 0.5 || overlap >= 2);
};

const normUrl = (u) => {
  try {
    const parsed = new URL(String(u || '').trim());
    parsed.hash = '';
    return parsed.href.replace(/\/$/, '').toLowerCase();
  } catch {
    return String(u || '').trim().toLowerCase();
  }
};

const isSearchUrl = (u) => /(?:^|\/\/|\.)(google\.[^/]+\/search|bing\.com\/search|duckduckgo\.com\/\?|substack\.com\/search|letterboxd\.com\/search|aeon\.co\/search|are\.na\/search|openalex\.org\/works\?search=)/i.test(String(u || ''));

const isWikipediaUrl = (u) => /(?:^|\/\/|\.)(wikipedia\.org|wikimedia\.org|wikiquote\.org|wiktionary\.org|wikidata\.org)/i.test(String(u || ''));

const BAD_TITLE_RE = /\b(404|not found|page not found|access denied|just a moment|attention required|domain for sale|parked domain|forbidden|error)\b/i;

// Verify that third-party links (HN / Are.na / OpenAlex / Serper / Tavily) are alive and readable.
const LIVE_CACHE = new Map();
async function verifyReachable(url, timeoutMs = 1500) {
  if (!url || !/^https?:\/\//i.test(url) || isSearchUrl(url) || isWikipediaUrl(url) || /\.pdf(\?|$)/i.test(url)) return false;
  const k = normUrl(url);
  if (LIVE_CACHE.has(k)) return LIVE_CACHE.get(k);
  let ok = false;
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) {
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      ok = !ct || ct.includes('html') || ct.includes('xhtml') || ct.includes('text/plain');
    } else if (res.status === 405 || res.status === 403 || res.status === 400) {
      const g = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml;q=0.9',
          'Accept-Language': 'en-US,en;q=0.9',
          Range: 'bytes=0-4096',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (g.ok) {
        const chunk = (await g.text()).slice(0, 4096);
        const tt = (chunk.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
        const ct = String(g.headers.get('content-type') || '').toLowerCase();
        ok = (!ct || ct.includes('html') || ct.includes('text/plain')) && !BAD_TITLE_RE.test(decodeHtml(tt));
      }
    }
  } catch {
    ok = false;
  }
  if (LIVE_CACHE.size > 400) LIVE_CACHE.delete(LIVE_CACHE.keys().next().value);
  LIVE_CACHE.set(k, ok);
  return ok;
}

async function searchWikipediaImage(query) {
  const sUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json`;
  const sJson = await fetchJSON(sUrl, 2600);
  const hits = (sJson?.query?.search || []).filter((h) => titleMatches(query, h.title));
  if (!hits.length) return null;

  const titles = hits.map((h) => h.title).join('|');
  const pUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles)}&prop=pageimages|info&pithumbsize=640&inprop=url&format=json`;
  const pJson = await fetchJSON(pUrl, 2600);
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
  const cJson = await fetchJSON(cUrl, 2600);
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
  const srcMiss = new Map(); // short-TTL negative cache so transient slowness never poisons permanently
  const srcInflight = new Map();

  const SKIP_EXT_HOST = /(^|\.)(wikipedia\.org|wikimedia\.org|wikiquote\.org|wiktionary\.org|wikidata\.org|arxiv\.org|doi\.org|pubmed\.|ncbi\.nlm\.|springer\.|sciencedirect\.|wiley\.|researchgate\.|academia\.edu|jstor\.org\/stable)/i;

  const isExcluded = (url, excludeSet) => (
    !url || isWikipediaUrl(url) || isSearchUrl(url) || Boolean(excludeSet && excludeSet.has(normUrl(url)))
  );

  // Actual articles linked from Hacker News stories (never Wikipedia)
  async function searchHackerNewsArticles(query, excludeSet) {
    const u = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=8`;
    const json = await fetchJSON(u, 2200);
    const hits = (json?.hits || []).filter((h) => h.title && titleMatches(query, h.title));
    for (const h of hits) {
      const title = decodeHtml(h.title).slice(0, 52);
      if (h.url && /^https?:\/\//i.test(h.url) && !/\.pdf(\?|$)/i.test(h.url) && !isExcluded(h.url, excludeSet)) {
        try {
          const host = new URL(h.url).hostname.replace(/^www\./, '');
          if (!SKIP_EXT_HOST.test(host) && (await verifyReachable(h.url, 1500))) {
            return { url: h.url, label: `${host} · ${title}`, verified: true, kind: 'article' };
          }
        } catch {}
      }
    }
    return null;
  }

  // Hacker News community forum discussions (primary match or broader discussion fallback)
  async function searchHackerNewsForum(queries, excludeSet) {
    for (const q of queries.slice(0, 2)) {
      const u = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=8`;
      const json = await fetchJSON(u, 2200);
      const hits = json?.hits || [];
      // Prefer strict title match with real discussion
      for (const h of hits) {
        if (!h.objectID || !h.title) continue;
        if (!titleMatches(q, h.title)) continue;
        if ((Number(h.num_comments) || 0) < 3) continue;
        const threadUrl = `https://news.ycombinator.com/item?id=${h.objectID}`;
        if (isExcluded(threadUrl, excludeSet)) continue;
        return { url: threadUrl, label: `Hacker News Forum · ${decodeHtml(h.title).slice(0, 48)}`, verified: true, kind: 'forum' };
      }
      // Broader forum match: distinctive token overlap + active thread
      const qToks = tokens(q);
      for (const h of hits) {
        if (!h.objectID || !h.title) continue;
        if ((Number(h.num_comments) || 0) < 6) continue;
        const hToks = tokens(`${h.title} ${h.story_text || ''}`);
        const hitCount = qToks.filter((w) => hToks.includes(w)).length;
        if (hitCount < Math.min(2, qToks.length) && !(qToks.length === 1 && hitCount === 1)) continue;
        const threadUrl = `https://news.ycombinator.com/item?id=${h.objectID}`;
        if (isExcluded(threadUrl, excludeSet)) continue;
        return { url: threadUrl, label: `Hacker News Forum · ${decodeHtml(h.title).slice(0, 48)}`, verified: true, kind: 'forum' };
      }
    }
    return null;
  }

  const SE_LABELS = {
    movies: 'Movies & TV Forum',
    literature: 'Literature Forum',
    philosophy: 'Philosophy Forum',
    psychology: 'Psychology Forum',
    history: 'History Forum',
    music: 'Music Forum',
    scifi: 'Sci-Fi & Fantasy Forum',
    english: 'Language Forum',
  };

  async function searchStackExchangeSite(site, query, excludeSet) {
    const u = `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(query)}&answers=1&pagesize=4&site=${encodeURIComponent(site)}`;
    const json = await fetchJSON(u, 2400);
    const items = json?.items || [];
    const qToks = tokens(query);
    let fallback = null;
    for (const it of items) {
      const title = decodeHtml(it?.title || '');
      const url = it?.link;
      if (!url || !title || isExcluded(url, excludeSet)) continue;
      const label = `${SE_LABELS[site] || 'Stack Exchange'} · ${title.slice(0, 46)}`;
      if (titleMatches(query, title)) {
        return { url, label, verified: true, kind: 'forum' };
      }
      if (!fallback && (Number(it.answer_count) || 0) >= 1) {
        const tagText = Array.isArray(it.tags) ? it.tags.join(' ') : '';
        const combined = tokens(`${title} ${tagText}`);
        const overlap = qToks.filter((w) => combined.includes(w)).length;
        if (overlap >= Math.min(2, qToks.length) || (overlap >= 1 && (Number(it.score) || 0) >= 3)) {
          fallback = { url, label, verified: true, kind: 'forum' };
        }
      }
    }
    return fallback;
  }

  function pickStackExchangeSites(form, query) {
    const f = String(form || '').toLowerCase();
    const ql = String(query || '').toLowerCase();
    if (f === 'scene' || f === 'dialogue' || /\b(film|movie|cinema|dir\.|director|shot|screenplay|actor|wong kar|kurosawa|tarkovsky|bergman|hitchcock)\b/i.test(ql)) {
      return ['movies', 'literature', 'scifi'];
    }
    if (f === 'concept' || /\b(phenomenolog|epistemolog|philosoph|aesthet|ontolog|existential|ethic|consciousness|perception|memory|cognition|psycholog)\b/i.test(ql)) {
      return ['philosophy', 'psychology', 'literature'];
    }
    return ['literature', 'philosophy', 'movies', 'history'];
  }

  async function searchMagazineWP(siteName, endpoint, query, excludeSet) {
    const u = `${endpoint}?search=${encodeURIComponent(query)}&per_page=4&_fields=title,link,excerpt`;
    const json = await fetchJSON(u, 2600);
    if (!Array.isArray(json)) return null;
    let excerptHit = null;
    for (const post of json) {
      const title = decodeHtml(post?.title?.rendered || '');
      const excerpt = decodeHtml(post?.excerpt?.rendered || '');
      const url = post?.link;
      if (!url || !title || isExcluded(url, excludeSet)) continue;
      if (titleMatches(query, title)) {
        return { url, label: `${siteName} · ${title.slice(0, 48)}`, verified: true, kind: 'article' };
      }
      if (!excerptHit && excerpt && titleMatches(query, `${title} ${excerpt}`)) {
        excerptHit = { url, label: `${siteName} · ${title.slice(0, 48)}`, verified: true, kind: 'article' };
      }
    }
    return excerptHit;
  }

  async function searchArena(query, excludeSet) {
    const u = `https://api.are.na/v2/search?q=${encodeURIComponent(query)}&per=4`;
    const json = await fetchJSON(u, 2200);
    for (const ch of (json?.channels || [])) {
      const slug = ch?.slug;
      const userSlug = ch?.user?.slug;
      const title = decodeHtml(ch?.title || '');
      if (slug && userSlug && title && titleMatches(query, title)) {
        const url = `https://www.are.na/${encodeURIComponent(userSlug)}/${encodeURIComponent(slug)}`;
        if (!isExcluded(url, excludeSet)) {
          return { url, label: `Are.na · ${title.slice(0, 48)}`, verified: true, kind: 'arena' };
        }
      }
    }
    for (const b of (json?.blocks || [])) {
      const bUrl = b?.source?.url;
      const title = decodeHtml(b?.title || b?.generated_title || '');
      if (bUrl && /^https?:\/\//i.test(bUrl) && !/\.pdf(\?|$)/i.test(bUrl) && !isExcluded(bUrl, excludeSet) && titleMatches(query, `${title} ${bUrl}`)) {
        try {
          const host = new URL(bUrl).hostname.replace(/^www\./, '');
          if (!SKIP_EXT_HOST.test(host) && (await verifyReachable(bUrl, 1500))) {
            return { url: bUrl, label: `${host} · ${(title || query).slice(0, 46)}`, verified: true, kind: 'article' };
          }
        } catch {}
      }
    }
    return null;
  }

  async function searchArchive(query, excludeSet) {
    const u = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=mediatype&rows=4&output=json`;
    const json = await fetchJSON(u, 2400);
    const docs = json?.response?.docs || [];
    for (const d of docs) {
      const title = decodeHtml(Array.isArray(d.title) ? d.title[0] : d.title);
      if (d.identifier && title && titleMatches(query, title)) {
        const url = `https://archive.org/details/${encodeURIComponent(d.identifier)}`;
        if (!isExcluded(url, excludeSet)) {
          return { url, label: `Internet Archive · ${title.slice(0, 46)}`, verified: true, kind: 'archive' };
        }
      }
    }
    return null;
  }

  async function searchOpenLibrary(query, excludeSet) {
    const u = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=3&fields=key,title,author_name`;
    const json = await fetchJSON(u, 2800);
    const docs = (json?.docs || []).filter((d) => d.key && d.title && titleMatches(query, d.title));
    for (const d of docs) {
      const url = `https://openlibrary.org${d.key}`;
      if (!isExcluded(url, excludeSet)) {
        return { url, label: `Open Library · ${String(d.title).slice(0, 46)}`, verified: true, kind: 'openlibrary' };
      }
    }
    return null;
  }

  async function searchOpenAlex(query, excludeSet) {
    const u = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=4&mailto=${encodeURIComponent(CONTACT_MAIL)}&select=id,title,doi,open_access,primary_location,abstract_inverted_index`;
    const json = await fetchJSON(u, 2600);
    const works = (json?.results || []).filter((w) => w.title && titleMatches(query, w.title));
    for (const w of works) {
      // Prefer OpenAlex work page directly when it has an abstract (reliable in-app reading!)
      const wid = String(w.id || '').match(/W\d+/)?.[0];
      if (wid && w.abstract_inverted_index) {
        const oaUrl = `https://openalex.org/${wid}`;
        if (!isExcluded(oaUrl, excludeSet)) {
          return { url: oaUrl, label: `Paper · ${String(w.title).slice(0, 50)}`, verified: true, kind: 'openalex' };
        }
      }
      const extUrl = w.open_access?.oa_url || w.primary_location?.landing_page_url || w.doi;
      if (extUrl && /^https?:\/\//i.test(extUrl) && !/\.pdf(\?|$)/i.test(extUrl) && !isExcluded(extUrl, excludeSet)) {
        if (await verifyReachable(extUrl, 1500)) {
          return { url: extUrl, label: `Paper · ${String(w.title).slice(0, 50)}`, verified: true, kind: 'article' };
        }
      }
    }
    return null;
  }

  async function searchArxiv(query, excludeSet) {
    const u = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&max_results=3`;
    const xml = await fetchText(u, 2200);
    if (!xml) return null;
    const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    for (const e of entries) {
      const rawId = (e.match(/<id>([^<]+)<\/id>/) || [])[1] || '';
      const rawTitle = decodeHtml((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
      const id = rawId.replace(/^http:\/\//i, 'https://').replace(/v\d+$/, '');
      if (id && rawTitle && titleMatches(query, rawTitle) && !isExcluded(id, excludeSet)) {
        return { url: id, label: `arXiv · ${rawTitle.slice(0, 50)}`, verified: true, kind: 'arxiv' };
      }
    }
    return null;
  }

  async function searchCrossref(query, excludeSet) {
    const u = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=3&mailto=${encodeURIComponent(CONTACT_MAIL)}&select=title,URL,DOI,abstract`;
    const json = await fetchJSON(u, 2800);
    const items = json?.message?.items || [];
    for (const it of items) {
      const title = decodeHtml(Array.isArray(it.title) ? it.title[0] : it.title);
      const url = it.URL || (it.DOI ? `https://doi.org/${it.DOI}` : '');
      if (url && title && titleMatches(query, title) && !isExcluded(url, excludeSet)) {
        if (await verifyReachable(url, 1500)) {
          return { url, label: `Journal · ${title.slice(0, 48)}`, verified: true, kind: 'article' };
        }
      }
    }
    return null;
  }

  const firstLive = (promises) => Promise.any(
    promises.map((p) => p.then((r) => {
      if (r && r.url) return r;
      throw new Error('empty');
    }))
  ).catch(() => null);

  async function lookupSource({ title = '', source = '', form = '', filter = 'open', exclude = [] } = {}) {
    const queries = candidateQueries(title, source);
    if (!queries.length) return { url: null, label: '', verified: false };
    const f = String(form || '').toLowerCase();
    const flt = filter === 'academic' ? 'academic' : 'open';
    const excludeList = Array.isArray(exclude) ? exclude.map(normUrl).filter(Boolean) : [];
    const excludeSet = excludeList.length ? new Set(excludeList) : null;
    const key = createHash('sha256')
      .update(`src7|${flt}|${f}|${queries.join('|').toLowerCase()}|${excludeList.sort().join(',')}`)
      .digest('hex')
      .slice(0, 24);

    if (srcMem.has(key)) return srcMem.get(key);
    const missAt = srcMiss.get(key);
    if (missAt && Date.now() - missAt < 60_000) return { url: null, label: '', verified: false };
    if (srcInflight.has(key)) return srcInflight.get(key);

    const job = (async () => {
      const q0 = queries[0];
      const qAlt = queries[1] || q0;
      const seSites = pickStackExchangeSites(f, `${q0} ${source}`);

      // Tier 1: Direct essays, magazine articles, linked web articles, curated Are.na essays, papers
      const primaryTasks = flt === 'academic'
        ? [
            searchArxiv(q0, excludeSet),
            searchOpenAlex(q0, excludeSet),
            searchMagazineWP('JSTOR Daily', 'https://daily.jstor.org/wp-json/wp/v2/posts', q0, excludeSet),
            searchMagazineWP('IEP', 'https://iep.utm.edu/wp-json/wp/v2/posts', q0, excludeSet),
            searchCrossref(q0, excludeSet),
            searchOpenLibrary(q0, excludeSet),
            searchArchive(q0, excludeSet),
          ]
        : [
            searchWebArticle(q0, f).then(async (r) => {
              if (!r?.url || isExcluded(r.url, excludeSet)) return null;
              if (!(await verifyReachable(r.url, 1500))) return null;
              return { url: r.url, label: `${r.host} · ${r.title.slice(0, 46)}`, verified: true, kind: 'article' };
            }),
            searchHackerNewsArticles(q0, excludeSet),
            searchMagazineWP('The Marginalian', 'https://www.themarginalian.org/wp-json/wp/v2/posts', q0, excludeSet),
            searchMagazineWP('JSTOR Daily', 'https://daily.jstor.org/wp-json/wp/v2/posts', q0, excludeSet),
            searchMagazineWP('Lit Hub', 'https://lithub.com/wp-json/wp/v2/posts', q0, excludeSet),
            searchMagazineWP('The Point', 'https://thepointmag.com/wp-json/wp/v2/posts', q0, excludeSet),
            ...(f === 'scene' || f === 'dialogue'
              ? [searchMagazineWP('Bright Wall/Dark Room', 'https://www.brightwalldarkroom.com/wp-json/wp/v2/posts', q0, excludeSet)]
              : [
                  searchMagazineWP('Colossal', 'https://www.thisiscolossal.com/wp-json/wp/v2/posts', q0, excludeSet),
                  searchMagazineWP('Real Life', 'https://reallifemag.com/wp-json/wp/v2/posts', q0, excludeSet),
                ]),
            ...(f === 'concept'
              ? [
                  searchMagazineWP('Quanta Magazine', 'https://www.quantamagazine.org/wp-json/wp/v2/posts', q0, excludeSet),
                  searchOpenAlex(q0, excludeSet),
                ]
              : [searchMagazineWP('n+1', 'https://www.nplusonemag.com/wp-json/wp/v2/posts', q0, excludeSet)]),
            searchArena(qAlt, excludeSet),
          ];

      // Tier 2 (runs in parallel): Real forums (Stack Exchange, Hacker News threads) + books/archives.
      // Wikipedia is strictly excluded from Read More.
      const forumAndArchiveTasks = [
        ...seSites.slice(0, 3).map((site) => searchStackExchangeSite(site, q0, excludeSet)),
        searchHackerNewsForum(queries, excludeSet),
        searchArchive(q0, excludeSet),
        searchOpenLibrary(q0, excludeSet),
      ];

      const primaryPromise = firstLive(primaryTasks);
      const secondaryPromise = firstLive(forumAndArchiveTasks);

      let result = null;
      let t1;
      const fastPrimary = await Promise.race([
        primaryPromise,
        new Promise((resolve) => { t1 = setTimeout(() => resolve(null), 1300); }),
      ]).finally(() => clearTimeout(t1));

      if (fastPrimary?.url && !isWikipediaUrl(fastPrimary.url)) {
        result = fastPrimary;
      } else {
        // Wait for whichever real article or forum thread resolves first within total ~2.9s window
        let t2;
        result = await Promise.race([
          firstLive([primaryPromise, secondaryPromise]),
          new Promise((resolve) => { t2 = setTimeout(() => resolve(null), 1600); }),
        ]).finally(() => clearTimeout(t2));
      }

      // Only cache verified live non-Wikipedia hits permanently; never poison cache with misses!
      if (result?.url && !isWikipediaUrl(result.url)) {
        lruSet(srcMem, key, result);
        return result;
      }
      if (srcMiss.size > 300) srcMiss.delete(srcMiss.keys().next().value);
      srcMiss.set(key, Date.now());
      return { url: null, label: '', verified: false };
    })().finally(() => srcInflight.delete(key));

    srcInflight.set(key, job);
    return job;
  }

  async function lookupQuoteContext(rawText) {
    const q = String(rawText || '').replace(/[“”"'`]/g, '').replace(/\s+/g, ' ').trim();
    if (!q || q.length < 6 || q.length > 180) return [];
    if (/\b(my grandmother|my grandfather|my mom|my dad|yesterday I|last night I|at 2am)\b/i.test(q)) return [];
    const results = [];
    try {
      const wq = `https://en.wikiquote.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`"${q.slice(0, 90)}"`)}&srlimit=3&format=json`;
      const j = await fetchJSON(wq, 2400);
      for (const h of (j?.query?.search || []).slice(0, 2)) {
        const snippet = String(h.snippet || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        results.push({ source: 'Wikiquote', title: h.title, snippet: snippet.slice(0, 180) });
      }
    } catch {}
    if (!results.length) {
      try {
        const wp = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${q.slice(0, 80)} video game OR film OR quote`)}&srlimit=3&format=json`;
        const j = await fetchJSON(wp, 2400);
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
