/**
 * Production Anti-AI-Slop Filter & Scorer (Zero Dependencies)
 *
 * Grounded in:
 * - Wikipedia "Signs of AI writing" (WikiProject AI Cleanup)
 * - Empirical LLM lexical over-representation & cadence research
 * - Cognitive-State Prompt Induction + Deterministic Post-Generation Sanitizer
 *
 * Runs in <0.5ms per card to strip AI writing tells without mangling real work titles
 * or factual cultural references.
 */

// Positive cognitive-state stance (avoids the "pink elephant" trap of pure negative banlists)
export const SLOP_COGNITIVE_STANCE = `VOICE & ANTI-SLOP STANCE (Field Recorder — Direct, Concrete, Human):
- Write like a sharp friend talking out loud or a field recorder noting what actually happened. No essayist voice, no critic posturing, no attempt to sound profound.
- Treat every sentence like load-bearing lumber: name the concrete action, object, line, or moment directly. Use plain verbs ("is", "shows", "turns", "leaves") instead of inflated copulas ("serves as", "stands as", "underscores").
- Never wrap a thought in a tidy moral, dramatic micro-fragment, or binary contrast ("not just X, but Y"). Leave endings natural and unforced.
- Use natural contractions ("don't", "can't", "it's", "you're") and standard commas or full stops (zero em dashes or en dashes).`;

// Overused default cultural works that LLMs reach for lazily
export const CLICHE_WORKS = [
  'blade runner',
  'the matrix',
  '1984',
  'great gatsby',
  'fight club',
  'inception',
  'interstellar',
  'black mirror',
  'eternal sunshine',
  'sisyphus',
  'ratatouille',
  'cinema paradiso',
  'eat drink man woman',
];

