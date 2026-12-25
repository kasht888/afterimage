// Zero-dependency SSRF-safe Reader Mode extractor for in-app reading of Closer / Read More links.
// Uses native JSON/Atom APIs for Stack Exchange forums, Hacker News, Are.na channels, OpenAlex,
// arXiv, Open Library, and Internet Archive; rejects Wikipedia & blank search pages and
// auto-recovers to verified real articles or forum discussions.

const CACHE = new Map();
const MAX_CACHE = 80;
const MAX_BYTES = 1_500_000;
const UA = 'AfterimageReader/1.0 (+https://afterimage.web.app; mailto:hello@afterimage.web.app)';
const CONTACT_MAIL = 'hello@afterimage.web.app';

const PRIVATE_HOST_RE = /^(localhost|0\.0\.0\.0|::1|\[::1\]|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i;
const INTERNAL_SUFFIX_RE = /\.(local|internal|localhost|lan|home\.arpa)$/i;

const SEARCH_URL_RE = /(?:^|\/\/|\.)(google\.[^/]+\/search|bing\.com\/search|duckduckgo\.com\/\?|search\.yahoo\.com|substack\.com\/search|letterboxd\.com\/search|aeon\.co\/search|are\.na\/search|openalex\.org\/works\?search=)/i;
const WIKI_URL_RE = /(?:^|\/\/|\.)(wikipedia\.org|wikimedia\.org|wikiquote\.org|wiktionary\.org|wikidata\.org)/i;
const BOT_OR_DEAD_TITLE_RE = /^(just a moment|attention required|access denied|403 forbidden|404 not found|page not found|error 404|not found|robot check|security check|please verify|sign in to continue|verify you are human)/i;

function extractTopicFromWikiUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.pathname.startsWith('/wiki/')) {
      return decodeURIComponent(u.pathname.slice(6)).replace(/_/g, ' ').replace(/\([^)]*\)$/, '').trim();
    }
    const sq = u.searchParams.get('search') || u.searchParams.get('title') || '';
    return decodeURIComponent(sq).replace(/_/g, ' ').trim();
  } catch {
    return '';
  }
}

function isSafeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const h = u.hostname.toLowerCase();
    if (!h || !h.includes('.') || PRIVATE_HOST_RE.test(h) || INTERNAL_SUFFIX_RE.test(h)) return null;
    return u;
  } catch {
    return null;
  }
}

const decodeEntities = (s) => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => {
    const cp = Number(n);
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
  })
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
    const cp = parseInt(h, 16);
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
  })
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&quot;/gi, '"')
  .replace(/&apos;|&#039;/gi, "'")
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&mdash;/gi, '—')
  .replace(/&ndash;/gi, '–')
  .replace(/&hellip;/gi, '…')
  .replace(/&middot;/gi, '·')
  .replace(/&bull;/gi, '•')
  .replace(/&copy;/gi, '©')
  .replace(/&trade;/gi, '™')
  .replace(/&rsquo;|&lsquo;/gi, '’')
  .replace(/&rdquo;|&ldquo;/gi, '”')
  .replace(/\s+/g, ' ')
  .trim();

const stripTags = (html) => decodeEntities(String(html || '').replace(/<[^>]+>/g, ' '));

