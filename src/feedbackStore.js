import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const FEEDBACK_FILTERS = [
  { id: 'not_relevant', label: 'Not relevant', directive: 'This missed what the user actually meant. Pivot away from literal keyword matches and re-anchor on the real underlying tension.' },
  { id: 'too_surface', label: 'Too surface', directive: 'Go much deeper beneath the obvious reading. Reject clichés and reach for a sharper structural or psychological parallel.' },
  { id: 'wrong_angle', label: 'Wrong angle', directive: 'Shift perspective, tone, or medium to match the user’s actual angle.' },
  { id: 'go_deeper', label: 'Go deeper', directive: 'Stay on this vein and push further into its conceptual lineage and sharper cultural touchstones.' },
  { id: 'note', label: 'Note', directive: 'Incorporate the user’s personal note and context into the reading and directions.' },
];

const FILTER_MAP = Object.fromEntries(FEEDBACK_FILTERS.map((f) => [f.id, f]));
const clip = (s, n = 140) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

export function createFeedbackStore(filePath) {
  let cached = null;
  let cachedMtime = 0;

  const empty = () => ({ version: 1, entries: [] });

  function read() {
    if (!existsSync(filePath)) return empty();
    try {
      const mt = statSync(filePath).mtimeMs;
      if (cached && mt === cachedMtime) return cached;
      const d = JSON.parse(readFileSync(filePath, 'utf8'));
      cached = { version: 1, entries: Array.isArray(d.entries) ? d.entries : [] };
      cachedMtime = mt;
      return cached;
    } catch {
      return empty();
    }
  }

  function write(data) {
    const norm = { version: 1, entries: (data.entries || []).slice(-120) };
    cached = norm;
    const payload = JSON.stringify(norm, null, 1);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, payload, 'utf8');
        try { cachedMtime = statSync(filePath).mtimeMs; } catch { cachedMtime = Date.now(); }
        return;
      } catch (e) {
        if (attempt === 1) console.error('[feedbackStore] write warning:', e.message);
      }
    }
  }

  function add({ node_id, node_title = '', node_text = '', filter = 'note', comment = '', trail_context = [], refined_summary = '' }) {
    const cleanFilter = FILTER_MAP[filter] ? filter : 'note';
    const cleanComment = String(comment || '').trim().slice(0, 600);
    if (!node_id || (!cleanComment && cleanFilter === 'note')) {
      throw Object.assign(new Error('Comment or filter is required.'), { status: 400 });
    }
    const d = read();
    const entry = {
      id: `fb_${randomBytes(4).toString('hex')}`,
      node_id: String(node_id),
      node_title: clip(node_title, 90),
      node_text: clip(node_text, 160),
      filter: cleanFilter,
      filter_label: FILTER_MAP[cleanFilter].label,
      comment: cleanComment,
      trail_context: Array.isArray(trail_context) ? trail_context.slice(-6).map((x) => clip(x, 60)).filter(Boolean) : [],
      refined_summary: clip(refined_summary, 200),
      created_at: new Date().toISOString(),
    };
    d.entries.push(entry);
    write(d);
    return entry;
  }

  function updateSummary(id, refinedSummary) {
    const d = read();
    const item = d.entries.find((e) => e.id === id);
    if (!item) return null;
    item.refined_summary = clip(refinedSummary, 220);
    write(d);
    return item;
  }

  function forNode(nodeId) {
    const id = String(nodeId || '');
    return read().entries.filter((e) => e.node_id === id).slice(-20).reverse();
  }

  function listAll(limit = 30) {
    return read().entries.slice(-limit).reverse();
  }

  /**
   * Builds a compact, high-signal prompt block from:
   * 1) Direct comments/filters on the current node
   * 2) Recent relevance/taste corrections across the user's session
   */
  function buildPromptContext(nodeId = '', latestEntry = null) {
    const all = read().entries;
    if (!all.length && !latestEntry) return '';

    const lines = [];
    const direct = all.filter((e) => nodeId && e.node_id === nodeId).slice(-3);
    if (latestEntry && !direct.some((e) => e.id === latestEntry.id)) {
      direct.push(latestEntry);
    }

    if (direct.length) {
      lines.push('DIRECT USER FEEDBACK ON THIS THOUGHT (HIGHEST PRIORITY):');
      for (const e of direct) {
        const meta = FILTER_MAP[e.filter] || FILTER_MAP.note;
        lines.push(`- [${meta.label}] ${e.comment || meta.directive}${e.trail_context?.length ? ` (recent trail: ${e.trail_context.join(' → ')})` : ''}`);
        if (e.comment && meta.directive) lines.push(`  Action: ${meta.directive}`);
      }
    }

    const other = all.filter((e) => !nodeId || e.node_id !== nodeId).slice(-5);
    if (other.length) {
      lines.push('USER TASTE & RELEVANCE HISTORY (learn from what the user previously flagged/corrected):');
      for (const e of other) {
        lines.push(`- On "${e.node_title || e.node_id}" flagged [${e.filter_label}]: ${e.comment || 'shifted away from that angle'}`);
      }
    }

    return lines.join('\n');
  }

  return { filePath, filters: FEEDBACK_FILTERS, read, add, updateSummary, forNode, listAll, buildPromptContext };
}
