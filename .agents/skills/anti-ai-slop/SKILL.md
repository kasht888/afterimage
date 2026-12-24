---
name: anti-ai-slop
description: >-
  Research-backed Anti-AI-Slop filter for both prose/copy and UI/UX design.
  Synthesizes Wikipedia "Signs of AI writing" (WikiProject AI Cleanup),
  blader/humanizer, petergyang/no-ai-slop, and Cognitive-State Prompt Induction.
  Use when writing UI copy, prompts, synthesis text, documentation, or auditing
  interfaces for generic AI-generated tells.
---

# Anti-AI-Slop Filter (Prose + UI/UX)

Locally stored & account-independent (`~/.gemini/config/skills/anti-ai-slop/`).
Full upstream references saved in `./sources/`:
- [blader-humanizer.md](./sources/blader-humanizer.md) (Wikipedia *Signs of AI writing* 24-pattern humanizer)
- [no-ai-slop-alt.md](./sources/no-ai-slop-alt.md) (`petergyang/no-ai-slop` structural cadence rules)

---

## 1. Prose & Copy Anti-Slop Rules

### A. Cognitive-State Stance (Not Just a Banlist)
Write like a field recorder or a sharp friend talking out loud — never an essayist or critic trying to sound profound. Every sentence must carry concrete factual or observational weight.

### B. Structural Tells to Eliminate Immediately
1. **Binary Contrast / Negative Parallelism:** *"It's not just X, it's Y"*, *"More than just X, it serves as Y"*, *"Gone are the days of X"*. → State what it actually is directly.
2. **Copula Avoidance:** *"serves as"*, *"stands as"*, *"functions as"*, *"acts as"*. → Use *"is"*, *"works as"*, *"does"*.
3. **Rule-of-Three Padding (Tricolon):** Reflexively grouping every adjective or noun into triads (*"clarity, depth, and nuance"*). → Use 1–2 exact words.
4. **Trailing Participial Inflation:** *", underscoring how..."*, *", highlighting the..."*, *", revealing a deeper..."*, *", echoing the..."*. → Cut the tail clause or state the concrete effect.
5. **Throat-Clearing Openers:** *"Here's the thing:"*, *"It's worth noting that"*, *"At its core,"*, *"In essence,"*, *"In today's fast-paced world"*. → Delete the opener; start on the claim.
6. **Importance Inflation & Dead Metaphors:** *"a testament to"*, *"a stark/poignant reminder"*, *"a tapestry of"*, *"a beacon of"*, *"the architecture/choreography of"*, *"navigating the complexities of"*, *"delve into"*. → Replace with plain verbs and concrete nouns.
7. **Empty Intensifier Adverbs:** *"quietly"*, *"profoundly"*, *"poignantly"*, *"viscerally"*, *"seamlessly"*, *"effortlessly"*, *"starkly"*. → Delete them.
8. **Punctuation & Rhythm:** Zero em dashes (`—`) or en dashes (`–`) in generated synthesis prose; no dramatic micro-fragments (*"That's it. That's the whole thing."*); no tidy uplifting moral at the end of every paragraph.

### C. Production Code-Side Filter in Afterimage
Afterimage runs a deterministic, zero-dependency post-processor (`src/slopFilter.js`: `scrubSlop()` + `scoreSlop()`) on every Keep essence, Drift card, and Stranger resynthesis before saving or rendering.

---

## 2. UI/UX Visual AI-Slop Filter

Reject and strip these visual AI tells immediately:
1. **Unrequested Floating Chrome:** Extra back pills, floating status badges, unasked-for filter toggles, or redundant action bars.
2. **Cliché AI Aesthetics:** Generic purple/indigo neon gradients, glowing rainbow borders, cookie-cutter SaaS bento grids, emoji-prefixed bullet lists, or generic Inter/Roboto hero templates.
3. **Sloppy Motion:** `transition: all`, sluggish `ease-in` enters, `scale(0)` UI popovers, gratuitous particle bursts, or animating high-frequency keyboard actions.
4. **Papercuts:** Hover font-weight shifts, stuck `:hover` on touch devices, visible native scrollbars on dark glass panels, blue browser text-selection flashes, or overlapping fixed headers/docks.