function pickMeta(html, names) {
  for (const name of names) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`, 'i');
    const m = html.match(re1) || html.match(re2);
    if (m && m[1]) return decodeEntities(m[1]);
  }
  return '';
}

function extractBlocks(html) {
  let scope = html;
  const artMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)
    || html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (artMatch && artMatch[1] && artMatch[1].length > 400) {
    scope = artMatch[1];
  }
  scope = scope
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe|button)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  const blocks = [];
  const seen = new Set();
  const re = /<(p|blockquote|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(scope)) !== null && blocks.length < 48) {
    const tag = m[1].toLowerCase();
    const text = stripTags(m[2]);
    if (!text) continue;
    const minLen = tag === 'h2' || tag === 'h3' ? 8 : 38;
    if (text.length < minLen) continue;
    if (/^(cookie|accept all|subscribe|sign in|log in|privacy policy|terms of service|advertisement|all rights reserved|enable javascript|please enable cookies)/i.test(text)) continue;
    const key = text.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    blocks.push({ tag, text: text.slice(0, 1200) });
  }
  return blocks;
}

async function fetchJson(url, timeoutMs = 4500) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  return res.json();
}

function splitPlainTextBlocks(text, maxBlocks = 32) {
  const blocks = [];
  const parts = String(text || '').split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts) {
    if (blocks.length >= maxBlocks) break;
    const h = p.match(/^={2,4}\s*(.+?)\s*={2,4}$/);
    if (h && h[1]) {
      if (/^(see also|references|external links|further reading|notes|bibliography|sources)$/i.test(h[1].trim())) break;
      blocks.push({ tag: 'h2', text: h[1].trim().slice(0, 120) });
      continue;
    }
    if (p.length >= 28) blocks.push({ tag: 'p', text: p.slice(0, 1200) });
  }
  return blocks;
}

function reconstructAbstract(idx) {
  if (!idx || typeof idx !== 'object') return '';
  const words = [];
  for (const [word, positions] of Object.entries(idx)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (Number.isInteger(pos) && pos >= 0 && pos < 600) words[pos] = word;
    }
  }
  return words.filter(Boolean).join(' ').trim();
}

// ── Native API Readers (zero HTML scraping brittleness) ───────────────────────

function htmlBodyToBlocks(html, maxBlocks = 14) {
  const blocks = [];
  const clean = String(html || '').replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const re = /<(p|blockquote|li|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(clean)) !== null && blocks.length < maxBlocks) {
    const rawTag = m[1].toLowerCase();
    const tag = rawTag === 'blockquote' ? 'blockquote' : (rawTag === 'h2' || rawTag === 'h3' ? 'h2' : 'p');
    const text = stripTags(m[2]);
    if (text.length >= 20) blocks.push({ tag, text: text.slice(0, 1200) });
  }
  if (!blocks.length) {
    const plain = stripTags(clean);
    if (plain.length >= 24) blocks.push({ tag: 'p', text: plain.slice(0, 1200) });
  }
  return blocks;
}

const SE_SITE_NAMES = {
  movies: 'Movies & TV Stack Exchange',
  literature: 'Literature Stack Exchange',
  philosophy: 'Philosophy Stack Exchange',
  psychology: 'Psychology Stack Exchange',
  history: 'History Stack Exchange',
  music: 'Music Stack Exchange',
  scifi: 'Sci-Fi & Fantasy Stack Exchange',
  english: 'English Language Stack Exchange',
};

async function readStackExchange(u) {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  const hostMatch = host.match(/^([a-z0-9-]+)\.stackexchange\.com$/);
  if (!hostMatch) return null;
  const site = hostMatch[1];
  const qMatch = u.pathname.match(/^\/(?:questions|q)\/(\d+)/);
  if (!qMatch) return null;
  const qid = qMatch[1];

  const [qJson, aJson] = await Promise.all([
    fetchJson(`https://api.stackexchange.com/2.3/questions/${qid}?site=${encodeURIComponent(site)}&filter=withbody`),
    fetchJson(`https://api.stackexchange.com/2.3/questions/${qid}/answers?order=desc&sort=votes&pagesize=3&site=${encodeURIComponent(site)}&filter=withbody`),
  ]);
  const q = qJson?.items?.[0];
  if (!q || !q.title) {
    return { ok: true, mode: 'dead', status: 404, url: u.href, host, title: SE_SITE_NAMES[site] || host, site: SE_SITE_NAMES[site] || host, author: '', description: '', image: '', blocks: [] };
  }
  const title = decodeEntities(q.title);
  const siteName = SE_SITE_NAMES[site] || `${site} Stack Exchange`;
  const blocks = [];
  const qBlocks = htmlBodyToBlocks(q.body, 8);
  if (qBlocks.length) {
    blocks.push({ tag: 'h2', text: `Question${q.owner?.display_name ? ` · ${decodeEntities(q.owner.display_name)}` : ''}` });
    blocks.push(...qBlocks);
  }
  const answers = Array.isArray(aJson?.items) ? aJson.items : [];
  for (let i = 0; i < answers.length && blocks.length < 36; i++) {
    const a = answers[i];
    const aBlocks = htmlBodyToBlocks(a.body, 10);
    if (!aBlocks.length) continue;
    const who = a.owner?.display_name ? decodeEntities(a.owner.display_name) : 'Community answer';
    const badge = a.is_accepted ? 'Accepted answer' : `Answer (${a.score ?? 0} votes)`;
    blocks.push({ tag: 'h2', text: `${badge} · ${who}` });
    blocks.push(...aBlocks);
  }
  return {
    ok: true,
    mode: blocks.length >= 2 ? 'article' : 'preview',
    url: q.link || u.href,
    host,
    title: title.slice(0, 180),
    site: siteName,
    author: decodeEntities(q.owner?.display_name || '').slice(0, 80),
    description: qBlocks[0]?.text?.slice(0, 320) || `${answers.length} community answers on ${siteName}`,
    image: '',
    blocks,
  };
}

