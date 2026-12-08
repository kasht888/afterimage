// A stand-in for the live app's server, only for `npm run dev:live`: it speaks the same API (context.md, section 2) with
// made-up synthesis, so the UI can be tried against a server without touching the real one. Not part of any build.
// Two extra calls, for testing: POST /api/__fail makes the next call fail; POST /api/__reset {empty} starts again.

const REG = {
  outside: { name: 'Unbuyable & Core Threads', x: 24, y: 26, g: 'ember' },
  slant: { name: 'Base Collisions', x: 74, y: 24, g: 'lilac' },
  faces: { name: 'Real Groundings', x: 72, y: 74, g: 'bone' },
  senses: { name: 'Feeling Constellations', x: 26, y: 72, g: 'moss' },
};
const LENS = { // where each lens's nodes sit, their form, and how the server words its reason
  deeper: { reg: 'outside', form: 'concept', why: 'Underneath:' },
  closer: { reg: 'faces', form: 'moment', why: 'An instance:' },
  kin: { reg: 'senses', form: 'dialogue', why: 'Both:' },
  stranger: { reg: 'slant', form: 'passage', why: 'A leap:' },
};
const clip = (text, n = 48) => (text.length > n ? `${text.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : text);
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

let T;
let keepIds;
let made; // how many nodes have been made, for ids and places
let failNext = false;

function reset(empty) {
  T = {};
  keepIds = [];
  made = 0;
  if (!empty) addKeep('She had a perpetual sense of being out, far out to sea and alone; it was very dangerous to live even one day.');
}

/** Give `raw` the words of `form`, as the server's adapter does. */
function shape(raw, form, text) {
  for (const key of ['lit', 'ctxA', 'src', 'say', 'film', 'tc', 'body', 'stamp', 'lines', 'slug', 'act', 'tag']) delete raw[key];
  raw.form = form;
  if (form === 'dialogue') {
    raw.lines = text.split('\n').filter(Boolean).map((line) => { const m = /^([A-Z][A-Z .'-]{1,24}):\s*(.*)$/.exec(line); return m ? [m[1], m[2]] : ['', line]; });
    raw.lines.at(-1).push(1);
    Object.assign(raw, { slug: 'Overheard · stand-in', tag: 'Dialogue' });
  } else if (form === 'scene') Object.assign(raw, { say: text, film: 'A stand-in film', tc: '00:12:40', frames: 'joan', rhythm: '1111191111' });
  else if (form === 'moment') Object.assign(raw, { body: text, stamp: ['6 Dec', '21:40', 'Kept'] });
  else Object.assign(raw, { lit: text, src: ['A stand-in source', 'Stand-in Press', '1999'] });
  return raw;
}

function place(reg) {
  const { x, y } = REG[reg];
  const angle = made * 67 * Math.PI / 180;
  return { x: Math.round(x + Math.cos(angle) * 10), y: Math.round(y + Math.sin(angle) * 9) };
}

/** A node made for `parent` in direction `lens`. */
function child(parent, lens, far = 4) {
  made += 1;
  const id = `x_${made}`;
  const { reg, form, why } = LENS[lens];
  const theme = clip(parent.title, 30);
  const text = {
    deeper: `What can't be bought: the idea under “${theme}”`,
    closer: `A Tuesday on the stairs, when “${theme}” happened for real`,
    kin: `MOTHER: Did you eat?\nSON: I'm fine.\nMOTHER: That's not what I asked.`,
    stranger: `The opposite of “${theme}”, from ${far >= 4 ? 'very far away' : 'close by'} (How far ${far}/5)`,
  }[lens];
  T[id] = shape({ created: new Date().toISOString(), title: clip(text.split('\n')[0]), mine: false, reg, ...place(reg), p: 0.72, res: '', n: {}, r: {}, x_open: true, show_image: lens === 'deeper', meta: { lens, parent: parent.id, why: `${why} it holds what “${theme}” leaves out.`, source: 'A stand-in source' } }, form, text);
  return { id, why: `${why} ${lens === 'stranger' ? 'it takes away the one thing' : 'it shares the feeling of'} “${theme}”.` };
}

function grow(id, far) {
  const node = T[id];
  node.n = {};
  node.r = {};
  const nodes = {};
  for (const lens of Object.keys(LENS)) {
    const made4 = child({ ...node, id }, lens, far);
    node.n[lens] = made4.id;
    node.r[lens] = made4.why;
    nodes[made4.id] = T[made4.id];
  }
  node.x_open = false;
  return nodes;
}

