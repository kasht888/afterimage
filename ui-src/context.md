# afterimage: moving the live app onto the new UI

Everything needed to take the live app at **https://after-image.onrender.com** (the "old UI") and run it on the new
UI in this folder, losing nothing from either side: not the old UI's server, synthesis and API behaviour, and not the
new UI's look, features or any of the changes its owner asked for.

Written on 2026-12-06 from:
- the live site as it was served that day: `index.html`, `js/app.js`, `js/traces.js`, `js/keep.js`, `js/trail.js`,
  `js/space.js` and `css/styles.css`;
- this folder, `/Users/phobos/Desktop/afterimage-ui/ui` (the new UI);
- `/Users/phobos/Desktop/afterimage-ui/afterimage-ui-old`, a snapshot of the server-side glue (`src/uiAdapter.js`,
  `src/wireUi.js`, `public/neo.js`) and of the first prototype (`vendor/app.html`).

The server's own code (routes, storage, synthesis prompts) is **not** in either folder. Section 2 describes its
contract only as the browser sees it.

---

## Status: the conversion, done in this folder on 2026-12-06

**Also renamed on 2026-12-07:** **Sequences** is now **Trails**. That covers the dock, the screen, Guide, Why? and its messages, "Add to trail" / "In trail", plus `data-view="trails"`, `#trails` and the address `#trails` (`#sequences` still opens it). "Keep trail as a sequence" is now **Keep trail** ("Trail kept" once done). The saved key `afterimage.sequences` and the code's `SEQ` / `showSequences` stay, so nothing kept is lost. **How far** now shows only in Drift. **Search** is no longer in the dock: Cosmos (end of its head's choices) and Trails (among its actions) each have a Search button, and `/` opens it on those two screens.

**Renamed on 2026-12-07:** the screen this file calls **Field** is now called **Cosmos** everywhere in the new UI. That covers the dock, "Your cosmos", the hints, Keep, Guide, Why? and Search, plus the code named after it: `data-view="cosmos"`, `#cosmos-head`, `.cosmos-hint`, `isCosmos`, `cosmosDistance`, `cosmosPivot`. Its address is `#cosmos`, and `#field` still opens it. Below, "Field" means that screen, as the live site still calls it.

The new UI now runs in two modes, picked by whether the page has `window.__AI`:
- **Server mode** (`__AI` is written in, as on after-image.onrender.com): everything in sections 4 and 5 is wired up,
  with the suggested answers to D1–D10.
- **Sample mode** (no `__AI`: `npm run dev:soft`, the shared artifact): exactly as before, with its sample thoughts and
  the browser's storage.

