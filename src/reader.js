// Zero-dependency SSRF-safe Reader Mode extractor for in-app reading of Closer / Read More links.

const CACHE = new Map();
const MAX_CACHE = 80;
const MAX_BYTES = 1_500_000;
const UA = 'Mozilla/5.0 (compatible; AfterimageReader/1.0; +https://afterimage.web.app)';

const PRIVATE_HOST_RE = /^(localhost|0\.0\.0\.0|::1|\[::1\]|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i;
const INTERNAL_SUFFIX_RE = /\.(local|internal|localhost|lan|home\.arpa)$/i;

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
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&quot;/gi, '"')
  .replace(/&apos;|&#039;/gi, "'")
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&mdash;/gi, '—')
  .replace(/&ndash;/gi, '–')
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
    if (/^(cookie|accept all|subscribe|sign in|log in|privacy policy|terms of service|advertisement|all rights reserved)/i.test(text)) continue;
    const key = text.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    blocks.push({ tag, text: text.slice(0, 1200) });
  }
  return blocks;
}

export async function fetchReaderContent(rawUrl) {
  const u = isSafeHttpUrl(rawUrl);
  if (!u) {
    return { ok: false, error: 'Unsupported or unsafe URL.' };
  }
  const href = u.href;
  if (CACHE.has(href)) return CACHE.get(href);

  const host = u.hostname.replace(/^www\./, '');
  let html = '';
  try {
    const res = await fetch(href, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
    });
    const finalUrl = isSafeHttpUrl(res.url) ? res.url : href;
    if (!res.ok) {
      return { ok: true, mode: 'preview', url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
    }
    const ctype = String(res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('html') && !ctype.includes('xml') && !ctype.includes('text/plain')) {
      return { ok: true, mode: 'preview', url: finalUrl, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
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
    const out = {
      ok: true,
      mode: blocks.length >= 2 ? 'article' : 'preview',
      url: finalUrl,
      host,
      title: title.slice(0, 180),
      site: site.slice(0, 60),
      author: author.slice(0, 80),
      description: description.slice(0, 380),
      image,
      blocks,
    };
    if (CACHE.size >= MAX_CACHE) {
      const first = CACHE.keys().next().value;
      if (first !== undefined) CACHE.delete(first);
    }
    CACHE.set(href, out);
    return out;
  } catch {
    return { ok: true, mode: 'preview', url: href, host, title: host, site: host, author: '', description: '', image: '', blocks: [] };
  }
}