async function readArxiv(u) {
  const m = u.pathname.match(/^\/(?:abs|pdf|html)\/([^/?#]+?)(?:\.pdf)?$/i);
  if (!/^(?:export\.)?arxiv\.org$/i.test(u.hostname.replace(/^www\./, '')) || !m) return null;
  const id = m[1];
  const res = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;
  const xml = await res.text();
  const entry = (xml.match(/<entry>[\s\S]*?<\/entry>/) || [])[0] || '';
  if (!entry) return null;
  const title = decodeEntities((entry.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
  const summary = decodeEntities((entry.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1] || '');
  const published = ((entry.match(/<published>(\d{4}-\d{2}-\d{2})/) || [])[1] || '');
  const authors = [...entry.matchAll(/<name>([^<]+)<\/name>/g)].map((x) => decodeEntities(x[1])).slice(0, 6);
  const absUrl = `https://arxiv.org/abs/${id}`;
  const blocks = [];
  if (published) blocks.push({ tag: 'p', text: `Published ${published}${authors.length ? ` · ${authors.join(', ')}` : ''}` });
  if (summary) blocks.push({ tag: 'p', text: summary.slice(0, 1200) });
  return {
    ok: true,
    mode: summary ? 'article' : 'preview',
    url: absUrl,
    host: 'arxiv.org',
    title: title.slice(0, 180) || id,
    site: 'arXiv',
    author: authors.slice(0, 3).join(', ').slice(0, 80),
    description: summary.slice(0, 340),
    image: '',
    blocks,
  };
}

async function readOpenLibrary(u) {
  if (!/openlibrary\.org$/i.test(u.hostname.replace(/^www\./, ''))) return null;
  const m = u.pathname.match(/^\/(works|books)\/(OL\w+)/i);
  if (!m) return null;
  let data = await fetchJson(`https://openlibrary.org/${m[1]}/${m[2]}.json`);
  if (!data) return { ok: true, mode: 'dead', status: 404, url: u.href, host: 'openlibrary.org', title: 'Open Library', site: 'Open Library', author: '', description: '', image: '', blocks: [] };
  if (m[1].toLowerCase() === 'books' && data.works?.[0]?.key) {
    const work = await fetchJson(`https://openlibrary.org${data.works[0].key}.json`);
    if (work) data = { ...work, covers: data.covers || work.covers, first_publish_date: work.first_publish_date || data.publish_date };
  }
  const desc = typeof data.description === 'string' ? data.description : (data.description?.value || '');
  const cleanDesc = decodeEntities(desc);
  const subjects = Array.isArray(data.subjects) ? data.subjects.slice(0, 10).join(', ') : '';
  const coverId = Array.isArray(data.covers) && data.covers.find((c) => Number(c) > 0);
  const blocks = [];
  if (data.first_publish_date) blocks.push({ tag: 'p', text: `First published: ${data.first_publish_date}` });
  if (cleanDesc) blocks.push(...splitPlainTextBlocks(cleanDesc, 16));
  if (subjects) blocks.push({ tag: 'p', text: `Subjects: ${subjects}` });
  return {
    ok: true,
    mode: blocks.length >= 2 || cleanDesc.length >= 60 ? 'article' : 'preview',
    url: u.href,
    host: 'openlibrary.org',
    title: String(data.title || 'Book').slice(0, 180),
    site: 'Open Library',
    author: '',
    description: cleanDesc.slice(0, 340),
    image: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : '',
    blocks,
  };
}

async function readArchive(u) {
  if (!/archive\.org$/i.test(u.hostname.replace(/^www\./, ''))) return null;
  const m = u.pathname.match(/^\/details\/([^/?#]+)/i);
  if (!m) return null;
  const id = decodeURIComponent(m[1]);
  const j = await fetchJson(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  const md = j?.metadata;
  if (!md) return { ok: true, mode: 'dead', status: 404, url: u.href, host: 'archive.org', title: id, site: 'Internet Archive', author: '', description: '', image: '', blocks: [] };
  const title = decodeEntities(Array.isArray(md.title) ? md.title[0] : md.title || id);
  const creator = decodeEntities(Array.isArray(md.creator) ? md.creator.join(', ') : md.creator || '');
  const rawDesc = Array.isArray(md.description) ? md.description.join('\n\n') : (md.description || '');
  const desc = stripTags(String(rawDesc).replace(/<\/?(p|br|div)\b[^>]*>/gi, '\n'));
  const blocks = [];
  if (md.date || md.year || creator) {
    blocks.push({ tag: 'p', text: [creator, md.year || md.date, md.mediatype].filter(Boolean).join(' · ') });
  }
  if (desc) {
    for (const chunk of String(rawDesc).replace(/<\/?(p|br|div)\b[^>]*>/gi, '\n').split(/\n+/)) {
      const clean = stripTags(chunk);
      if (clean.length >= 28 && blocks.length < 24) blocks.push({ tag: 'p', text: clean.slice(0, 1200) });
    }
  }
  return {
    ok: true,
    mode: blocks.length >= 2 || desc.length >= 60 ? 'article' : 'preview',
    url: u.href,
    host: 'archive.org',
    title: title.slice(0, 180),
    site: 'Internet Archive',
    author: creator.slice(0, 80),
    description: desc.slice(0, 340),
    image: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    blocks,
  };
}

async function readHackerNews(u) {
  if (u.hostname.replace(/^www\./, '').toLowerCase() !== 'news.ycombinator.com') return null;
  const id = u.searchParams.get('id');
  if (!id || !/^\d+$/.test(id)) return null;
  const j = await fetchJson(`https://hn.algolia.com/api/v1/items/${id}`);
  if (!j || !j.title) return { ok: true, mode: 'dead', status: 404, url: u.href, host: 'news.ycombinator.com', title: 'Hacker News', site: 'Hacker News', author: '', description: '', image: '', blocks: [] };
  const blocks = [];
  if (j.text) blocks.push({ tag: 'p', text: stripTags(j.text).slice(0, 1200) });
  if (j.url) {
    try {
      const linkedHost = new URL(j.url).hostname.replace(/^www\./, '');
      blocks.push({ tag: 'p', text: `Discussion around ${linkedHost} (${j.points || 0} points · ${j.children?.length || 0} replies).` });
    } catch {}
  }
  blocks.push({ tag: 'h2', text: 'Selected replies' });
  const kids = Array.isArray(j.children) ? j.children : [];
  let added = 0;
  for (const c of kids) {
    if (added >= 8) break;
    const txt = stripTags(String(c?.text || '').replace(/<p>/gi, ' '));
    if (txt.length < 70) continue;
    blocks.push({ tag: 'blockquote', text: `${c.author ? `${c.author}: ` : ''}${txt.slice(0, 900)}` });
    added++;
  }
  return {
    ok: true,
    mode: blocks.length >= 2 ? 'article' : 'preview',
    url: u.href,
    host: 'news.ycombinator.com',
    title: decodeEntities(j.title).slice(0, 180),
    site: 'Hacker News',
    author: String(j.author || '').slice(0, 80),
    description: `${j.points || 0} points on Hacker News`,
    image: '',
    blocks,
  };
}

async function readArenaChannel(u) {
  if (!/are\.na$/i.test(u.hostname.replace(/^www\./, ''))) return null;
  const m = u.pathname.match(/^\/([^/?#]+)\/([^/?#]+)\/?$/);
  if (!m || m[1] === 'search' || m[1] === 'block') return null;
  const slug = m[2];
  const j = await fetchJson(`https://api.are.na/v2/channels/${encodeURIComponent(slug)}?per=16`);
  if (!j || !j.title) return { ok: true, mode: 'dead', status: 404, url: u.href, host: 'are.na', title: slug, site: 'Are.na', author: '', description: '', image: '', blocks: [] };
  const desc = decodeEntities(j.metadata?.description || '');
  const blocks = [];
  if (desc) blocks.push({ tag: 'p', text: desc.slice(0, 800) });
  let img = '';
  const contents = Array.isArray(j.contents) ? j.contents : [];
  for (const c of contents) {
    if (!img && c?.image?.display?.url) img = c.image.display.url;
    if (blocks.length >= 14) break;
    if (c.class === 'Text' && c.content) {
      blocks.push({ tag: 'blockquote', text: decodeEntities(c.content).slice(0, 700) });
    } else if (c.title || c.generated_title) {
      const lbl = decodeEntities(c.title || c.generated_title);
      const srcHost = c.source?.url ? (() => { try { return new URL(c.source.url).hostname.replace(/^www\./, ''); } catch { return ''; } })() : '';
      if (lbl.length >= 8) blocks.push({ tag: 'p', text: srcHost ? `${lbl} — ${srcHost}` : lbl });
    }
  }
  return {
    ok: true,
    mode: blocks.length >= 2 ? 'article' : 'preview',
    url: u.href,
    host: 'are.na',
    title: decodeEntities(j.title).slice(0, 180),
    site: 'Are.na',
    author: decodeEntities(j.user?.full_name || j.user?.username || '').slice(0, 80),
    description: desc.slice(0, 320) || `${contents.length} connected fragments on Are.na`,
    image: img,
    blocks,
  };
}

async function readOpenAlex(u) {
  if (!/openalex\.org$/i.test(u.hostname.replace(/^www\./, ''))) return null;
  const m = u.pathname.match(/\/?(W\d+)\b/i);
  if (!m) return null;
  const wid = m[1].toUpperCase();
  const w = await fetchJson(`https://api.openalex.org/works/${wid}?mailto=${encodeURIComponent(CONTACT_MAIL)}`);
  if (!w || !w.title) return { ok: true, mode: 'dead', status: 404, url: u.href, host: 'openalex.org', title: wid, site: 'OpenAlex', author: '', description: '', image: '', blocks: [] };
  const abs = reconstructAbstract(w.abstract_inverted_index);
  const authors = (w.authorships || []).map((a) => a.author?.display_name).filter(Boolean).slice(0, 6);
  const venue = w.primary_location?.source?.display_name || '';
  const blocks = [];
  if (authors.length || w.publication_year || venue) {
    blocks.push({ tag: 'p', text: [authors.join(', '), venue, w.publication_year].filter(Boolean).join(' · ') });
  }
  if (abs) blocks.push({ tag: 'p', text: abs.slice(0, 1200) });
  return {
    ok: true,
    mode: abs ? 'article' : 'preview',
    url: w.open_access?.oa_url || w.doi || `https://openalex.org/${wid}`,
    host: 'openalex.org',
    title: decodeEntities(w.title).slice(0, 180),
    site: venue || 'OpenAlex',
    author: authors.slice(0, 3).join(', ').slice(0, 80),
    description: abs.slice(0, 340),
    image: '',
    blocks,
  };
}

async function fetchSingleUrl(href) {
  const u = isSafeHttpUrl(href);
  if (!u) return { ok: false, error: 'Unsupported or unsafe URL.' };

  const host = u.hostname.replace(/^www\./, '');
  if (SEARCH_URL_RE.test(u.href) || WIKI_URL_RE.test(u.href)) {
    return { ok: true, mode: 'search', status: 0, url: u.href, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
  }

  const cached = CACHE.get(u.href);
  if (cached) return cached;

  // Try structured native API readers first for zero-fragility extraction
  try {
    let apiResult = null;
    for (const readerFn of [readStackExchange, readHackerNews, readArenaChannel, readArxiv, readOpenLibrary, readArchive, readOpenAlex]) {
      apiResult = await readerFn(u);
      if (apiResult) break;
    }
    if (apiResult) {
      if (apiResult.mode === 'article') {
        if (CACHE.size >= MAX_CACHE) CACHE.delete(CACHE.keys().next().value);
        CACHE.set(u.href, apiResult);
      }
      return apiResult;
    }
  } catch {
    // Fall through to generic HTML fetch below
  }

  let html = '';
  try {
    const res = await fetch(u.href, {
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
    });
    const finalUrl = isSafeHttpUrl(res.url) ? res.url : u.href;
    if (WIKI_URL_RE.test(finalUrl)) {
      return { ok: true, mode: 'search', status: 0, url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }
    if (res.status === 404 || res.status === 410 || res.status >= 500) {
      return { ok: true, mode: 'dead', status: res.status, url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }
    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return { ok: true, mode: 'blocked', status: res.status, url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }
    if (!res.ok) {
      return { ok: true, mode: 'dead', status: res.status, url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }
    const ctype = String(res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('html') && !ctype.includes('xml') && !ctype.includes('text/plain')) {
      return { ok: true, mode: 'empty', status: res.status, url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }
    const reader = res.body?.getReader?.();
    if (reader) {
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        chunks.push(value);
        if (total >= MAX_BYTES) {
          try { await reader.cancel(); } catch {}
          break;
        }
      }
      html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
    } else {
      html = (await res.text()).slice(0, MAX_BYTES);
    }

    const titleTag = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
    const title = pickMeta(html, ['og:title', 'twitter:title']) || decodeEntities(titleTag) || host;
    const site = pickMeta(html, ['og:site_name']) || host;
    const author = pickMeta(html, ['author', 'article:author', 'twitter:creator']);
    const description = pickMeta(html, ['og:description', 'description', 'twitter:description']);
    let image = pickMeta(html, ['og:image', 'twitter:image']);
    if (image) {
      try { image = new URL(image, finalUrl).href; } catch { image = ''; }
    }
    const blocks = extractBlocks(html);

    if (blocks.length < 2 && BOT_OR_DEAD_TITLE_RE.test(title.trim())) {
      const mode = /\b(404|not found)\b/i.test(title) ? 'dead' : 'blocked';
      return { ok: true, mode, status: res.status, url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }

    const mode = blocks.length >= 2
      ? 'article'
      : (description && description.length >= 40 ? 'preview' : 'empty');

    const out = {
      ok: true,
      mode,
      url: finalUrl,
      host,
      title: title.slice(0, 180),
      site: site.slice(0, 60),
      author: author.slice(0, 80),
      description: description.slice(0, 380),
      image,
      blocks,
    };
    if (mode === 'article') {
      if (CACHE.size >= MAX_CACHE) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(u.href, out);
    }
    return out;
  } catch {
    return { ok: true, mode: 'dead', status: 0, url: u.href, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
  }
}

export async function fetchReaderContent(rawUrl, { q = '', src = '', form = '', filter = 'open', fallbackLookup = null } = {}) {
  const hasUrl = Boolean(rawUrl && /^https?:\/\//i.test(String(rawUrl).trim()));
  const isWiki = hasUrl && WIKI_URL_RE.test(rawUrl);
  const queryTitle = q || (isWiki ? extractTopicFromWikiUrl(rawUrl) : '');
  let primary = null;
  if (hasUrl && !isWiki) {
    primary = await fetchSingleUrl(rawUrl);
    if (!primary.ok) {
      if (!fallbackLookup || (!queryTitle && !src)) return primary;
    } else if (primary.mode === 'article' || (primary.mode === 'preview' && (primary.description?.length || 0) >= 60)) {
      return primary;
    }
  }

  // Original URL was missing, Wikipedia, a blank search page, dead (404/DNS), blocked, or empty:
  // auto-resolve a verified readable article or forum discussion when metadata is available.
  if (typeof fallbackLookup === 'function' && (queryTitle || src)) {
    const exclude = [];
    if (hasUrl) exclude.push(rawUrl);
    for (let attempt = 0; attempt < 2; attempt++) {
      const hit = await fallbackLookup({ title: queryTitle, source: src, form, filter, exclude }).catch(() => null);
      if (!hit?.url) break;
      const alt = await fetchSingleUrl(hit.url);
      if (alt?.ok && (alt.mode === 'article' || (alt.mode === 'preview' && (alt.description?.length || 0) >= 40))) {
        return {
          ...alt,
          recoveredFrom: hasUrl && !isWiki && primary?.mode !== 'search' ? rawUrl : '',
          recoveryReason: isWiki ? 'replaced_wiki' : (primary?.mode || (hasUrl ? 'unavailable' : 'resolved')),
        };
      }
      exclude.push(hit.url);
    }
  }

  if (primary && !isWiki) return primary;
  return { ok: false, mode: 'empty', error: 'No readable article or forum discussion was found for this trace yet.' };
}