// 1. Throat-clearing & meta-commentary openers
const OPENER_PATTERNS = [
  /^(?:here'?s the thing[,:]?\s+)/i,
  /^(?:let'?s be clear[,:]?\s+)/i,
  /^(?:it'?s (?:worth noting|important to note) that\s+)/i,
  /^(?:in today'?s (?:fast-paced|modern|digital) world[,:]?\s+)/i,
  /^(?:at its core[,:]?\s+)/i,
  /^(?:in essence[,:]?\s+)/i,
  /^(?:ultimately[,:]?\s+)/i,
  /^(?:fundamentally[,:]?\s+)/i,
];

// 2. Copula avoidance & inflated verb-phrases -> plain direct English
const PHRASE_REPLACEMENTS = [
  // Negative parallelism / binary contrast slop
  [/\b(?:is|are|was|were)\s+not\s+(?:just|merely|simply|only)\s+([^,.;]+?)[,;]\s*(?:it'?s|they'?re|but(?:\s+also)?)\s+/gi, 'is '],
  [/\bmore than just\s+([^,.;]+?)[,;]\s*(?:it'?s|it is|this is)\s+/gi, ''],
  [/\bnot just\s+([^,.;]+?),?\s+but(?:\s+also)?\s+/gi, '$1 and '],

  // Copula avoidance
  [/\bserves as a\b/gi, 'is a'],
  [/\bserves as an\b/gi, 'is an'],
  [/\bserves as the\b/gi, 'is the'],
  [/\bstands as a\b/gi, 'is a'],
  [/\bstands as an\b/gi, 'is an'],
  [/\bfunctions as a\b/gi, 'works as a'],
  [/\bacts as a\b/gi, 'works as a'],

  // Importance inflation & dead AI metaphors
  [/\ba (?:stark|poignant|powerful|quiet|haunting) reminder (of|that)\b/gi, 'a sign $1'],
  [/\bserves as a testament to\b/gi, 'shows'],
  [/\bis a testament to\b/gi, 'shows'],
  [/\ba testament to\b/gi, 'proof of'],
  [/\ba tapestry of\b/gi, 'a mix of'],
  [/\bthe tapestry of\b/gi, 'the mix of'],
  [/\ba beacon of\b/gi, 'a sign of'],
  [/\bthe architecture of\b/gi, 'the shape of'],
  [/\bthe choreography of\b/gi, 'the rhythm of'],
  [/\bthe symphony of\b/gi, 'the mix of'],
  [/\bwhispers of\b/gi, 'hints of'],
  [/\bnavigating the complexities of\b/gi, 'dealing with'],
  [/\bnavigating the\b/gi, 'dealing with the'],
  [/\bdelve(?:s|d)? into\b/gi, 'dig into'],
  [/\bdelving into\b/gi, 'digging into'],
  [/\bechoes the\b/gi, 'matches the'],
  [/\bmirroring the\b/gi, 'matching the'],
  [/\bthe tension between\b/gi, 'the pull between'],
  [/\bgame[- ]changing\b/gi, 'sharp'],

  // Trailing participial inflation clauses (", underscoring how...", ", highlighting the...")
  [/,\s*(?:underscoring|highlighting|illustrating|demonstrating|emphasizing|exemplifying|encapsulating)\s+(?:how|the|that|a)\b/gi, ', showing how'],
  [/\bunderscores\b/gi, 'shows'],
  [/\bhighlights\b/gi, 'points to'],
  [/\bevokes\b/gi, 'brings up'],
  [/\breveals\b/gi, 'shows'],
];

// 3. Empty AI adverb & adjective padding
const PADDING_ADVERBS = /\b(?:quietly|profoundly|poignantly|viscerally|seamlessly|effortlessly|starkly|quintessentially|inherently|intrinsically|unapologetically|masterfully|exquisitely)\s+/gi;

const SLOP_ADJECTIVE_MAP = [
  [/\bliminal\b/gi, 'in-between'],
  [/\bephemeral\b/gi, 'brief'],
  [/\bmultifaceted\b/gi, 'layered'],
  [/\bpivotal\b/gi, 'turning'],
  [/\bnuanced\b/gi, 'subtle'],
  [/\bprofound\b/gi, 'deep'],
  [/\bpoignant\b/gi, 'sharp'],
  [/\bvisceral\b/gi, 'raw'],
  [/\bperformative\b/gi, 'put-on'],
  [/\bdissonance\b/gi, 'clash'],
  [/\bjuxtaposition\b/gi, 'contrast'],
];

// High-signal slop terms for scoring diagnostics
const SCORE_LEXICON = [
  /\bdelve/i, /\btapestry\b/i, /\btestament\b/i, /\bbeacon\b/i, /\bliminal\b/i,
  /\bdissonance\b/i, /\bperformative\b/i, /\bexistential\b/i, /\bjuxtaposition\b/i,
  /\bquietly\b/i, /\bprofound(?:ly)?\b/i, /\bpoignant(?:ly)?\b/i, /\bvisceral(?:ly)?\b/i,
  /\bunderscor(?:e|es|ing)\b/i, /\bserves as\b/i, /\bnot just\b.+\bbut\b/i,
  /\barchitecture of\b/i, /\bchoreography of\b/i, /[—–]/,
];

function capitalizeFirst(s) {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Strip internal database/ledger IDs ("k_0019", "k 19", "[Previous Take: k_0019]", "ext_k_0019_deeper")
export function stripInternalIds(input) {
  let s = String(input || '');
  if (!s) return '';
  s = s
    .replace(/\[(?:Previous Take:\s*)?k[_\s-]*0*\d+\]/gi, '')
    .replace(/\(\s*(?:Previous Take:\s*)?k[_\s-]*0*\d+\s*\)/gi, '')
    .replace(/\bext_k_\d+(?:_[a-z]+)?\b/gi, '')
    .replace(/\bk_\d+\b/gi, '')
    .replace(/\bk\s+0*\d{1,4}\b/gi, '')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/^\s*[·,:-]+\s*/, '')
    .replace(/\s*[·,:-]+\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return s;
}

/**
 * Deterministic prose cleaner for Afterimage fields (essence, text, why, proof, base_proposition).
 * Pass `{ preserveAcademic: true }` for Deeper / Academic mode so legitimate scholarly terms stay intact.
 */
export function scrubSlop(input, { preserveAcademic = false, isTitle = false } = {}) {
  let s = stripInternalIds(input);
  if (!s) return '';

  // Normalize em/en dashes cleanly
  s = s.replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,+/g, ',').replace(/\s+,/g, ',');

  if (isTitle) {
    return s.replace(/\s{2,}/g, ' ').trim();
  }

  // Strip AI throat-clearing openers (keep directional prefixes like "Underneath:", "Both:", "An instance:", "A leap:")
  const prefixMatch = s.match(/^(Underneath:|An instance:|Both:|A leap:)\s*/i);
  const prefix = prefixMatch ? `${prefixMatch[1]} ` : '';
  let body = prefixMatch ? s.slice(prefixMatch[0].length) : s;

  for (const re of OPENER_PATTERNS) {
    body = body.replace(re, '');
  }

  for (const [re, rep] of PHRASE_REPLACEMENTS) {
    body = body.replace(re, rep);
  }

  body = body.replace(PADDING_ADVERBS, '');

  if (!preserveAcademic) {
    for (const [re, rep] of SLOP_ADJECTIVE_MAP) {
      body = body.replace(re, rep);
    }
  }

  // Clean up spacing, duplicate helper words, & punctuation artifacts left by replacements
  body = body
    .replace(/\b(is|are|was|were|a|an|the)\s+\1\b/gi, '$1')
    .replace(/\ba\s+([aeio])/gi, (m, v) => (m[0] === 'A' ? `An ${v}` : `an ${v}`))
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (body) body = capitalizeFirst(body);
  return `${prefix}${body}`.trim();
}

/**
 * Score a piece of text for AI slop density (0 = clean, 1+ = hits detected).
 */
export function scoreSlop(text, userInput = '') {
  const s = String(text || '');
  const u = String(userInput || '').toLowerCase();
  const hits = [];
  for (const re of SCORE_LEXICON) {
    if (re.test(s)) hits.push(re.source);
  }
  const lower = s.toLowerCase();
  const cliches = CLICHE_WORKS.filter((w) => lower.includes(w) && !u.includes(w));
  return {
    score: hits.length + cliches.length * 2,
    hits,
    cliches,
  };
}