| Where | What changed |
|---|---|
| `js/server.js` (new) | The live bridge: `live`, `adapt` (a raw node → this UI's trace, D9: no stand-in stills), `applyServerState` (also region names → `corners`, `cameBack`, `SEQ`), `expand`, `redo(id, dir)` (D2: Stranger → `/api/drift/stranger`; the others → `/api/drift/expand` with `force`, taking only that direction), `keep`, `setForm`, `sourceOf`, `pictureOf`, plus `canExpand`, `isExpanding`, `isRedoing`, `failure`, `retry`. |
| `js/traces.js` | `neighbour` reads a node's `n`/`r` when it has them. Nothing else changed. |
| `js/app.js` | Boots on the latest keep, or First run with none (D1). Neighbours: "Synthesising…", "—", disabled while waiting. Hint: synthesising / re-synthesising / "Synthesis paused · Retry". Refresh per direction and How far (D3) go to the server. Arrival line, Read more and picture. Dialogue lines with speakers in Courier. Repeated context and residue are left out. Titles for server nodes. Edit is hidden (D4). Keep on an outside node is saved in `afterimage.kept` (D8). Keep's Done starts a new trail. Corner names come from `REG`. First run develops while the server keeps it, then shows the server's source. Labels use the server's meanings (D7). |
| `js/keep.js` | Keeping and changing the form go through the server, with the waiting state. "Essence extracted" is read-only; Where it's from and Remove are hidden (D4). Notes stay in `afterimage.notes` and go back on after every answer (D5). |
| `js/old-ui.js` | Field's head "One came back" comes from `cameBack`, and is hidden when there is none. Sequences start from the server's `SEQ` and are saved in `afterimage.sequences` (D6). |
| `js/trail.js`, `js/space.js` | They take an empty field: no keeps yet. |
| `index.html`, `css/styles.css` | `#trace-img`, `#arrival` and `#read-more`, styled the new way. |
| `dev/stand-in.js`, `vite.config.js` | `npm run dev:live` (http://localhost:5177): the app against a **stand-in** for the server, with the same API, made-up synthesis and delays. `POST /api/__fail` makes the next call fail, and `POST /api/__reset {"empty":true}` starts it empty. It is never in a build. |
| `js/server.test.mjs` | `npm test` now also checks the bridge. |
| 2026-12-07, after comparing with the live site | **Refresh all** (`#refresh-all`, server mode): all four directions are made again, as the live "Refresh" did. Leaving a thought forgets a failure there (`forgetFailure`), so coming back retries by itself. Keep no longer says "Saved in this browser" with the server. Its labels and its first waiting row ("Reading its form & context · Synthesising…") use the live app's words, and so do First run's four. A neighbour's second line is "Form · source", and trail stars are named by title (server mode). The Guide's How far stop and the Why? notes on How far and the essence fit server mode. The browser bar takes the ground's colour (`#09090e` in the soft look). The Guide waits for Drift to show before gathering its stops, so starting it from Keep or Field no longer skips most of them. **Read more** in sample mode too: the sample thoughts with an outside source link to a checked Wikipedia article (`MORE` in `js/traces.js`), and your own thoughts look up "Where it's from" once it's filled in. |

**Cosmos, 2026-12-07:**
- **Spread out:** `spreadOut` in `js/traces.js` places each thought a little further out and nudges apart any two closer than 24 units, keeping each in its own corner. The background cluster is wider.
- **Created when:** Any time, Last week, Last month, Last 6 months or Last year. Thoughts made outside the chosen time dim, as Show dims the other forms, and the hover card says "Made <date>".
  - Sample thoughts have made-up dates (`DAYS_AGO`); your own use the moment they were kept.
  - With the server, `adapt` reads `created` (or `created_at`, `timestamp`, `meta.created`; in ms, seconds or ISO). **The live server doesn't send one yet.** Until it does, the control is hidden in server mode.

**Still to do on the server side** (its code isn't here):
- Send `created` on each node, so Created when works with the server.
- Serve `dist-soft/` from `npm run build:soft`, with `window.__AI` written into its `index.html` (5.1).
- Optionally, give it calls for one direction (D2) and for essence, source and removal (D4). Then swap the shortcuts
  marked in `js/server.js` and `js/keep.js`.

---

## 0. Words used here

| Word | Means |
|---|---|
| **old UI** / **live** | The live site, after-image.onrender.com. It is an earlier copy of this new UI's design, wired to a server. |
| **new UI** | This folder. It has no server: fixed sample thoughts, plus your own kept in the browser (`localStorage`). |
| **prototype** | `afterimage-ui-old/vendor/app.html`, the first single-file build. The new UI brought several of its screens back (Search, Sequences, Field's head, Guide, Why?, First run). |
| **thought** / **trace** / **node** | One card: a passage, scene, dialogue, moment or concept. The server calls it a node, and the code calls it a trace. |
| **keep** | A thought the user wrote down. On the server its id is `k_<n>`. |
| **lens** / **direction** | Deeper (up), Closer (down), Kin (left), Stranger (right). |
| **`__AI`** | `window.__AI`: the whole state, which the server writes into the page before the scripts run. |

---

## 1. Rules the new UI's owner has set (do not break these while converting)

1. **Work exactly like the old builds; look like the new one.** Keep every behaviour, but never put back an old
   colour, glow, font or layout. Every visual change the owner asked for stays. Appendix A lists them.
2. **No pill-shaped buttons anywhere.** Buttons are words: Literata, `--murmur`, underlined when chosen or hovered, like
   Open / Add to sequence / Edit. The main one in a group is brighter (`--retina`) with a faint underline.
3. **Header extras:** First run, Guide and Why? are shown. Daylight stays in the code (`setDay` in `js/app.js`) but has
   no way in. Don't wire it up and don't delete it unless asked.
4. **Search, Sequences and Field's head** keep the prototype's look, sealed in shadow roots (`js/old-ui.js` +
   `css/old.css`). The only exceptions are the tweaks marked `/* changed: … */` in `css/old.css`. Don't restyle them or
   "harmonise" them unasked.
5. **Dialogue is set in Courier** everywhere (the `.said` class). The old UI's `.dialogue-lines` used Literata: change
   that when porting it.
6. **Glows are drawn in characters** (` .·:-=+`), not CSS blur: `js/glow.js` and `drawGlow` in `js/app.js`.
7. **The shared Claude artifact** (slug `88e108ef-7e9d-438b-a9b8-e4fae00d3bfe`) is republished from `dist-soft/` only
   when the owner says so.
8. **Privacy:** don't send the owner's name, email or other details to outside services.

---

## 2. The old UI (live), as it works

### 2.1 How it is served

- A Node server on Render serves `index.html` with an inline `<script>window.__AI = {…};</script>` written in, followed
  by `<script type="module" src="/js/app.js">`.
- The modules are **not bundled**: `/js/app.js` imports `./traces.js`, `./trail.js` and `./keep.js`, and loads
  `./space.js` lazily. `space.js` is a 538 KB minified bundle that includes three.js.
- Absolute paths: `/css/styles.css`, `/assets/fonts/*.woff2`, `/assets/icons/mark.svg`.
- `--ground` is `#09090e` straight in `:root`, so it always has the soft look. (The new UI has it only under
  `body.soft`; see 3.1.)

### 2.2 `window.__AI`: the state the server writes in

As served on 2026-12-06 (an empty store, no keeps yet):

```json
{
  "version": 0,
  "T": {},
  "REG": {
    "outside": { "name": "Unbuyable & Core Threads", "x": 24, "y": 26, "g": "ember" },
    "slant":   { "name": "Base Collisions",          "x": 74, "y": 24, "g": "lilac" },
    "faces":   { "name": "Real Groundings",          "x": 72, "y": 74, "g": "bone" },
    "senses":  { "name": "Feeling Constellations",   "x": 26, "y": 72, "g": "moss" }
  },
  "SEQ": [{ "title": "Living Synthesis", "meta": "0 keeps · start by keeping an idea", "items": [], "cuts": [] }],
  "cameBack": { "id": null, "text": "Keep your first idea to start building data/synthesis.md." },
  "keepIds": [],
  "frontmatter": { "schema_version": "1.0", "updated_at": "2026-12-06T17:47:53.960Z", "keep_count": 0, "active_convo_topics": [] }
}
```

| Key | What it is | Used by the live client? |
|---|---|---|
| `version` | The number of keeps in the ledger. | No |
| `T` | Every node by id (2.3). | **Yes**: `applyServerState` |
| `REG` | The four regions. `x` and `y` run 0–100 with `y` downwards. Names come from the synthesis (2.6). | No (the old Field had no names) |
| `SEQ` | Sequences, in the prototype's shape `{title, meta, items:[ids], cuts:[{t}]}`. | No (Sequences was disabled) |
| `cameBack` | `{id, text}`: "one came back", for Field's head. | No |
| `keepIds` | The user's keep ids, oldest first. | **Yes**: boots on the last one |
| `frontmatter` | The synthesis file's header: `schema_version`, `updated_at`, `keep_count`, `active_convo_topics`. | No |

`src/uiAdapter.js` (`synthesisToUiState`) shows how the server builds this from `data/synthesis.md` plus
`data/drift.json`.

### 2.3 A node in `__AI.T`: the server's raw shape (the prototype's trace shape)

```
form        'passage' | 'scene' | 'dialogue' | 'moment' | 'concept'   (lower case)
title       short title (clipped to 48)
mine        true for the user's keeps (k_*)
x, y        0–100 field position (y downwards)
p           presence 0–1 (keeps .88, external nodes .72)
glow, glow2 prototype colour names (ember, rose, moss, lilac, tide, bone, silver). The clients ignore them: colour comes from position.
reg         'outside' | 'slant' | 'faces' | 'senses'
res         residue: the keep's essence, "what stayed"
n           { deeper, closer, kin, stranger }: neighbour ids
r           { deeper, closer, kin, stranger }: why, prefixed "Underneath:", "An instance:", "Both:", "A leap:"
x_open      true: this node's four directions have not been synthesised yet (see /api/drift/expand)
show_image  true: worth asking /api/image for a picture
meta        { lens, root, parent, depth, why, base, feeling, domain, source }   (external and drift nodes)

by form:
  passage   lit (text), ctxA (context), src: [..]
  concept   lit, src: [..]
  scene     say (text), film, tc, frames: 'joan' (the name of a prototype still set), bw, rhythm: '1111…9…'
  moment    body (text), stamp: [date, time, domain, altitude]
  dialogue  lines: [[speaker, line, turn?], …], slug, act (context), tag
```

**Ids:**
- `k_<n>`: a keep.
- `ext_<keepId>_<lens>`: the first four external nodes made for a keep.
- Nodes made later by `/api/drift/expand` and `/api/drift/stranger` take whatever ids the server gives them, and are
  saved in `data/drift.json`.
- External nodes start with `n: {}` and `x_open: true`. A keep always points at its four `ext_*` nodes.
- The server never links an external node back to a keep, so drifting keeps moving outwards.

### 2.4 `adaptNode`: how the live client turns a raw node into what its UI draws (`js/traces.js`)

```js
star:    [ (x-50)*1.35 , (50-y)*1.25 , hash(id)%44-22 ]   // no x or y: positions from a hash of the id
form:    'Passage' … 'Concept' (capitalised); formKey: lower case
title:   raw.title || text.slice(0, 48)
text:    dialogue: lines joined "SPEAKER: line\n" · scene: say||lit||title · moment: body||lit||title · else lit||body||say||title
context: dialogue: act · passage/concept: ctxA · else ''
lines:   dialogue lines, or null
source:  dialogue [slug, tag] · scene [film, tc] · moment stamp · else src; empty → ['Afterimage']
residue: res · mine · x_open · show_image · n · r · meta (copied)
```

Region to corner: `outside` (24,26) lands top-left, `slant` (74,24) top-right, `senses` (26,72) bottom-left and
`faces` (72,74) bottom-right. That is the same order as the new UI's `corners` array: [top-left, top-right,
bottom-left, bottom-right].

### 2.5 The API (all JSON; an error answers `{error}` with a non-2xx status)

| Call | Body or query | Answer | What the client does with it |
|---|---|---|---|
| `POST /api/keeps` | `{ raw_keep, convert: true }` (the older `neo.js` also sent `convo_topic`) | `{ keep: { keep_id, … }, ui: <__AI> }` | `applyServerState(ui)`: replaces `traces` and `keepIds`. The new keep's id is `keep.keep_id`. |
| `POST /api/keeps/form` | `{ keep_id, form }` (lower case) | `{ ui }` | `applyServerState(ui)` |
| `POST /api/drift/expand` | `{ node_id, trail: [ids], far: 1–5, convert: true, force }` | `{ nodes: {id: raw}, node: { n, r } }` | Adds `nodes`, sets the parent's `n` and `r`, and sets `x_open = false`. Sent on arriving at a node with `x_open`, and with `force: true` by Refresh. |
| `POST /api/drift/stranger` | `{ node_id, trail, far, convert: true }` | `{ stranger_id, node: raw, reason }` | Adds the node and sets the parent's `n.stranger` and `r.stranger`. Sent when How far changes. |
| `GET /api/source?q=<title>&src=<source>&form=<formKey>` | none | `{ url, label }` or nothing | Shows "Read more ↗" (`#read-more`). Skipped for keeps without a real outside source (`k_*`, "Kept", "Afterimage", "Dialogue ·", "Scene ·"). Cached per id. |
| `GET /api/image?q=<title>&src=<source>` | none | `{ url, title, attribution }` or nothing | Shows a picture (`#trace-img`) with a caption. Only for non-keeps with `show_image === true`. Cached per id. |
| `POST /api/interpret` | `{ input, mode }` | ? | In `neo.js` only. The live client doesn't use it. |

Client-side bookkeeping, all in live `js/traces.js`:
- `inflightExpand` and `inflightStranger` (one request per node at a time);
- `expandErrors` (stops automatic retries until Retry is pressed);
- `imgCache` and `srcCache`;
- `canExpand(id) = x_open && !error`, `isExpanding`, `isExpandingStranger`, `expandError`, `clearExpandError`;
- `converterOn()`, which is always true.

### 2.6 What the synthesis behind it means (from `uiAdapter.js`)

- **Deeper**: the base proposition, an idea underneath (`deeper[].what_about`, `lineage`). Reason prefix "Underneath:".
- **Closer**: a real-world specimen, an instance (`closer[].external_examples`). Prefix "An instance:".
- **Kin**: a cultural touchstone with the same feeling from a different angle (`kin[].external_touchstones`). Prefix "Both:".
- **Stranger**: a contrasting execution, a flip with a key element missing (`stranger[].external_executions` plus
  "Why it surprises"). Prefix "A leap:".
- Echoes of earlier keeps are added to the reason as ` · ↺ Echoes your k_3: …`.

The live Keep page labels said: Deeper "The idea beneath it", Closer "Same feeling, same technique", Kin "Same feeling,
different angle", Stranger "Key element missing". The new UI says Kin "The most like it", Stranger "The least like it"
and Closer "Something particular". Which wording to use is decision D7.

### 2.7 What the live client does, screen by screen

**Starting up**
- `here = latestKeepId()`. With no keeps it opens **Keep**, not Drift.
- Otherwise it opens Drift with a fresh trail: `leaveStar('start', '#ffdc5e')`, the arrival animation, and
  `space.home()` plus `glide(40)`.

**Drift**
- `render()` draws the trace, the neighbours and the hint, then calls `maybeExpand(here)`: if the node is still
  `x_open`, it asks `/api/drift/expand`.
- While that runs, all four neighbours are disabled with `.loading`: title "Synthesising…", meta
  "Applying <Name> rules". A missing neighbour shows "—".
- The hint shows the state:
  - "Synthesising four fresh directions from here…"
  - "Re-synthesising Stranger at distance N/5…"
  - "Synthesis paused · <error> [Retry]" (`.retry-inline`; Retry clears the error and expands again)
  - otherwise the neighbour's `why`, or "Back to: …" while pointing at a trail star.
- `drawTrace`:
  - dialogue as `.dialogue-lines > p.d-line(.turn) > span.speaker`;
  - `context` hidden when it says the same as the text, and `residue` hidden when it says the same as the text or the
    context (`normCmp` drops the "Underneath:/An instance:/Both:/A leap:" prefix, lower-cases and drops punctuation);
  - the label is `Form ● Kept` for `mine`.
- `#arrival` (under the card) says how you got here:
  - "↑ Deeper from “<previous title>”" with the reason;
  - "Trail origin · Your keep" for a keep;
  - the reason is dropped if the card already says it.
- `#read-more` and `#trace-img` come from `/api/source` and `/api/image`. Every answer is checked against the node
  still being shown.
- Neighbour titles use `title || text`, and the meta reads "Form · source[0]".
- **Refresh** (`#refresh`, the text "Refresh", title "Re-synthesise all four directions") calls
  `apiExpand(here, trail, far, force: true)`.
- **How far**, when changed, calls `apiResynthStranger(here, trail, far)`. Only Stranger changes, and it shows
  `.loading` meanwhile.
- **Add to sequence** and **Keep trail as a sequence** only toggle a set in memory. There was no Sequences screen;
  Sequences and Search were disabled in the dock ("Not designed yet").
- **Open** only toggled `body.open` and glided the camera. There was no panel.
- `go(dir)` does nothing while expanding, or while Stranger is being re-synthesised and you go Stranger.

**Keep**
- Submit puts the button in "Synthesising…", says "Synthesising four directions…", and shows a placeholder card ("Reading…" plus the text).
- `#found` shows five rows with "…".
- Then `POST /api/keeps`. On success it says "Saved as k_N." and shows:
  - the card;
  - "Reading its form";
  - the four neighbours with their reasons;
  - "Not a passage? Change it:" with form words, which call `/api/keeps/form`;
  - "Essence extracted": the server's `res`, **read-only**;
  - Done.
- On failure it shows the error and hides the result.
- **Done** calls `arriveAt(id, true)`: back to Drift **with a fresh trail**, the rush of stars, and the words arriving
  late.

**Field**
- A button on every star (`title || text`, `source[0]`).
- Tap twice on touch screens.
- It had no corner names, Distance, Show, head or hover card.

**Keys and touch**
- Arrow keys drift; Escape closes Open, or goes back to Drift.
- Wheel moves the camera except in Keep.
- A one-finger swipe of more than 50 px drifts; two fingers fly.

**No stars** (WebGL off): `body.starless`; everything else works.

### 2.8 Elements and styles only the live page has

- Elements: `#trace-img` (figure), `#arrival`, `#refresh`, `#read-more` (a link), `kbd` arrows in the neighbour
  labels, and `#essence[readonly]` labelled "Essence extracted".
- Styles: `.neighbour.loading .title` (blurred, .72), `.retry-inline`, `.dialogue-lines`, `.d-line`, `.speaker`,
  `.d-line.turn`, `.arrival`, `.arr-how`, `.arr-why`, `.trace-img` (fades in on `.loaded`, max height 200, caption
  over a gradient) and `a.action`.
- `js/trail.js` is **the same file** in both UIs.

---

## 3. The new UI, as it works

### 3.1 Files and build

| File | Lines | Role |
|---|---|---|
| `index.html` | 159 | The page: header (First run, Guide, Why?, How far), trail, Drift (four `.neighbour` boxes, `.fovea`, `#about` aside), `#thoughts`, `#field-head`, `#keeping`, `#arrive` (First run), `#sequences`, `#old-overlays`, `.field-hint`, dock. |
| `js/app.js` | 863 | Everything on screen: Drift, glows, trail, moving, Field, Keep wiring, First run, Guide/Why wiring, keys, mouse, touch, the stars. |
| `js/traces.js` | 311 | The **fixed** thoughts (18), `starColor`, `corners`, `cornerOf`, the two neighbour loops, `neighbour`, `nearStranger`, `another`, `formOf`, `arrange` (fits your own thoughts in). |
| `js/keep.js` | 194 | Keep page; own thoughts in `localStorage['afterimage.thoughts']`; notes on others' thoughts in `localStorage['afterimage.notes']`; `createKeeper` → `{ open, keep, change }`; `mineIds`, `note`. |
| `js/old-ui.js` | 337 | The prototype's Search, Sequences and Field's head, each in a shadow root with `css/old.css`. `createOldUi` → `{ setDay, head, showSequences, search, close, busy, has, toggle, keepTrail, forget }`. |
| `js/space.js` | 511 | three.js starfield and camera (see 3.6). |
| `js/trail.js` | 104 | The trail constellation (the same as live). |
| `js/guide.js` | 125 | Guide: 14 stops; seen-flag `localStorage['afterimage.guided']`; starts by itself once. |
| `js/why.js` | 132 | Why?: 39 notes read on the elements; on/off in `localStorage['afterimage.why']`. |
| `js/glow.js` | 22 | `RAMP`, `REACH`, `edgeGlow(w, h)`: the glow in characters around a box. |
| `js/traces.test.mjs` | 112 | `npm test`: checks the loops, corners, refresh and where new thoughts land. |
| `css/styles.css` | 677 | The new look. |
| `css/old.css` | 640 | The prototype's stylesheet, used only inside the shadow roots, with 10 `/* changed: */` tweaks. |

- Vite 8, three 0.187.
- Scripts:
  - `npm run dev:soft` → http://localhost:5176 (the soft look, `body.soft`: `--ground #09090e`, `--star #c4c4c8`);
  - `npm run dev` → :5174 (black ground);
  - `npm run build:soft` → `dist-soft/`;
  - `npm run build` → `dist/`;
  - `npm test`.
- Vite-only things in the code:
  - `import css from '../css/old.css?raw'` in `old-ui.js`;
  - `import.meta.env.MODE === 'soft'` in `app.js`;
  - the bare `import * as THREE from 'three'`.
- So the new UI **must be built**; it can't be served file by file as the live site is.
- The built `index.html` loads `./assets/index-<hash>.js` (module, in `<head>`). `space-<hash>.js` comes later.
- Built with `--base=./`, so every path is relative.

### 3.2 A trace in the new UI (`js/traces.js`)

```
star [x, y, z]   x and y about ±72 and ±68; the sign of x and y picks the corner and the colour
text             the words · title: the short title (Field, Search) · presence 0–1 (brightness; Field's "Vivid/Steady/Fading/Faint")
form             'Passage' | 'Scene' | 'Dialogue' | 'Moment' | 'Concept'
context          dim fuller words, shown above the text · after: more words after it (Proust only)
source           [..]; source[0] is the meta line
residue          what stayed (shown under the card in italic)
kept             kept already (a fixed thought) · mine: your own
keptBy, others   "1,204 people kept this", [[name, note]…] in the Open panel; otherwise "Private trace. Only you can see it."
frames, bw       three CSS backgrounds for a film's stills (joan, vertov, potemkin) · rhythm: a digit string, one bar per shot (8 and up = held)
diagram          inline SVG line drawing (stance, estrange, kuleshov, involuntary)
```

- `starColor`: top-left `#ff6fb8`, top-right `#2bd9bd`, bottom-left `#cf7dff`, bottom-right `#ffb454`. Live uses the
  same function.
- `corners`: "Watching yourself live" (top-left), "Telling it slant" (top-right), "Memory through the senses"
  (bottom-left) and "Faces and cuts" (bottom-right), placed at ±70, ±84.
- **Neighbours are worked out, not stored.** Two loops run through every thought:
  - `across`: Kin is the one before, Stranger the one after;
  - `down`: Deeper is the one before, Closer the one after.
  - `neighbour(id, dir)` gives `{id, why}`, and going back always undoes a drift.
- Your own thoughts are fitted into the loops by `arrange`: word likeness, plus a star `spot` near their Kin.
- `another(id, dir, turn)`: refresh. It gives the next best thought for that direction, with an honest reason.
- `nearStranger`: with How far at 1 or 2, the Stranger comes from the same corner.

### 3.3 Screens and behaviour (what must keep working)

**Drift** (`#drift`)
- Four neighbours. Each is a `<div class="neighbour">` holding:
  - a `.label` with the name and a **refresh icon** `.again` (the owner asked for this instead of arrows: "another
    one" per direction);
  - a `.go` button with the title and meta.
- Pointing at a neighbour glows it in characters, flickering every 140 ms. The hint shows its reason with a dot **in
  that neighbour's colour** (`--ghost`).
- Actions:
  - **Open** opens the `#about` panel: "What stayed for you" (a note, saved by `note()`), "What stayed for others",
    "Connections" (the four, clickable) and "Copy link" (`#thought/<id>`);
  - **Keep/Kept** marks a fixed thought kept (silver → coloured);
  - **Add to sequence** puts it in the open Sequence;
  - **Edit** (only on your own) opens it in Keep.
- **Keep trail as a sequence** turns the trail into a new Sequence, marks everything in it kept, and goes to
  Sequences.
- Moving:
  - the old card slides away and leaves a 300 ms afterimage;
  - a burst of characters in the direction's colour;
  - the camera turns and glides by How far;
  - the new card arrives blurred from the side.
- Keys:
  - arrows drift;
  - **Backspace** goes one step back along the trail;
  - **Enter** opens;
  - **/** opens Search;
  - **Escape** closes, in order: Why?, then Open, then back to Drift.
- Touch: the card follows your finger, and the neighbour being pulled leans in and sharpens. Past the line (70–130 px)
  letting go drifts; before it, everything springs back. The hint says why while you pull.
- Long cards scroll. The main glow behind the card flickers slowly (300 ms) at a lowered opacity.

**Trail** (`#trail`)
- The stars of where you've been, in each direction's colour (start `#ffdc5e`).
- Click a star to go back; hover it for "Back to: …".
- Visible on every screen.

**Field** (`body[data-view=field]`)
- The camera flies out to see the cluster head-on, fitted between Field's head and the hint (`setRoom`). The cluster
  is made smaller.
- The four corner names come from the prototype.
- Stars that aren't kept are silver (`#d9d9de`). The last kept one has a ring (`fresh`). Brightness follows
  `presence`.
- Hovering a star shows the prototype's hover card with no box: title, then "form · source", then how vivid it is.
- The mouse makes the view *look around* (it follows the pointer); you never drag.
- Clicking a star flies into it. Coming back to Drift dives into **a random small star** near it. That star changes
  with each new thought. The glow behind the words opens out of it.
- **Field's head** (the prototype's, in a shadow root):
  - "Your field", "N traces · 4 regions · N fading";
  - "One came back today" with the blurred signature;
  - **Distance**: Regions / Titles / Words (Words moves in closer, ×1.8);
  - **Show**: All / Passage / Scene / Dialogue / Moment / Concept. The other forms dim to small, dimmer stars but stay
    visible.
- Field → Sequences: a fast fly-out (`space.away()`) while the stars fade. Sequences → Field is quick.

**Keep** (`#keeping`)
- Samples: "A passage / A scene / A dialogue / A moment".
- **Keep** saves to `localStorage` at once.
- `#found` lists, each lit as a small star: "Reading its form", "Its corner of your field", and the four neighbours
  with reasons.
- Then: change form; "Its essence, in your words" (editable); "Where it's from"; **Done**; **Remove** (two presses:
  "Remove for good?").
- Done goes to Drift on the new thought with the rush of stars, and rings it in Field. It does **not** reset the
  trail.

**Sequences** (the prototype's screen)
- Two sample sequences, plus any trails kept.
- Words for tabs and actions: Add a trace, Suggest a cut, View as a page / Back to the strip. On each card: ← → Remove.
  On a suggested cut: Accept and Dismiss.
- The cut separators are **white**.
- Each card has **one** glow in characters, like a neighbour's, flickering. Its colour shows how the card came from the
  one before (deeper / kin / stranger / closer, from the trail's own steps when it was a kept trail). The first card
  is in the start colour.
- Writing a cut:
  - the box looks like the Search box (lighter, rounded) with the white character glow and no outline;
  - **Save** sits at the box's bottom-right, off the line;
  - Enter saves; Escape cancels.
- Kept only in memory for now.

**Search** (the prototype's overlay)
- Opens from the dock or with `/`.
- Matches the words, plus the prototype's meanings (`SYN`: faces, memory, slant, trains, sea, city).
- The box glows in white characters while focused, with no outline. Esc closes it.

**First run** (`#arrive`)
1. "Close your eyes for a second." appears alone in the middle of the dark (large, `--murmur`).
2. At 1.4 s the question comes out of a blur.
3. At 2.4 s the box and buttons follow (`dawn` keyframes: blur 10 px, 1.6 s, `cubic-bezier(.2,.7,.2,1)`).
4. Buttons: Keep it, Use an example, Skip to the app.
5. Keep it saves, then the thought **develops**: the card starts grey and blurred, and four steps tick off at 620 ms
   each, each lighting a star (Reading the form, Looking for the source, Finding the line, Choosing a glow). Then the
   card sharpens with a short coloured flash on its text.
6. Then "Not a … ? Change it", "What stayed?" and **Show me what belongs near it**.
7. That brings in **Four things that belong near it**. Choosing one is your first drift.

**Guide**: 14 stops, one more than the prototype's 13. The extra one is "Another one", for the per-direction refresh.
It starts by itself once.

**Why?**: numbered notes on the elements, with a side panel. They refresh every 600 ms while on.

**Links**: `#drift`, `#field`, `#keep`, `#sequences` and `#arrive` open those screens. `#thought/<id>` opens that
thought with its panel open.

### 3.4 Look (what "the new UI's design" means)

- **Colours** (`:root`):
  - `--ground #000` (soft `#09090e`), `--retina #ece7df`, `--murmur #a8a5b4`, `--faint #85829a`, `--haze #2c2b38`;
  - `--ember #f2a65a`, `--ghost #6fc3d9`;
  - directions: `--deeper #d1ae6d`, `--kin #6fc3d9`, `--stranger #fff`, `--closer #d16d6d`;
  - `--well rgb(8 8 13/.72)`, `--glow #d9d9d9`, `--star #fff`.
- **Type**: `--ui` Familjen Grotesk, `--reading` Literata (and italic), `--title` Imbue. Dialogue is Courier.
- **Glows**: characters ` .·:-=+` in 8 px monospace.
  - Behind the card: a radial falloff, flickering.
  - Around a box being written in: `edgeGlow`, densest at the edge.
  - Neighbour style: a stepped radial haze at .2 with characters at .13.
- **Buttons** are words (`.action`). A star is a white-hot point with a haze in its own colour (the
  `--star-color` gradient).

### 3.5 What the new UI keeps in the browser

| Key | Holds |
|---|---|
| `afterimage.thoughts` | Your own thoughts: `[{ id: 'mine-<ms>', text, form, residue, from, when }]` |
| `afterimage.notes` | `{ <id>: 'what stayed' }` for thoughts that aren't yours |
| `afterimage.guided` | `'1'` once the Guide has been seen |
| `afterimage.why` | `'1'` while Why? is on |
| `afterimage.day` | Daylight (unused) |

### 3.6 `js/space.js`: the starfield, in both UIs

| Method | Live | New |
|---|---|---|
| `setThoughts(list, elements[, names])` | `list: {at, color}` | `list: {at, color, dim, light}`, plus the corner-name elements |
| `setCalm`, `setAwake`, `setColor`, `setPointer`, `push`, `glide`, `rotate`, `rush`, `home` | yes | yes (setAwake also lands a flight that is under way) |
| `leave(i)` (out to Field) | yes | yes, always ends head-on (`pose`), fitted with `fieldDistance` and `fieldPivot` |
| `enter(i)` | yes | `enter(i, star)`: into the thought's own star, or into a random small star near it (`smallOf`) |
| `setRoom(top, bottom)`, `setNear(n)`, `away()`, `spot()` | no | yes (fit between head and hint; Distance; fly out to Sequences; screen point of the dive) |

---

## 4. Feature by feature: live → new → what to do

| Live behaviour | In the new UI | Do |
|---|---|---|
| State from `window.__AI` | Fixed `traces` + `localStorage` | Replace the data layer (5.2). Keep the export names. |
| Boot on the latest keep; Keep screen when there are none | Boots on the latest own thought, or `woolf` | `here = latestKeepId()`. With no keeps, open **First run** or Keep (D1). |
| Neighbours from `n`/`r` | Worked out from loops | `neighbour()` reads `t.n`/`t.r` (5.2). |
| `x_open` → `/api/drift/expand` on arrival | none | Add `maybeExpand(here)` to `render()`. |
| Neighbour loading "Synthesising…", "—" when missing | none | Add `.loading` and empty states to `renderNeighbours()`, styled the new way: no pills, blurred title (5.3). |
| Hint: synthesising / re-synthesising / "Synthesis paused · Retry" | Only the reason | Add the states to `showHint()`. Retry is a text button. |
| `#refresh`: re-synthesise all four | A refresh icon per direction (`.again`) | The owner wants per-direction refresh: keep the icons. Map them per D2. |
| How far → `/api/drift/stranger` | How far changes Stranger locally (`nearStranger` at 1–2) plus a hint | Call `apiResynthStranger`. Show `.loading` on Stranger only. Drop `nearStranger` with the server (D3). |
| `#arrival`: how you got here and why | none (the hint and trail cover part of it) | Add it under the card in the new style (5.3). |
| `#read-more` from `/api/source` | none | Add it as a text action ("Read more ↗") (5.3). |
| `#trace-img` from `/api/image` | Film stills are drawn as CSS gradients (`frames`) | Add the figure above the card (fade in, caption). Keep `frames` for nodes that have them. |
| Dialogue as lines with speakers | One blockquote in Courier | Draw `lines` as speaker plus line, **in Courier** (`.said`). The turn line is brighter. |
| `context`/`residue` deduped with `normCmp` | Shown as given | Port `normCmp` and the dedupe into `drawTrace`. |
| Neighbour title `title || text` | `text` | Use `title ?? text` for server nodes, whose `text` can be long. |
| Keep: `POST /api/keeps`, loading rows, form via `/api/keeps/form`, essence read-only | Local save, editable essence, "Where it's from", Remove, samples | Submit is async with the loading state (5.4). See D4 and D5. |
| Keep Done resets the trail | Done keeps the trail | Reset the trail on a **new** keep, as live did. Careful: `arriveAt`'s second argument now means "fly into its own star" (5.3). |
| Field: no names | Corner names, head, Distance, Show, hover card | Corner names from `__AI.REG` (5.5). |
| `cameBack` unused | Hard-coded "One came back today" → Proust | Use `__AI.cameBack.text`, and its `id` for the click (5.5). |
| `SEQ` unused; no Sequences | Sequences with two samples | Start from `__AI.SEQ`, then decide on saving (D6). |
| `frontmatter.keep_count` unused | The head counts traces | Optional: show keeps (5.5). |
| Sequences/Search disabled | Both work | Keep. Search works on whatever `traces` holds. |
| No Open panel | Open panel | Keep. Notes and Connections need decisions (D5). |
| No Kept toggle | Keep/Kept on fixed thoughts | With the server, "keeping" an outside node needs a decision (D8). |
| No Copy link | `#thought/<id>` | Works if server ids are stable (they are: `k_*`, `ext_*`, drift ids). |
| Arrow `kbd` in labels | Removed for the refresh icon | Keep it removed. |
| `body.starless` | Same | Keep. |
| Always the soft ground | `body.soft` only in soft builds | Deploy `npm run build:soft`. |

---

## 5. How to convert, step by step

Work in the new UI. Its files and look are the base. Bring the server behaviour in, not the other way round.

### 5.1 Serve the new UI from the server

1. `npm run build:soft` gives `dist-soft/`: `index.html` and `assets/*` with hashed names.
2. On the server, serve `dist-soft/` as the static root, in place of the old `index.html`, `/js` and `/css`.
3. Write `<script>window.__AI = {…};</script>` into `dist-soft/index.html` at request time, as is done now. Anywhere in
   `<head>` or `<body>` works: the built module script is `type="module"`, so it runs after the page is parsed and
   sees `__AI`. Escape `</script>` inside the JSON.
4. Keep the `/api/*` routes as they are. The new code calls them with absolute paths (`/api/...`).
5. Cache `assets/*` for good (the names change with their content); don't cache `index.html`.
6. Keep `/assets/icons/mark.svg` reachable if anything outside the build links it (the old page did, absolutely).

### 5.2 Swap the data layer, keeping its exports (`js/traces.js`)

Every other module imports from `traces.js`. Keep these names so their code hardly changes: `traces`, `starColor`,
`corners`, `cornerOf`, `neighbour`, `FORMS`, `start`. Then add the live functions:

- `keepIds`, `latestKeepId`;
- `applyServerState`, `mergeExpandedNodes`, `mergeStrangerNode`;
- `canExpand`, `isExpanding`, `isExpandingStranger`, `expandError`, `clearExpandError`;
- `apiKeep`, `apiSetForm`, `apiExpand`, `apiResynthStranger`, `apiSource`, `apiImage`.

Copy them from the live `js/traces.js`: the logic is right, and only `adaptNode` needs to give the new shape.

```js
// adaptNode for the new UI: the live mapping (2.4), plus what the new drawing reads.
function adaptNode(id, raw) {
  /* …live code for form, formKey, text, context, lines, source, star… */
  return {
    id, star, form, formKey, text, context, lines, source,
    title: raw.title || text.slice(0, 48),
    residue: raw.res || '',
    presence: typeof raw.p === 'number' ? raw.p : 0.85,     // Field brightness, the vivid/fading words
    mine: Boolean(raw.mine),
    kept: Boolean(raw.mine),                                // silver until kept (D8 for outside nodes)
    frames: FRAMES[raw.frames] ?? undefined,                // 'joan' etc. → the new UI's three CSS stills
    bw: raw.bw ? true : undefined,
    rhythm: typeof raw.rhythm === 'string' ? raw.rhythm : undefined,
    x_open: Boolean(raw.x_open), show_image: Boolean(raw.show_image),
    n: { ...(raw.n || {}) }, r: { ...(raw.r || {}) }, meta: raw.meta ? { ...raw.meta } : {},
  };
}
export const neighbour = (id, dir) => ({ id: traces[id]?.n?.[dir] ?? null, why: traces[id]?.r?.[dir] ?? '' });
```

- `FRAMES`: take the `frames` arrays of `joan`, `vertov` and `potemkin` from the current `traces.js` before replacing
  it. The server's adapter currently sends `frames: 'joan'` and a made-up `rhythm` for **every** scene keep. Decide
  whether to show those or only real ones (D9).
- `corners`: build them from `__AI.REG`, keeping the new UI's positions and order:

  ```js
  corners = [REG.outside, REG.slant, REG.senses, REG.faces].map((r, i) => ({ name: r.name, at: [[-70, 84, 0], [70, 84, 0], [-70, -84, 0], [70, -84, 0]][i] }))
  ```

  Rebuild them in `applyServerState`, because the names change with the synthesis. Field's `drawThoughts` makes the
  name elements once at load (`names` in `app.js`); remake them when `REG` changes.
- `start`: with the server there is no `woolf`. Use `latestKeepId()`, and handle `null` everywhere `start` is used:
  `firstRun()` in `app.js`, and the trail fallback in `keeper.changed`.
- Remove or set aside the local-only pieces: the fixed `traces`, `across`/`down`, `another`, `nearStranger`,
  `arrange`, `formOf`, `likeness`. **Keep a copy** if offline/demo mode is wanted (D10).
- Make the module hydrate from `window.__AI` when it loads, as live did. Merging keeps the same objects where possible
  (live replaces them), so re-render after every merge.

### 5.3 Drift (`js/app.js`)

- **Boot** (`firstRun()`): `here = latestKeepId()`. With none, `visit('arrive')` or `visit('keep')` (D1). Drift must
  not draw with `here == null`. Guard `render()` and `setView('drift')` as live does.
- **`towards(dir)`** is what every neighbour drawing calls (`renderNeighbours`, `showHint`, `renderAbout`, swipe hint,
  `go`). Make it return `neighbour(here, dir)`, plus the refresh decision (D2). Handle `id == null`: no title, and
  `go` does nothing.
- **`render()`**: after drawing, call `maybeExpand(here)` (live code). When the request settles, `drawThoughts()`, and
  if still on that node, `renderNeighbours(); showHint()`.
- **`renderNeighbours()`**: while `isExpanding(here)` or `canExpand(here)` (or for Stranger,
  `isExpandingStranger(here)`):
  - add `.loading` to the box and disable its `.go`;
  - set title "Synthesising…" and meta "Applying <Name> rules" (Stranger: "How far · N/5").
  - Missing neighbour: "—" and disabled.
  - Keep the box structure (`.label` + `.again` + `.go`). Disable `.again` while loading.
- **`showHint()`**: the live states (2.7) come before the reason. "Retry" is a text button styled like the others,
  and it calls `clearExpandError(here); maybeExpand(here)`.
- **`go(dir)`**: return early while expanding (live guard). `clearExpandError(here)` before moving.
- **Arrival line**: add `<div class="arrival" id="arrival" hidden>` under `#trace` in `index.html`, and fill it with
  live `renderArrival`. The way you came is the trail's last step: `steps.at(-1).way`. Style it the new way: Literata
  italic, `--faint`, centred, small.
- **Read more and image**: add `#trace-img` (above `#trace`) and a `<a class="action" id="read-more" target="_blank"
  rel="noopener" hidden>Read more ↗</a>` in `.actions`. Call live `loadMediaAndSource(here, trace)` from
  `renderTrace()`.
- **`drawTrace`**:
  - for `lines`, draw each line with its speaker, in Courier (`.said`). Keep the speaker small, upper case, `--ui`, and
    the turn line `--retina`;
  - add the `normCmp` dedupe for `context` and `residue`;
  - keep everything else (form label, `· short`, Kept / Not kept yet, frames, rhythm, drawing, after, source).
- **Kept toggle** (`#kept`) and **notes** (`#note`): see D5 and D8.
- **`arriveAt(id, star)`**: in the new UI the second argument means "fly into this thought's own star" (Field). Live's
  `arriveAt(id, true)` meant "start a fresh trail". For Keep's Done, reset the trail **explicitly**
  (`steps = []; here = id; leaveStar('start', STARTED)`) and then call `arriveAt`.
- **How far** listener: keep the hint text, and add `apiResynthStranger(here, trailIds, far())` with the
  loading/settled re-render (live code). `trailIds = steps.map(s => s.id)`.
- **Per-direction refresh** (`again(dir)`): see D2. Its spin animation stays.
- **Copy link** and `#thought/<id>` work unchanged once `traces` holds server ids.

### 5.4 Keep (`js/keep.js`) and First run

- **Submit**:
  1. Disable Keep ("Synthesising…"); say "Synthesising four directions…".
  2. Show the result area with a placeholder card and five `#found` rows reading "…". They keep their star dots and
     colours; the labels follow D7.
  3. `await apiKeep(text)`, then `draft = res.keep.keep_id`.
  4. Call `changed()` and show the real rows.
  5. On error, say it and hide the result.
- Drop the `localStorage` save for thoughts (the server keeps them), or keep it as an offline fallback (D10). Remove
  the `STORE` reads only after deciding.
- **Form words**: `await apiSetForm(draft, name)`, then `changed()`. The rows reflect the server's answer.
- **Essence**: the server writes it (`res`). Live showed it read-only as "Essence extracted"; the new UI lets you
  write it. See D4.
- **Where it's from**, **Remove** and **Edit** (changing the text): there are no endpoints. See D4.
- **Samples**: keep them, since they just fill the box. Their forms are set on the server by its own reading; to force
  them, call `apiSetForm` after keeping.
- **First run**:
  - `keeper.keep(text)` is synchronous today. With the server, make it return the `apiKeep` promise.
  - Start the develop animation at once and let the steps run while waiting.
  - When the answer comes, fill in the real form, source (`source[0]`), line (`text`) and glow (`cornerOf(trace)`),
    then finish.
  - On error, show it under the form and bring the form back.
  - "What stayed?" → D5. Form words → `apiSetForm`.
  - The four come from `neighbour(id, dir)` (the server's `n`/`r`).
- `mineIds()` becomes `keepIds`. Every place that unions it into `kept` keeps working.

### 5.5 Field and its head

- Corner names: from `REG` (5.2). The prototype's names stay as the fallback when `REG` is missing.
- Silver/coloured: `kept` from `mine` (plus D8).
- Brightness: `presence` from `p`. Hover card: `title`, `form · source[0]`, then vividness.
- **One came back** (`old-ui.js`):
  - replace the fixed text with `__AI.cameBack.text`;
  - make the click go to `__AI.cameBack.id`. When it is `null`, hide the card or make it go to Keep.
  - `createOldUi` needs it passed in (for example `createOldUi({ …, cameBack })`), plus a way to refresh it after
    keeping.
- Stats: "N traces · 4 regions · N fading". Optionally, use `frontmatter.keep_count` for keeps.
- `drawThoughts()` after every state change (keep, expand, stranger, form). It already redraws Field's head.

### 5.6 Sequences and Search

- Start `SEQ` in `old-ui.js` from `__AI.SEQ`. The server's shape `{title, meta, items, cuts:[{t}]}` is the same as the
  prototype's. Drop the two sample sequences when there is server data. For saving, see D6.
- Kept trails add `ways` (the direction of each step) for the card glows. Keep that field when saving.
- Search reads `traces` (title, words, `source[0]`, residue) and works as is.

### 5.7 Styles to add (in `css/styles.css`, the new look)

| Element | How |
|---|---|
| `.neighbour.loading .title` | Live's blur(3px) and opacity .72. No box, no spinner. |
| `.retry-inline` | A text button: inherits font and colour, underlined, like `.action`. |
| dialogue lines | Courier (rule 5); speaker in `--ui`, small caps feel; turn line `--retina`. |
| `.arrival` | Small, Literata italic, `--faint`, centred under the card; `.arr-how` smaller. |
| `.trace-img` | Live's rules: fade in on `.loaded`, rounded 10 px, at most 200 px, caption on a gradient. |
| `a.action` | Same as the `.action` buttons. |

### 5.8 Tests

- `js/traces.test.mjs` checks the fixed loops and corners, which go away. Replace it with tests of `adaptNode`:
  - each form's text, context, source and lines;
  - star from `x`/`y`, and the hash fallback;
  - the region → corner order;
  - `neighbour` from `n`/`r`;
  - `mergeExpandedNodes` and `mergeStrangerNode`.
- Run `npm test` and `npm run build:soft` before deploying.

---

## 6. Decisions to make before or during the conversion

| # | Question | Options | Suggested |
|---|---|---|---|
| D1 | No keeps yet: what opens? | Keep (as live), or First run | First run: it is the new UI's way in, and it keeps through the server. |
| D2 | Per-direction refresh with a server that only re-synthesises Stranger (or all four) | (a) Stranger → `/api/drift/stranger`, others → `/api/drift/expand` with `force`, keeping only that direction's answer; (b) a new endpoint taking `dir`; (c) cycle through other loaded nodes locally | (b), with (a) until it exists. |
| D3 | How far at 1–2 kept Strangers in the same corner locally | Server only, or both | Server only: it is given `far`. |
| D4 | Essence editing, Where it's from, Remove, Edit text | Add endpoints, keep them in the browser on top of the server, or hide them in server mode | Add endpoints. Until then, show essence read-only and hide Remove and Edit, which would otherwise look like they worked. |
| D5 | Notes on outside thoughts ("What stayed for you") | Browser only (`afterimage.notes`, as now) or an endpoint | Browser now; an endpoint later. |
| D6 | Saving Sequences and cuts | Memory only (as now), browser, or an endpoint | Browser now (`afterimage.sequences`). |
| D7 | Direction wording | The server's lens meanings (2.6) or the new UI's | The server's meanings, in the new UI's short style: they describe what the server actually returns. |
| D8 | "Keep" on an outside node | Mark kept in the browser only, or `POST /api/keeps` with its text (makes a new `k_`) | Browser only, so you don't get duplicate keeps. |
| D9 | Made-up stills and rhythm the server sends for every scene | Show them, or only for nodes with real ones | Only real ones: don't show prototype filler as data. |
| D10 | Offline/demo mode with the fixed thoughts | Drop, or keep behind a flag when `__AI` is missing | Keep: the shared artifact has no server. |

---

## 7. Checking nothing was lost

Run through both UIs side by side. Every line should behave the same on the new UI, in the new look.

- [ ] Empty store: the right first screen (D1); keeping the first idea works through the server.
- [ ] Keep: loading state, server answer, rows, form change saves (reload: still changed), errors shown.
- [ ] Drift on an `x_open` node: four "Synthesising…" neighbours, then filled. Pressing a neighbour while loading does
  nothing.
- [ ] Server error: "Synthesis paused · <error> Retry"; Retry works.
- [ ] How far: only Stranger reloads, with "Re-synthesising Stranger at distance N/5…".
- [ ] Refresh per direction does what D2 says, and the icon spins.
- [ ] Arrival line under the card; "Trail origin · Your keep" on a keep.
- [ ] Read more appears for outside sources; a picture appears for `show_image` nodes and fades in, with its caption.
- [ ] Dialogue lines with speakers, in Courier.
- [ ] Context and residue are not shown twice.
- [ ] Field: corner names from `REG`, silver vs coloured, presence, hover card, Distance, Show, One came back from
  `cameBack`.
- [ ] Sequences start from `SEQ`; Search finds server nodes; Copy link to a server id reopens it.
- [ ] First run → develop → four, all against the server.
- [ ] Guide's 14 stops point at real elements; Why? notes still land.
- [ ] Every look rule in section 1 and Appendix A still holds: no pills, character glows, Courier dialogue, colours.
- [ ] Starless (WebGL off) still works; reduced motion still works.
- [ ] `npm test`, `npm run build:soft`, then the server serves `dist-soft` with `__AI` written in.

---

## 8. Pitfalls already met in this codebase

- **`:is()` specificity.** `:is()` takes its strongest argument's specificity. A rule like
  `body[data-view="arrive"] :is(#arrive .dark, …) { animation: … }` beat the later
  `body[data-view="arrive"] #arrive h2 { animation-delay }`, so First run's delays never ran. Now each element sets
  `--after`.
- **Shadow roots.** Search, Sequences and Field's head live inside shadow roots:
  - query them through the root, not `document`;
  - `:host{all:initial}` resets inheritance, but CSS custom properties still come through;
  - keys typed there arrive with `event.composedPath()[0]` as the input.
- **Background browser tabs** pause `requestAnimationFrame` and CSS animations. To check motion, look at
  `document.getAnimations()` timings, or pause and seek them. Don't trust screenshots of a hidden page.
- **Tests that keep something** write to `localStorage`. Save it first and put it back.
- **Editing with `sed -i ''`** replaces the file, and Vite can miss the change. Rewrite in place instead.
- **`.thought > span`** once matched the hover card. The card is a `<small>` for that reason.
- **Flights frozen while asleep** left the camera tilted. `setAwake(false)` now lands a flight, and Field always ends
  head-on at `pose`.

---

## Appendix A: the changes the owner asked for in the new UI (all must survive)

In the order they were asked, 2026-12-05 to 06.

**Field**
1. The prototype's four corner names in Field; smaller text; Distance and Show added.
2. The prototype's hover card, without its box. The mouse **looks around** (follows the pointer, smoothly) instead of
   dragging.
3. Show dims the other forms: they still glow, dimmer and smaller, "a little star too".
4. A view that can't break or tilt: always head-on, refit on resize, flights landed when hidden.
5. Field → Sequences: a fast fly-out (as fast as entering Drift) while the stars fade; no character glow in Sequences.
6. A smaller cluster, plus the prototype's Field head strip.
7. Faster, seamless Field → Sequences. Zoom out of, and back into, **a random small star** (a new one with each new
   thought), not the big one. The trail is always visible.

**Drift**
8. The prototype's film stills shown in the thoughts; rhythm bars explained; concept diagrams brought in.
9. Dialogue in Courier only.
10. A refresh icon next to each of the four directions, instead of the arrow.
11. The hint's dot takes the colour of the neighbour being pointed at.
12. The main white glow behind the card made less opaque.

**Keep**
13. The Keep box glow: white, then in characters, then much softer.

**Sequences and Search**
14. Sequences cut separators white.
15. One glow per Sequences card, coloured by how it relates to the one before. Then in characters: soft, dim, a
    little brighter, animated, and like a neighbour's glow.
16. Search box: a white character glow, no outline.

**Parity and header**
17. Compared with the prototype, then "add all, whilst keeping the same design fashion". Full parity, new look.
18. Header extras: Guide and Why? shown. First run shown (added back "for now"). Daylight in code, unused.
19. New thoughts get a star placed and coloured by their corner (quadrant).
20. No pill-shaped buttons: every button is a text button like Open / Add to sequence / Edit.

**Writing a cut and First run**
21. The cut's Save moved to the side (bottom-right of the box).
22. The cut box made like the Search box, with the animated character glow.
23. First run animated like the prototype: the line alone in the dark, then the question, then the box, centred; then
    the thought develops before its four.