function addKeep(text) {
  const id = `k_${keepIds.length + 1}`;
  const reg = ['outside', 'slant', 'faces', 'senses'][keepIds.length % 4];
  const form = /^[A-Z][A-Z .'-]{1,24}:\s/m.test(text) ? 'dialogue' : /\b(I|me|my)\b/.test(text) ? 'moment' : 'passage';
  made += 1;
  T[id] = shape({ created: keepIds.length ? Date.now() : Date.now() - 35 * 86400000, title: clip(text), mine: true, reg, ...place(reg), p: 0.88, res: `${clip(text.split(/[.;!?]/)[0], 60)}, in a line.`, n: {}, r: {} }, form, text);
  keepIds.push(id);
  grow(id, 4);
  return id;
}

function state() {
  const latest = keepIds.at(-1);
  return {
    version: keepIds.length,
    T,
    REG,
    SEQ: [{ title: 'Living Synthesis', meta: `${keepIds.length} keeps · data/synthesis.md`, items: [...keepIds], cuts: keepIds.map(() => ({ t: '' })) }],
    cameBack: latest ? { id: latest, text: `Latest in synthesis.md: “${clip(T[latest].title, 64)}” (baseline).` } : { id: null, text: 'Keep your first idea to start building data/synthesis.md.' },
    keepIds: [...keepIds],
    frontmatter: { schema_version: '1.0', updated_at: new Date().toISOString(), keep_count: keepIds.length, active_convo_topics: [] },
  };
}

async function answer(req) {
  const url = new URL(req.url, 'http://stand-in');
  const body = req.method === 'POST' ? await new Promise((resolve) => { let raw = ''; req.on('data', (c) => { raw += c; }); req.on('end', () => resolve(raw ? JSON.parse(raw) : {})); }) : {};
  const route = `${req.method} ${url.pathname}`;
  if (route === 'POST /__fail') { failNext = true; return {}; }
  if (route === 'POST /__reset') { reset(Boolean(body.empty)); return {}; }
  if (failNext && !route.startsWith('GET')) { failNext = false; throw Object.assign(new Error('The model timed out (stand-in)'), { status: 502 }); }
  if (route === 'POST /keeps') { await wait(1800); const id = addKeep(String(body.raw_keep || '')); return { keep: { keep_id: id }, ui: state() }; }
  if (route === 'POST /keeps/form') { await wait(600); const raw = T[body.keep_id]; shape(raw, body.form, raw.lit || raw.say || raw.body || raw.lines?.map(([who, line]) => (who ? `${who}: ${line}` : line)).join('\n') || raw.title); return { ui: state() }; }
  if (route === 'POST /drift/expand') { await wait(1200); const nodes = grow(body.node_id, body.far); return { nodes, node: { n: T[body.node_id].n, r: T[body.node_id].r } }; }
  if (route === 'POST /drift/stranger') { await wait(900); const { id, why } = child({ ...T[body.node_id], id: body.node_id }, 'stranger', body.far); T[body.node_id].n.stranger = id; T[body.node_id].r.stranger = why; return { stranger_id: id, node: T[id], reason: why }; }
  if (route === 'GET /source') return { url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(url.searchParams.get('q') || '')}`, label: 'Stand-in source' };
  if (route === 'GET /image') return { url: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="560" height="200"><defs><radialGradient id="g" cx="40%" cy="55%"><stop offset="0" stop-color="#cfc7b8"/><stop offset="1" stop-color="#1d1b19"/></radialGradient></defs><rect width="560" height="200" fill="url(#g)"/></svg>')}`, title: 'A stand-in picture', attribution: 'Stand-in picture · public domain' };
  throw Object.assign(new Error(`No such call: ${route}`), { status: 404 });
}

export function standIn() {
  reset(false);
  return {
    name: 'afterimage-stand-in',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n  <script>window.__AI = ${JSON.stringify(state()).replace(/</g, '\\u003c')};</script>`),
    configureServer(server) {
      server.middlewares.use('/api', (req, res) => {
        answer(req).then((out) => {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(out));
        }, (error) => {
          res.statusCode = error.status || 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: error.message }));
        });
      });
    },
  };
}
