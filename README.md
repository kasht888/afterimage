# After Image (Localhost v1)

Interpretive 4-lens idea-synthesis system built around one living synthesis file (`data/synthesis.md`), four skill files (`skills/{deeper,closer,kin,stranger}/SKILL.md`), and a two-stage pipeline.

## Setup

Needs Node.js 22+. Zero npm dependencies.

```bash
cp .env.example .env
# Fill in LLM_API_KEY (e.g. Groq free plan key)
npm start
```

Open **http://localhost:3000**.

## Files

- `data/synthesis.md` — Single Living Synthesis File (Sections 0–4)
- `skills/*/SKILL.md` — The 4 dynamically loaded interpretive skills (`deeper`, `closer`, `kin`, `stranger`)
- `src/server.js` — Localhost HTTP server (`/api/synthesis`, `/api/keeps`, `/api/interpret`, `/api/skills`, `/api/reset`)
- `src/synthesisStore.js` — Deterministic Markdown/YAML parser + atomic writer with `.bak` backups
- `src/skillLoader.js` — Live runtime loader for `skills/*/SKILL.md`
- `src/pipeline.js` — Dependency-ordered 2-stage pipeline (`Deeper` spine → `Closer`, `Kin`, `Stranger` → Stage 2 overlay)
- `src/llmClient.js` — OpenAI-compatible structured JSON client with RPM/TPM/OTPM pacing and `.cache/llm/`
- `public/index.html` — 4-quadrant synthesis view + Keep bar + Live Interpret panel

## Verification

```bash
npm run verify
```
