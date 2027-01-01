// Live-server companion + interactive visual upgrades:
// 1) Stateless node_snapshot on Drift/Stranger calls + /api/event direction logging + Smart 2-turns-ahead prefetch
// 2) Gradual Cosmos zoom slider + automatic non-intersecting greyed-out text phase-in
// 3) Mouse-reactive ASCII glow behind Keeps with brighter central core
(() => {
  const DIRS = ['deeper', 'closer', 'kin', 'stranger'];
  const nodeCache = new Map();
  const prefetchInflight = new Map(); // node_id -> { promise, controller, depth, branchDir }
  const prefetchDone = new Map();     // node_id -> json
  const prefetchQueue = [];           // { nid, trail, far, epoch, tier, depth, branchDir }
  const PREFETCH_CONCURRENCY = 3;
  const PREFETCH_CACHE_MAX = 180;
  let prefetchActive = 0;
  let prefetchEpoch = 0;
  let prefetchTimer = 0;
  let liveApiInflight = 0;
  let hasScheduledPrefetch = false;
  let currentTrail = [];
  let prevNodeId = '';
  let lastMoveDir = '';
  let moveStreak = 0;
  let activeIntent = null; // { parentId, dir, nid, trail }
  let momentumTarget = null; // { parentId, dir, nid, trail, full4 }

  const rememberNodes = (map) => {
    if (!map || typeof map !== 'object') return;
    for (const [id, raw] of Object.entries(map)) {
      if (raw && typeof raw === 'object') nodeCache.set(id, raw);
    }
  };
  if (window.__AI?.T) rememberNodes(window.__AI.T);

  const getNode = (id) => {
    if (!id) return null;
    const live = typeof window.__AI_GET_NODE === 'function' ? window.__AI_GET_NODE(id) : null;
    return live || nodeCache.get(id) || null;
  };

  const snapOf = (id) => {
    const live = typeof window.__AI_GET_NODE === 'function' ? window.__AI_GET_NODE(id) : null;
    const raw = nodeCache.get(id) || live;
    if (!raw && !live) return null;
    const srcArr = Array.isArray(raw?.src)
      ? raw.src
      : Array.isArray(live?.source)
        ? live.source
        : [raw?.film || raw?.slug || ''].filter(Boolean);
    return {
      title: live?.title || raw?.title || '',
      lit: raw?.lit || raw?.body || raw?.say || live?.text || '',
      src: srcArr,
      form: live?.formKey || String(raw?.form || 'passage').toLowerCase(),
      meta: live?.meta || raw?.meta || {},
    };
  };

  const origFetch = window.fetch.bind(window);

  const getFar = () => Number(document.querySelector('[name=far]:checked')?.value || 2);

  function enqueueDepth2Children(parentNid, parentTrail, branchDir, onlyDirs = DIRS) {
    const node = getNode(parentNid);
    if (!node?.n) return;
    const far = getFar();
    for (const d of onlyDirs) {
      const childId = node.n[d];
      if (!childId) continue;
      enqueuePrefetchOne(childId, [...parentTrail, childId], far, { tier: 2, depth: 2, branchDir });
    }
  }

  function rememberPrefetchResult(nid, j) {
    if (!j || !j.node) return;
    if (j.nodes) rememberNodes(j.nodes);
    if (nodeCache.has(nid)) {
      Object.assign(nodeCache.get(nid), { n: j.node.n, r: j.node.r, x_open: false });
    } else {
      nodeCache.set(nid, { n: j.node.n, r: j.node.r, x_open: false });
    }
    prefetchDone.delete(nid);
    prefetchDone.set(nid, j);
    if (prefetchDone.size > PREFETCH_CACHE_MAX) {
      const oldest = prefetchDone.keys().next().value;
      if (oldest) prefetchDone.delete(oldest);
    }
    // Immediately hydrate the app's live graph `e` so clicking this neighbour is 0ms instant
    if (typeof window.__AI_MERGE_PREFETCH === 'function') {
      try { window.__AI_MERGE_PREFETCH(nid, j.node, j.nodes || {}); } catch {}
    }

    // Smart Depth-2 Cascade: if this depth-1 node was the user's hovered/peeked intent OR momentum branch,
    // immediately warm its children while the user is still reading!
    const curId = window.__AI_CUR;
    if (activeIntent && activeIntent.nid === nid && activeIntent.parentId === curId) {
      enqueueDepth2Children(nid, activeIntent.trail, activeIntent.dir, DIRS);
    }
    if (momentumTarget && momentumTarget.nid === nid && momentumTarget.parentId === curId) {
      const dirs = momentumTarget.full4 ? DIRS : [momentumTarget.dir];
      enqueueDepth2Children(nid, momentumTarget.trail, momentumTarget.dir, dirs);
    }
  }

  function abortStalePrefetches(keepSet = new Set(), { onlyDepth2 = true, onlyBranchDir = '' } = {}) {
    for (let i = prefetchQueue.length - 1; i >= 0; i--) {
      const q = prefetchQueue[i];
      if (onlyBranchDir && q.branchDir !== onlyBranchDir) continue;
      if (onlyDepth2 && q.depth < 2) continue;
      if (!keepSet.has(q.nid)) prefetchQueue.splice(i, 1);
    }
    for (const [nid, rec] of prefetchInflight.entries()) {
      if (onlyBranchDir && rec.branchDir !== onlyBranchDir) continue;
      if (onlyDepth2 && rec.depth < 2) continue;
      if (!keepSet.has(nid)) {
        try { rec.controller?.abort(); } catch {}
      }
    }
  }

  function resetPrefetchState() {
    prefetchEpoch++;
    clearTimeout(prefetchTimer);
    activeIntent = null;
    momentumTarget = null;
    prevNodeId = '';
    lastMoveDir = '';
    moveStreak = 0;
    abortStalePrefetches(new Set(), { onlyDepth2: false });
    prefetchQueue.length = 0;
    prefetchDone.clear();
    nodeCache.clear();
  }

  function drainPrefetchQueue() {
    // Pause background prefetches while any live user action (Keep / Drift / Stranger / Feedback) is in flight
    if (liveApiInflight > 0) return;
    while (prefetchActive < PREFETCH_CONCURRENCY && prefetchQueue.length > 0) {
      if (liveApiInflight > 0) return;
      // Pick highest priority (lowest tier: 0 urgent depth-1 -> 1 normal depth-1 -> 2 smart depth-2)
      let bestIdx = 0;
      for (let i = 1; i < prefetchQueue.length; i++) {
        if (prefetchQueue[i].tier < prefetchQueue[bestIdx].tier) bestIdx = i;
      }
      const [item] = prefetchQueue.splice(bestIdx, 1);
      if (!item) continue;
      if (item.epoch !== prefetchEpoch) continue;
      const { nid, trail, far, depth, branchDir } = item;
      const nb = getNode(nid);
      if (!nb || !nb.x_open) continue;
      if (prefetchDone.has(nid)) {
        rememberPrefetchResult(nid, prefetchDone.get(nid));
        continue;
      }
      if (prefetchInflight.has(nid)) continue;

      prefetchActive++;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const p = origFetch('/api/drift/expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller?.signal,
        body: JSON.stringify({
          node_id: nid,
          node_snapshot: snapOf(nid),
          trail,
          far,
          convert: true,
          force: false,
          prefetch: true,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.node) {
            rememberPrefetchResult(nid, j);
            return j;
          }
          return null;
        })
        .catch(() => null)
        .finally(() => {
          if (prefetchInflight.get(nid)?.controller === controller) {
            prefetchInflight.delete(nid);
          }
          prefetchActive = Math.max(0, prefetchActive - 1);
          drainPrefetchQueue();
        });
      prefetchInflight.set(nid, { promise: p, controller, depth, branchDir });
    }
  }

  function enqueuePrefetchOne(nid, trail, far, opts = {}) {
    if (!nid) return;
    const priority = typeof opts === 'boolean' ? opts : Boolean(opts.priority);
    const depth = typeof opts === 'object' && opts.depth ? opts.depth : 1;
    const tier = typeof opts === 'object' && Number.isFinite(opts.tier) ? opts.tier : (priority ? 0 : depth >= 2 ? 2 : 1);
    const branchDir = typeof opts === 'object' ? (opts.branchDir || '') : '';

    const nb = getNode(nid);
    if (!nb) return;
    if (!nb.x_open) {
      // Already hydrated — still allow depth-1 intent/momentum hooks to cascade to depth-2
      if (depth === 1 && activeIntent?.nid === nid && activeIntent.parentId === window.__AI_CUR) {
        enqueueDepth2Children(nid, activeIntent.trail, activeIntent.dir, DIRS);
      }
      if (depth === 1 && momentumTarget?.nid === nid && momentumTarget.parentId === window.__AI_CUR) {
        enqueueDepth2Children(nid, momentumTarget.trail, momentumTarget.dir, momentumTarget.full4 ? DIRS : [momentumTarget.dir]);
      }
      return;
    }
    if (prefetchDone.has(nid)) {
      rememberPrefetchResult(nid, prefetchDone.get(nid));
      return;
    }
    if (prefetchInflight.has(nid)) {
      // Upgrade an in-flight depth-2 request to depth-1 if the user moved closer to it so it won't be aborted!
      const rec = prefetchInflight.get(nid);
      if (rec && depth < rec.depth) rec.depth = depth;
      return;
    }

    const idx = prefetchQueue.findIndex((x) => x.nid === nid);
    if (idx >= 0) {
      prefetchQueue[idx].epoch = prefetchEpoch;
      prefetchQueue[idx].tier = Math.min(prefetchQueue[idx].tier, tier);
      prefetchQueue[idx].depth = Math.min(prefetchQueue[idx].depth, depth);
      if (branchDir) prefetchQueue[idx].branchDir = branchDir;
    } else {
      prefetchQueue.push({ nid, trail, far, epoch: prefetchEpoch, tier, depth, branchDir });
    }
    drainPrefetchQueue();
  }

  function prefetchNeighbours(parentId, trail = [parentId], delayMs = 120) {
    if (!parentId) return;
    hasScheduledPrefetch = true;
    clearTimeout(prefetchTimer);
    prefetchEpoch++;
    const myEpoch = prefetchEpoch;
    const baseTrail = Array.isArray(trail) && trail.length ? trail : [parentId];
    activeIntent = null;
    momentumTarget = null;

    // Abort stale depth-2 prefetches from previous node that are NOT the new node or its immediate neighbours
    const parentNow = getNode(parentId);
    const keepSet = new Set([parentId, ...Object.values(parentNow?.n || {}).filter(Boolean)]);
    abortStalePrefetches(keepSet, { onlyDepth2: true });

    const run = () => {
      if (myEpoch !== prefetchEpoch) return;
      const parent = getNode(parentId);
      if (!parent?.n) return;
      const far = getFar();

      // If user arrived via a direction (e.g. Deeper or Kin), prioritize straight-line momentum first!
      const orderedDirs = lastMoveDir && DIRS.includes(lastMoveDir)
        ? [lastMoveDir, ...DIRS.filter((d) => d !== lastMoveDir)]
        : DIRS;

      if (lastMoveDir && parent.n[lastMoveDir]) {
        const mNid = parent.n[lastMoveDir];
        momentumTarget = {
          parentId,
          dir: lastMoveDir,
          nid: mNid,
          trail: [...baseTrail, mNid],
          full4: moveStreak >= 2,
        };
      }

      orderedDirs.forEach((dir, i) => {
        const nid = parent.n[dir];
        if (!nid) return;
        const isMomentum = i === 0 && dir === lastMoveDir;
        enqueuePrefetchOne(nid, [...baseTrail, nid], far, {
          tier: isMomentum ? 0 : 1,
          depth: 1,
          branchDir: dir,
        });
      });
    };
    if (delayMs <= 0) run();
    else prefetchTimer = setTimeout(run, delayMs);
  }

  // Smart Depth-2 Intent: triggered immediately on desktop hover/focus OR mobile swipe peek
  function boostDirectionIntent(dir) {
    if (!DIRS.includes(dir)) return;
    const curId = window.__AI_CUR;
    if (!curId) return;
    const parent = getNode(curId);
    const nid = parent?.n?.[dir];
    if (!nid) return;
    if (activeIntent && activeIntent.parentId === curId && activeIntent.dir === dir && activeIntent.nid === nid) {
      return;
    }
    const baseTrail = currentTrail.length ? currentTrail : [curId];
    const nextTrail = [...baseTrail, nid];
    activeIntent = { parentId: curId, dir, nid, trail: nextTrail };

    const target = getNode(nid);
    if (target && !target.x_open && target.n) {
      // Depth-1 already hydrated -> immediately warm all 4 Depth-2 grandchildren!
      enqueueDepth2Children(nid, nextTrail, dir, DIRS);
    } else {
      // Promote Depth-1 to urgent tier 0; rememberPrefetchResult will cascade its 4 children the instant it resolves!
      enqueuePrefetchOne(nid, nextTrail, getFar(), { tier: 0, depth: 1, branchDir: dir });
    }
  }

  // Trigger smart prefetch on EVERY Drift arrival & detect directional momentum streak
  window.addEventListener('ai:node', (ev) => {
    const id = ev?.detail?.id;
    const trail = Array.isArray(ev?.detail?.trail) && ev.detail.trail.length ? ev.detail.trail : (id ? [id] : []);
    if (id && prevNodeId && prevNodeId !== id) {
      const prev = getNode(prevNodeId);
      const arrivedDir = DIRS.find((d) => prev?.n?.[d] === id) || '';
      if (arrivedDir) {
        moveStreak = arrivedDir === lastMoveDir ? moveStreak + 1 : 1;
        lastMoveDir = arrivedDir;
      } else {
        moveStreak = 0;
        lastMoveDir = '';
      }
    }
    if (id) prevNodeId = id;
    currentTrail = trail;
    if (id) {
      prefetchNeighbours(id, trail, 110);
      // Warm /api/source cache for current node & its 4 neighbours so Read more appears instantly
      const cur = getNode(id);
      const targets = [id, ...Object.values(cur?.n || {}).filter(Boolean)];
      targets.forEach((tid) => {
        const n = getNode(tid);
        if (!n) return;
        const src = n.meta?.source || (Array.isArray(n.source) ? n.source[0] : (Array.isArray(n.src) ? n.src[0] : '')) || '';
        const q = n.title || '';
        const form = n.formKey || String(n.form || 'passage').toLowerCase();
        if (!q || (n.mine && (!src || /^(afterimage|kept|k_\d+)/i.test(src)))) return;
        origFetch(`/api/source?q=${encodeURIComponent(q)}&src=${encodeURIComponent(src)}&form=${encodeURIComponent(form)}&filter=${encodeURIComponent(activeFilterMode)}`).catch(() => {});
      });
    }
  });

  // Desktop hover / keyboard focus -> Smart 2-turns-ahead intent boost
  const boostHoveredNeighbour = (ev) => {
    const nb = ev.target?.closest?.('.neighbour[data-dir]');
    if (!nb) return;
    boostDirectionIntent(nb.getAttribute('data-dir'));
  };
  document.addEventListener('pointerenter', boostHoveredNeighbour, true);
  document.addEventListener('focusin', boostHoveredNeighbour, true);

  // Mobile swipe peek -> Smart 2-turns-ahead intent boost the instant user starts dragging toward a direction
  window.addEventListener('ai:peek', (ev) => {
    const dir = ev?.detail?.dir;
    if (dir) boostDirectionIntent(dir);
  });

  // Changing Stranger "How far" dial cancels stale Stranger depth-2 prefetches immediately
  document.addEventListener('change', (ev) => {
    if (ev.target?.matches?.('[name="far"]')) {
      abortStalePrefetches(new Set(), { onlyDepth2: true, onlyBranchDir: 'stranger' });
      if (activeIntent?.dir === 'stranger') activeIntent = null;
    }
  }, true);

  let selectedKeepForm = '';
  let activeFilterMode = 'open';
  try {
    const savedF = localStorage.getItem('afterimage.filterMode');
    if (['open', 'academic'].includes(savedF)) activeFilterMode = savedF;
  } catch {}
  window.__AI_GET_FILTER_MODE = () => activeFilterMode;

  const jsonResponse = (data) => new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });

  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input?.url || '');
    const pathOnly = url.split('?')[0];
    const method = String(init?.method || 'GET').toUpperCase();
    const isApiPost = method === 'POST' && typeof init?.body === 'string'
      && /\/api\/(keeps|drift\/expand|drift\/stranger|feedback)$/.test(pathOnly);
    const isStateGet = method === 'GET' && /\/api\/state$/.test(pathOnly);
    const isAuthPost = method === 'POST' && /\/api\/auth\/(login|signup|logout)$/.test(pathOnly);

    let nextInit = init;
    let parsedBody = null;
    if (isApiPost) {
      try {
        parsedBody = JSON.parse(init.body);
        if (parsedBody.node_id && !parsedBody.node_snapshot) {
          const snap = snapOf(parsedBody.node_id);
          if (snap) parsedBody.node_snapshot = snap;
        }
        if (/\/api\/keeps$/.test(pathOnly) && selectedKeepForm && !parsedBody.keep_form) {
          parsedBody.keep_form = selectedKeepForm;
        }
        if (/\/api\/drift\/expand$/.test(pathOnly) && !parsedBody.filter && activeFilterMode !== 'open') {
          parsedBody.filter = activeFilterMode;
        }
        nextInit = { ...init, body: JSON.stringify(parsedBody) };
      } catch {}
    }

    // Deduplicate real /api/drift/expand clicks against completed or in-flight prefetches!
    if (/\/api\/drift\/expand$/.test(pathOnly) && parsedBody?.node_id && !parsedBody.prefetch) {
      const nid = String(parsedBody.node_id);
      // User just navigated to `nid`: cancel stale depth-2 prefetches from previous node immediately
      prefetchEpoch++;
      const keepSet = new Set([nid, ...Object.values(getNode(nid)?.n || {}).filter(Boolean)]);
      abortStalePrefetches(keepSet, { onlyDepth2: true });
      if (parsedBody.force) {
        prefetchDone.delete(nid);
        // Cancel any stale prefetches for the old neighbours being replaced
        abortStalePrefetches(new Set([nid]), { onlyDepth2: false });
      } else {
        if (prefetchDone.has(nid)) {
          const cached = prefetchDone.get(nid);
          const trail = Array.isArray(parsedBody.trail) ? parsedBody.trail : [nid];
          setTimeout(() => prefetchNeighbours(nid, trail, 30), 0);
          return jsonResponse(cached);
        }
        const inflightRec = prefetchInflight.get(nid);
        if (inflightRec?.promise) {
          const j = await inflightRec.promise;
          if (j?.node) {
            const trail = Array.isArray(parsedBody.trail) ? parsedBody.trail : [nid];
            setTimeout(() => prefetchNeighbours(nid, trail, 30), 0);
            return jsonResponse(j);
          }
        } else {
          // Remove from background queue so a worker doesn't duplicate this user-initiated request
          const qIdx = prefetchQueue.findIndex((x) => x.nid === nid);
          if (qIdx >= 0) prefetchQueue.splice(qIdx, 1);
        }
      }
    }

    const isLiveUserAction = isApiPost && !parsedBody?.prefetch;
    if (isLiveUserAction) liveApiInflight++;
    let res;
    try {
      let finalInput = input;
      if (method === 'GET' && /\/api\/source$/.test(pathOnly) && activeFilterMode !== 'open' && typeof input === 'string' && !input.includes('filter=')) {
        finalInput = `${input}${input.includes('?') ? '&' : '?'}filter=${encodeURIComponent(activeFilterMode)}`;
      }
      if (method === 'POST') {
        if (/\/api\/keeps$/.test(pathOnly)) {
          window.__AI_AVATAR_REACT?.('think', { duration: 15000 });
        } else if (/\/api\/drift\/(expand|stranger)$/.test(pathOnly)) {
          window.__AI_AVATAR_REACT?.('think', { duration: 6000 });
        }
      }
      res = await origFetch(finalInput, nextInit);
      if (res.ok && method === 'POST') {
        if (/\/api\/social\/save$/.test(pathOnly)) {
          window.__AI_AVATAR_REACT?.('happy', { duration: 2800 });
        } else if (/\/api\/keeps$/.test(pathOnly)) {
          window.__AI_AVATAR_REACT?.('happy', { duration: 2600 });
        } else if (/\/api\/drift\/(expand|stranger)$/.test(pathOnly)) {
          window.__AI_AVATAR_REACT?.('idle');
        }
      }
    } finally {
      if (isLiveUserAction) {
        liveApiInflight = Math.max(0, liveApiInflight - 1);
        if (liveApiInflight === 0) setTimeout(drainPrefetchQueue, 40);
      }
    }
    if (res.status === 402) {
      res.clone().json().then((j) => {
        if (j?.quota_exceeded) window.__AI_OPEN_PRO?.(j);
      }).catch(() => {});
    }

    if (isAuthPost && res.ok) {
      resetPrefetchState();
    }

    if (isStateGet && res.ok) {
      res.clone().json().then((j) => {
        if (j?.T) rememberNodes(j.T);
        if (j?.ui?.T) rememberNodes(j.ui.T);
        if (window.__AI_CUR) prefetchNeighbours(window.__AI_CUR, currentTrail.length ? currentTrail : [window.__AI_CUR], 220);
      }).catch(() => {});
    }

    if (isApiPost && res.ok) {
      res.clone().json().then((j) => {
        if (j?.ui?.T) rememberNodes(j.ui.T);
        if (j?.nodes) rememberNodes(j.nodes);
        if (j?.stranger_id && j?.node) {
          nodeCache.set(j.stranger_id, j.node);
          const baseTrail = Array.isArray(parsedBody?.trail) ? parsedBody.trail : (window.__AI_CUR ? [window.__AI_CUR] : []);
          setTimeout(() => enqueuePrefetchOne(j.stranger_id, [...baseTrail, j.stranger_id], getFar(), { tier: 0, depth: 1, branchDir: 'stranger' }), 80);
        }
        if (j?.keep?.keep_id) {
          selectedKeepForm = '';
          document.querySelectorAll('.keep-type-dd').forEach((dd) => {
            dd.dataset.selected = '';
            const trig = dd.querySelector('.keep-type-trigger');
            if (trig) trig.innerHTML = '<span class="keep-dot"></span><span class="keep-lbl">Specify?</span><svg class="keep-chev" viewBox="0 0 10 6" width="8" height="5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1 1l4 4 4-4"/></svg>';
            dd.querySelectorAll('.keep-type-opt').forEach((o) => o.setAttribute('aria-selected', o.dataset.form === '' ? 'true' : 'false'));
          });
          window.dispatchEvent(new Event('ai:specify-sync'));
          prefetchNeighbours(j.keep.keep_id, [j.keep.keep_id], 120);
        }
        if (j?.id && j?.node && !parsedBody?.prefetch) {
          if (nodeCache.has(j.id)) Object.assign(nodeCache.get(j.id), { n: j.node.n, r: j.node.r, x_open: false });
          prefetchNeighbours(j.id, Array.isArray(parsedBody?.trail) ? parsedBody.trail : [j.id], 80);
        }
      }).catch(() => {});
    }
    return res;
  };

  // If Drift already booted before live-extras.js finished initializing, kick off initial prefetch once
  setTimeout(() => {
    if (!hasScheduledPrefetch && window.__AI_CUR) {
      prefetchNeighbours(window.__AI_CUR, currentTrail.length ? currentTrail : [window.__AI_CUR], 120);
    }
  }, 300);

  // Track real direction clicks for /admin/logs
  document.addEventListener('click', (ev) => {
    const nb = ev.target?.closest?.('.neighbour[data-dir]');
    if (!nb || ev.target?.closest?.('button.again, .redo')) return;
    const dir = nb.getAttribute('data-dir');
    if (!['deeper', 'closer', 'kin', 'stranger'].includes(dir)) return;
    const fromTitle = document.querySelector('#trace blockquote, #trace .said, #trace')?.textContent?.trim().slice(0, 80) || '';
    const toTitle = nb.querySelector('.title')?.textContent?.trim().slice(0, 100) || '';
    const far = getFar();
    origFetch('/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ type: 'direction', dir, from_title: fromTitle, to_title: toTitle, far }),
    }).catch(() => {});
  }, true);

  /* ── Original ASCII Glow + Mouse Reactivity Only (zero visual changes to base glow) ── */
  function initReactiveAscii() {
    const box = document.querySelector('.glow .ascii');
    if (!box) return;
    const RAMP = ' .·:-=+';
    const maxIdx = RAMP.length - 1;
    let mx = 0.5, my = 0.5;
    let tx = 0.5, ty = 0.5;
    let pointerActive = 0;
    let targetActive = 0;
    let cols = 0, rows = 0;
    let baseLights = null;
    let dirty = false;

    const rebuildGrid = () => {
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const nc = Math.round(w / 4.8);
      const nr = Math.round(h / 8);
      if (nc <= 0 || nr <= 0 || (nc === cols && nr === rows)) return;
      cols = nc;
      rows = nr;
      baseLights = new Float32Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        const ny = (r + 0.5) / rows * 2 - 1;
        const yy = ny * ny;
        const off = r * cols;
        for (let c = 0; c < cols; c++) {
          const nx = (c + 0.5) / cols * 2 - 1;
          const d = Math.min(nx * nx + yy, 1);
          // Exact original glow formula
          baseLights[off + c] = Math.exp(-2.2 * d) * (1 - d) * RAMP.length - 0.5;
        }
      }
    };

    const draw = () => {
      if (!baseLights || !cols || !rows) return;
      const lines = new Array(rows);
      const boost = pointerActive * 2.2;
      for (let r = 0; r < rows; r++) {
        const ry = (r + 0.5) / rows;
        const dy = ry - my;
        const dy2 = dy * dy;
        const off = r * cols;
        let rowStr = '';
        for (let c = 0; c < cols; c++) {
          const rx = (c + 0.5) / cols;
          const dx = rx - mx;
          const md2 = dx * dx + dy2;
          const reactive = boost > 0.02 ? Math.exp(-18 * md2) * boost : 0;
          const idx = Math.floor(baseLights[off + c] + reactive + Math.random());
          rowStr += RAMP[idx <= 0 ? 0 : idx >= maxIdx ? maxIdx : idx];
        }
        lines[r] = rowStr;
      }
      box.textContent = lines.join('\n');
    };

    let idleTimer = null;
    addEventListener('pointermove', (e) => {
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tx = (e.clientX - rect.left) / rect.width;
      ty = (e.clientY - rect.top) / rect.height;
      targetActive = 1;
      dirty = true;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { targetActive = 0; }, 1200);
    }, { passive: true });

    addEventListener('resize', () => { rebuildGrid(); });

    let lastTick = 0;
    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || document.body.dataset.view === 'cosmos') return;
      if (now - lastTick < 55) return;
      lastTick = now;
      rebuildGrid();
      const dx = tx - mx, dy = ty - my, da = targetActive - pointerActive;
      if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002 || Math.abs(da) > 0.005) {
        mx += dx * 0.2;
        my += dy * 0.2;
        pointerActive += da * 0.14;
        dirty = true;
      }
      if (dirty) {
        draw();
        dirty = false;
      }
    }
    rebuildGrid();
    requestAnimationFrame(tick);
  }

  /* ── Cosmos Glassy Controls (Text is Hover-Only via CSS, Zero Per-Frame Label CPU Overhead) ── */
  function initCosmosZoom() {
    function enhanceCosmosHead() {
      const head = document.getElementById('cosmos-head');
      const root = head?.shadowRoot;
      if (!root || root.getElementById('cz-glass-style')) return;
      const style = document.createElement('style');
      style.id = 'cz-glass-style';
      style.textContent = `
        .ddshadow { display: none !important; }
        .fctl {
          gap: 14px 22px !important;
        }
        .fctl .dd.shown {
          z-index: 20 !important;
        }
        .fctl .ddmenu {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
          box-shadow: none !important;
          filter: none !important;
          padding: 6px 10px 10px calc(var(--tw, 96px) + 14px) !important;
          opacity: 0 !important;
          pointer-events: none !important;
          transition: opacity .28s cubic-bezier(0.22, 1, 0.36, 1), clip-path .42s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s .42s !important;
        }
        .fctl .dd.shown .ddmenu {
          opacity: 1 !important;
          pointer-events: auto !important;
          transition: opacity .24s cubic-bezier(0.22, 1, 0.36, 1), clip-path .48s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s !important;
        }
        .fctl .ddmenu button {
          padding: 7px 14px !important;
        }
        .seg {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
          box-shadow: none !important;
          filter: none !important;
        }
        button, button:hover, button:focus-visible {
          box-shadow: none !important;
        }
        .seg button:hover { background: transparent !important; color: #f4f1ea !important; }
      `;
      root.appendChild(style);
    }

    const obs = new MutationObserver(() => {
      if (document.body.dataset.view === 'cosmos') enhanceCosmosHead();
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    enhanceCosmosHead();
  }

  /* ── Login / Sign Up / Logout UI (Credentials + Permanent Per-User Keeps) ── */
  function initAuthUI() {
		const controls = document.querySelector("header .controls") || document.querySelector("header");
		if (!controls || document.getElementById("ai-auth-bar")) return;
		const bar = document.createElement("div");
		bar.id = "ai-auth-bar";
		bar.className = "auth-bar";
		controls.appendChild(bar);
		const backdrop = document.createElement("div");
		backdrop.id = "ai-auth-modal";
		backdrop.className = "auth-backdrop";
		backdrop.setAttribute("aria-hidden", "true");
		backdrop.innerHTML = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="ai-auth-title">
        <div class="auth-head">
          <div class="auth-tabs" role="tablist">
            <button type="button" class="auth-tab" data-mode="login" role="tab" aria-selected="true" id="ai-auth-title">Log in</button>
            <button type="button" class="auth-tab" data-mode="signup" role="tab" aria-selected="false">Sign up</button>
          </div>
        </div>
        <div class="auth-avatar-stage" id="ai-auth-avatar-stage">
          <button type="button" class="auth-avatar-preview" id="ai-auth-avatar-btn" aria-label="Customize your character avatar" title="Customize character"></button>
          <div class="auth-avatar-meta">
            <span class="auth-avatar-label">Your character</span>
            <div class="auth-avatar-actions">
              <button type="button" class="auth-avatar-chip" id="ai-auth-avatar-edit">Customize</button>
              <button type="button" class="auth-avatar-chip" id="ai-auth-avatar-rand" aria-label="Shuffle character" title="Shuffle character">Shuffle</button>
            </div>
          </div>
        </div>
        <p class="auth-sub" id="ai-auth-sub">Sign in to load your saved keeps, drifts, and cosmos.</p>
        <div class="auth-social-wrap" id="ai-auth-social">
          <div class="auth-social-row">
            <button type="button" class="auth-social-btn" id="ai-auth-google">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12Z"/><path fill="#34A853" d="M3.3 7.5 6.5 9.8C7.4 7.7 9.5 6.2 12 6.2c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.5Z" opacity=".001"/><path fill="#4285F4" d="M21.6 14.5c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.2-1 2.2-2.1 2.9l3.3 2.5c1.9-1.8 2.9-4.4 2.9-8Z"/><path fill="#FBBC05" d="M6 12c0-.7.1-1.4.4-2L3.2 7.5C2.5 8.9 2.2 10.4 2.2 12s.4 3.1 1.1 4.5l3.2-2.5c-.3-.6-.5-1.3-.5-2Z"/><path fill="#34A853" d="M12 21.8c2.7 0 4.9-.9 6.6-2.4l-3.3-2.5c-.9.6-2 1-3.3 1-2.5 0-4.7-1.7-5.5-4l-3.2 2.5C4.9 19.6 8.2 21.8 12 21.8Z"/></svg>
              <span>Google</span>
            </button>
            <button type="button" class="auth-social-btn" id="ai-auth-phone-btn">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18h3"/></svg>
              <span>Phone</span>
            </button>
          </div>
          <div class="auth-divider"><span>or with email</span></div>
        </div>
        <form id="ai-auth-form" novalidate>
          <div class="auth-field">
            <label for="ai-auth-user" id="ai-auth-user-lbl">Username or email</label>
            <input id="ai-auth-user" class="auth-input" name="username" type="text" autocomplete="username" placeholder="yourname or you@example.com" maxlength="52" required />
          </div>
          <div class="auth-field signup-only">
            <label for="ai-auth-email">Email</label>
            <input id="ai-auth-email" class="auth-input" name="email" type="email" autocomplete="email" placeholder="you@example.com" required disabled />
          </div>
          <div class="auth-field">
            <label for="ai-auth-pass">Password</label>
            <input id="ai-auth-pass" class="auth-input" name="password" type="password" autocomplete="current-password" placeholder="••••••" required />
          </div>
          <div class="auth-field signup-only">
            <label for="ai-auth-confirm">Confirm password</label>
            <input id="ai-auth-confirm" class="auth-input" name="confirm" type="password" autocomplete="new-password" placeholder="••••••" required disabled />
          </div>
          <div class="auth-err" id="ai-auth-err" role="alert"></div>
          <div class="auth-row"><button type="submit" class="auth-submit" id="ai-auth-submit">Log in</button><button type="button" class="auth-close">Back</button></div>
        </form>
        <form id="ai-verify-form" class="auth-verify-form" hidden novalidate>
          <p class="auth-verify-copy" id="ai-verify-copy">Enter the 6-digit code we sent to your email.</p>
          <div class="auth-field" id="ai-verify-code-wrap">
            <label for="ai-verify-code">6-digit code</label>
            <input id="ai-verify-code" class="auth-input auth-code-input" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="000000" maxlength="6" />
          </div>
          <div class="auth-verify-dev" id="ai-verify-dev" hidden></div>
          <div class="auth-err" id="ai-verify-err" role="alert"></div>
          <div class="auth-row">
            <button type="submit" class="auth-submit" id="ai-verify-submit">Verify & enter</button>
            <button type="button" class="auth-resend" id="ai-verify-resend">Resend code</button>
            <button type="button" class="auth-close" id="ai-verify-back">Back</button>
          </div>
        </form>
        <form id="ai-phone-form" class="auth-phone-form" hidden novalidate>
          <p class="auth-verify-copy" id="ai-phone-copy">Sign in with your phone number via SMS code.</p>
          <div class="auth-field" id="ai-phone-num-wrap">
            <label for="ai-phone-input">Phone number (with country code)</label>
            <input id="ai-phone-input" class="auth-input" name="phone" type="tel" autocomplete="tel" placeholder="+91 98765 43210" maxlength="20" required />
          </div>
          <div class="auth-field" id="ai-phone-otp-wrap" hidden>
            <label for="ai-phone-code">6-digit SMS code</label>
            <input id="ai-phone-code" class="auth-input auth-code-input" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="000000" maxlength="6" />
          </div>
          <div id="ai-recaptcha-container"></div>
          <div class="auth-err" id="ai-phone-err" role="alert"></div>
          <div class="auth-row">
            <button type="submit" class="auth-submit" id="ai-phone-submit">Send code</button>
            <button type="button" class="auth-resend" id="ai-phone-change" hidden>Change number</button>
            <button type="button" class="auth-close" id="ai-phone-back">Back</button>
          </div>
        </form>
      </div>
    `;
		document.body.appendChild(backdrop);
		const field = document.createElement("div");
		field.className = "auth-stars";
		field.setAttribute("aria-hidden", "true");
		const any = (lo, hi) => lo + Math.random() * (hi - lo);
		const TINTS = [
			"#ffffff",
			"#ffffff",
			"#e4ecff",
			"#cddcff",
			"#b4cbff",
			"#fff3dc",
			"#ffe0b5"
		];
		const makeStar = () => {
			const star = document.createElement("i");
			const bright = Math.random() ** 4;
			const size = .7 + bright * 3.3;
			for (const [name, value] of Object.entries({
				left: `${any(0, 100)}%`,
				top: `${any(0, 100)}%`,
				"--size": `${size.toFixed(2)}px`,
				"--dx": `${(any(-1, 1) * size * 9).toFixed(0)}px`,
				"--dy": `${(any(-1, 1) * size * 7).toFixed(0)}px`,
				"--glow": (.45 + bright * .55).toFixed(2),
				"--float": `${any(24, 44).toFixed(1)}s`,
				"--twinkle": `${any(1.6, 4.2).toFixed(1)}s`,
				"--at": `-${any(0, 40).toFixed(1)}s`,
				"--depth": (size / 4).toFixed(2),
				"--tint": TINTS[Math.floor(Math.random() * TINTS.length)]
			})) star.style.setProperty(name, value);
			field.append(star);
			return star;
		};
		for (let i = 0; i < 52; i++) makeStar();
		backdrop.prepend(field);
		const bloom = document.createElement("canvas");
		bloom.className = "auth-flower";
		bloom.setAttribute("aria-hidden", "true");
		backdrop.prepend(bloom);
		const lens = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		lens.setAttribute("aria-hidden", "true");
		lens.setAttribute("class", "auth-lens");
		lens.innerHTML = `<filter id="auth-td" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
      <feOffset in="r" dx="0" dy="0" result="ro" />
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
      <feOffset in="b" dx="0" dy="0" result="bo" />
      <feBlend in="ro" in2="g" mode="screen" result="rg" />
      <feBlend in="rg" in2="bo" mode="screen" result="split" />
      <feGaussianBlur in="split" stdDeviation="2" result="soft" />
      <feColorMatrix in="soft" values="0.35 0 0 0 0.05  0 0.4 0 0 0.08  0 0 1 0 0.25  0 0 0 1 0" result="bloom" />
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="1" result="noise" />
      <feColorMatrix in="noise" values="1.6 0 0 0 -0.2  0 1.6 0 0 -0.2  0 0 1.6 0 -0.2  0 0 0 7 -5.1" result="specks" />
      <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="near" />
      <feComposite in="specks" in2="near" operator="in" result="grain" />
      <feMerge><feMergeNode in="bloom" /><feMergeNode in="split" /><feMergeNode in="grain" /></feMerge>
    </filter>`;
		backdrop.append(lens);
		const [redShift, blueShift] = lens.querySelectorAll("feOffset");
		const [haze] = lens.querySelectorAll("feGaussianBlur");
		const [crackle] = lens.querySelectorAll("feTurbulence");
		const FLOWER_RAMP = " .:-=+*#%@";
		const SCENES = [
			{
				name: "flower",
				height: .78,
				heart: [.4, .42],
				at: [.84, .548],
				own: .45,
				alpha: 1,
				bounce: true,
				speed: .42,
				phone: { fitW: 2, heart: [.4, .42], at: [.55, .76], alpha: 1.4 }
			},
			{
				name: "tiger",
				height: 1.02,
				heart: [0, .5],
				at: [-.24, .5],
				own: .85,
				alpha: 1.5,
				bounce: false,
				phone: { fitW: 2, heart: [.7, .75], follow: { from: 96, to: 200, x: .3 }, at: [.5, 1], alpha: 2 }
			},
			{
				name: "clouds",
				align: [.5, .5],
				heart: [.5, .5],
				own: .8,
				alpha: 1.25,
				bounce: true,
				ramp: " .·:*oO0@@",
				phone: { fitW: 0, at: null, align: [.5, .5], heart: [.5, .5], alpha: 1.5 }
			},
			{
				name: "koi",
				align: [.5, .5],
				heart: [.5, .5],
				own: 1,
				alpha: 1.15,
				bounce: false,
				speed: .55,
				phone: { turn: true, fitW: 1, heart: [.5, .5], at: [.5, .5], alpha: 1.5 }
			}
		];
		const loginPhone = matchMedia("(max-width: 640px)");
		const reels = {};
		let scene = null;
		let film = null;
		const sceneDir = new URL("scenes/", document.querySelector("script[src$=\"live-extras.js\"]")?.src || location.href).href;
		const loadFilm = (name) => reels[name] || (reels[name] = fetch(`${sceneDir}${name}.json`).then((r) => r.ok ? r.json() : Promise.reject(r.status)).then((text) => Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0))).then((bytes) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()).then((buf) => {
			const head = new DataView(buf);
			const [cols, rows, fps, n] = [
				head.getUint16(0, true),
				head.getUint16(2, true),
				head.getUint8(4),
				head.getUint8(5)
			];
			const palette = Array.from({ length: n }, (_, i) => [
				0,
				1,
				2
			].map((j) => head.getUint8(6 + i * 3 + j)));
			const cells = new Uint8Array(buf, 6 + n * 3);
			return {
				cols,
				rows,
				fps,
				frames: Math.floor(cells.length / (cols * rows)),
				cells,
				palette
			};
		}).catch(() => {
			delete reels[name];
			return null;
		}));
		let blooming = 0;
		let bloomedAt = 0;
		let playedAt = 0;
		let reel = 0;
		let flowerAt = null;
		const holes = [];
		let glowAt = -1e9;
		const keyTimes = [];
		let pace = 1;
		const HOLE = 1100;
		const lit = [];
		const drawFlower = () => {
			if (!film) return;
			const ratio = devicePixelRatio || 1;
			const [w, h] = [innerWidth, innerHeight];
			if (bloom.width !== Math.round(w * ratio) || bloom.height !== Math.round(h * ratio)) {
				bloom.width = Math.round(w * ratio);
				bloom.height = Math.round(h * ratio);
			}
			const ctx = bloom.getContext("2d");
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.clearRect(0, 0, w, h);
			const loop = scene.bounce ? film.frames * 2 - 2 : film.frames;
			const at = Math.floor(reel) % loop;
			const frame = at < film.frames ? at : loop - at;
			const sc = loginPhone.matches && scene.phone ? { ...scene, ...scene.phone } : scene;
			if (sc.follow) sc.heart = [sc.heart[0] + (sc.follow.x - sc.heart[0]) * Math.min(1, Math.max(0, (frame - sc.follow.from) / (sc.follow.to - sc.follow.from))), sc.heart[1]];
			const [W, H] = sc.turn ? [h, w] : [w, h];
			const toScreen = (x, y) => sc.turn ? [w - y, x] : [x, y];
			if (sc.turn) ctx.setTransform(0, ratio, -ratio, 0, w * ratio, 0);
			const ch = sc.fitW ? W * sc.fitW / (film.cols * .6) : sc.at ? H * sc.height / film.rows : Math.max(H / film.rows, W / (film.cols * .6));
			const cw = ch * .6;
			const [gw, gh] = [film.cols * cw, film.rows * ch];
			const [gx, gy] = sc.at ? [W * sc.at[0] - gw * sc.heart[0], H * sc.at[1] - gh * sc.heart[1]] : [(W - gw) * sc.align[0], (H - gh) * sc.align[1]];
			const [hx, hy] = toScreen(gx + gw * sc.heart[0], gy + gh * sc.heart[1]);
			flowerAt = {
				x: hx,
				y: hy,
				r: gh * .12
			};
			ctx.font = `${ch.toFixed(2)}px ui-monospace, Menlo, monospace`;
			ctx.textBaseline = "top";
			const cells = film.cells.subarray(frame * film.cols * film.rows, (frame + 1) * film.cols * film.rows);
			const now = performance.now();
			while (holes.length && now - holes[0].at > HOLE) holes.shift();
			const pulse = Math.max(0, 1 - (now - glowAt) / 1100) ** 1.4;
			lit.length = 0;
			const blue = pulse * .8;
			if (pulse > .01) {
				const split = pulse * 3.2 + Math.random() * pulse * 1.5;
				redShift.setAttribute("dx", (-split).toFixed(2));
				blueShift.setAttribute("dx", split.toFixed(2));
				redShift.setAttribute("dy", ((Math.random() - .5) * pulse * 1.2).toFixed(2));
				haze.setAttribute("stdDeviation", (2 + pulse * 7).toFixed(1));
				crackle.setAttribute("seed", String(Math.floor(Math.random() * 1e3)));
				bloom.style.filter = "url(#auth-td)";
				bloom.style.translate = `${((Math.random() - .5) * pulse * 3).toFixed(1)}px 0`;
			} else if (bloom.style.filter) {
				bloom.style.filter = "";
				bloom.style.translate = "";
			}
			for (let r = 0; r < film.rows; r++) {
				for (let c = 0; c < film.cols; c++) {
					const v = cells[r * film.cols + c];
					if (!v) continue;
					const [x, y] = [gx + c * cw, gy + r * ch];
					if (x > W || x < -cw) continue;
					const [sx, sy] = toScreen(x, y);
					if (holes.length && holes.some((o) => Math.hypot(sx - o.x, sy - o.y) < o.r * (1 - (now - o.at) / HOLE))) continue;
					const light = ((v & 15) + .5) / 10 * (.85 + Math.random() * .3);
					const ramp = scene.ramp || FLOWER_RAMP;
					const glyph = ramp[Math.min(ramp.length - 1, Math.max(1, Math.floor(light * ramp.length)))];
					const [R, G, B] = (film.palette[v >> 4] || [
						236,
						234,
						240
					]).map((n) => n * scene.own + 236 * (1 - scene.own));
					const tone = (n, e) => Math.round(n * (1 - blue) + e * blue);
					ctx.fillStyle = `rgba(${tone(R, 200)}, ${tone(G, 192)}, ${tone(B, 255)}, ${((.12 + light * (.6 + pulse * .3)) * sc.alpha).toFixed(3)})`;
					ctx.fillText(glyph, x, y);
					if ((v & 15) >= 4 && x > 0 && x < W - cw && y > 0 && y < H - ch) lit.push(...toScreen(x + cw / 2, y + ch / 2));
				}
			}
		};
		const flowerFrame = (now) => {
			while (keyTimes.length && now - keyTimes[0] > 1e3) keyTimes.shift();
			const hurry = 1 + Math.min(2.5, Math.max(0, keyTimes.length - 2) * .4);
			pace += (hurry - pace) * .06;
			if (film) reel += Math.min(100, now - (playedAt || now)) / 1e3 * film.fps * pace * (scene.speed || 1);
			playedAt = now;
			if (now - bloomedAt > 50) {
				bloomedAt = now;
				drawFlower();
			}
			blooming = requestAnimationFrame(flowerFrame);
		};
		new MutationObserver(() => {
			cancelAnimationFrame(blooming);
			playedAt = 0;
			if (backdrop.dataset.open !== "true") return;
			const others = SCENES.filter((v) => v !== scene);
			const next = others[Math.floor(Math.random() * others.length)];
			film = null;
			reel = 0;
			bloom.getContext("2d").clearRect(0, 0, bloom.width, bloom.height);
			Promise.resolve(loadFilm(next.name)).then((loaded) => {
				if (backdrop.dataset.open !== "true" || !loaded) return;
				[scene, film] = [next, loaded];
				bloom.dataset.scene = next.name;
				bloom.animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 900,
					easing: "ease-out"
				});
				if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
					reel = 48;
					drawFlower();
					return;
				}
				blooming = requestAnimationFrame(flowerFrame);
			});
		}).observe(backdrop, {
			attributes: true,
			attributeFilter: ["data-open"]
		});
		const aim = {
			x: 0,
			y: 0
		};
		const lean = {
			x: 0,
			y: 0
		};
		let leaning = 0;
		let leanedAt = 0;
		backdrop.addEventListener("pointermove", (event) => {
			if (event.pointerType === "touch") return;
			aim.x = event.clientX / innerWidth - .5;
			aim.y = event.clientY / innerHeight - .5;
		});
		const glide = (now) => {
			const dt = Math.min(.05, (now - (leanedAt || now)) / 1e3);
			leanedAt = now;
			const k = 1 - Math.exp(-dt * 3.5);
			lean.x += (aim.x - lean.x) * k;
			lean.y += (aim.y - lean.y) * k;
			field.style.setProperty("--px", `${(-lean.x * 48).toFixed(2)}px`);
			field.style.setProperty("--py", `${(-lean.y * 36).toFixed(2)}px`);
			leaning = requestAnimationFrame(glide);
		};
		new MutationObserver(() => {
			cancelAnimationFrame(leaning);
			leanedAt = 0;
			if (backdrop.dataset.open === "true" && !matchMedia("(prefers-reduced-motion: reduce)").matches) leaning = requestAnimationFrame(glide);
		}).observe(backdrop, {
			attributes: true,
			attributeFilter: ["data-open"]
		});
		let mode = "login";
		const tabs = backdrop.querySelectorAll(".auth-tab");
		const subEl = backdrop.querySelector("#ai-auth-sub");
		const form = backdrop.querySelector("#ai-auth-form");
		const userInput = backdrop.querySelector("#ai-auth-user");
		const passInput = backdrop.querySelector("#ai-auth-pass");
		const errEl = backdrop.querySelector("#ai-auth-err");
		const submitBtn = backdrop.querySelector("#ai-auth-submit");
		const closeBtn = backdrop.querySelector(".auth-close");
		const setMode = (next) => {
			mode = next;
			tabs.forEach((t) => t.setAttribute("aria-selected", t.dataset.mode === mode ? "true" : "false"));
			subEl.textContent = mode === "login" ? "Sign in to load your saved keeps, drifts, and cosmos." : "Create an account to keep your thoughts across devices.";
			passInput.setAttribute("autocomplete", mode === "login" ? "current-password" : "new-password");
			backdrop.querySelector(".auth-card").dataset.mode = mode;
			for (const extra of backdrop.querySelectorAll(".signup-only input")) extra.disabled = mode !== "signup";
			submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
			errEl.textContent = "";
		};
		const openModal = (initialMode = "login") => {
			setMode(initialMode);
			submitBtn.disabled = false;
			if (backdrop.dataset.step && backdrop.dataset.step !== "auth") {
				backdrop.dataset.step = "auth";
				const vf = backdrop.querySelector("#ai-verify-form");
				const pf = backdrop.querySelector("#ai-phone-form");
				const sw = backdrop.querySelector("#ai-auth-social");
				if (vf) vf.hidden = true;
				if (pf) pf.hidden = true;
				if (sw) sw.hidden = false;
				form.hidden = false;
			}
			backdrop.dataset.open = "true";
			backdrop.setAttribute("aria-hidden", "false");
			setTimeout(() => userInput.focus(), 40);
		};
		const closeModal = () => {
			backdrop.dataset.open = "false";
			backdrop.setAttribute("aria-hidden", "true");
			errEl.textContent = "";
		};
		const STARS = 52;
		const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
		const typed = [
			"#ai-auth-user",
			"#ai-auth-pass",
			"#ai-auth-confirm"
		].map((id) => backdrop.querySelector(id)).map((input) => {
			const copy = document.createElement("div");
			copy.className = "auth-type" + (input.type === "password" ? " secret" : "");
			copy.setAttribute("aria-hidden", "true");
			const row = document.createElement("span");
			copy.append(row);
			input.after(copy);
			return {
				input,
				copy,
				row,
				text: "",
				ember: input.type === "password"
			};
		});
		const letters = () => typed.reduce((n, t) => n + (t.ember ? 0 : t.row.children.length), 0);
		const place = (t) => {
			const c = getComputedStyle(t.input);
			Object.assign(t.copy.style, {
				left: `${t.input.offsetLeft}px`,
				top: `${t.input.offsetTop}px`,
				width: `${t.input.offsetWidth}px`,
				height: `${t.input.offsetHeight}px`,
				font: c.font,
				letterSpacing: c.letterSpacing,
				padding: c.padding,
				borderWidth: c.borderWidth
			});
			t.row.style.translate = `${-t.input.scrollLeft}px 0`;
		};
		const glyph = (t, ch) => {
			const span = document.createElement("span");
			span.textContent = ch;
			return span;
		};
		const centre = (el) => {
			const r = el.getBoundingClientRect();
			return [r.left + r.width / 2, r.top + r.height / 2];
		};
		const refill = (fade) => {
			if (field.children.length + letters() >= STARS) return;
			const star = makeStar();
			if (fade && !still()) star.animate([{
				"--glow": 0,
				filter: "blur(1.5px)",
				scale: .6
			}, {
				"--glow": star.style.getPropertyValue("--glow"),
				filter: "blur(0px)",
				scale: 1
			}], {
				duration: any(5e3, 8e3),
				easing: "cubic-bezier(.45, 0, .25, 1)"
			});
		};
		const arrive = (span, tint = "#ffffff") => {
			span.style.opacity = "";
			if (still()) return;
			span.animate([{
				textShadow: `0 0 8px #fff, 0 0 18px ${tint}, 0 0 34px ${tint}`,
				color: "#fff"
			}, {}], {
				duration: 650,
				easing: "ease-out"
			});
		};
		const BOOM = " .·:-=+*#@";
		const boom = (x, y, tint) => {
			const pre = document.createElement("pre");
			pre.className = "auth-boom";
			pre.setAttribute("aria-hidden", "true");
			pre.style.setProperty("--tint", tint);
			backdrop.append(pre);
			const [cols, rows, cw, ch] = [
				11,
				7,
				3.6,
				6
			];
			Object.assign(pre.style, {
				left: `${x - cols * cw / 2}px`,
				top: `${y - rows * ch / 2}px`
			});
			const begun = performance.now();
			const LAST = 520;
			let drawn = 0;
			requestAnimationFrame(function burst(now) {
				const t = (now - begun) / LAST;
				if (t >= 1) {
					pre.remove();
					return;
				}
				if (now - drawn > 40) {
					drawn = now;
					const reach = 1 - (1 - t) ** 3;
					let text = "";
					for (let r = 0; r < rows; r++) {
						for (let c = 0; c < cols; c++) {
							const d = Math.hypot((c - (cols - 1) / 2) / ((cols - 1) / 2), (r - (rows - 1) / 2) / ((rows - 1) / 2));
							const front = Math.exp(-(((d - reach) / .22) ** 2));
							const core = Math.max(0, 1 - d / .35) * (1 - t) ** 2;
							const light = (front * 1.1 + core) * (1 - t) * (.7 + Math.random() * .6);
							text += d > 1.05 ? " " : BOOM[Math.min(BOOM.length - 1, Math.floor(light * BOOM.length))];
						}
						text += "\n";
					}
					pre.textContent = text;
				}
				requestAnimationFrame(burst);
			});
		};
		const impact = (span, x, y, tint, angle) => {
			const t = typed.find((v) => v.row.contains(span));
			arrive(span, tint);
			if (still() || !t) return;
			boom(x, y, tint);
			t.copy.parentElement.animate([
				{ translate: "0 0" },
				{
					translate: `${Math.cos(angle) * 4}px ${Math.sin(angle) * 4}px`,
					offset: .18
				},
				{
					translate: `${-Math.cos(angle)}px ${-Math.sin(angle)}px`,
					offset: .55
				},
				{ translate: "0 0" }
			], {
				duration: 380,
				easing: "ease-out"
			});
			const line = document.createElement("i");
			line.className = "auth-glint";
			line.style.setProperty("--x", `${x - t.input.getBoundingClientRect().left}px`);
			line.style.setProperty("--tint", tint);
			Object.assign(line.style, {
				left: `${t.input.offsetLeft}px`,
				width: `${t.input.offsetWidth}px`,
				top: `${t.input.offsetTop + t.input.offsetHeight - 1}px`
			});
			t.copy.parentElement.append(line);
			line.animate([{
				opacity: 1,
				scale: "0.02 1"
			}, {
				opacity: 0,
				scale: "1 1"
			}], {
				duration: 700,
				easing: "cubic-bezier(.16, 1, .3, 1)",
				fill: "forwards"
			}).finished.then(() => line.remove());
			if (flowerAt) {
				bloom.style.transformOrigin = `${flowerAt.x}px ${flowerAt.y}px`;
				glowAt = performance.now();
				bloom.animate([
					{ scale: 1 },
					{
						scale: 1.045,
						offset: .22
					},
					{ scale: 1 }
				], {
					duration: 1100,
					easing: "cubic-bezier(.2, .8, .3, 1)"
				});
			}
		};
		const sky = document.createElement("canvas");
		sky.className = "auth-trails";
		sky.setAttribute("aria-hidden", "true");
		backdrop.append(sky);
		const meteors = [];
		const TAIL = 170;
		let streaking = 0;
		const streak = (now) => {
			const ratio = devicePixelRatio || 1;
			if (sky.width !== Math.round(innerWidth * ratio) || sky.height !== Math.round(innerHeight * ratio)) {
				sky.width = Math.round(innerWidth * ratio);
				sky.height = Math.round(innerHeight * ratio);
			}
			const ctx = sky.getContext("2d");
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.clearRect(0, 0, innerWidth, innerHeight);
			ctx.lineCap = "round";
			for (const m of meteors) {
				while (m.pts.length && now - m.pts[0].at > TAIL) m.pts.shift();
				for (let i = 1; i < m.pts.length; i++) {
					const k = i / (m.pts.length - 1 || 1);
					ctx.strokeStyle = k > .85 ? `rgba(255, 255, 255, ${(.9 * k).toFixed(3)})` : `rgba(${parseInt(m.tint.slice(1, 3), 16)}, ${parseInt(m.tint.slice(3, 5), 16)}, ${parseInt(m.tint.slice(5, 7), 16)}, ${(k ** 1.6 * .85).toFixed(3)})`;
					ctx.lineWidth = .4 + k * 1.1;
					ctx.beginPath();
					ctx.moveTo(m.pts[i - 1].x, m.pts[i - 1].y);
					ctx.lineTo(m.pts[i].x, m.pts[i].y);
					ctx.stroke();
				}
			}
			for (let i = meteors.length - 1; i >= 0; i--) if (!meteors[i].live && meteors[i].pts.length < 2) meteors.splice(i, 1);
			streaking = meteors.length ? requestAnimationFrame(streak) : 0;
		};
		const shed = (x, y) => {
			holes.push({
				x,
				y,
				r: 16,
				at: performance.now()
			});
			for (let k = 0; k < 6; k++) {
				const bit = document.createElement("span");
				bit.className = "auth-shed";
				bit.textContent = ".:*+'`"[Math.floor(Math.random() * 6)];
				if (Math.random() < .35) bit.style.color = "rgb(236 214 140)";
				backdrop.append(bit);
				const [ax, ay] = [x + any(-10, 10), y + any(-8, 8)];
				bit.animate([{
					translate: `${ax}px ${ay}px`,
					opacity: .9
				}, {
					translate: `${ax + any(-26, 26)}px ${ay + any(30, 80)}px`,
					opacity: 0,
					rotate: `${any(-90, 90)}deg`
				}], {
					duration: any(900, 1500),
					easing: "cubic-bezier(.3, .1, .6, 1)",
					fill: "forwards"
				}).finished.then(() => bit.remove());
			}
		};
		const flyIn = (span) => {
			if (still()) {
				arrive(span);
				return;
			}
			let x0, y0;
			if (lit.length) {
				const k = Math.floor(Math.random() * (lit.length / 2)) * 2;
				[x0, y0] = [lit[k], lit[k + 1]];
			} else {
				const from = flowerAt || {
					x: innerWidth * .84,
					y: innerHeight * .42,
					r: 30
				};
				[x0, y0] = [from.x, from.y];
			}
			const [size, tint] = [`${any(1.6, 3).toFixed(2)}px`, TINTS[Math.floor(Math.random() * TINTS.length)]];
			span.style.opacity = "0";
			const flyer = document.createElement("i");
			flyer.className = "auth-flyer";
			flyer.style.setProperty("--size", size);
			flyer.style.setProperty("--tint", tint);
			backdrop.append(flyer);
			shed(x0, y0);
			keyTimes.push(performance.now());
			const [x1, y1] = centre(span);
			const [dx, dy] = [x1 - x0, y1 - y0];
			const trip = Math.hypot(dx, dy);
			const angle = Math.atan2(dy, dx);
			const length = 220 + trip * .2;
			const bend = trip * any(.18, .38) * (Math.random() < .5 ? -1 : 1);
			const [cx, cy] = [x0 + dx / 2 - Math.sin(angle) * bend, y0 + dy / 2 + Math.cos(angle) * bend];
			const at = (e) => [(1 - e) ** 2 * x0 + 2 * (1 - e) * e * cx + e * e * x1, (1 - e) ** 2 * y0 + 2 * (1 - e) * e * cy + e * e * y1];
			const meteor = {
				pts: [],
				tint: tint || "#ffffff",
				live: true
			};
			meteors.push(meteor);
			if (!streaking) streaking = requestAnimationFrame(streak);
			const begun = performance.now();
			requestAnimationFrame(function step(now) {
				const t = Math.min(1, (now - begun) / length);
				const e = t ** 2.2;
				const [x, y] = at(e);
				flyer.style.translate = `${x}px ${y}px`;
				flyer.style.scale = 1 + e * .35;
				meteor.pts.push({
					x,
					y,
					at: now
				});
				if (t < 1) return requestAnimationFrame(step);
				meteor.live = false;
				flyer.remove();
				const [ex, ey] = at(.97);
				if (span.isConnected) impact(span, x1, y1, tint || "#ffffff", Math.atan2(y1 - ey, x1 - ex));
			});
		};
		const flyOut = (t, span) => {
			if (!still()) {
				const r = span.getBoundingClientRect();
				const c = getComputedStyle(t.copy);
				const ghost = (cls) => {
					const g = document.createElement("span");
					g.className = `auth-ghost ${cls}${t.input.type === "password" ? " secret" : ""}`;
					g.textContent = span.textContent;
					Object.assign(g.style, {
						left: `${r.left}px`,
						top: `${r.top}px`,
						font: c.font,
						letterSpacing: c.letterSpacing
					});
					backdrop.append(g);
					return g;
				};
				const gone = (g, frames, options) => g.animate(frames, {
					fill: "forwards",
					...options
				}).finished.then(() => g.remove());
				gone(ghost("moving"), [{ opacity: 1 }, {
					opacity: 0,
					translate: "0 -70px",
					filter: "blur(2px)"
				}], {
					duration: 650,
					easing: "cubic-bezier(.16, 1, .3, 1)"
				});
				gone(ghost("burn"), [
					{ opacity: .45 },
					{
						opacity: .45,
						offset: .3,
						easing: "ease-out"
					},
					{ opacity: 0 }
				], { duration: 650 });
			}
			span.remove();
			setTimeout(() => refill(true), still() ? 0 : any(2500, 14e3));
		};
		const ignite = (span) => {
			if (still()) return;
			span.animate([
				{
					color: "#fff",
					textShadow: "0 0 6px #fff, 0 0 14px #9cc8ff, 0 0 26px #6fa8ff"
				},
				{
					color: "#d9e8ff",
					textShadow: "0 0 4px #9cc8ff",
					offset: .35
				},
				{}
			], {
				duration: 900,
				easing: "ease-out"
			});
			const t = typed.find((v) => v.row.contains(span));
			const [x] = centre(span);
			const line = document.createElement("i");
			line.className = "auth-glint ember";
			line.style.setProperty("--x", `${x - t.input.getBoundingClientRect().left}px`);
			Object.assign(line.style, {
				left: `${t.input.offsetLeft}px`,
				width: `${t.input.offsetWidth}px`,
				top: `${t.input.offsetTop + t.input.offsetHeight - 1}px`
			});
			t.copy.parentElement.append(line);
			line.animate([{
				opacity: .9,
				scale: "0.04 1"
			}, {
				opacity: 0,
				scale: "0.35 1"
			}], {
				duration: 600,
				easing: "cubic-bezier(.16, 1, .3, 1)",
				fill: "forwards"
			}).finished.then(() => line.remove());
		};
		const cool = (t, span) => {
			if (!still()) {
				const r = span.getBoundingClientRect();
				const c = getComputedStyle(t.copy);
				const g = document.createElement("span");
				g.className = "auth-ghost burn secret ember";
				g.textContent = span.textContent;
				Object.assign(g.style, {
					left: `${r.left}px`,
					top: `${r.top}px`,
					font: c.font,
					letterSpacing: c.letterSpacing
				});
				backdrop.append(g);
				g.animate([{ opacity: .5 }, {
					opacity: 0,
					scale: 1.6
				}], {
					duration: 450,
					easing: "ease-out",
					fill: "forwards"
				}).finished.then(() => g.remove());
			}
			span.remove();
		};
		const edit = (t) => {
			const [was, now] = [t.text, t.input.value];
			let a = 0;
			while (a < was.length && a < now.length && was[a] === now[a]) a++;
			let b = 0;
			while (b < was.length - a && b < now.length - a && was[was.length - 1 - b] === now[now.length - 1 - b]) b++;
			const out = [...t.row.children].slice(a, was.length - b);
			if (t.ember) out.forEach((span) => cool(t, span));
			else out.forEach((span, i) => i < 12 ? flyOut(t, span) : (span.remove(), refill(false)));
			const at = t.row.children[a] || null;
			const added = [...now.slice(a, now.length - b)].map((ch) => t.row.insertBefore(glyph(t, ch), at));
			t.text = now;
			place(t);
			if (t.ember) added.forEach(ignite);
			else added.forEach((span, i) => i < 12 ? flyIn(span) : (field.lastElementChild?.remove(), arrive(span)));
		};
		let refusing = null;
		typed[0].input.addEventListener("beforeinput", (event) => {
			const input = typed[0].input;
			if (!event.inputType.startsWith("insert") || input.value.length < input.maxLength || input.selectionStart !== input.selectionEnd || still() || refusing) return;
			const field = input.parentElement;
			refusing = field.animate([
				{ translate: "0 0" },
				{ translate: "-6px 0" },
				{ translate: "5px 0" },
				{ translate: "-3px 0" },
				{ translate: "2px 0" },
				{ translate: "0 0" }
			], {
				duration: 380,
				easing: "ease-out"
			});
			refusing.finished.then(() => {
				refusing = null;
			});
			const line = document.createElement("i");
			line.className = "auth-glint full";
			Object.assign(line.style, {
				left: `${input.offsetLeft}px`,
				width: `${input.offsetWidth}px`,
				top: `${input.offsetTop + input.offsetHeight - 1}px`
			});
			field.append(line);
			line.animate([
				{ opacity: 0 },
				{
					opacity: 1,
					offset: .2
				},
				{ opacity: 0 }
			], {
				duration: 700,
				easing: "ease-out",
				fill: "forwards"
			}).finished.then(() => line.remove());
			const last = typed[0].row.lastElementChild;
			if (last) {
				const [x, y] = centre(last);
				boom(x, y, "#ffb37a");
				arrive(last, "#ffb37a");
			}
		});
		for (const t of typed) {
			t.input.addEventListener("input", () => edit(t));
			for (const type of [
				"scroll",
				"keyup",
				"click",
				"select",
				"focus"
			]) t.input.addEventListener(type, () => place(t));
		}
		new MutationObserver(() => {
			if (backdrop.dataset.open !== "true") return;
			requestAnimationFrame(() => {
				for (const t of typed) {
					t.row.replaceChildren(...[...t.input.value].map((ch) => glyph(t, ch)));
					t.text = t.input.value;
					place(t);
				}
				while (field.children.length && field.children.length + letters() > STARS) field.lastElementChild.remove();
				while (field.children.length + letters() < STARS) makeStar();
			});
		}).observe(backdrop, {
			attributes: true,
			attributeFilter: ["data-open"]
		});
		addEventListener("resize", () => typed.forEach(place));
		tabs.forEach((t) => t.addEventListener("click", () => {
			setMode(t.dataset.mode);
			requestAnimationFrame(() => typed.forEach(place));
		}));
		closeBtn.addEventListener("click", closeModal);
		document.addEventListener("click", (e) => {
			if (backdrop.dataset.open === "true" && e.target.closest?.(".dock [data-view], .brand")) closeModal();
		}, true);
		addEventListener("keydown", (e) => {
			if (e.key === "Escape" && backdrop.dataset.open === "true") closeModal();
		});
		let currentUser = null;
		const AV = () => window.AfterimageAvatar;
		let activeAvatarCode = AV() ? AV().getStoredCode() : '';
		let liveBot = null;

		const mountOrUpdateLiveBot = (el, code, size = 48) => {
			if (!el || !AV()) return;
			if (liveBot) {
				try { liveBot.destroy(); } catch {}
				liveBot = null;
			}
			if (typeof AV().mountLive === 'function') {
				liveBot = AV().mountLive(el, code, { size });
			} else {
				el.innerHTML = AV().renderSVG(code, size);
			}
			const st = AV().decode(code);
			if (st?.colour) el.style.setProperty('--bot-col', st.colour);
		};

		const paintAvatarSlot = (el, code, size = 40) => {
			if (!el || !AV()) return;
			el.innerHTML = AV().renderSVG(code, size);
			const st = AV().decode(code);
			if (st?.colour) el.style.setProperty('--bot-col', st.colour);
		};

		window.__AI_AVATAR_REACT = (mood, opt) => {
			if (liveBot && typeof liveBot.setMood === 'function') {
				liveBot.setMood(mood, opt);
			}
		};

		// Global reactive wiring: happy ONLY on explicit trail/keep/avatar save; thinking on active swipe/refresh/keep
		let dragSettleTimer = 0;
		let wasDragging = false;
		window.addEventListener('ai:peek', (ev) => {
			const dir = ev?.detail?.dir;
			if (dir) {
				clearTimeout(dragSettleTimer);
				window.__AI_AVATAR_REACT?.('think', { dir, duration: 2600 });
			}
		});
		new MutationObserver(() => {
			const dragging = document.body.classList.contains('ai-dragging');
			if (dragging) {
				wasDragging = true;
				clearTimeout(dragSettleTimer);
				window.__AI_AVATAR_REACT?.('think', { duration: 4000 });
			} else if (wasDragging) {
				wasDragging = false;
				clearTimeout(dragSettleTimer);
				dragSettleTimer = setTimeout(() => {
					if (!document.querySelector('.neighbour.loading')) {
						window.__AI_AVATAR_REACT?.('idle');
					}
				}, 240);
			}
		}).observe(document.body, { attributes: true, attributeFilter: ['class'] });

		window.addEventListener('ai:node', () => {
			clearTimeout(dragSettleTimer);
			if (document.querySelector('.neighbour.loading')) {
				window.__AI_AVATAR_REACT?.('think', { duration: 2200 });
			} else {
				window.__AI_AVATAR_REACT?.('idle');
			}
		});

		document.addEventListener('click', (ev) => {
			if (!ev.isTrusted) return;
			const t = ev.target;
			if (!t || !t.closest) return;
			if (t.closest('#keep-trail, #add-trail, #sequence')) {
				window.__AI_AVATAR_REACT?.('happy', { duration: 3000 });
			} else if (t.closest('#refresh-all, .neighbour .again')) {
				const dir = t.closest('.neighbour[data-dir]')?.dataset?.dir || '';
				window.__AI_AVATAR_REACT?.('think', { dir, duration: 2400 });
			} else if (t.closest('.neighbour[data-dir] .go')) {
				const dir = t.closest('.neighbour[data-dir]')?.dataset?.dir || '';
				window.__AI_AVATAR_REACT?.('think', { dir, duration: 1400 });
			}
		}, true);

		document.addEventListener('change', (ev) => {
			if (ev.isTrusted && ev.target?.closest?.('.dial')) {
				window.__AI_AVATAR_REACT?.('think', { dir: 'stranger', duration: 2000 });
			}
		}, true);

		let lastPtrLook = 0;
		window.addEventListener('pointermove', (ev) => {
			if (ev.pointerType !== 'mouse' || !liveBot) return;
			const now = performance.now();
			if (now - lastPtrLook < 90) return;
			lastPtrLook = now;
			const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
			const ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
			liveBot.lookAt(nx * 0.85, ny * 0.75);
		}, { passive: true });

		const persistAvatarServer = async (code) => {
			if (!currentUser?.username) return;
			try {
				await origFetch('/api/auth/avatar', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ avatar: code }),
				});
			} catch {}
		};

		const applyAvatarCode = (code, saveRemote = true) => {
			if (!AV() || !AV().isValidCode(code)) return;
			activeAvatarCode = code;
			AV().setStoredCode(code);
			if (currentUser) currentUser.avatar = code;
			paintAvatarSlot(backdrop.querySelector('#ai-auth-avatar-btn'), code, 64);
			if (liveBot) liveBot.setCode(code);
			bar.querySelectorAll('.auth-avatar-slot:not(.auth-avatar-circle):not(.auth-guest-av)').forEach((slot) => {
				const sz = Number(slot.dataset.size || 36);
				paintAvatarSlot(slot, code, sz);
			});
			if (saveRemote) persistAvatarServer(code);
		};

		const openAvatarStudio = () => {
			if (!AV()) return;
			AV().openStudio({
				code: activeAvatarCode,
				onSave: (code) => applyAvatarCode(code, true),
			});
		};

		const authAvBtn = backdrop.querySelector('#ai-auth-avatar-btn');
		const authAvEdit = backdrop.querySelector('#ai-auth-avatar-edit');
		const authAvRand = backdrop.querySelector('#ai-auth-avatar-rand');
		if (authAvBtn) authAvBtn.addEventListener('click', openAvatarStudio);
		if (authAvEdit) authAvEdit.addEventListener('click', openAvatarStudio);
		if (authAvRand) {
			authAvRand.addEventListener('click', () => {
				if (!AV()) return;
				applyAvatarCode(AV().randomCode(), Boolean(currentUser?.username));
				authAvBtn?.classList.remove('pop');
				void authAvBtn?.offsetWidth;
				authAvBtn?.classList.add('pop');
			});
		}
		paintAvatarSlot(authAvBtn, activeAvatarCode, 64);

		window.addEventListener('ai:avatar-updated', (ev) => {
			if (ev?.detail?.code && ev.detail.code !== activeAvatarCode) {
				applyAvatarCode(ev.detail.code, false);
			}
			window.__AI_AVATAR_REACT?.('happy', { duration: 2400 });
		});

		const DEFAULT_USER_SVG = `<svg class="auth-guest-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.25" r="3.75"/><path d="M5.25 19.25c1.1-3.25 3.65-4.75 6.75-4.75s5.65 1.5 6.75 4.75"/></svg>`;

		const getTheme = () => {
			try {
				return localStorage.getItem("afterimage.theme") === "daylight" ? "daylight" : "dark";
			} catch {
				return document.body.classList.contains("daylight") ? "daylight" : "dark";
			}
		};

		const applyTheme = (mode) => {
			const isDay = mode === "daylight";
			document.body.classList.toggle("daylight", isDay);
			document.getElementById("trails")?.classList.toggle("daylight", isDay);
			document.getElementById("old-overlays")?.classList.toggle("daylight", isDay);
			const metaTheme = document.querySelector('meta[name="theme-color"]');
			if (metaTheme) metaTheme.setAttribute("content", isDay ? "#ecebf0" : "#06070b");
			try { localStorage.setItem("afterimage.theme", isDay ? "daylight" : "dark"); } catch {}
			document.querySelectorAll('.auth-pm-theme-seg button[data-theme]').forEach((b) => {
				b.setAttribute("aria-checked", String(b.dataset.theme === (isDay ? "daylight" : "dark")));
			});
		};

		window.__AI_SET_THEME = applyTheme;
		window.__AI_GET_THEME = getTheme;
		window.__AI_OPEN_AUTH = (tab = "login") => openModal(tab);
		applyTheme(getTheme());

		const renderThemeRow = () => {
			const cur = getTheme();
			return `
				<div class="auth-pm-row">
					<span class="auth-pm-row-lbl">Theme</span>
					<div class="auth-pm-theme-seg" role="radiogroup" aria-label="Color theme">
						<button type="button" role="radio" data-theme="dark" aria-checked="${cur === "dark"}">Night</button>
						<button type="button" role="radio" data-theme="daylight" aria-checked="${cur === "daylight"}">Day</button>
					</div>
				</div>
			`;
		};

		// Preferences live in their own window, so the Night / Day switch is not inside the account menu
		let prefsModal = null;
		const openPrefs = () => {
			if (!prefsModal) {
				prefsModal = document.createElement("div");
				prefsModal.id = "ai-prefs-modal";
				prefsModal.dataset.open = "false";
				const close = () => { prefsModal.dataset.open = "false"; };
				prefsModal.addEventListener("click", (ev) => {
					if (ev.target === prefsModal || ev.target.closest(".ai-prefs-close")) { close(); return; }
					const themeBtn = ev.target.closest("button[data-theme]");
					if (themeBtn) {
						try { window.__AI_HAPTIC?.("tick"); } catch {}
						applyTheme(themeBtn.dataset.theme);
						return;
					}
					if (ev.target.closest("[data-prefs-avatar]")) { close(); openAvatarStudio(); }
				});
				document.addEventListener("keydown", (ev) => {
					if (prefsModal.dataset.open === "true" && ev.key === "Escape") { ev.preventDefault(); close(); }
				});
				document.body.appendChild(prefsModal);
			}
			prefsModal.innerHTML = `
				<div class="ai-prefs-card" role="dialog" aria-modal="true" aria-labelledby="ai-prefs-title">
					<div class="ai-prefs-top">
						<h2 class="ai-prefs-title" id="ai-prefs-title">Preferences</h2>
						<button type="button" class="ai-prefs-close" aria-label="Close">×</button>
					</div>
					<p class="ai-prefs-sec">Appearance</p>
					${renderThemeRow()}
					${currentUser ? `
					<p class="ai-prefs-sec">Profile</p>
					<div class="auth-pm-row">
						<span class="auth-pm-row-lbl">Avatar</span>
						<button type="button" class="ai-prefs-btn" data-prefs-avatar>Customize</button>
					</div>` : ""}
				</div>
			`;
			prefsModal.dataset.open = "true";
			prefsModal.querySelector(".ai-prefs-close").focus({ preventScroll: true });
		};
		window.__AI_OPEN_PREFS = openPrefs;
		const renderPrefs = () => '<button type="button" class="auth-pm-item" role="menuitem" data-act="prefs">Preferences</button>';

		const wireProfileWrap = (wrap, trigger, menu, { isLoggedIn }) => {
			let hoverCloseTimer = 0;
			const setMenuOpen = (open) => {
				clearTimeout(hoverCloseTimer);
				wrap.dataset.open = open ? "true" : "false";
				trigger.setAttribute("aria-expanded", open ? "true" : "false");
			};
			wrap.addEventListener("pointerenter", (ev) => {
				if (ev.pointerType !== "touch") setMenuOpen(true);
			});
			wrap.addEventListener("pointerleave", (ev) => {
				if (ev.pointerType === "touch") return;
				clearTimeout(hoverCloseTimer);
				hoverCloseTimer = setTimeout(() => setMenuOpen(false), 180);
			});
			trigger.addEventListener("click", (ev) => {
				ev.stopPropagation();
				if (isLoggedIn) window.__AI_AVATAR_REACT?.('boop');
				setMenuOpen(wrap.dataset.open !== "true");
			});
			menu.addEventListener("click", async (ev) => {
				const themeBtn = ev.target.closest("button[data-theme]");
				if (themeBtn) {
					ev.stopPropagation();
					try { window.__AI_HAPTIC?.("tick"); } catch {}
					applyTheme(themeBtn.dataset.theme);
					return;
				}
				const btn = ev.target.closest("[data-act]");
				if (!btn) return;
				const act = btn.dataset.act;
				setMenuOpen(false);
				if (act === "login") {
					openModal("login");
				} else if (act === "signup") {
					openModal("signup");
				} else if (act === "guide") {
					window.__AI_OPEN_GUIDE?.();
				} else if (act === "studio") {
					openAvatarStudio();
				} else if (act === "prefs") {
					openPrefs();
				} else if (act === "profile" && currentUser) {
					window.__AI_SOCIAL?.openProfile?.({ uid: currentUser.uid || "", username: currentUser.username, avatar: activeAvatarCode });
				} else if (act === "pro") {
					window.__AI_OPEN_PRO?.();
				} else if (act === "logout") {
					btn.disabled = true;
					try {
						const { fbAuth, authMod } = await loadFirebaseAuth();
						await authMod.signOut(fbAuth);
					} catch {}
					try { await origFetch("/api/auth/logout", { method: "POST" }); } catch {}
					window.location.reload();
				} else if (act === "delete-account" && currentUser) {
					const ok = await window.__AI_CONFIRM?.({
						title: "Delete account?",
						message: `Permanently delete @${currentUser.username} and all your saved keeps, drifts, and account data? This cannot be undone.`,
						confirmLabel: "Delete account",
						cancelLabel: "Cancel",
						danger: true,
					});
					if (!ok) return;
					btn.disabled = true;
					try {
						const res = await origFetch("/api/auth/delete-account", { method: "POST" });
						if (!res.ok) {
							const d = await res.json().catch(() => ({}));
							await window.__AI_ALERT?.({ title: "Couldn’t delete account", message: d.error || "Could not delete account." });
							btn.disabled = false;
							return;
						}
					} catch {
						await window.__AI_ALERT?.({ title: "Network error", message: "Please check your connection and try again." });
						btn.disabled = false;
						return;
					}
					try {
						const { fbAuth, authMod } = await loadFirebaseAuth();
						if (fbAuth.currentUser) {
							await fbAuth.currentUser.delete().catch(() => authMod.signOut(fbAuth));
						}
					} catch {}
					try { localStorage.removeItem("afterimage.sequences"); } catch {}
					window.location.reload();
				}
			});
			document.addEventListener("click", (ev) => {
				if (wrap.dataset.open === "true" && !wrap.contains(ev.target)) setMenuOpen(false);
			});
			document.addEventListener("keydown", (ev) => {
				if (ev.key === "Escape" && wrap.dataset.open === "true") setMenuOpen(false);
			});
		};

		const renderBar = (user) => {
			currentUser = user && user.username ? user : null;
			if (currentUser?.avatar && AV()?.isValidCode(currentUser.avatar)) {
				activeAvatarCode = currentUser.avatar;
				AV().setStoredCode(activeAvatarCode);
			}
			paintAvatarSlot(authAvBtn, activeAvatarCode, 64);
			bar.innerHTML = "";
			if (currentUser) {
				const wrap = document.createElement("div");
				wrap.className = "auth-profile-wrap";
				wrap.dataset.open = "false";

				const trigger = document.createElement("button");
				trigger.type = "button";
				trigger.className = "auth-profile-trigger";
				trigger.setAttribute("aria-haspopup", "menu");
				trigger.setAttribute("aria-expanded", "false");
				trigger.setAttribute("aria-label", `@${currentUser.username}`);
				trigger.innerHTML = `<span class="auth-user"></span><span class="auth-avatar-slot auth-avatar-circle" data-size="48"></span>`;
				trigger.querySelector(".auth-user").textContent = "@" + currentUser.username;
				mountOrUpdateLiveBot(trigger.querySelector(".auth-avatar-slot"), activeAvatarCode, 48);

				const menu = document.createElement("div");
				menu.className = "auth-profile-menu";
				menu.setAttribute("role", "menu");
				menu.innerHTML = `
					<div class="auth-pm-head">
						<span class="auth-avatar-slot auth-pm-avatar" data-size="52"></span>
						<div class="auth-pm-info">
							<strong class="auth-pm-name"></strong>
							<span class="auth-pm-sub">Afterimage profile</span>
						</div>
					</div>
					<button type="button" class="auth-pm-item" role="menuitem" data-act="guide">How to use</button>
					${renderPrefs(Boolean(currentUser))}
					<button type="button" class="auth-pm-item" role="menuitem" data-act="pro">Afterimage Pro</button>
					<div class="auth-pm-sep"></div>
					<button type="button" class="auth-pm-item danger" role="menuitem" data-act="logout">Log out</button>
					<button type="button" class="auth-pm-item danger" role="menuitem" data-act="delete-account" style="opacity:0.74;font-size:12px;">Delete account</button>
				`;
				menu.querySelector(".auth-pm-name").textContent = "@" + currentUser.username;
				[[".auth-pm-avatar", "studio", "Customize avatar"], [".auth-pm-info", "profile", "Open your profile"]].forEach(([sel, act, label]) => {
					const el = menu.querySelector(".auth-pm-head " + sel);
					if (!el) return;
					el.classList.add("is-action");
					el.dataset.act = act;
					el.setAttribute("role", "menuitem");
					el.setAttribute("aria-label", label);
					el.tabIndex = 0;
					el.addEventListener("keydown", (ev) => {
						if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.click(); }
					});
				});
				paintAvatarSlot(menu.querySelector(".auth-avatar-slot"), activeAvatarCode, 52);

				wireProfileWrap(wrap, trigger, menu, { isLoggedIn: true });
				wrap.append(trigger, menu);
				bar.append(wrap);
			} else {
				if (liveBot) {
					try { liveBot.destroy(); } catch {}
					liveBot = null;
				}
				const wrap = document.createElement("div");
				wrap.className = "auth-profile-wrap is-guest";
				wrap.dataset.open = "false";

				const trigger = document.createElement("button");
				trigger.type = "button";
				trigger.className = "auth-profile-trigger auth-guest-trigger";
				trigger.setAttribute("aria-haspopup", "menu");
				trigger.setAttribute("aria-expanded", "false");
				trigger.setAttribute("aria-label", "Account and settings");
				trigger.innerHTML = `<span class="auth-avatar-circle is-guest">${DEFAULT_USER_SVG}</span>`;

				const menu = document.createElement("div");
				menu.className = "auth-profile-menu";
				menu.setAttribute("role", "menu");
				menu.innerHTML = `
					<div class="auth-pm-head">
						<span class="auth-pm-avatar is-guest">${DEFAULT_USER_SVG}</span>
						<div class="auth-pm-info">
							<strong class="auth-pm-name">Log in / Sign up</strong>
							<span class="auth-pm-sub">Sign in to sync trails</span>
						</div>
					</div>
					<button type="button" class="auth-pm-item" role="menuitem" data-act="guide">How to use</button>
					${renderPrefs(Boolean(currentUser))}
					<button type="button" class="auth-pm-item" role="menuitem" data-act="pro">Afterimage Pro</button>
				`;

				const guestHead = menu.querySelector(".auth-pm-head");
				guestHead.classList.add("is-action");
				guestHead.dataset.act = "login";
				guestHead.setAttribute("role", "menuitem");
				guestHead.tabIndex = 0;
				guestHead.addEventListener("keydown", (ev) => {
					if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); guestHead.click(); }
				});

				wireProfileWrap(wrap, trigger, menu, { isLoggedIn: false });
				wrap.append(trigger, menu);
				bar.append(wrap);
			}
		};
		const verifyForm = backdrop.querySelector("#ai-verify-form");
		const verifyCopy = backdrop.querySelector("#ai-verify-copy");
		const verifyCodeWrap = backdrop.querySelector("#ai-verify-code-wrap");
		const verifyCodeIn = backdrop.querySelector("#ai-verify-code");
		const verifyDev = backdrop.querySelector("#ai-verify-dev");
		const verifyErr = backdrop.querySelector("#ai-verify-err");
		const verifySubmit = backdrop.querySelector("#ai-verify-submit");
		const verifyResend = backdrop.querySelector("#ai-verify-resend");
		const verifyBack = backdrop.querySelector("#ai-verify-back");
		let pendingVerifyEmail = "";
		let verifyIsLink = false;
		let resendCooldownTimer = 0;

		if (verifyCodeIn) {
			verifyCodeIn.addEventListener("input", () => {
				const clean = verifyCodeIn.value.replace(/\D+/g, "").slice(0, 6);
				if (verifyCodeIn.value !== clean) verifyCodeIn.value = clean;
			});
		}

		const resetResendLabel = () => {
			verifyResend.disabled = false;
			verifyResend.textContent = verifyIsLink ? "Resend email" : "Resend code";
		};

		const startResendCooldown = (secs = 45) => {
			clearInterval(resendCooldownTimer);
			let left = secs;
			verifyResend.disabled = true;
			verifyResend.textContent = `Resend (${left}s)`;
			resendCooldownTimer = setInterval(() => {
				left -= 1;
				if (left <= 0) {
					clearInterval(resendCooldownTimer);
					resetResendLabel();
				} else {
					verifyResend.textContent = `Resend (${left}s)`;
				}
			}, 1000);
		};

		const hideVerifyStep = () => {
			clearInterval(resendCooldownTimer);
			pendingVerifyEmail = "";
			verifyIsLink = false;
			fbPendingEmailUser = null;
			fbPendingUsername = "";
			backdrop.dataset.step = "auth";
			verifyForm.hidden = true;
			const pf = backdrop.querySelector("#ai-phone-form");
			if (pf) pf.hidden = true;
			const sw = backdrop.querySelector("#ai-auth-social");
			if (sw) sw.hidden = false;
			form.hidden = false;
			verifyErr.textContent = "";
			if (verifyCodeIn) verifyCodeIn.value = "";
			if (verifyDev) { verifyDev.hidden = true; verifyDev.textContent = ""; }
			verifySubmit.disabled = false;
			verifySubmit.textContent = "Verify & enter";
			resetResendLabel();
		};

		const showVerifyStep = ({ email, masked_email, delivery, dev_code, firebaseLink = false }) => {
			pendingVerifyEmail = email || "";
			verifyIsLink = Boolean(firebaseLink);
			backdrop.dataset.step = "verify";
			form.hidden = true;
			const pf = backdrop.querySelector("#ai-phone-form");
			if (pf) pf.hidden = true;
			const sw = backdrop.querySelector("#ai-auth-social");
			if (sw) sw.hidden = true;
			verifyForm.hidden = false;
			verifyErr.textContent = "";
			if (verifyCodeWrap) verifyCodeWrap.hidden = verifyIsLink;
			if (verifyCodeIn) verifyCodeIn.value = "";
			if (verifyDev) {
				if (!verifyIsLink && dev_code) {
					verifyDev.hidden = false;
					verifyDev.textContent = `Dev preview code: ${dev_code}`;
				} else {
					verifyDev.hidden = true;
					verifyDev.textContent = "";
				}
			}
			verifyCopy.textContent = verifyIsLink
				? `We sent a verification link to ${masked_email || email}. Click the link in your inbox (check Spam too), then tap below.`
				: `We sent a 6-digit code to ${masked_email || email}. Enter it below (check Spam too).`;
			verifySubmit.disabled = false;
			verifySubmit.textContent = verifyIsLink ? "I’ve verified — enter" : "Verify & enter";
			resetResendLabel();
			if (delivery || firebaseLink) startResendCooldown(45);
			if (!verifyIsLink && verifyCodeIn) setTimeout(() => verifyCodeIn.focus(), 60);
		};

		tabs.forEach((t) => t.addEventListener("click", hideVerifyStep));
		verifyBack.addEventListener("click", hideVerifyStep);

		verifyResend.addEventListener("click", async () => {
			if (fbPendingEmailUser) {
				verifyErr.textContent = "";
				verifyResend.disabled = true;
				verifyResend.textContent = "Sending…";
				try {
					const { authMod } = await loadFirebaseAuth();
					await authMod.sendEmailVerification(fbPendingEmailUser, { url: window.location.origin });
					startResendCooldown(45);
				} catch (e) {
					verifyErr.textContent = e?.message?.replace(/^Firebase:\s*/i, "") || "Could not resend email.";
					resetResendLabel();
				}
				return;
			}
			if (!pendingVerifyEmail) return;
			verifyErr.textContent = "";
			verifyResend.disabled = true;
			verifyResend.textContent = "Sending…";
			try {
				const res = await origFetch("/api/auth/resend-verification", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ email: pendingVerifyEmail }),
				});
				const data = await res.json().catch(() => ({}));
				if (!res.ok) {
					verifyErr.textContent = data.error || "Could not resend code.";
					resetResendLabel();
					return;
				}
				if (!verifyIsLink && data.dev_code && verifyDev) {
					verifyDev.hidden = false;
					verifyDev.textContent = `Dev preview code: ${data.dev_code}`;
				}
				startResendCooldown(45);
			} catch {
				verifyErr.textContent = "Network error. Try again.";
				resetResendLabel();
			}
		});

		verifyForm.addEventListener("submit", async (e) => {
			e.preventDefault();
			verifyErr.textContent = "";
			if (fbPendingEmailUser) {
				verifySubmit.disabled = true;
				verifySubmit.textContent = "Checking…";
				try {
					await fbPendingEmailUser.reload();
					if (!fbPendingEmailUser.emailVerified) {
						verifyErr.textContent = "Not verified yet — click the link in your email inbox (check Spam too), then try again.";
						verifySubmit.disabled = false;
						verifySubmit.textContent = "I’ve verified — enter";
						return;
					}
					const ok = await exchangeFirebaseUser(fbPendingEmailUser, verifyErr, fbPendingUsername);
					if (!ok) {
						verifySubmit.disabled = false;
						verifySubmit.textContent = "I’ve verified — enter";
					}
				} catch (err) {
					verifyErr.textContent = err?.message?.replace(/^Firebase:\s*/i, "") || "Could not check verification.";
					verifySubmit.disabled = false;
					verifySubmit.textContent = "I’ve verified — enter";
				}
				return;
			}
			const code = (verifyCodeIn?.value || "").replace(/\D+/g, "");
			if (code.length !== 6) {
				verifyErr.textContent = "Enter the 6-digit code from your email.";
				verifyCodeIn?.focus();
				return;
			}
			verifySubmit.disabled = true;
			verifySubmit.textContent = "Verifying…";
			try {
				const res = await origFetch("/api/auth/verify", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ email: pendingVerifyEmail, code }),
				});
				const data = await res.json().catch(() => ({}));
				if (!res.ok) {
					verifyErr.textContent = data.error || "Could not verify code.";
					verifySubmit.disabled = false;
					verifySubmit.textContent = "Verify & enter";
					return;
				}
				if (data?.user?.avatar && AV()?.isValidCode(data.user.avatar)) {
					AV().setStoredCode(data.user.avatar);
				}
				window.location.reload();
			} catch {
				verifyErr.textContent = "Network error. Try again.";
				verifySubmit.disabled = false;
				verifySubmit.textContent = "Verify & enter";
			}
		});

		form.addEventListener("submit", async (e) => {
			e.preventDefault();
			errEl.textContent = "";
			const username = userInput.value.trim();
			const password = passInput.value;
			if (!username || !password) {
				errEl.textContent = "Enter both a username and password.";
				return;
			}
			const emailInput = backdrop.querySelector("#ai-auth-email");
			const email = emailInput.value.trim();
			if (mode === "signup") {
				if (!email || !emailInput.validity.valid) {
					errEl.textContent = "Enter a valid email.";
					return;
				}
				if (password.length < 6) {
					errEl.textContent = "Password must be at least 6 characters.";
					return;
				}
				if (password !== backdrop.querySelector("#ai-auth-confirm").value) {
					errEl.textContent = "The passwords don’t match.";
					return;
				}
			}
			submitBtn.disabled = true;
			submitBtn.textContent = mode === "login" ? "Signing in…" : "Creating account…";
			try {
				// If Firebase is enabled and no custom SMTP/Resend mailer is configured,
				// use Firebase Email/Password so verification emails send automatically (no company Gmail needed!)
				const fbCfg = await getFirebaseCfg().catch(() => ({ enabled: false, hasMailer: false }));
				const useFbEmail = Boolean(fbCfg?.enabled && !fbCfg?.hasMailer) && (mode === "signup" || username.includes("@"));
				if (useFbEmail) {
					try {
						const { fbAuth, authMod } = await loadFirebaseAuth();
						if (mode === "signup") {
							const cred = await authMod.createUserWithEmailAndPassword(fbAuth, email, password);
							await authMod.sendEmailVerification(cred.user, { url: window.location.origin });
							fbPendingEmailUser = cred.user;
							fbPendingUsername = username;
							submitBtn.disabled = false;
							submitBtn.textContent = "Create account";
							showVerifyStep({ email, masked_email: email, firebaseLink: true });
							return;
						} else {
							const cred = await authMod.signInWithEmailAndPassword(fbAuth, username, password);
							if (!cred.user.emailVerified) {
								fbPendingEmailUser = cred.user;
								fbPendingUsername = "";
								submitBtn.disabled = false;
								submitBtn.textContent = "Log in";
								showVerifyStep({ email: cred.user.email || username, masked_email: cred.user.email || username, firebaseLink: true });
								return;
							}
							const ok = await exchangeFirebaseUser(cred.user, errEl);
							if (!ok) {
								submitBtn.disabled = false;
								submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
							}
							return;
						}
					} catch (fbErr) {
						// If logging in fails with user-not-found on Firebase, fall through to legacy local DB login
						if (mode === "login" && (fbErr?.code === "auth/user-not-found" || fbErr?.code === "auth/invalid-credential")) {
							// fall through to /api/auth/login below
						} else {
							errEl.textContent = fbErr?.message?.replace(/^Firebase:\s*/i, "") || "Email sign-in failed.";
							submitBtn.disabled = false;
							submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
							return;
						}
					}
				}

				const res = await origFetch(mode === "login" ? "/api/auth/login" : "/api/auth/signup", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(mode === "signup" ? {
						username,
						email,
						password,
						avatar: activeAvatarCode || null
					} : {
						username,
						password
					})
				});
				const data = await res.json().catch(() => ({}));
				if (data?.requires_verification && data?.email) {
					submitBtn.disabled = false;
					submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
					showVerifyStep(data);
					return;
				}
				if (!res.ok) {
					errEl.textContent = data.error || "Could not sign in.";
					submitBtn.disabled = false;
					submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
					return;
				}
				if (data?.user?.avatar && AV()?.isValidCode(data.user.avatar)) {
					AV().setStoredCode(data.user.avatar);
				}
				window.location.reload();
			} catch {
				errEl.textContent = "Network error. Try again.";
				submitBtn.disabled = false;
				submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
			}
		});
		// ── Firebase Authentication (Google Sign-In + Phone SMS OTP) ──
		const socialWrap = backdrop.querySelector("#ai-auth-social");
		const googleBtn = backdrop.querySelector("#ai-auth-google");
		const phoneTriggerBtn = backdrop.querySelector("#ai-auth-phone-btn");
		const phoneForm = backdrop.querySelector("#ai-phone-form");
		const phoneCopy = backdrop.querySelector("#ai-phone-copy");
		const phoneNumWrap = backdrop.querySelector("#ai-phone-num-wrap");
		const phoneInput = backdrop.querySelector("#ai-phone-input");
		const phoneOtpWrap = backdrop.querySelector("#ai-phone-otp-wrap");
		const phoneCodeIn = backdrop.querySelector("#ai-phone-code");
		const phoneErr = backdrop.querySelector("#ai-phone-err");
		const phoneSubmit = backdrop.querySelector("#ai-phone-submit");
		const phoneChange = backdrop.querySelector("#ai-phone-change");
		const phoneBack = backdrop.querySelector("#ai-phone-back");
		const recaptchaBox = backdrop.querySelector("#ai-recaptcha-container");

		let fbSdkPromise = null;
		let fbConfigCache = null;
		let fbConfirmation = null;
		let fbRecaptcha = null;
		let fbPendingEmailUser = null;
		let fbPendingUsername = "";

		const getFirebaseCfg = async () => {
			if (fbConfigCache) return fbConfigCache;
			const cfgRes = await origFetch("/api/auth/firebase-config");
			fbConfigCache = await cfgRes.json().catch(() => ({ enabled: false, hasMailer: false }));
			return fbConfigCache;
		};

		const loadFirebaseAuth = async () => {
			if (fbSdkPromise) return fbSdkPromise;
			fbSdkPromise = (async () => {
				const cfgJson = await getFirebaseCfg();
				if (!cfgJson?.enabled || !cfgJson?.config) {
					fbSdkPromise = null;
					throw new Error("Firebase Auth not configured yet. Set FIREBASE_API_KEY & FIREBASE_PROJECT_ID.");
				}
				const [appMod, authMod] = await Promise.all([
					import("https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js"),
					import("https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js"),
				]);
				const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfgJson.config);
				const fbAuth = authMod.getAuth(app);
				return { fbAuth, authMod };
			})();
			return fbSdkPromise;
		};

		const exchangeFirebaseUser = async (fbUser, targetErrEl, chosenUsername = "") => {
			const idToken = await fbUser.getIdToken(true);
			const res = await origFetch("/api/auth/firebase", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					idToken,
					avatar: activeAvatarCode || null,
					...(chosenUsername ? { username: chosenUsername } : {}),
				}),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				if (targetErrEl) targetErrEl.textContent = data.error || "Sign-in failed.";
				return false;
			}
			if (data?.user?.avatar && AV()?.isValidCode(data.user.avatar)) {
				AV().setStoredCode(data.user.avatar);
			}
			window.location.reload();
			return true;
		};

		// Handle Google redirect sign-in completion if returning from a mobile redirect
		getFirebaseCfg()
			.then(async (cfg) => {
				if (!cfg?.enabled) return;
				const { fbAuth, authMod } = await loadFirebaseAuth();
				const redir = await authMod.getRedirectResult(fbAuth).catch(() => null);
				if (redir?.user) await exchangeFirebaseUser(redir.user, errEl);
			})
			.catch(() => {});

		const resetPhoneStep = () => {
			fbConfirmation = null;
			phoneErr.textContent = "";
			phoneNumWrap.hidden = false;
			phoneOtpWrap.hidden = true;
			phoneCodeIn.value = "";
			phoneChange.hidden = true;
			phoneSubmit.disabled = false;
			phoneSubmit.textContent = "Send code";
			phoneCopy.textContent = "Sign in with your phone number via SMS code.";
		};

		googleBtn?.addEventListener("click", async () => {
			errEl.textContent = "";
			googleBtn.disabled = true;
			const origHtml = googleBtn.innerHTML;
			googleBtn.querySelector("span").textContent = "Connecting…";
			try {
				const { fbAuth, authMod } = await loadFirebaseAuth();
				const provider = new authMod.GoogleAuthProvider();
				provider.setCustomParameters({ prompt: "select_account" });
				try {
					const cred = await authMod.signInWithPopup(fbAuth, provider);
					if (cred?.user) await exchangeFirebaseUser(cred.user, errEl);
				} catch (popErr) {
					if (popErr?.code === "auth/popup-blocked" || popErr?.code === "auth/operation-not-supported-in-this-environment") {
						await authMod.signInWithRedirect(fbAuth, provider);
						return;
					}
					throw popErr;
				}
			} catch (e) {
				if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") {
					errEl.textContent = e?.message?.replace(/^Firebase:\s*/i, "") || "Google sign-in failed.";
				}
			} finally {
				googleBtn.disabled = false;
				googleBtn.innerHTML = origHtml;
			}
		});

		phoneTriggerBtn?.addEventListener("click", () => {
			errEl.textContent = "";
			resetPhoneStep();
			backdrop.dataset.step = "phone";
			form.hidden = true;
			verifyForm.hidden = true;
			if (socialWrap) socialWrap.hidden = true;
			phoneForm.hidden = false;
			setTimeout(() => phoneInput.focus(), 40);
		});

		phoneBack?.addEventListener("click", () => {
			resetPhoneStep();
			hideVerifyStep();
		});

		phoneChange?.addEventListener("click", () => {
			resetPhoneStep();
			setTimeout(() => phoneInput.focus(), 40);
		});

		phoneForm?.addEventListener("submit", async (e) => {
			e.preventDefault();
			phoneErr.textContent = "";
			try {
				const { fbAuth, authMod } = await loadFirebaseAuth();
				if (!fbConfirmation) {
					let raw = phoneInput.value.replace(/[\s()-]+/g, "").trim();
					if (/^\d{10}$/.test(raw)) raw = `+91${raw}`;
					if (!/^\+[1-9]\d{6,14}$/.test(raw)) {
						phoneErr.textContent = "Enter a valid phone number with country code (e.g. +91 9876543210).";
						return;
					}
					phoneSubmit.disabled = true;
					phoneSubmit.textContent = "Sending SMS…";
					if (!fbRecaptcha) {
						fbRecaptcha = new authMod.RecaptchaVerifier(fbAuth, recaptchaBox, { size: "invisible" });
					}
					fbConfirmation = await authMod.signInWithPhoneNumber(fbAuth, raw, fbRecaptcha);
					phoneNumWrap.hidden = true;
					phoneOtpWrap.hidden = false;
					phoneChange.hidden = false;
					phoneCopy.textContent = `Enter the 6-digit SMS code sent to ${raw}.`;
					phoneSubmit.disabled = false;
					phoneSubmit.textContent = "Verify & enter";
					setTimeout(() => phoneCodeIn.focus(), 40);
				} else {
					const code = phoneCodeIn.value.replace(/\D+/g, "");
					if (code.length !== 6) {
						phoneErr.textContent = "Enter the 6-digit SMS code.";
						return;
					}
					phoneSubmit.disabled = true;
					phoneSubmit.textContent = "Verifying…";
					const cred = await fbConfirmation.confirm(code);
					if (cred?.user) await exchangeFirebaseUser(cred.user, phoneErr);
				}
			} catch (err) {
				if (fbRecaptcha) {
					try { fbRecaptcha.clear(); } catch {}
					fbRecaptcha = null;
				}
				phoneErr.textContent = err?.message?.replace(/^Firebase:\s*/i, "") || "Phone verification failed.";
				phoneSubmit.disabled = false;
				phoneSubmit.textContent = fbConfirmation ? "Verify & enter" : "Send code";
			}
		});

		if (window.__AI && "user" in window.__AI) {
			renderBar(window.__AI.user);
		} else {
			renderBar(null);
			origFetch("/api/auth/me").then((r) => r.ok ? r.json() : null).then((d) => {
				if (d && "user" in d) renderBar(d.user);
			}).catch(() => {});
		}
	}

  function hideAddATrace() {
    const inject = () => {
      const trails = document.getElementById('trails');
      const root = trails?.shadowRoot;
      if (!root || root.getElementById('ai-hide-add-trace')) return;
      const st = document.createElement('style');
      st.id = 'ai-hide-add-trace';
      st.textContent = `
        #sAdd, #sAdd2, #sRename, #sSearch, .endcap, .sabout .sdesc, .sabout .ssep, .aglow, .sglow, .trace .aglow, .sitem .aglow { display: none !important; opacity: 0 !important; visibility: hidden !important; }
        *, :host {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        *::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }

        /* ── Editorial Darkroom Filmstrip Studio (Trails Redesign) ── */
        .seqwrap {
          -webkit-mask-image: none !important;
          mask-image: none !important;
          height: auto !important;
          grid-template-rows: auto auto !important;
          gap: 10px !important;
        }

        /* Saved trails switcher bar: sleek frosted obsidian capsules */
        .sbar, .tabs {
          display: flex !important;
          flex-wrap: nowrap !important;
          align-items: center !important;
          gap: 8px !important;
          overflow-x: auto !important;
          padding: 4px 2px 10px !important;
          margin: 0 !important;
        }
        .sbar button, .tabs button {
          flex: none !important;
          padding: 7px 14px !important;
          border-radius: 999px !important;
          border: 1px solid rgba(255, 255, 255, 0.09) !important;
          background: linear-gradient(180deg, rgba(10, 11, 17, 0.28) 0%, rgba(4, 5, 9, 0.48) 100%) !important;
          color: rgba(232, 228, 220, 0.64) !important;
          font: 400 12.5px/1.1 var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
          letter-spacing: 0.02em !important;
          -webkit-backdrop-filter: blur(4px) saturate(140%) !important;
          backdrop-filter: blur(4px) saturate(140%) !important;
          transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease !important;
        }
        .sbar button:hover, .tabs button:hover {
          color: #fff6ea !important;
          border-color: rgba(255, 255, 255, 0.22) !important;
          background: rgba(26, 28, 38, 0.72) !important;
          transform: translateY(-1px) !important;
        }
        .sbar button[aria-selected="true"],
        .sbar button[aria-current="true"],
        .sbar button.on,
        .tabs button[aria-selected="true"],
        .tabs button.on {
          color: #fff6ea !important;
          border-color: rgba(242, 166, 90, 0.48) !important;
          background: linear-gradient(135deg, rgba(242, 166, 90, 0.2) 0%, rgba(18, 20, 30, 0.84) 55%, rgba(90, 166, 242, 0.16) 100%) !important;
          box-shadow: inset 0 1px 0 rgba(255, 240, 220, 0.2), 0 0 18px rgba(242, 166, 90, 0.18) !important;
        }

        /* Editorial Masthead */
        .shead {
          display: flex !important;
          flex-direction: column !important;
          align-items: flex-start !important;
          justify-content: flex-start !important;
          text-align: left !important;
          gap: 8px !important;
          padding: 4px 4px 12px !important;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
          position: relative !important;
        }
        .stitle, .ph h2 {
          cursor: text;
          font-family: var(--f-display, "Imbue", Georgia, serif) !important;
          font-weight: 260 !important;
          font-size: clamp(34px, 4.4vw, 54px) !important;
          line-height: 0.96 !important;
          letter-spacing: -0.015em !important;
          background: linear-gradient(180deg, #ffffff 0%, #f1eadf 60%, rgba(242, 166, 90, 0.85) 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent !important;
          margin: 0 !important;
          transition: opacity 0.2s ease;
        }
        .stitle:hover, .ph h2:hover { opacity: 0.88; }
        .smeta {
          font: 400 11.5px/1.2 var(--f-ui, system-ui, sans-serif) !important;
          letter-spacing: 0.12em !important;
          text-transform: uppercase !important;
          color: rgba(226, 222, 236, 0.44) !important;
        }
        .sbtns {
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          width: 100% !important;
          gap: 10px !important;
          margin-top: 4px !important;
        }
        .sbtns button, .sbtns .act {
          padding: 7px 14px !important;
          border-radius: 999px !important;
          border: 1px solid rgba(255, 255, 255, 0.1) !important;
          background: linear-gradient(180deg, rgba(10, 11, 17, 0.28) 0%, rgba(4, 5, 9, 0.48) 100%) !important;
          color: rgba(240, 236, 228, 0.84) !important;
          font: 400 12.5px/1.1 var(--f-ui, "Familjen Grotesk", system-ui, sans-serif) !important;
          text-decoration: none !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 6px 18px rgba(0, 0, 0, 0.34) !important;
          -webkit-backdrop-filter: blur(4px) saturate(140%) !important;
          backdrop-filter: blur(4px) saturate(140%) !important;
          transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1) !important;
        }
        .sbtns button:hover, .sbtns .act:hover {
          color: #fff !important;
          border-color: rgba(242, 166, 90, 0.44) !important;
          background: linear-gradient(135deg, rgba(242, 166, 90, 0.18) 0%, rgba(22, 24, 36, 0.78) 60%, rgba(90, 166, 242, 0.14) 100%) !important;
          transform: translateY(-1px) !important;
        }
        .sbtns button:active, .sbtns .act:active {
          transform: scale(0.96) !important;
        }

        /* Compact glass search pill */
        .ssearch-bar {
          display: flex;
          align-items: center;
          gap: 9px;
          width: min(360px, 100%);
          padding: 8px 14px;
          margin: 4px 0 4px;
          border-radius: 999px;
          background: linear-gradient(180deg, rgba(10, 11, 17, 0.28) 0%, rgba(4, 5, 9, 0.48) 100%);
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26);
          -webkit-backdrop-filter: blur(4px) saturate(140%);
          backdrop-filter: blur(4px) saturate(140%);
          transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
        }
        .ssearch-bar:focus-within {
          border-color: rgba(242, 166, 90, 0.52);
          background: rgba(18, 20, 30, 0.82);
          box-shadow: 0 0 0 3px rgba(242, 166, 90, 0.10);
        }
        .ssearch-bar svg {
          width: 14px;
          height: 14px;
          flex: none;
          color: rgba(226, 224, 235, 0.52);
        }
        #sQuickSearch {
          width: 100%;
          border: 0;
          background: transparent;
          color: #f5f2ec;
          font: 400 13px/1.2 var(--f-ui, system-ui, sans-serif);
          outline: none;
        }
        #sQuickSearch::placeholder {
          color: rgba(226, 224, 235, 0.38);
        }
        .sitem.ai-filtered-out,
        .cut.ai-filtered-out {
          display: none !important;
        }
        #sTitleIn {
          font: inherit;
          color: #fff6ea;
          background: rgba(10, 11, 17, 0.56);
          border: 1px solid rgba(255, 255, 255, 0.22);
          border-radius: 12px;
          padding: 4px 12px;
          width: min(420px, 74vw);
          outline: none;
          -webkit-backdrop-filter: blur(6px);
          backdrop-filter: blur(6px);
        }

        /* Celestial constellation orbs row */
        .sabout {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin: 2px 0;
          font-family: var(--f-read, Georgia, serif);
          font-size: 13.5px;
          line-height: 1.4;
          color: rgba(235, 232, 242, 0.72);
        }
        .sspheres {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          font-family: var(--f-ui, system-ui, sans-serif);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(245, 242, 236, 0.84);
        }
        .ssphere {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px 4px 7px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 255, 255, 0.09);
        }
        .sorb, .torb {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 35%, #fff 0%, var(--orb, #f2a65a) 55%, transparent 100%);
          box-shadow: 0 0 10px var(--orb, #f2a65a);
          flex: none;
        }
        .ssep { opacity: 0.35; }
        .sdesc { cursor: text; color: rgba(226, 223, 235, 0.68); }
        .sdesc:hover { color: rgba(246, 243, 238, 0.92); }
        #sDescIn {
          font: inherit;
          color: #f6f3ee;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(242, 166, 90, 0.5);
          border-radius: 8px;
          padding: 2px 8px;
          width: min(380px, 68vw);
          outline: none;
        }

        /* ── Darkroom Light-Table Filmstrip ── */
        .stripwrap {
          flex: none !important;
          min-height: 0 !important;
          overflow-x: auto !important;
          overflow-y: hidden !important;
          align-items: flex-start !important;
          scroll-snap-type: x proximity;
          -webkit-mask-image: linear-gradient(to right, transparent 0, #000 18px, #000 calc(100% - 64px), transparent 100%) !important;
          mask-image: linear-gradient(to right, transparent 0, #000 18px, #000 calc(100% - 64px), transparent 100%) !important;
          position: relative;
        }
        .strip {
          display: flex !important;
          align-items: stretch !important;
          gap: 0 !important;
          margin: 0 !important;
          padding: 28px 48px 34px 12px !important;
          min-height: auto !important;
          counter-reset: frame;
          position: relative;
        }
        /* Subtle 35mm darkroom ASCII ruler & nano-mech rail running across top of montage */
        .strip::before {
          content: "╠═══[::FRAME_RAIL::]═══╬═══[::MONTAGE_SYNC::]═══╬═══[::CUT_CONDUIT::]═══╬═══[::NANO_MESH::]═══╬═══[::FRAME_RAIL::]═══╬═══[::MONTAGE_SYNC::]═══╣";
          position: absolute;
          left: 12px;
          right: 48px;
          top: 2px;
          height: 16px;
          overflow: hidden;
          white-space: nowrap;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 9.5px;
          letter-spacing: 0.14em;
          color: rgba(242, 166, 90, 0.34);
          text-shadow: 0 0 10px rgba(90, 166, 242, 0.22);
          pointer-events: none;
          user-select: none;
        }
        /* Live Nano-Mech ASCII formation badge in masthead */
        .ai-nano-hud {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 10.5px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: rgba(242, 166, 90, 0.72);
          padding: 4px 10px;
          border-radius: 6px;
          background: rgba(12, 13, 20, 0.72);
          border: 1px solid rgba(242, 166, 90, 0.22);
          margin-top: 2px;
        }
        .ai-nano-hud .nano-glyphs {
          color: rgba(90, 166, 242, 0.85);
          letter-spacing: 0.08em;
        }

        /* Individual Contact-Sheet Trace Frame — ASCII-framed darkroom glass */
        .sitem {
          counter-increment: frame;
          scroll-snap-align: start;
          width: min(334px, 82vw) !important;
          min-height: 318px !important;
          padding: 20px 22px 16px !important;
          border-radius: 14px !important;
          background:
            linear-gradient(180deg, rgba(12, 13, 20, 0.42) 0%, rgba(6, 7, 11, 0.62) 100%) !important;
          border: 1px solid rgba(255, 255, 255, 0.1) !important;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.24),
            0 18px 42px rgba(0, 0, 0, 0.52) !important;
          -webkit-backdrop-filter: blur(6px) saturate(140%) !important;
          backdrop-filter: blur(6px) saturate(140%) !important;
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          gap: 14px !important;
          overflow: hidden !important;
          position: relative;
          transition:
            transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
            border-color 0.24s ease,
            box-shadow 0.3s ease,
            opacity 0.2s ease !important;
        }
        /* ASCII corner micro-brackets on each trace frame */
        .sitem::after {
          content: "└─░░▒▓";
          position: absolute;
          right: 12px;
          bottom: 10px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 9px;
          letter-spacing: 0.1em;
          color: rgba(90, 166, 242, 0.28);
          pointer-events: none;
          transition: color 0.22s ease;
        }
        .sitem:hover::after {
          color: rgba(242, 166, 90, 0.62);
        }
        .sitem:hover {
          transform: translateY(-5px) !important;
          border-color: rgba(242, 166, 90, 0.38) !important;
          box-shadow:
            inset 0 1px 0 rgba(255, 240, 220, 0.22),
            0 24px 54px rgba(0, 0, 0, 0.64),
            0 0 28px rgba(242, 166, 90, 0.12) !important;
        }
        .tnode {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 11px;
          border-bottom: 1px dashed rgba(255, 255, 255, 0.12);
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 10.5px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: rgba(235, 232, 242, 0.62);
          position: relative;
          z-index: 2;
        }
        .tnode::before {
          content: "[" counter(frame, decimal-leading-zero) "]";
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 10.5px;
          color: rgba(242, 166, 90, 0.88);
          letter-spacing: 0.08em;
          padding: 2px 6px;
          border-radius: 5px;
          background: rgba(242, 166, 90, 0.11);
          border: 1px solid rgba(242, 166, 90, 0.26);
        }
        .sitem .trace.mini {
          flex: 1 1 auto !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 10px !important;
          padding: 2px 0 !important;
          margin: 0 !important;
          position: relative;
          z-index: 1;
        }
        .sitem .trace.mini blockquote,
        .sitem .trace.mini .quote,
        .sitem .trace.mini .lit {
          font-family: var(--f-read, "Literata", Georgia, serif) !important;
          font-size: 16px !important;
          line-height: 1.54 !important;
          color: #f4efe7 !important;
        }
        .sitem .trace .aglow {
          display: none !important;
        }
        .sitem .ctrl {
          margin-top: auto !important;
          padding-top: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
          position: relative;
          z-index: 2;
          display: flex !important;
          align-items: center !important;
          gap: 6px !important;
          opacity: 0.62;
          transition: opacity 0.2s ease;
        }
        .sitem:hover .ctrl,
        .sitem:focus-within .ctrl {
          opacity: 1;
        }
        .sitem .ctrl button {
          padding: 4px 9px !important;
          border-radius: 999px !important;
          border: 1px solid rgba(255, 255, 255, 0.08) !important;
          background: rgba(255, 255, 255, 0.04) !important;
          color: rgba(238, 234, 226, 0.78) !important;
          font-size: 11.5px !important;
          transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease !important;
        }
        .sitem .ctrl button:hover {
          background: rgba(6, 7, 11, 0.36) !important;
          border-color: rgba(255, 255, 255, 0.24) !important;
          color: #fff !important;
        }

        /* ── Luminous Montage Splice Cuts ── */
        .cut {
          width: 176px !important;
          padding: 0 12px !important;
          position: relative;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          transition: transform .26s cubic-bezier(0.22, 1, 0.36, 1), width .24s ease;
          will-change: transform;
        }
        .cut.empty {
          width: 58px !important;
          padding: 0 !important;
        }
        /* Chromatic ASCII nano-conduit connecting two frames */
        .cut::before {
          content: "═·:+=◈=+·:═·:+=◈=+·:═" !important;
          left: 0 !important;
          right: 0 !important;
          top: 50% !important;
          bottom: auto !important;
          width: auto !important;
          height: auto !important;
          transform: translateY(-50%) !important;
          background: none !important;
          box-shadow: none !important;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
          font-size: 10px !important;
          letter-spacing: 0.06em !important;
          text-align: center !important;
          white-space: nowrap !important;
          overflow: hidden !important;
          color: rgba(242, 166, 90, 0.45) !important;
          text-shadow: 0 0 10px rgba(90, 166, 242, 0.35) !important;
        }
        .cut .add {
          position: relative !important;
          top: auto !important;
          bottom: auto !important;
          z-index: 2;
          background: linear-gradient(165deg, rgba(28, 30, 42, 0.92), rgba(12, 13, 22, 0.96)) !important;
          border: 1px solid rgba(255, 255, 255, 0.18) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 6px 18px rgba(0, 0, 0, 0.45) !important;
          border-radius: 50% !important;
          width: 30px !important;
          height: 30px !important;
          min-width: 30px !important;
          min-height: 30px !important;
          padding: 0 !important;
          margin: 0 !important;
          align-self: center !important;
          flex: none !important;
          font-size: 0 !important;
          color: transparent !important;
          line-height: 0 !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease !important;
        }
        .cut .add:hover {
          transform: scale(1.16) !important;
          border-color: rgba(242, 166, 90, 0.65) !important;
          box-shadow: 0 0 18px rgba(242, 166, 90, 0.42), inset 0 1px 0 rgba(255, 240, 220, 0.28) !important;
        }
        .cut .add::before,
        .cut .add::after {
          content: "";
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(242, 238, 232, 0.85);
          border-radius: 1px;
          pointer-events: none;
        }
        .cut .add::before { width: 10px; height: 1.5px; }
        .cut .add::after { width: 1.5px; height: 10px; }
        .cut .add:hover::before,
        .cut .add:hover::after { background: #ffbe78; }

        /* Written & Suggested Cut splice cards */
        .cut .note,
        .cut .sugg,
        .cut #cutEd {
          position: relative;
          z-index: 2;
          background: linear-gradient(180deg, rgba(12, 13, 20, 0.44), rgba(6, 7, 11, 0.64)) !important;
          padding: 10px 12px !important;
          border-radius: 14px !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 12px 30px rgba(0, 0, 0, 0.5) !important;
          -webkit-backdrop-filter: blur(6px) !important;
          backdrop-filter: blur(6px) !important;
          font-family: var(--f-read, "Literata", Georgia, serif) !important;
          font-size: 13px !important;
          line-height: 1.44 !important;
          color: #f4efe7 !important;
        }
        .cut .sugg {
          border-style: dashed !important;
          border-color: rgba(90, 166, 242, 0.45) !important;
        }

        /* Drag-to-reorder affordances */
        .sitem[draggable="true"] {
          cursor: grab;
          will-change: transform;
        }
        .sitem[draggable="true"]:active {
          cursor: grabbing;
        }
        .sitem.dragging {
          opacity: 0.24;
          border-style: dashed !important;
          border-color: rgba(242, 166, 90, 0.6) !important;
        }
        .sitem.drop-before::before,
        .sitem.drop-after::after {
          content: "";
          position: absolute;
          top: 12px;
          bottom: 12px;
          width: 2.5px;
          border-radius: 2px;
          background: linear-gradient(180deg, #5AA6F2, #F2A65A);
          box-shadow: 0 0 14px rgba(242, 166, 90, 0.65);
          pointer-events: none;
        }
        .sitem.drop-before::before { left: -10px; }
        .sitem.drop-after::after { right: -10px; }

        @media (max-width: 640px) {
          .stitle, .ph h2 { font-size: clamp(28px, 8vw, 38px) !important; }
          .sitem { min-height: 276px !important; padding: 16px 18px 14px !important; }
          .sitem .ctrl { opacity: 0.92; }
        }
      `;
      root.appendChild(st);
    };
    inject();
    const obs = new MutationObserver(inject);
    obs.observe(document.body, { childList: true, subtree: false, attributes: true, attributeFilter: ['data-view'] });
    // Guarantee injection once module bundle attaches #trails shadowRoot (even on direct /#trails load)
    const retry = setInterval(() => {
      inject();
      if (document.getElementById('trails')?.shadowRoot?.getElementById('ai-hide-add-trace')) {
        clearInterval(retry);
      }
    }, 150);
  }

  /* ── Smooth 60fps 12-Frame 8×3 Pixel-Matrix DNA Animation (Zero-Lag, Zero-DOM-Thrash) ── */
  function initAsciiSynthesisLoader() {
    // Frame-by-frame exact decode from pin.mp4 (Row 1, Col 3 — "dna", 12-frame seamless loop)
    const DNA_FRAMES = [
      ['######.#', '#....###', '........'],
      ['####.#..', '...#####', '........'],
      ['##.#....', '.######.', '........'],
      ['.#......', '#####.#.', '........'],
      ['........', '###.#.##', '........'],
      ['........', '#.#.####', '.......#'],
      ['........', '#.####.#', '.....###'],
      ['........', '####.#..', '...#####'],
      ['........', '##.#....', '.######.'],
      ['......##', '.#....#.', '#####...'],
      ['....####', '....#...', '###.....'],
      ['..######', '..#....#', '#.......'],
    ];
    const COLS = 8;
    const ROWS = 3;
    const CELLS = COLS * ROWS;
    const FCOUNT = DNA_FRAMES.length;
    const FRAME_MS = 84;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

    // Precompute flat numeric masks once (zero charCodeAt or string lookups at runtime)
    const DNA_MASKS = DNA_FRAMES.map((frame) => {
      const m = new Uint8Array(CELLS);
      for (let r = 0; r < ROWS; r++) {
        const line = frame[r];
        const rowOff = r * COLS;
        for (let c = 0; c < COLS; c++) {
          m[rowOff + c] = line.charCodeAt(c) === 35 ? 1 : 0;
        }
      }
      return m;
    });

    // Track live canvases in a Set so animation frames never run querySelectorAll
    const liveDna = new Set();

    function makeDnaCanvas({ dot = 3, gap = 3, offset = 0 } = {}) {
      const cw = COLS * dot + (COLS - 1) * gap;
      const ch = ROWS * dot + (ROWS - 1) * gap;
      const cv = document.createElement('canvas');
      cv.className = 'ai-dna-canvas';
      cv.width = cw * 2;
      cv.height = ch * 2;
      cv.style.width = `${cw}px`;
      cv.style.height = `${ch}px`;
      cv.setAttribute('aria-hidden', 'true');
      const ctx = cv.getContext('2d', { alpha: true });
      if (ctx) {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.fillStyle = '#f5f2ec';
      }
      // Cache geometry & context directly on element (zero per-frame getContext/parseInt)
      cv._aiCtx = ctx;
      cv._aiDot = dot;
      cv._aiPitch = dot + gap;
      cv._aiOff = offset;
      cv._aiW = cw;
      cv._aiH = ch;
      liveDna.add(cv);
      return cv;
    }

    // Continuous phase rendering: crisp 8×3 pixel squares with silky 60/120fps phosphor easing (zero GC allocs)
    function drawDnaCanvas(cv, phase) {
      const ctx = cv._aiCtx || (cv._aiCtx = cv.getContext('2d', { alpha: true }));
      if (!ctx) return;
      const dot = cv._aiDot || 3;
      const pitch = cv._aiPitch || 6;
      const off = cv._aiOff || 0;
      const cw = cv._aiW || (cv.width / 2);
      const ch = cv._aiH || (cv.height / 2);

      const pos = ((phase + off) % FCOUNT + FCOUNT) % FCOUNT;
      const i0 = Math.floor(pos);
      const i1 = (i0 + 1) % FCOUNT;
      const iPrev = (i0 + FCOUNT - 1) % FCOUNT;
      const frac = pos - i0;
      const t = frac * frac * (3 - 2 * frac); // smoothstep for fluid phosphor glow

      const m0 = DNA_MASKS[i0];
      const m1 = DNA_MASKS[i1];
      const mPrev = DNA_MASKS[iPrev];

      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = '#f5f2ec';

      // Batch solid pixels first (single globalAlpha = 1)
      ctx.globalAlpha = 1;
      for (let i = 0; i < CELLS; i++) {
        if (m0[i] && m1[i]) {
          ctx.fillRect((i % COLS) * pitch, Math.floor(i / COLS) * pitch, dot, dot);
        }
      }

      // Draw smoothly transitioning incoming / outgoing phosphor pixels
      const fadeIn = t;
      const fadeOut = 1 - t * 0.76;
      const trailOut = 0.24 * (1 - t);
      for (let i = 0; i < CELLS; i++) {
        const a0 = m0[i];
        const a1 = m1[i];
        if (a0 && a1) continue;
        let alpha = 0;
        if (!a0 && a1) alpha = mPrev[i] ? Math.max(trailOut, fadeIn) : fadeIn;
        else if (a0 && !a1) alpha = fadeOut;
        else if (mPrev[i]) alpha = trailOut;
        if (alpha <= 0.02) continue;
        ctx.globalAlpha = alpha;
        ctx.fillRect((i % COLS) * pitch, Math.floor(i / COLS) * pitch, dot, dot);
      }
      ctx.globalAlpha = 1;
    }

    window.__AI_DNA = { make: makeDnaCanvas, draw: drawDnaCanvas, FRAMES: DNA_FRAMES };

    let syncingDna = false;
    let dnaRaf = 0;
    let animStart = 0;
    let currentPhase = 0;
    let keepObs = null;

    function paintAllDna(phase) {
      if (liveDna.size === 0) return;
      for (const cv of liveDna) {
        if (!cv.isConnected) {
          liveDna.delete(cv);
          continue;
        }
        drawDnaCanvas(cv, phase);
      }
    }

    function syncDnaDom() {
      if (syncingDna) return;
      syncingDna = true;
      try {
        // Prune any detached canvases first
        for (const cv of liveDna) {
          if (!cv.isConnected) liveDna.delete(cv);
        }

        // 1. Drift 4 Directions (.neighbour.loading .title)
        const loadingNbs = document.querySelectorAll('.neighbour.loading');
        let nbIdx = 0;
        for (const nb of loadingNbs) {
          const el = nb.querySelector('.title');
          if (!el) continue;
          let cv = el.querySelector('canvas.ai-dna-canvas');
          if (!cv) {
            el.textContent = '';
            cv = makeDnaCanvas({ dot: 3, gap: 3, offset: (nbIdx * 3) % 12 });
            el.appendChild(cv);
          } else {
            liveDna.add(cv);
          }
          nbIdx++;
        }

        // 2. Keep Synthesis 2 metadata rows (#found li:nth-child(-n+2) span, #seed-steps li span) -> pixel DNA loader
        const keepBtn = document.getElementById('keep-button');
        const preview = document.getElementById('preview');
        const keepingEl = document.getElementById('keeping');
        const resultHidden = Boolean(document.getElementById('result')?.hidden);
        const isReadingPreview = Boolean(preview && !resultHidden && /reading/i.test(preview.querySelector('.form')?.textContent || ''));

        const stepSpans = document.querySelectorAll('#found li:nth-child(-n+2) span, #seed-steps li span');
        let rowIdx = 0;
        let anyKeepDna = isReadingPreview;
        for (const sp of stepSpans) {
          let cv = sp.querySelector('canvas.ai-dna-canvas');
          const txt = sp.textContent.trim();
          const isPending = !cv && (txt === '…' || txt === '...' || txt === 'Synthesising…' || (txt === '' && isReadingPreview));
          if (isPending) {
            sp.textContent = '';
            cv = makeDnaCanvas({ dot: 3, gap: 3, offset: (rowIdx * 3) % 12 });
            sp.appendChild(cv);
          } else if (cv) {
            liveDna.add(cv);
          }
          if (cv) anyKeepDna = true;
          rowIdx++;
        }

        // 3. Keep Button (#keep-button): clean text only, never inject DNA animation into Keep/Resynthesize
        if (keepBtn) {
          const btnCv = keepBtn.querySelector('canvas.ai-dna-canvas');
          if (btnCv) {
            liveDna.delete(btnCv);
            btnCv.remove();
          }
        }

        // 4. Keep Preview darkroom card (#preview) DNA ONLY while developing ("Reading…")
        if (preview && !resultHidden) {
          let prevWrap = preview.querySelector('.ai-preview-dna');
          if (isReadingPreview && !prevWrap) {
            prevWrap = document.createElement('div');
            prevWrap.className = 'ai-preview-dna';
            prevWrap.appendChild(makeDnaCanvas({ dot: 3, gap: 3, offset: 0 }));
            preview.appendChild(prevWrap);
          } else if (!isReadingPreview && prevWrap) {
            const pCv = prevWrap.querySelector('canvas.ai-dna-canvas');
            if (pCv) liveDna.delete(pCv);
            prevWrap.remove();
          }
        }
        if (keepingEl) {
          keepingEl.classList.toggle('ai-keep-loading', anyKeepDna && !resultHidden);
        }

        // 5. Drift #hint inline DNA while expanding/loading
        const hintEl = document.getElementById('hint');
        if (hintEl) {
          const busy = /(expanding|listening|synthesi|finding|loading)/i.test(hintEl.textContent || '');
          let hCv = hintEl.querySelector('canvas.ai-dna-canvas');
          if (busy && !hCv) {
            hCv = makeDnaCanvas({ dot: 2, gap: 2, offset: 4 });
            hCv.classList.add('ai-dna-inline');
            hintEl.prepend(hCv);
          } else if (!busy && hCv) {
            liveDna.delete(hCv);
            hCv.remove();
          }
        }

        // 6. Auth submit & Feedback refine status inline DNA
        const authSubmit = document.getElementById('ai-auth-submit');
        if (authSubmit) {
          if (!authSubmit._aiDnaObs && keepObs) {
            authSubmit._aiDnaObs = true;
            keepObs.observe(authSubmit, { attributes: true, attributeFilter: ['disabled'] });
          }
          let aCv = authSubmit.querySelector('canvas.ai-dna-canvas');
          if (authSubmit.disabled && !aCv) {
            aCv = makeDnaCanvas({ dot: 2, gap: 2, offset: 2 });
            aCv.classList.add('ai-dna-inline');
            authSubmit.prepend(aCv);
          } else if (!authSubmit.disabled && aCv) {
            liveDna.delete(aCv);
            aCv.remove();
          }
        }
        const fbStatus = document.querySelector('.ai-fb-status');
        if (fbStatus) {
          if (!fbStatus._aiDnaObs && keepObs) {
            fbStatus._aiDnaObs = true;
            keepObs.observe(fbStatus, { childList: true });
          }
          const fbBusy = /refining|updating|saving/i.test(fbStatus.textContent || '');
          let fCv = fbStatus.querySelector('canvas.ai-dna-canvas');
          if (fbBusy && !fCv) {
            fCv = makeDnaCanvas({ dot: 2, gap: 2, offset: 6 });
            fCv.classList.add('ai-dna-inline');
            fbStatus.prepend(fCv);
          } else if (!fbBusy && fCv) {
            liveDna.delete(fCv);
            fCv.remove();
          }
        }

        // 7. Brand Toast (#ai-toast) live DNA icon ONLY while open (clean up when closed so idle CPU hits 0%)
        const toast = document.getElementById('ai-toast');
        if (toast) {
          const tOpen = toast.dataset.open === 'true';
          const tCv = toast.querySelector('canvas.ai-dna-canvas');
          if (tOpen && !tCv) {
            const newCv = makeDnaCanvas({ dot: 2, gap: 2, offset: 0 });
            newCv.classList.add('ai-dna-inline');
            toast.prepend(newCv);
          } else if (!tOpen && tCv) {
            liveDna.delete(tCv);
            tCv.remove();
          }
        }

        // Discard mutation records generated by our own DOM updates so keepObs never double-fires
        if (keepObs) keepObs.takeRecords();
      } finally {
        syncingDna = false;
      }
    }

    const hasPendingTrigger = () => {
      if (liveDna.size > 0) return true;
      if (document.querySelector('.neighbour.loading')) return true;
      const kb = document.getElementById('keep-button');
      if (kb?.disabled) return true;
      const au = document.getElementById('ai-auth-submit');
      if (au?.disabled) return true;
      const toast = document.getElementById('ai-toast');
      if (toast?.dataset?.open === 'true') return true;
      return false;
    };

    const runDnaLoop = (now) => {
      dnaRaf = 0;
      if (document.hidden || liveDna.size === 0) return;
      if (!animStart) animStart = now;
      currentPhase = ((now - animStart) / FRAME_MS) % FCOUNT;
      paintAllDna(currentPhase);
      if (liveDna.size > 0 && !reducedMotion?.matches) {
        dnaRaf = requestAnimationFrame(runDnaLoop);
      }
    };

    const kickDna = () => {
      syncDnaDom();
      if (liveDna.size === 0) return;
      paintAllDna(currentPhase);
      if (!dnaRaf && !document.hidden && !reducedMotion?.matches) {
        if (!animStart) animStart = performance.now();
        dnaRaf = requestAnimationFrame(runDnaLoop);
      }
    };

    // Observe class changes on .neighbour (never subtree, zero recursion)
    const obs = new MutationObserver((muts) => {
      let needPaint = false;
      for (const m of muts) {
        const nb = m.target;
        if (!nb?.classList) continue;
        if (nb.classList.contains('loading')) {
          needPaint = true;
        } else if (!nb.classList.contains('ai-settled')) {
          nb.classList.add('ai-settled');
          setTimeout(() => nb.classList.remove('ai-settled'), 280);
        }
      }
      if (needPaint) kickDna();
    });
    document.querySelectorAll('.neighbour').forEach((nb) => {
      obs.observe(nb, { attributes: true, attributeFilter: ['class'] });
    });

    // Immediately swap Keep's #found / #preview / #seed-steps before first paint (zero text flash!)
    keepObs = new MutationObserver(() => {
      if (!syncingDna) kickDna();
    });
    for (const id of ['found', 'preview', 'seed-steps', 'hint', 'ai-toast']) {
      const el = document.getElementById(id);
      if (el) keepObs.observe(el, { childList: true, attributes: true, attributeFilter: ['data-open', 'hidden'] });
    }
    const resultBox = document.getElementById('result');
    if (resultBox) keepObs.observe(resultBox, { attributes: true, attributeFilter: ['hidden'] });
    const keepBtnEl = document.getElementById('keep-button');
    if (keepBtnEl) keepObs.observe(keepBtnEl, { attributes: true, attributeFilter: ['disabled'] });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && hasPendingTrigger()) kickDna(); });

    // Light 500ms safety wake-up in case a dynamically inserted control (auth/feedback) starts loading
    setInterval(() => {
      if (!document.hidden && !dnaRaf && hasPendingTrigger()) kickDna();
    }, 500);
  }

  /* ── Non-Clipping Editorial Comment & Relevance Refine Drawer (Triggered from .actions) ── */
  function initCommentRefineSystem() {
    const actions = document.querySelector('#drift .fovea .actions');
    if (!actions || document.getElementById('ai-fb-trigger')) return;

    const FILTERS = [
      { id: 'not_relevant', label: 'Not relevant' },
      { id: 'too_surface', label: 'Too surface' },
      { id: 'wrong_angle', label: 'Wrong angle' },
      { id: 'go_deeper', label: 'Go deeper' },
      { id: 'note', label: 'Note' },
    ];

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.id = 'ai-fb-trigger';
    trigger.className = 'action';
    trigger.textContent = 'Comment';
    actions.appendChild(trigger);

    const backdrop = document.createElement('div');
    backdrop.id = 'ai-comment-box';
    backdrop.className = 'ai-fb-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.innerHTML = `
      <section class="ai-fb-wrap" role="dialog" aria-modal="true" aria-label="Comment and refine">
        <div class="ai-fb-head">
          <h3 class="ai-fb-title">Comment &amp; refine</h3>
          <button type="button" class="ai-fb-close" aria-label="Close">×</button>
        </div>
        <div class="ai-fb-filters" role="group" aria-label="Feedback filter">
          ${FILTERS.map((f, idx) => `<button type="button" class="ai-fb-chip" data-filter="${f.id}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${f.label}</button>`).join('')}
        </div>
        <form class="ai-fb-form" id="ai-fb-form">
          <textarea class="ai-fb-input" id="ai-fb-input" rows="2" maxlength="600" placeholder="Why wasn’t this relevant to what you meant?"></textarea>
          <div class="ai-fb-row">
            <button type="submit" class="ai-fb-submit" id="ai-fb-submit">Synthesise feedback</button>
            <span class="ai-fb-status" id="ai-fb-status" role="status"></span>
          </div>
        </form>
        <ul class="ai-fb-list" id="ai-fb-list"></ul>
      </section>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener('wheel', (ev) => ev.stopPropagation(), { passive: true });

    let activeFilter = 'not_relevant';
    let currentCtx = { id: window.__AI_CUR || '', node: null, trail: [], trailTitles: [] };

    const closeBtn = backdrop.querySelector('.ai-fb-close');
    const chips = backdrop.querySelectorAll('.ai-fb-chip');
    const form = backdrop.querySelector('#ai-fb-form');
    const input = backdrop.querySelector('#ai-fb-input');
    const submitBtn = backdrop.querySelector('#ai-fb-submit');
    const statusEl = backdrop.querySelector('#ai-fb-status');
    const listEl = backdrop.querySelector('#ai-fb-list');

    const setOpen = (open) => {
      backdrop.dataset.open = open ? 'true' : 'false';
      backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) setTimeout(() => input.focus(), 40);
    };

    trigger.addEventListener('click', () => setOpen(true));
    closeBtn.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) setOpen(false); });
    addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && backdrop.dataset.open === 'true') setOpen(false);
    });

    chips.forEach((ch) => {
      ch.addEventListener('click', () => {
        activeFilter = ch.dataset.filter;
        chips.forEach((c) => c.setAttribute('aria-pressed', c === ch ? 'true' : 'false'));
        const placeholders = {
          not_relevant: 'Why wasn’t this relevant to what you meant?',
          too_surface: 'What deeper layer or tension is it missing?',
          wrong_angle: 'What angle, tone, or medium fits better?',
          go_deeper: 'Which thread should it push further into?',
          note: 'Add a note to sharpen this keep and its directions…',
        };
        input.placeholder = placeholders[activeFilter] || placeholders.note;
      });
    });

    function renderComments(comments = []) {
      trigger.textContent = comments.length ? `Comment (${comments.length})` : 'Comment';
      listEl.innerHTML = '';
      for (const c of comments) {
        const li = document.createElement('li');
        li.className = 'ai-fb-item';
        const meta = document.createElement('div');
        meta.className = 'ai-fb-item-meta';
        meta.textContent = c.filter_label || c.filter || 'Note';
        li.appendChild(meta);
        if (c.comment) {
          const txt = document.createElement('div');
          txt.className = 'ai-fb-item-text';
          txt.textContent = c.comment;
          li.appendChild(txt);
        }
        if (c.refined_summary) {
          const ref = document.createElement('div');
          ref.className = 'ai-fb-item-refined';
          ref.textContent = `↳ Refined: ${c.refined_summary}`;
          li.appendChild(ref);
        }
        listEl.appendChild(li);
      }
    }

    async function loadComments(nodeId) {
      if (!nodeId) { renderComments([]); return; }
      try {
        const res = await origFetch(`/api/feedback?node_id=${encodeURIComponent(nodeId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (currentCtx.id === nodeId) renderComments(data.comments || []);
      } catch {}
    }

    // Stop Drift keyboard shortcuts while typing a comment
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
        ev.preventDefault();
        form.requestSubmit();
      }
    });

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nodeId = currentCtx.id || window.__AI_CUR;
      if (!nodeId) return;
      const comment = input.value.trim();
      if (!comment && activeFilter === 'note') {
        statusEl.textContent = 'Write a short note or pick a filter.';
        return;
      }

      submitBtn.disabled = true;
      statusEl.classList.add('ai-ascii-wave');
      let tick = 0;
      const anim = setInterval(() => {
        const s = 'synthesising';
        const h = tick++ % (s.length + 4);
        let w = '';
        for (let i = 0; i < s.length; i++) {
          const d = h - i;
          w += d === 0 ? '┃' : (d === 1 || d === -1) ? '│' : (d > 1 && d <= 4) ? s[i] : '·';
        }
        statusEl.textContent = w;
      }, 75);

      try {
        const far = Number(document.querySelector('[name=far]:checked')?.value || 2);
        const snap = snapOf(nodeId) || (currentCtx.node ? {
          title: currentCtx.node.title || '',
          lit: currentCtx.node.text || '',
          src: currentCtx.node.source || [],
          form: (currentCtx.node.form || 'passage').toLowerCase(),
          meta: currentCtx.node.meta || {},
        } : null);

        const res = await origFetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            node_id: nodeId,
            node_title: snap?.title || '',
            node_text: snap?.lit || '',
            node_snapshot: snap,
            filter: activeFilter,
            comment,
            trail: currentCtx.trail || [nodeId],
            trail_titles: currentCtx.trailTitles || [],
            far,
          }),
        });
        const data = await res.json().catch(() => ({}));
        clearInterval(anim);
        statusEl.classList.remove('ai-ascii-wave');

        if (!res.ok) {
          statusEl.textContent = data.error || 'Could not synthesise feedback.';
          submitBtn.disabled = false;
          return;
        }

        input.value = '';
        renderComments(data.comments || []);
        if (data.nodes) rememberNodes(data.nodes);
        if (data.node && nodeCache.has(nodeId)) {
          Object.assign(nodeCache.get(nodeId), { n: data.node.n, r: data.node.r, res: data.node.res || nodeCache.get(nodeId).res, x_open: false });
        }
        if (typeof window.__AI_APPLY_FEEDBACK === 'function' && (data.node || data.nodes)) {
          window.__AI_APPLY_FEEDBACK(nodeId, data.node, data.nodes);
        }
        statusEl.textContent = data.refined_summary ? 'Keep & directions refined.' : 'Feedback saved.';
      } catch {
        clearInterval(anim);
        statusEl.classList.remove('ai-ascii-wave');
        statusEl.textContent = 'Network error. Try again.';
      } finally {
        submitBtn.disabled = false;
      }
    });

    window.addEventListener('ai:node', (ev) => {
      const d = ev.detail || {};
      if (!d.id) return;
      currentCtx = d;
      statusEl.textContent = '';
      loadComments(d.id);
    });

    // Initial hydration if already on a node
    if (window.__AI_CUR) {
      currentCtx.id = window.__AI_CUR;
      loadComments(window.__AI_CUR);
    }
  }

  /* ── Exact 1:1 Pixelated Conversion of Original First Logo (mark-D9Q9jAy8.svg, 24x24 Crisp Canvas) ── */
  function initPixelDitherLogo() {
    const keepBtn = document.querySelector('.dock .keep');
    if (!keepBtn || keepBtn.querySelector('.keep-px-canvas')) return;

    // 24x24 is an exact 1:5 pixel grid of the original 120x120 mark-D9Q9jAy8.svg
    const SIZE = 24;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.className = 'keep-px-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    keepBtn.innerHTML = '';
    keepBtn.appendChild(canvas);

    // 4x4 Bayer ordered dithering matrix (normalized 0..1)
    const BAYER = [
      [0 / 16, 8 / 16, 2 / 16, 10 / 16],
      [12 / 16, 4 / 16, 14 / 16, 6 / 16],
      [3 / 16, 11 / 16, 1 / 16, 9 / 16],
      [15 / 16, 7 / 16, 13 / 16, 5 / 16],
    ];

    // Website brand palette matching original mark-D9Q9jAy8.svg (#FFE7C8 -> #F2A65A + #5AA6F2 / #6FD0E8)
    const TRACE_PAL = [
      [182, 98, 42, 110],   // outer dithered amber whisper (78%..100%)
      [226, 142, 68, 210],  // warm amber falloff
      [242, 166, 90, 255],  // exact Afterimage amber (#F2A65A)
      [247, 186, 120, 255], // warm gold transition
      [255, 231, 200, 255], // exact original highlight (#FFE7C8)
      [255, 246, 234, 255], // incandescent cream core
    ];
    const RING_PAL = [
      [64, 132, 214, 195],  // deep cerulean shadow
      [90, 166, 242, 225],  // exact original Ghost ring (#5AA6F2)
      [111, 208, 232, 245], // website kin cyan highlight (#6FD0E8)
      [204, 238, 255, 255], // crisp orbiting specular pixel
    ];
    const GLOW_COL = [90, 166, 242]; // #5AA6F2 Ghost glow

    // Precompute static 24×24 pixel geometry once (eliminates 576×3 Math.hypot + atan2 every 83ms)
    const PX_GRID = new Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) {
      const bRow = BAYER[y & 3];
      const py = y + 0.5;
      for (let x = 0; x < SIZE; x++) {
        const px = x + 0.5;
        const gd = Math.hypot(px - 14.0, py - 14.0);
        const rDist = Math.abs(gd - 5.18);
        const gv = gd < 6.2 ? Math.max(0, 1 - gd / 6.2) * 0.36 : 0;
        const bVal = bRow[x & 3];
        PX_GRID[y * SIZE + x] = {
          off: (y * SIZE + x) * 4,
          px,
          py,
          bVal,
          glowA: gv > bVal * 0.42 ? Math.round(gv * 235) : 0,
          ringEdge: rDist < 0.72 ? (1 - rDist / 0.72) * 0.62 : -1,
          ang: rDist < 0.72 ? Math.atan2(py - 14.0, px - 14.0) : 0,
          od: Math.hypot(px - 10.0, py - 10.0),
        };
      }
    }

    const img = ctx.createImageData(SIZE, SIZE);
    const data = img.data;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let t = 0;
    let hovered = false;
    keepBtn.addEventListener('pointerenter', () => { hovered = true; });
    keepBtn.addEventListener('pointerleave', () => { hovered = false; });

    function draw() {
      t += hovered ? 0.128 : 0.068;
      data.fill(0);

      const traceR = 7.6 * (1 + 0.03 * Math.sin(t * 1.1));
      const invTraceGrad = 1 / (traceR * 1.05);
      const glintAngle = t * 1.25;
      const hx = 8.78 + 0.18 * Math.cos(t * 0.7);
      const hy = 8.48 + 0.18 * Math.sin(t * 0.85);
      const sinG = Math.sin(glintAngle);
      const cosG = Math.cos(glintAngle);

      for (let i = 0; i < PX_GRID.length; i++) {
        const p = PX_GRID[i];
        let r = 0, g = 0, b = 0, a = 0;

        if (p.glowA > 0) {
          r = GLOW_COL[0];
          g = GLOW_COL[1];
          b = GLOW_COL[2];
          a = p.glowA;
        }

        if (p.ringEdge >= 0) {
          const angDiff = Math.abs(Math.atan2(Math.sin(p.ang) * cosG - Math.cos(p.ang) * sinG, Math.cos(p.ang) * cosG + Math.sin(p.ang) * sinG));
          const glint = angDiff < 1.1 ? (1 - angDiff / 1.1) * 0.48 : 0;
          const rv = Math.min(0.999, p.ringEdge + glint);
          const rScaled = rv * RING_PAL.length;
          const rIdx = Math.floor(rScaled);
          const rPick = rIdx + ((rScaled - rIdx) > p.bVal ? 1 : 0) - 1;
          if (rPick >= 0) {
            const rc = RING_PAL[Math.min(RING_PAL.length - 1, rPick)];
            r = rc[0]; g = rc[1]; b = rc[2]; a = rc[3];
          }
        }

        if (p.od < traceR) {
          const hd = Math.hypot(p.px - hx, p.py - hy);
          const circleEdge = Math.max(0, 1 - p.od / traceR);
          const gradNorm = Math.max(0, 1 - hd * invTraceGrad);
          const v = Math.max(0, Math.min(0.999, Math.pow(gradNorm, 0.72) * Math.min(1, circleEdge * 2.1)));
          const scaled = v * TRACE_PAL.length;
          const baseIdx = Math.floor(scaled);
          const pick = baseIdx + ((scaled - baseIdx) > p.bVal ? 1 : 0) - 1;
          if (pick >= 0) {
            const tc = TRACE_PAL[Math.min(TRACE_PAL.length - 1, pick)];
            const sa = tc[3] / 255;
            const da2 = a / 255;
            const outA = sa + da2 * (1 - sa);
            if (outA > 0) {
              r = Math.round((tc[0] * sa + r * da2 * (1 - sa)) / outA);
              g = Math.round((tc[1] * sa + g * da2 * (1 - sa)) / outA);
              b = Math.round((tc[2] * sa + b * da2 * (1 - sa)) / outA);
              a = Math.round(outA * 255);
            }
          }
        }

        if (a > 0) {
          const off = p.off;
          data[off] = r;
          data[off + 1] = g;
          data[off + 2] = b;
          data[off + 3] = a;
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    draw();
    if (!reducedMotion?.matches) {
      setInterval(() => {
        if (document.hidden) return;
        if (document.querySelector('.auth-backdrop[data-open="true"], #ai-reader-modal[data-open="true"], #ai-pro-modal[data-open="true"]')) return;
        draw();
      }, 100); // crisp 10fps retro pixel logo, precomputed geometry (~5x lower CPU)
    }
  }

  /* ── Share Buttons (Top-Right Header + Drift Keep + Trails) -> Holo Flip Badge ── */
  function initShareButtons() {
    let lastNodeDetail = null;
    window.addEventListener('ai:node', (ev) => {
      if (ev.detail) lastNodeDetail = ev.detail;
    });

    const openKeepShare = () => {
      if (typeof window.__AI_OPEN_SHARE !== 'function') return;
      const d = lastNodeDetail?.node || {};
      const curId = lastNodeDetail?.id || window.__AI_CUR || '';
      const tNode = (curId && window.__AI?.T?.[curId]) || {};
      const domTitle = document.querySelector('#drift .fovea .title')?.textContent?.trim() || '';
      const domText = document.querySelector('#drift .fovea :is(.text, blockquote, .lines)')?.textContent?.replace(/\s+/g, ' ').trim() || '';
      const srcEl = document.querySelector('#drift .fovea .source');
      const domSrc = [...(srcEl?.querySelectorAll('span') || [])].map((el) => el.textContent.trim()).filter(Boolean).join(' · ') || srcEl?.textContent?.trim() || '';
      const domForm = document.querySelector('#drift .fovea .form')?.textContent?.trim() || '';
      const srcStr = Array.isArray(d.source) ? d.source.filter(Boolean).join(' · ') : (d.source || tNode.src?.join(' · ') || domSrc);
      window.__AI_OPEN_SHARE({
        kind: 'keep',
        ways: lastNodeDetail?.trailWays || [],
        path: lastNodeDetail?.trail || [],
        start: lastNodeDetail?.trailTitles?.[0] || d.text || domText || domTitle,
        title: d.title || tNode.title || domTitle || 'afterimage',
        text: d.text || tNode.lit || domText || '',
        source: srcStr,
        form: d.form || tNode.form || domForm || 'PASSAGE',
        essence: tNode.ess || d.meta?.essence || d.title || domTitle || document.querySelector('#drift .fovea .residue')?.textContent?.trim() || '',
      });
    };

    const openTrailShare = (root) => {
      if (typeof window.__AI_OPEN_SHARE !== 'function') return;
      const title = root?.querySelector('.stitle')?.textContent?.trim() || 'afterimage';
      const subtitle = root?.querySelector('.sdesc')?.textContent?.trim() || '';
      const meta = root?.querySelector('.smeta')?.textContent?.trim() || '';
      const countMatch = meta.match(/(\d+)/);
      const items = root ? root.querySelectorAll('.sitem') : [];
      const cuts = root ? root.querySelectorAll('.cut:not(.empty)').length : 0;
      const firstQuote = items[0]?.querySelector('.quote, .lit, p')?.textContent?.trim() || subtitle || title;
      window.__AI_OPEN_SHARE({
        kind: 'trail',
        title,
        subtitle: subtitle || meta,
        count: countMatch ? Number(countMatch[1]) : Math.max(1, items.length),
        cuts,
        quote: firstQuote,
        ways: window.__AI_TRAIL_WAYS?.(),
        path: window.__AI_TRAIL_ITEMS?.(),
        about: window.__AI_TRAIL_ABOUT?.(),
        start: items[0]?.querySelector('blockquote, .lit, .say, .body, .line, h4, .title')?.textContent.replace(/\s+/g, ' ').trim() || '',
        flavour: subtitle || firstQuote,
      });
    };

    const openContextShare = () => {
      if (typeof window.__AI_OPEN_SHARE !== 'function') return;
      const view = document.body.dataset.view;
      if (view === 'trails') {
        const root = document.getElementById('trails')?.shadowRoot;
        if (root && root.querySelector('.stitle')) return openTrailShare(root);
      }
      if (view === 'cosmos') {
        const T = window.__AI?.T || {};
        const ids = Object.keys(T);
        const keeps = ids.filter((id) => T[id]?.mine);
        const latest = keeps.length ? T[keeps[keeps.length - 1]] : (ids.length ? T[ids[0]] : null);
        return window.__AI_OPEN_SHARE({
          kind: 'trail',
          title: 'afterimage',
          subtitle: `${keeps.length} KEEPS · ${ids.length} STARS`,
          rows: [['Kind', 'Cosmos'], ['Keeps', keeps.length], ['Stars', ids.length]],
          count: Math.max(1, keeps.length || ids.length),
          cuts: Math.min(4, Math.floor(keeps.length / 2)),
          quote: latest?.lit || latest?.title || 'A constellation of kept thoughts.',
          flavour: latest?.ess || 'Seen only on the coldest nights, where the whole sky burns green.',
        });
      }
      openKeepShare();
    };

    // 0. Top-right Header "Share" button (sits cleanly beside Log in / @user)
    const controls = document.querySelector('header .controls') || document.querySelector('header');
    if (controls && !document.getElementById('ai-top-share')) {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'ai-top-share';
      topBtn.className = 'auth-btn ai-top-share';
      topBtn.textContent = 'Share';
      topBtn.addEventListener('click', openContextShare);
      const authBar = document.getElementById('ai-auth-bar');
      if (authBar && authBar.parentNode === controls) {
        controls.insertBefore(topBtn, authBar);
      } else {
        controls.appendChild(topBtn);
      }
    }

    // 1. Drift fovea Share button
    const actions = document.querySelector('#drift .fovea .actions');
    if (actions && !document.getElementById('ai-share-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'ai-share-btn';
      btn.title = 'Share';
      btn.className = 'action';
      btn.textContent = 'Share';
      btn.addEventListener('click', openKeepShare);
      actions.appendChild(btn);
    }

    // 2. Trails shadow DOM Share button inside .sbtns
    const attachTrailShare = () => {
      const host = document.getElementById('trails');
      const root = host?.shadowRoot;
      if (!root) return;
      const injectBtn = () => {
        const sbtns = root.querySelector('.sbtns');
        if (!sbtns) return;
        // Inject full-width Search text bar above .sbtns
        if (!root.querySelector('#sQuickSearch')) {
          const bar = document.createElement('div');
          bar.className = 'ssearch-bar';
          bar.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="sQuickSearch" placeholder="Search this trail…" autocomplete="off" />';
          const inp = bar.querySelector('#sQuickSearch');
          inp.addEventListener('keydown', (ev) => {
            ev.stopPropagation();
            if (ev.key === 'Escape') { inp.value = ''; inp.dispatchEvent(new Event('input')); inp.blur(); }
          });
          inp.addEventListener('input', () => {
            const q = inp.value.trim().toLowerCase();
            const items = root.querySelectorAll('.sitem');
            items.forEach((it) => {
              const hit = !q || it.textContent.toLowerCase().includes(q);
              it.classList.toggle('ai-filtered-out', !hit);
              const next = it.nextElementSibling;
              if (next && next.classList.contains('cut')) {
                next.classList.toggle('ai-filtered-out', Boolean(q));
              }
            });
          });
          sbtns.parentNode.insertBefore(bar, sbtns);
        }
        if (!sbtns.querySelector('#sShare')) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.id = 'sShare';
          btn.className = 'act';
          btn.textContent = 'Share';
          btn.addEventListener('click', () => openTrailShare(root));
          sbtns.appendChild(btn);
        }
      };
      injectBtn();
      if (!root.__aiShareObs) {
        root.__aiShareObs = new MutationObserver(injectBtn);
        root.__aiShareObs.observe(root, { childList: true, subtree: true });
      }
    };
    attachTrailShare();
    const bodyObs = new MutationObserver(attachTrailShare);
    bodyObs.observe(document.body, { childList: true, attributes: true, attributeFilter: ['data-view'] });
  }

  /* ── Subtle Dynamic Foil Drift Background (Originkit FoilDrift WebGL + Keep & 4-Direction Color Mixing) ── */
  function initDynamicAmbientBg() {
    if (document.getElementById('ai-ambient-bg')) return;
    const wrap = document.createElement('div');
    wrap.id = 'ai-ambient-bg';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);
    document.body.prepend(wrap);

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
    });
    if (!gl) return;

    const VERT_SRC = `
      precision highp float;
      attribute vec2 a_seed;
      attribute vec4 a_rnd;
      uniform vec2  uRes;
      uniform float uTime, uPx, uTumble, uSharp, uDrift, uSpread, uTilt;
      uniform vec2  uLight;
      varying float v_spec;
      void main(){
        float ar = uRes.x / max(uRes.y, 1.0);
        float par = mix(0.55, 1.35, a_rnd.z);
        vec2 q = a_seed;
        q.x = fract(q.x + uTime * uDrift * 0.010 * par);
        q.y = fract(q.y + uTime * uDrift * 0.004 * par + 0.10 * sin(uTime * 0.20 + a_rnd.x * 6.283));
        vec2 p = (q - 0.5) * 2.05 * vec2(ar, 1.0);
        float spin = uTime * uTumble * (0.50 + a_rnd.y) + a_rnd.x * 6.283;
        float amp = uTilt * a_rnd.w * a_rnd.w;
        vec3 N = normalize(vec3(amp * cos(spin), amp * sin(spin), 1.0));
        vec3 lv = vec3(uLight, uSpread) - vec3(p, 0.0);
        vec3 L = normalize(lv);
        vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
        float atten = 1.0 / (1.0 + dot(lv, lv) * 0.42);
        float spec = pow(max(dot(N, H), 0.0), uSharp) * atten;
        v_spec = spec;
        float sz = uPx * (0.55 + 0.85 * fract(a_rnd.x * 7.13)) * par * (1.0 + 1.45 * spec);
        gl_PointSize = clamp(sz, 0.0, 80.0);
        gl_Position = vec4(p / vec2(ar, 1.0), 0.0, 1.0);
      }
    `;

    const FRAG_SRC = `
      precision mediump float;
      uniform vec3 uBase, uAccent, uHigh;
      varying float v_spec;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float m = 1.0 - smoothstep(0.55, 1.0, length(q) * 2.0);
        float s = v_spec;
        vec3 col = uBase * 0.38 + mix(uAccent, uHigh, clamp(s * 0.85, 0.0, 1.0)) * s * 2.25;
        float a = m * clamp(0.035 + s * 2.0, 0.0, 0.88);
        gl_FragColor = vec4(min(col * a, vec3(1.0)), a);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const aSeed = gl.getAttribLocation(prog, 'a_seed');
    const aRnd = gl.getAttribLocation(prog, 'a_rnd');
    gl.enableVertexAttribArray(aSeed);
    gl.enableVertexAttribArray(aRnd);

    const locs = {};
    const u = (name) => (name in locs ? locs[name] : (locs[name] = gl.getUniformLocation(prog, name)));

    function rng(seed) {
      let a = seed >>> 0;
      return () => {
        a += 0x6d2b79f5;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Jittered grid flakes (tuned density for crisp readability + low GPU overhead)
    const DENSITY = 3600;
    const R = rng(31337);
    const cols = Math.max(1, Math.round(Math.sqrt(DENSITY * 1.5)));
    const rows = Math.max(1, Math.ceil(DENSITY / cols));
    const count = cols * rows;
    const seedArr = new Float32Array(count * 2);
    const rndArr = new Float32Array(count * 4);
    let idx = 0;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        seedArr[idx * 2] = (gx + R()) / cols;
        seedArr[idx * 2 + 1] = (gy + R()) / rows;
        rndArr[idx * 4] = R();
        rndArr[idx * 4 + 1] = R();
        rndArr[idx * 4 + 2] = R();
        rndArr[idx * 4 + 3] = R();
        idx++;
      }
    }

    const bSeed = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
    gl.bufferData(gl.ARRAY_BUFFER, seedArr, gl.STATIC_DRAW);

    const bRnd = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bRnd);
    gl.bufferData(gl.ARRAY_BUFFER, rndArr, gl.STATIC_DRAW);

    // Brand colors in 0..1 RGB: 4 directions + keeps
    const DIR_C = {
      deeper: [247 / 255, 165 / 255, 82 / 255],   // warm amber
      kin: [111 / 255, 208 / 255, 232 / 255],     // cerulean blue
      stranger: [165 / 255, 166 / 255, 198 / 255],// cool slate-violet
      closer: [255 / 255, 91 / 255, 77 / 255],    // warm coral
      keep: [255 / 255, 220 / 255, 94 / 255],     // keep gold
    };
    const FORM_C = {
      passage: DIR_C.deeper,
      dialogue: DIR_C.kin,
      moment: DIR_C.closer,
      scene: DIR_C.stranger,
      concept: DIR_C.keep,
    };
    const mix3 = (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];

    const colState = {
      base: [0.15, 0.16, 0.21],
      accent: [...DIR_C.deeper],
      high: [1.0, 0.95, 0.85],
      keepMix: [...DIR_C.deeper],
      hoveredDir: null,
    };

    function updateKeepMix(nodeDetail) {
      const T = window.__AI?.T || {};
      const keeps = Object.values(T).filter((n) => n?.mine);
      let avg = [...DIR_C.keep];
      if (keeps.length > 0) {
        const recent = keeps.slice(-8);
        let r = 0, g = 0, b = 0;
        for (const k of recent) {
          const fc = FORM_C[String(k.form || '').toLowerCase()] || DIR_C.deeper;
          r += fc[0]; g += fc[1]; b += fc[2];
        }
        avg = [r / recent.length, g / recent.length, b / recent.length];
      }
      const curForm = String(nodeDetail?.node?.form || T[window.__AI_CUR]?.form || '').toLowerCase();
      const curCol = FORM_C[curForm] || DIR_C.deeper;
      colState.keepMix = mix3(avg, curCol, 0.55);
    }
    window.addEventListener('ai:node', (ev) => updateKeepMix(ev.detail));
    updateKeepMix(null);

    document.querySelectorAll('#drift .neighbour[data-dir]').forEach((nb) => {
      const dir = nb.dataset.dir;
      nb.addEventListener('pointerenter', () => { colState.hoveredDir = dir; });
      nb.addEventListener('pointerleave', () => { if (colState.hoveredDir === dir) colState.hoveredDir = null; });
    });

    // Window-level pointer tracking (canvas stays pointer-events: none)
    const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, on: 0, onTarget: 0 };
    window.addEventListener('pointermove', (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptr.tx = Math.max(0, Math.min(1, e.clientX / w));
      ptr.ty = Math.max(0, Math.min(1, e.clientY / h));
      ptr.onTarget = 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { ptr.onTarget = 0; }, { passive: true });
    window.addEventListener('blur', () => { ptr.onTarget = 0; }, { passive: true });

    // Originkit preset tuned slightly calmer for reading comfort:
    // tilt: 300, drift: 300, spread: 200, tumble: 300, sharpness: 24
    const PRESET = {
      dotSize: 0.42,
      speed: 0.55,
      hover: 0.85,
      tumble: 1.65,
      tilt: (300 / 100) * 0.85,
      sharpness: 55.0 * (24 / 100),
      drift: 1.45,
      spread: 200 / 100,
    };

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = performance.now();
    let clock = 0;
    let ambientRaf = 0;
    let ambientRunning = false;

    const shouldRunAmbient = () => {
      if (document.hidden || reduced?.matches) return false;
      if (document.querySelector('.auth-backdrop[data-open="true"], #ai-reader-modal[data-open="true"], #ai-pro-modal[data-open="true"], #ai-dialog-modal[data-open="true"]')) return false;
      const v = document.body.dataset.view;
      return v === 'drift' || v === 'cosmos' || v === 'trails';
    };

    function render(now) {
      if (!ambientRunning) { ambientRaf = 0; return; }
      if (!shouldRunAmbient()) {
        ambientRunning = false;
        ambientRaf = 0;
        return;
      }
      ambientRaf = requestAnimationFrame(render);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!reduced?.matches) clock = (clock + dt * PRESET.speed) % 3600;

      const k = 1 - Math.exp(-6 * dt);
      ptr.on += (ptr.onTarget - ptr.on) * k;
      ptr.x += ((ptr.onTarget > 0 ? ptr.tx : 0.5) - ptr.x) * k;
      ptr.y += ((ptr.onTarget > 0 ? ptr.ty : 0.5) - ptr.y) * k;

      // Dynamic color mixing: Keeps + 4 directions smoothly blending as you go & hover
      const dirCycle = (Math.sin(clock * 0.22) * 0.5 + 0.5);
      const dirCycle2 = (Math.cos(clock * 0.17 + 1.2) * 0.5 + 0.5);
      const fourMix = mix3(
        mix3(DIR_C.deeper, DIR_C.kin, dirCycle),
        mix3(DIR_C.stranger, DIR_C.closer, dirCycle2),
        0.48
      );
      let targetAccent = mix3(colState.keepMix, fourMix, 0.45);
      if (colState.hoveredDir && DIR_C[colState.hoveredDir]) {
        targetAccent = mix3(targetAccent, DIR_C[colState.hoveredDir], 0.68);
      }
      const targetBase = mix3([0.13, 0.14, 0.19], targetAccent, 0.28);
      const targetHigh = mix3([1.0, 0.97, 0.92], targetAccent, 0.32);

      const cEase = 1 - Math.exp(-dt * 1.6);
      colState.base = mix3(colState.base, targetBase, cEase);
      colState.accent = mix3(colState.accent, targetAccent, cEase);
      colState.high = mix3(colState.high, targetHigh, cEase);

      const dpr = 1.0; // Ambient darkroom flakes don't need >1× DPR — huge GPU relief behind blurred dock
      const bw = Math.max(1, Math.round((window.innerWidth || 1200) * dpr));
      const bh = Math.max(1, Math.round((window.innerHeight || 800) * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, bw, bh);
      const ar = bw / Math.max(bh, 1);
      const shortEdge = Math.min(bw, bh);

      const hv = Math.min(1, ptr.on) * PRESET.hover;
      const dx = 0.62 * ar * Math.cos(clock * 0.30);
      const dy = 0.40 * Math.sin(clock * 0.23);
      const mx = (ptr.x - 0.5) * 2.05 * ar;
      const my = (1 - ptr.y - 0.5) * 2.05;
      const lx = dx + (mx - dx) * Math.min(1, hv);
      const ly = dy + (my - dy) * Math.min(1, hv);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
      gl.vertexAttribPointer(aSeed, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bRnd);
      gl.vertexAttribPointer(aRnd, 4, gl.FLOAT, false, 0, 0);

      gl.uniform2f(u('uRes'), bw, bh);
      gl.uniform1f(u('uTime'), clock);
      gl.uniform1f(u('uPx'), Math.max(1.0, (shortEdge / 1080) * 5.0 * PRESET.dotSize));
      gl.uniform1f(u('uTumble'), PRESET.tumble);
      gl.uniform1f(u('uTilt'), PRESET.tilt);
      gl.uniform1f(u('uSharp'), PRESET.sharpness);
      gl.uniform1f(u('uDrift'), PRESET.drift);
      gl.uniform1f(u('uSpread'), PRESET.spread);
      gl.uniform2f(u('uLight'), lx, ly);
      gl.uniform3f(u('uBase'), colState.base[0], colState.base[1], colState.base[2]);
      gl.uniform3f(u('uAccent'), colState.accent[0], colState.accent[1], colState.accent[2]);
      gl.uniform3f(u('uHigh'), colState.high[0], colState.high[1], colState.high[2]);

      gl.drawArrays(gl.POINTS, 0, count);
    }

    const syncAmbient = () => {
      if (shouldRunAmbient() && !ambientRunning) {
        ambientRunning = true;
        last = performance.now();
        ambientRaf = requestAnimationFrame(render);
      } else if (!shouldRunAmbient() && ambientRunning) {
        ambientRunning = false;
        cancelAnimationFrame(ambientRaf);
        ambientRaf = 0;
      }
    };
    new MutationObserver(syncAmbient).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    document.addEventListener('visibilitychange', syncAmbient);
    syncAmbient();
  }

  /* ── Foil Drift Specular Mica Flakes inside Trail Cards (replaces ASCII .aglow) ── */
  function initTrailFoilCards() {
    function parseHexRgb(str, fb) {
      if (!str) return fb;
      const s = str.trim();
      if (s.startsWith('#')) {
        const h = s.slice(1);
        if (h.length === 3) return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
        if (h.length >= 6) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      }
      const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      return m ? [+m[1], +m[2], +m[3]] : fb;
    }

    function makeFlakes(seed) {
      let a = seed >>> 0;
      const rnd = () => {
        a += 0x6d2b79f5;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const cols = 18, rows = 18;
      const list = [];
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          list.push({
            sx: (gx + rnd()) / cols,
            sy: (gy + rnd()) / rows,
            phase: rnd() * Math.PI * 2,
            rate: 0.5 + rnd(),
            depth: 0.55 + 0.8 * rnd(),
            tilt: 2.55 * Math.pow(rnd(), 2),
            sz: 0.55 + 0.85 * rnd(),
          });
        }
      }
      return list;
    }

    const cards = new Map(); // sitem -> state
    let rafId = 0;
    let running = false;
    let last = performance.now();
    let clock = 0;

    function scanTrails() {
      const root = document.getElementById('trails')?.shadowRoot;
      if (!root) return;
      const items = root.querySelectorAll('.sitem');
      const live = new Set(items);
      for (const el of cards.keys()) {
        if (!live.has(el)) cards.delete(el);
      }
      items.forEach((item, idx) => {
        if (cards.has(item)) return;
        let cv = item.querySelector('canvas.trail-foil');
        if (!cv) {
          cv = document.createElement('canvas');
          cv.className = 'trail-foil';
          cv.setAttribute('aria-hidden', 'true');
          item.prepend(cv);
        }
        const orbEl = item.querySelector('.torb');
        const orbCol = orbEl ? orbEl.style.getPropertyValue('--orb') : '';
        const accent = parseHexRgb(orbCol, [247, 165, 82]);
        const high = [
          Math.min(255, Math.round(accent[0] * 0.4 + 255 * 0.6)),
          Math.min(255, Math.round(accent[1] * 0.4 + 246 * 0.6)),
          Math.min(255, Math.round(accent[2] * 0.4 + 232 * 0.6)),
        ];
        const st = {
          cv,
          ctx: cv.getContext('2d', { alpha: true }),
          flakes: makeFlakes(31337 + idx * 97),
          accent,
          high,
          px: 0.5,
          py: 0.5,
          tx: 0.5,
          ty: 0.5,
          on: 0,
          onTarget: 0,
        };
        item.addEventListener('pointermove', (e) => {
          const r = item.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return;
          st.tx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          st.ty = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
          st.onTarget = 1;
        }, { passive: true });
        item.addEventListener('pointerleave', () => { st.onTarget = 0; }, { passive: true });
        cards.set(item, st);
      });
    }

    function tick(now) {
      if (!running) { rafId = 0; return; }
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      clock = (clock + dt * 0.65) % 3600;

      scanTrails();
      const k = 1 - Math.exp(-6 * dt);

      for (const [item, st] of cards.entries()) {
        const ctx = st.ctx;
        if (!ctx) continue;
        const w = item.clientWidth || 300;
        const h = item.clientHeight || 380;
        const bw = Math.max(120, Math.round(w * 0.75));
        const bh = Math.max(140, Math.round(h * 0.75));
        if (st.cv.width !== bw || st.cv.height !== bh) {
          st.cv.width = bw;
          st.cv.height = bh;
        }

        st.on += (st.onTarget - st.on) * k;
        st.px += ((st.onTarget > 0 ? st.tx : 0.5) - st.px) * k;
        st.py += ((st.onTarget > 0 ? st.ty : 0.5) - st.py) * k;

        const ar = bw / Math.max(1, bh);
        const dx = 0.52 * ar * Math.cos(clock * 0.36);
        const dy = 0.36 * Math.sin(clock * 0.28);
        const mx = (st.px - 0.5) * 1.9 * ar;
        const my = (st.py - 0.5) * 1.9;
        const lx = dx + (mx - dx) * st.on;
        const ly = dy + (my - dy) * st.on;

        ctx.clearRect(0, 0, bw, bh);
        ctx.globalCompositeOperation = 'lighter';

        const [arR, arG, arB] = st.accent;
        const [hiR, hiG, hiB] = st.high;

        for (let i = 0; i < st.flakes.length; i++) {
          const f = st.flakes[i];
          const qx = ((f.sx + clock * 0.014 * f.depth) % 1 + 1) % 1;
          const qy = ((f.sy + clock * 0.006 * f.depth + 0.06 * Math.sin(clock * 0.22 + f.phase)) % 1 + 1) % 1;
          const px = (qx - 0.5) * 2.0 * ar;
          const py = (qy - 0.5) * 2.0;

          const spin = clock * 1.8 * f.rate + f.phase;
          const nx = f.tilt * Math.cos(spin);
          const ny = f.tilt * Math.sin(spin);
          const nLen = Math.hypot(nx, ny, 1);

          const lvx = lx - px;
          const lvy = ly - py;
          const lvz = 1.65;
          const lLen = Math.hypot(lvx, lvy, lvz);
          const hx = lvx / lLen;
          const hy = lvy / lLen;
          const hz = lvz / lLen + 1;
          const hLen = Math.hypot(hx, hy, hz);

          const ndh = Math.max(0, (nx * hx + ny * hy + hz) / (nLen * hLen));
          const atten = 1 / (1 + (lvx * lvx + lvy * lvy + lvz * lvz) * 0.45);
          const spec = Math.pow(ndh, 13.5) * atten;
          if (spec < 0.012) continue;

          const rad = (0.9 + 1.5 * f.sz * f.depth) * (1 + 1.3 * spec);
          const mixT = Math.min(1, spec * 0.9);
          const r = Math.round(arR + (hiR - arR) * mixT);
          const g = Math.round(arG + (hiG - arG) * mixT);
          const b = Math.round(arB + (hiB - arB) * mixT);
          const alpha = Math.min(0.85, 0.06 + spec * 1.9);

          ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(qx * bw, qy * bh, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    function sync() {
      const onTrails = document.body.dataset.view === 'trails';
      if (onTrails && !running) {
        running = true;
        last = performance.now();
        scanTrails();
        rafId = requestAnimationFrame(tick);
      } else if (!onTrails && running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    sync();
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  /* ── Keep & Arrive Composer UX: Reactive Single-Line Auto-Grow + In-Box Hover "What is this?" Dropdown ── */
  function initKeepComposerUX() {
    const FORMS = [
      { id: '', label: 'Auto-detect', hint: 'let afterimage tell' },
      { id: 'passage', label: 'Passage', hint: 'a line or excerpt' },
      { id: 'scene', label: 'Scene', hint: 'a visual moment' },
      { id: 'dialogue', label: 'Dialogue', hint: 'spoken words' },
      { id: 'moment', label: 'Moment', hint: 'something lived' },
      { id: 'concept', label: 'Concept', hint: 'an idea or principle' },
    ];

    function enhanceTextarea(ta) {
      if (!ta || ta.dataset.aiComposer === '1') return;
      ta.dataset.aiComposer = '1';
      ta.setAttribute('rows', '1');

      const wrap = document.createElement('div');
      wrap.className = 'keep-box-wrap';
      ta.parentNode.insertBefore(wrap, ta);
      wrap.appendChild(ta);

      const CHEV_SVG = '<svg class="keep-chev" viewBox="0 0 10 6" width="8" height="5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1 1l4 4 4-4"/></svg>';

      // Hidden mirror to measure the exact (x, y) right beside the end of typed text
      const mirror = document.createElement('div');
      mirror.className = 'keep-mirror';
      mirror.setAttribute('aria-hidden', 'true');
      wrap.appendChild(mirror);

      // Inline ghost-tag dropdown that glides right beside your typing inside the box
      const dd = document.createElement('div');
      dd.className = 'keep-type-dd';
      dd.dataset.visible = 'false';
      dd.dataset.open = 'false';
      dd.innerHTML = `
        <button type="button" class="keep-type-trigger" aria-haspopup="listbox" aria-expanded="false"><span class="keep-dot"></span><span class="keep-lbl">Specify?</span>${CHEV_SVG}</button>
        <div class="keep-type-menu" role="listbox" aria-label="Specify what this is">
          ${FORMS.map((f) => `
            <button type="button" class="keep-type-opt" role="option" data-form="${f.id}" aria-selected="${f.id === '' ? 'true' : 'false'}">
              <span class="keep-opt-name">${f.label}</span>
              <span class="keep-opt-hint">${f.hint}</span>
            </button>
          `).join('')}
        </div>
      `;
      wrap.appendChild(dd);

      const trigger = dd.querySelector('.keep-type-trigger');
      const opts = dd.querySelectorAll('.keep-type-opt');
      let closeTimer = 0;

      const setOpen = (open) => {
        clearTimeout(closeTimer);
        dd.dataset.open = open ? 'true' : 'false';
        trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      };

      dd.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') setOpen(true); });
      dd.addEventListener('pointerleave', (ev) => {
        if (ev.pointerType === 'touch') return;
        closeTimer = setTimeout(() => setOpen(false), 150);
      });
      trigger.addEventListener('click', (ev) => {
        ev.preventDefault();
        setOpen(dd.dataset.open !== 'true');
      });

      const measureEnd = (cs, val) => {
        mirror.style.width = `${ta.clientWidth}px`;
        mirror.style.paddingTop = cs.paddingTop;
        mirror.style.paddingRight = cs.paddingRight;
        mirror.style.paddingBottom = cs.paddingBottom;
        mirror.style.paddingLeft = cs.paddingLeft;
        mirror.style.fontFamily = cs.fontFamily;
        mirror.style.fontSize = cs.fontSize;
        mirror.style.fontWeight = cs.fontWeight;
        mirror.style.fontStyle = cs.fontStyle;
        mirror.style.fontVariant = cs.fontVariant;
        mirror.style.fontKerning = cs.fontKerning;
        mirror.style.lineHeight = cs.lineHeight;
        mirror.style.letterSpacing = cs.letterSpacing;
        mirror.style.wordSpacing = cs.wordSpacing;
        mirror.style.textIndent = cs.textIndent;
        mirror.style.tabSize = cs.tabSize;

        mirror.textContent = '';
        mirror.appendChild(document.createTextNode(val));
        const marker = document.createElement('span');
        marker.textContent = '\u200b';
        mirror.appendChild(marker);

        const mRect = mirror.getBoundingClientRect();
        const kRect = marker.getBoundingClientRect();
        const borderL = parseFloat(cs.borderLeftWidth) || 0;
        const borderT = parseFloat(cs.borderTopWidth) || 0;
        const padL = parseFloat(cs.paddingLeft) || 20;
        const padR = parseFloat(cs.paddingRight) || 20;
        const padB = parseFloat(cs.paddingBottom) || 14;
        const lineH = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.48) || 26;

        return {
          endX: (kRect.left - mRect.left) + borderL,
          endY: (kRect.top - mRect.top) + borderT,
          markerH: kRect.height > 4 ? kRect.height : lineH,
          borderL,
          borderT,
          padL,
          padR,
          padB,
        };
      };

      const positionBesideText = (targetH) => {
        const val = ta.value;
        if (!val.trim() || ta.clientWidth < 40) return 0;
        const cs = getComputedStyle(ta);
        const m = measureEnd(cs, val);
        const trigW = trigger.offsetWidth || dd.offsetWidth || 88;
        const trigH = trigger.offsetHeight || dd.offsetHeight || 24;
        const gap = 12;
        const rightLimit = ta.clientWidth + m.borderL - m.padR;
        const fitsOnLine = (m.endX + gap + trigW) <= rightLimit;

        let left;
        let top;
        let extraHeightNeeded = 0;

        if (fitsOnLine) {
          left = m.endX + gap;
          top = m.endY - ta.scrollTop + (m.markerH - trigH) / 2;
        } else {
          // Never overlap typed text: drop cleanly onto a dedicated row below the last line
          left = m.borderL + m.padL;
          const rowTop = m.endY + m.markerH + 6;
          top = rowTop - ta.scrollTop;
          extraHeightNeeded = Math.ceil(rowTop + trigH + m.padB);
        }

        const boxH = Math.max(targetH || ta.clientHeight || 50, Math.min(320, extraHeightNeeded));
        left = Math.max(m.borderL + m.padL, Math.min(rightLimit - trigW, left));
        top = Math.max(m.borderT + 8, Math.min(boxH - trigH - 8, top));

        dd.style.left = `${Math.round(left)}px`;
        dd.style.top = `${Math.round(top)}px`;
        dd.dataset.align = left + 236 > ta.clientWidth ? 'right' : 'left';
        return extraHeightNeeded;
      };

      opts.forEach((opt) => {
        opt.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          selectedKeepForm = opt.dataset.form || '';
          const match = FORMS.find((f) => f.id === selectedKeepForm);
          document.querySelectorAll('.keep-type-dd').forEach((other) => {
            other.dataset.selected = selectedKeepForm;
            const tr = other.querySelector('.keep-type-trigger');
            if (tr) {
              tr.innerHTML = `<span class="keep-dot"></span><span class="keep-lbl">${selectedKeepForm ? match.label : 'Specify?'}</span>${CHEV_SVG}`;
            }
            other.querySelectorAll('.keep-type-opt').forEach((o) => {
              o.setAttribute('aria-selected', o.dataset.form === selectedKeepForm ? 'true' : 'false');
            });
          });
          setOpen(false);
          requestAnimationFrame(syncHeightAndPrompt);
          ta.focus();
        });
      });

      const syncHeightAndPrompt = () => {
        if (ta.clientWidth < 40) return;
        const cs = getComputedStyle(ta);
        const minH = Math.max(46, Math.round(parseFloat(cs.minHeight) || 58));
        ta.style.height = 'auto';
        const naturalH = Math.max(minH, ta.scrollHeight);
        let nextH = Math.min(320, naturalH);
        ta.style.height = `${nextH}px`;
        ta.style.overflowY = naturalH > 320 ? 'auto' : 'hidden';

        const hasText = ta.value.trim().length > 0;
        wrap.dataset.hasText = hasText ? 'true' : 'false';
        if (hasText) {
          const extraH = positionBesideText(nextH);
          if (extraH > nextH) {
            nextH = Math.min(320, extraH);
            ta.style.height = `${nextH}px`;
            ta.style.overflowY = extraH > 320 ? 'auto' : 'hidden';
            positionBesideText(nextH);
          }
          dd.dataset.visible = 'true';
        } else {
          dd.dataset.visible = 'false';
          setOpen(false);
          dd.style.left = '';
          dd.style.top = '';
        }
      };

      // Sync whenever value or layout changes (programmatic clear, synthesis open/close, font load, resize)
      ta.addEventListener('focus', syncHeightAndPrompt);
      ta.addEventListener('blur', syncHeightAndPrompt);
      ta.addEventListener('change', syncHeightAndPrompt);
      const keepForm = ta.closest('form');
      if (keepForm) {
        keepForm.setAttribute('novalidate', '');
        keepForm.addEventListener('reset', () => setTimeout(syncHeightAndPrompt, 0));
        keepForm.addEventListener('submit', (ev) => {
          if (!ta.value.trim()) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            syncHeightAndPrompt();
            ta.focus();
            return;
          }
          setTimeout(syncHeightAndPrompt, 60);
        }, true);
      }
      new MutationObserver(() => {
        if (document.body.dataset.view === 'keep') requestAnimationFrame(syncHeightAndPrompt);
      }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });

      const resultEl = document.getElementById('result');
      if (resultEl) {
        new MutationObserver(() => {
          requestAnimationFrame(syncHeightAndPrompt);
          setTimeout(syncHeightAndPrompt, 60);
        }).observe(resultEl, { attributes: true, attributeFilter: ['hidden'] });
      }
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => {
          if (ta.value.trim()) syncHeightAndPrompt();
        }).observe(wrap);
      }
      window.addEventListener('ai:specify-sync', () => requestAnimationFrame(syncHeightAndPrompt));
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => requestAnimationFrame(syncHeightAndPrompt));
      }

      // Pressing Enter (without Shift) submits the Keep directly; Shift+Enter adds a newline
      ta.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
          ev.preventDefault();
          ev.stopPropagation();
          const form = ta.closest('form');
          if (form && ta.value.trim()) {
            if (typeof form.requestSubmit === 'function') form.requestSubmit();
            else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          }
        }
      });

      ta.addEventListener('input', syncHeightAndPrompt);
      ta.addEventListener('scroll', () => positionBesideText(), { passive: true });
      window.addEventListener('resize', syncHeightAndPrompt, { passive: true });
      requestAnimationFrame(syncHeightAndPrompt);
    }

    enhanceTextarea(document.getElementById('thought'));
    enhanceTextarea(document.getElementById('seed'));

    // When synthesis is done on Keep, scrolling down past the bottom glides straight into Drift
    const keepingSec = document.getElementById('keeping');
    if (keepingSec) {
      let driftWheelAccum = 0;
      let driftWheelTimer = 0;
      keepingSec.addEventListener('wheel', (ev) => {
        if (document.body.dataset.view !== 'keep') return;
        const res = document.getElementById('result');
        const kbtn = document.getElementById('keep-button');
        const doneBtn = document.getElementById('done');
        if (!res || res.hidden || !doneBtn || (kbtn && kbtn.disabled)) return;
        if (ev.target?.closest?.('#preview, textarea, .keep-type-menu')) return;
        const atBottom = keepingSec.scrollTop + keepingSec.clientHeight >= keepingSec.scrollHeight - 4;
        if (ev.deltaY > 0 && atBottom) {
          driftWheelAccum += ev.deltaY;
          clearTimeout(driftWheelTimer);
          driftWheelTimer = setTimeout(() => { driftWheelAccum = 0; }, 320);
          if (driftWheelAccum >= 90) {
            driftWheelAccum = 0;
            doneBtn.click();
          }
        } else {
          driftWheelAccum = 0;
        }
      }, { passive: true });
    }
  }

  /* ── Full App Keyboard Shortcuts + Enter New-Window Bug Guard + Duplicate Status Cleaner ── */
  function initKeyboardAndPolish() {
    // 1. Suppress duplicate "Synthesising…" text beside the Keep / Keep it pill button
    for (const id of ['keep-note', 'seed-note']) {
      const el = document.getElementById(id);
      if (!el) continue;
      const clean = () => {
        const t = el.textContent.trim();
        if (/^(synthesising|keeping|developing|reading)/i.test(t)) {
          el.textContent = '';
        }
      };
      clean();
      new MutationObserver(clean).observe(el, { childList: true, characterData: true, subtree: true });
    }

    // 1b. After synthesising finishes, change "Keep" / "Keep it" button label to "Resynthesize"
    const bindResynthesizeLabel = (btn, resultBox, defaultLabel) => {
      if (!btn || !resultBox) return;
      const sync = () => {
        if (btn.disabled) return;
        const shown = !resultBox.hidden;
        const want = shown ? 'Resynthesize' : defaultLabel;
        if (btn.textContent.trim() !== want && /^(keep|keep it|resynthesize)$/i.test(btn.textContent.trim())) {
          btn.textContent = want;
        }
      };
      new MutationObserver(sync).observe(btn, { attributes: true, attributeFilter: ['disabled'], childList: true, characterData: true });
      new MutationObserver(sync).observe(resultBox, { attributes: true, attributeFilter: ['hidden'] });
      sync();
    };
    bindResynthesizeLabel(document.getElementById('keep-button'), document.getElementById('result'), 'Keep');
    bindResynthesizeLabel(document.querySelector('#seed-form button[type="submit"]'), document.getElementById('develop'), 'Keep it');

    // Keep #keep-note clean (suppress "Saved as k_XXX." status text from bundle)
    const keepNoteEl = document.getElementById('keep-note');
    if (keepNoteEl) {
      const stripSavedAs = () => {
        if (/^Saved as\b/i.test((keepNoteEl.textContent || '').trim())) {
          keepNoteEl.textContent = '';
        }
      };
      new MutationObserver(stripSavedAs).observe(keepNoteEl, { childList: true, characterData: true, subtree: true });
      stripSavedAs();
    }

    // 2. Quiet floating toast for trail / shortcut feedback
    let toastEl = document.getElementById('ai-toast');
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'ai-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    let toastTimer = 0;
    const showToast = (msg) => {
      if (!msg) return;
      clearTimeout(toastTimer);
      toastEl.textContent = msg;
      toastEl.dataset.open = 'true';
      toastTimer = setTimeout(() => { toastEl.dataset.open = 'false'; }, 2000);
    };

    // 3. Smart Save Trail / Save as New Trail state + hover tooltips with shortcuts
    let hasSavedTrail = false;
    const keepTrailBtn = document.getElementById('keep-trail');
    const syncTrailLabels = () => {
      const seqBtn = document.getElementById('sequence');
      const readBtn = document.getElementById('read-more');
      const refBtn = document.getElementById('refresh-all');
      const shareBtn = document.getElementById('ai-share-btn');
      if (seqBtn) { seqBtn.title = 'Add to trail  [T]'; seqBtn.dataset.tip = 'Add to trail  [T]'; }
      if (readBtn) {
        const curTip = (readBtn.title || readBtn.dataset.tip || '').replace(/\s*\[Q\]$/, '').trim();
        const label = curTip && curTip !== 'Read more' ? `${curTip}  [Q]` : 'Read more  [Q]';
        readBtn.title = label;
        readBtn.dataset.tip = label;
      }
      if (refBtn) { refBtn.title = 'Refresh all  [R]'; refBtn.dataset.tip = 'Refresh all  [R]'; }
      if (shareBtn) { shareBtn.title = 'Share  [Z]'; shareBtn.dataset.tip = 'Share  [Z]'; }
      // Style shadow DOM .toast inside #old-overlays in Afterimage amber/sky brand palette too
      const oldOv = document.getElementById('old-overlays')?.shadowRoot;
      if (oldOv && !oldOv.getElementById('ai-brand-toast')) {
        const tst = document.createElement('style');
        tst.id = 'ai-brand-toast';
        tst.textContent = `.toast{background:linear-gradient(180deg,rgba(10,11,17,.36),rgba(4,5,9,.56))!important;color:#f5f2ec!important;border:1px solid rgba(255,255,255,.14)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.42),inset 0 -1px 0 rgba(255,255,255,.16),0 12px 32px rgba(0,0,0,.56)!important;-webkit-backdrop-filter:blur(4px) saturate(140%)!important;backdrop-filter:blur(4px) saturate(140%)!important;}:host(.daylight) .toast{background:#fff!important;color:#1f1f23!important;border-color:rgba(30,30,40,.16)!important;box-shadow:0 10px 28px rgba(24,24,34,.14)!important;}`;
        oldOv.appendChild(tst);
      }
      if (keepTrailBtn) {
        const cur = keepTrailBtn.textContent.trim();
        if (hasSavedTrail) {
          keepTrailBtn.dataset.tip = 'Save as new trail  [⇧T]';
          if (cur === 'Keep trail' || cur === 'Save trail') keepTrailBtn.textContent = 'Save as new trail';
        } else {
          keepTrailBtn.dataset.tip = 'Save trail  [T]';
          if (cur === 'Keep trail') keepTrailBtn.textContent = 'Save trail';
        }
      }
    };
    if (keepTrailBtn) {
      keepTrailBtn.addEventListener('click', () => {
        const wasSaved = hasSavedTrail;
        hasSavedTrail = true;
        showToast(wasSaved ? 'Saved as new trail' : 'Trail saved');
        setTimeout(syncTrailLabels, 40);
      });
      new MutationObserver(syncTrailLabels).observe(keepTrailBtn, { childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    }
    syncTrailLabels();
    window.addEventListener('ai:node', () => setTimeout(syncTrailLabels, 30));

    // 4. Prevent accidental new-window popups when pressing Enter on stray focused links
    document.addEventListener('click', (ev) => {
      const a = ev.target?.closest?.('a[target="_blank"]');
      if (a) setTimeout(() => a.blur(), 0);
    }, true);

    const isEditable = (el) => {
      if (!el) return false;
      const tag = (el.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true;
      const srActive = el.shadowRoot?.activeElement;
      if (srActive && srActive !== el) return isEditable(srActive);
      return false;
    };

    const isModalOpen = () => (
      document.querySelector('.auth-backdrop[data-open="true"], .hfb-backdrop[data-open="true"], .ai-fb-backdrop[data-open="true"]') !== null
    );

    const clickDir = (dir) => {
      const btn = document.querySelector(`#drift .neighbour[data-dir="${dir}"] .go:not(:disabled)`);
      if (btn) btn.click();
    };
    const refreshDir = (dir) => {
      const btn = document.querySelector(`#drift .neighbour[data-dir="${dir}"] .again:not(:disabled)`);
      if (btn) {
        btn.click();
        showToast(`Refreshing ${dir}`);
      }
    };

    window.addEventListener('keydown', (ev) => {
      const active = document.activeElement;

      // Guard: never let Enter accidentally open a new tab/window from an external link
      if (ev.key === 'Enter' && active && active.tagName === 'A' && active.target === '_blank') {
        ev.preventDefault();
        active.blur();
        return;
      }

      if (isModalOpen() || isEditable(active) || ev.isComposing) return;

      const view = document.body.dataset.view;
      const key = ev.key.toLowerCase();

      // Ctrl+Z / Cmd+Z -> Go back in the trail
      if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && key === 'z') {
        const dots = document.querySelectorAll('#trail ol li button, #trail ol li a');
        if (dots.length >= 2) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          dots[dots.length - 2].click();
          return;
        }
        if (view === 'drift') {
          ev.preventDefault();
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
          return;
        }
      }

      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

      // 1 / 2 / 3 / 4 -> Switch main tabs (Drift, Cosmos, Trails, Keep)
      if (!ev.shiftKey) {
        if (ev.key === '1') { ev.preventDefault(); ev.stopImmediatePropagation(); document.querySelector('.dock [data-view="drift"]')?.click(); return; }
        if (ev.key === '2') { ev.preventDefault(); ev.stopImmediatePropagation(); document.querySelector('.dock [data-view="cosmos"]')?.click(); return; }
        if (ev.key === '3') { ev.preventDefault(); ev.stopImmediatePropagation(); document.querySelector('.dock [data-view="trails"]')?.click(); return; }
        if (ev.key === '4') {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          document.querySelector('.dock .keep')?.click();
          setTimeout(() => document.getElementById('thought')?.focus(), 80);
          return;
        }
      }

      // Z -> Share (opens ASCII dossier Share card)
      if (key === 'z' && !ev.shiftKey) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        document.getElementById('ai-top-share')?.click();
        return;
      }

      // / -> Focus Search bar (Trails or Cosmos)
      if (ev.key === '/') {
        const trailSearch = document.getElementById('trails')?.shadowRoot?.querySelector('#sQuickSearch');
        if (view === 'trails' && trailSearch) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          trailSearch.focus();
          return;
        }
        const cosmosSearch = document.getElementById('cosmos-head')?.shadowRoot?.querySelector('input[type="search"], input[type="text"]');
        if (view === 'cosmos' && cosmosSearch) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          cosmosSearch.focus();
          return;
        }
      }

      // Drift shortcuts:
      //  - WASD & Arrow keys: move in 4 directions
      //  - Shift + WASD / Shift + Arrow: refresh that individual direction
      //  - R: refresh all 4 directions
      //  - Q: Read more
      //  - T: first time saves trail; after that adds current keep to active trail
      //  - Shift + T: Save as NEW trail
      if (view === 'drift') {
        const dirMap = {
          w: 'deeper', arrowup: 'deeper',
          a: 'kin', arrowleft: 'kin',
          d: 'stranger', arrowright: 'stranger',
          s: 'closer', arrowdown: 'closer',
        };
        const dir = dirMap[key];
        if (dir) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          if (ev.shiftKey) refreshDir(dir);
          else clickDir(dir);
          return;
        }

        if (key === 'r' && !ev.shiftKey) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          const refAll = document.getElementById('refresh-all');
          if (refAll && !refAll.hidden) {
            refAll.click();
          } else {
            document.querySelectorAll('#drift .neighbour .again:not(:disabled)').forEach((b) => b.click());
          }
          showToast('Refreshing directions');
          return;
        }

        if (key === 'q' && !ev.shiftKey) {
          const rm = document.getElementById('read-more');
          if (rm && !rm.hidden) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            rm.click();
          }
          return;
        }

        if (key === 't') {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          if (ev.shiftKey) {
            // Shift + T -> Save as NEW trail
            if (keepTrailBtn && !keepTrailBtn.hidden) {
              hasSavedTrail = true;
              keepTrailBtn.click();
            } else {
              const seq = document.getElementById('sequence');
              if (seq) { seq.click(); hasSavedTrail = true; showToast('Saved as new trail'); syncTrailLabels(); }
            }
          } else {
            // T -> First time saves trail; after that adds current keep to active trail
            if (!hasSavedTrail && keepTrailBtn && !keepTrailBtn.hidden) {
              keepTrailBtn.click();
            } else {
              const seq = document.getElementById('sequence');
              if (seq) {
                seq.click();
                hasSavedTrail = true;
                showToast(seq.textContent.trim() === 'In trail' ? 'Added to trail' : 'Removed from trail');
                syncTrailLabels();
              }
            }
          }
          return;
        }
      }
    }, true);
  }

  function initSkipIntroToKeep() {
    const redirectIfArrive = () => {
      if (document.body.dataset.view === 'arrive' || location.hash === '#arrive') {
        const keepNavBtn = document.querySelector('.dock [data-view="keep"]');
        if (keepNavBtn) {
          keepNavBtn.click();
        } else {
          document.body.dataset.view = 'keep';
          try { history.replaceState(null, '', '#keep'); } catch {}
        }
      }
    };
    new MutationObserver(redirectIfArrive).observe(document.body, {
      attributes: true,
      attributeFilter: ['data-view'],
    });
    window.addEventListener('hashchange', redirectIfArrive);
    redirectIfArrive();
    setTimeout(redirectIfArrive, 50);
    setTimeout(redirectIfArrive, 250);
  }

  function initCosmosSearchIcon() {
    if (document.getElementById('ai-cosmos-rail')) return;

    const rail = document.createElement('aside');
    rail.id = 'ai-cosmos-rail';
    rail.setAttribute('aria-label', 'Cosmos controls');
    rail.innerHTML = `
      <svg class="ai-rail-shell" width="340" height="280" viewBox="0 0 340 280" aria-hidden="true">
        <defs>
          <linearGradient id="ai-rail-glass-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="rgba(10,11,17,0.34)"/>
            <stop offset="50%" stop-color="rgba(7,8,13,0.44)"/>
            <stop offset="100%" stop-color="rgba(4,5,9,0.56)"/>
          </linearGradient>
          <linearGradient id="ai-rail-glass-rim" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.92)"/>
            <stop offset="14%" stop-color="rgba(255,255,255,0.34)"/>
            <stop offset="50%" stop-color="rgba(255,255,255,0.09)"/>
            <stop offset="86%" stop-color="rgba(255,255,255,0.28)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0.78)"/>
          </linearGradient>
          <g id="ai-rail-union">
            <rect class="s-rail" x="0" y="0" width="54" height="204" rx="27"/>
            <path class="s-neck" d=""/>
            <rect class="s-panel" x="68" y="0" width="0" height="0" rx="22"/>
          </g>
          <mask id="ai-rail-body-mask" maskUnits="userSpaceOnUse" x="-40" y="-80" width="460" height="460">
            <use href="#ai-rail-union" fill="#fff"/>
          </mask>
          <mask id="ai-rail-rim-mask" maskUnits="userSpaceOnUse" x="-40" y="-80" width="460" height="460">
            <rect x="-40" y="-80" width="460" height="460" fill="#fff"/>
            <use href="#ai-rail-union" fill="#000"/>
          </mask>
        </defs>
        <g class="shell-rim" mask="url(#ai-rail-rim-mask)">
          <use href="#ai-rail-union"/>
        </g>
        <rect class="shell-body-rect" x="-40" y="-80" width="460" height="460" mask="url(#ai-rail-body-mask)"/>
      </svg>
      <div class="ai-rail-pill" role="tablist" aria-orientation="vertical">
        <div class="ai-rail-thumb" aria-hidden="true"></div>
        <button type="button" class="ai-rail-btn" data-tab="distance" aria-label="Distance">
          <svg viewBox="0 0 13 13" width="18" height="18" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 1h5v1H4zM2 2h2v1H2zM9 2h2v1H9zM2 3h1v1H2zM10 3h1v1h-1zM1 4h1v5H1zM11 4h1v5h-1zM2 9h1v1H2zM10 9h1v1h-1zM2 10h2v1H2zM9 10h2v1H9zM4 11h5v1H4zM5 4h3v1H5zM4 5h1v3H4zM8 5h1v3H8zM5 8h3v1H5zM6 6h1v1H6z"/></svg>
          <span class="ai-rail-dot"></span>
        </button>
        <button type="button" class="ai-rail-btn" data-tab="show" aria-label="Filter by type">
          <svg viewBox="0 0 13 13" width="18" height="18" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 2h2v1H1zM3 1h3v3H3zM6 2h6v1H6zM1 6h6v1H1zM7 5h3v3H7zM10 6h2v1h-2zM1 10h3v1H1zM4 9h3v3H4zM7 10h5v1H7z"/></svg>
          <span class="ai-rail-dot"></span>
        </button>
        <button type="button" class="ai-rail-btn" data-tab="when" aria-label="Sort by time">
          <svg viewBox="0 0 13 13" width="18" height="18" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M2 1h9v1H2zM3 2h1v2H3zM9 2h1v2H9zM4 4h1v1H4zM8 4h1v1H8zM5 5h1v1H5zM7 5h1v1H7zM6 6h1v1H6zM5 7h1v1H5zM7 7h1v1H7zM4 8h1v1H4zM8 8h1v1H8zM3 9h1v2H3zM9 9h1v2H9zM5 10h3v1H5zM2 11h9v1H2z"/></svg>
          <span class="ai-rail-dot"></span>
        </button>
        <button type="button" class="ai-rail-btn" data-tab="search" aria-label="Search cosmos">
          <svg viewBox="0 0 13 13" width="18" height="18" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 1h4v1H4zM3 2h1v1H3zM8 2h1v1H8zM2 3h1v4H2zM9 3h1v4H9zM3 7h1v1H3zM8 7h1v1H8zM4 8h4v1H4zM8 8h2v1H8zM9 9h2v1H9zM10 10h2v1h-2zM11 11h1v1h-1z"/></svg>
          <span class="ai-rail-dot"></span>
        </button>
      </div>
      <div class="ai-rail-bridge" aria-hidden="true"></div>
      <div class="ai-rail-pop"></div>
    `;
    document.body.appendChild(rail);

    const pill = rail.querySelector('.ai-rail-pill');
    const thumb = rail.querySelector('.ai-rail-thumb');
    const btns = [...rail.querySelectorAll('.ai-rail-btn')];
    const pop = rail.querySelector('.ai-rail-pop');
    const sRails = [...rail.querySelectorAll('#ai-rail-union .s-rail')];
    const sNeck = rail.querySelector('#ai-rail-union .s-neck');
    const sPanels = [...rail.querySelectorAll('#ai-rail-union .s-panel')];

    const PX = {
      all: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M6 1h1v2H6zM5 3h3v2H5zM1 6h11v1H1zM3 5h7v3H3zM5 8h3v2H5zM6 10h1v2H6z"/></svg>',
      passage: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M2 2h9v1H2zM2 5h9v1H2zM2 8h7v1H2zM2 11h5v1H2z"/></svg>',
      scene: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M1 2h11v1H1zM1 3h1v7H1zM11 3h1v7h-1zM1 10h11v1H1zM3 4h1v1H3zM9 4h1v1H9zM5 5h1v3H5zM6 6h2v1H6zM3 8h1v1H3zM9 8h1v1H9z"/></svg>',
      dialogue: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M2 2h9v1H2zM1 3h1v5H1zM11 3h1v5h-1zM4 5h1v1H4zM6 5h1v1H6zM8 5h1v1H8zM2 8h2v1H2zM6 8h5v1H6zM3 9h2v1H3zM3 10h1v1H3z"/></svg>',
      moment: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M6 1h1v2H6zM2 2h1v1H2zM10 2h1v1h-1zM4 4h5v1H4zM3 5h7v3H3zM4 8h5v1H4zM1 6h1v1H1zM11 6h1v1h-1zM2 10h1v1H2zM10 10h1v1h-1zM6 10h1v2H6z"/></svg>',
      concept: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M4 1h5v1H4zM3 2h1v2H3zM9 2h1v2H9zM2 4h1v3H2zM10 4h1v3h-1zM3 7h1v1H3zM9 7h1v1H9zM4 8h5v1H4zM5 9h3v1H5zM4 11h5v1H4z"/></svg>',
      time: '<svg viewBox="0 0 13 13" width="15" height="15" fill="currentColor" shape-rendering="crispEdges"><path d="M4 1h5v1H4zM2 2h2v1H2zM9 2h2v1H9zM1 4h1v5H1zM11 4h1v5h-1zM2 10h2v1H2zM9 10h2v1H9zM4 11h5v1H4zM6 3h1v4H6zM7 6h2v1H7z"/></svg>',
    };

    let openTab = null;
    let leaveTimer = 0;

    // 60fps fluid spring state for thumb + panel + seamless liquid neck
    const S = {
      open: 0, tOpen: 0,
      thumbX: 6, tThumbX: 6,
      thumbY: 12, tThumbY: 12,
      neckY: 33, tNeckY: 33,
      pY: 0, tPY: 0,
      pW: 232, tPW: 232,
      pH: 120, tPH: 120,
      raf: 0, lastT: 0,
    };

    const getState = () => (typeof window.__AI_COSMOS?.getState === 'function'
      ? window.__AI_COSMOS.getState()
      : { distance: document.body.dataset.distance || 'regions', show: 'all', when: 'all', search: '' });

    const drawShell = () => {
      const rw = pill.offsetWidth || 54;
      const rh = pill.offsetHeight || 246;
      const rr = rw / 2;

      for (const el of sRails) {
        el.setAttribute('width', rw.toFixed(1));
        el.setAttribute('height', rh.toFixed(1));
        el.setAttribute('rx', rr.toFixed(1));
      }

      thumb.style.transform = `translate3d(${S.thumbX.toFixed(2)}px, ${S.thumbY.toFixed(2)}px, 0)`;

      const op = S.open;
      if (op < 0.008) {
        for (const el of sPanels) { el.setAttribute('width', '0'); el.setAttribute('height', '0'); }
        if (sNeck) sNeck.setAttribute('d', '');
        pop.style.opacity = '0';
        pop.style.transform = `translate3d(-14px, ${S.pY.toFixed(1)}px, 0) scale(0.94)`;
        return;
      }

      const gap = 14;
      const px = rw + gap * op - (1 - op) * 18;
      const pw = S.pW * (0.86 + 0.14 * op);
      const ph = Math.max(96, S.pH) * (0.88 + 0.12 * op);
      const py = S.pY + (Math.max(96, S.pH) - ph) * 0.5;
      const pr = Math.min(20, ph * 0.36);

      for (const el of sPanels) {
        el.setAttribute('x', px.toFixed(1));
        el.setAttribute('y', py.toFixed(1));
        el.setAttribute('width', Math.max(0, pw).toFixed(1));
        el.setAttribute('height', Math.max(0, ph).toFixed(1));
        el.setAttribute('rx', pr.toFixed(1));
      }

      // True C1 liquid neck centered DEAD-ON the hovered icon's midpoint (follows rail cap contour at top/bottom)
      const railX = (y) => {
        if (y < rr) return rr + Math.sqrt(Math.max(0, rr * rr - (rr - y) * (rr - y)));
        if (y > rh - rr) return rr + Math.sqrt(Math.max(0, rr * rr - (y - (rh - rr)) * (y - (rh - rr))));
        return rw;
      };
      const half = 9 * op;
      const flare = 12 * op;
      const cy = Math.max(py + pr + half, Math.min(py + ph - pr - half, S.neckY));
      const yTop = cy - half;
      const yBot = cy + half;
      const ytOut = Math.max(6, yTop - flare);
      const ybOut = Math.min(rh - 6, yBot + flare);
      const rxTop = railX(ytOut);
      const rxBot = railX(ybOut);

      if (px > rw - 1) {
        const bodyD = `M ${(rxTop - 6).toFixed(1)} ${ytOut.toFixed(1)} L ${rxTop.toFixed(1)} ${ytOut.toFixed(1)} C ${rw.toFixed(1)} ${yTop.toFixed(1)} ${px.toFixed(1)} ${yTop.toFixed(1)} ${px.toFixed(1)} ${ytOut.toFixed(1)} L ${(px + 4).toFixed(1)} ${ytOut.toFixed(1)} L ${(px + 4).toFixed(1)} ${ybOut.toFixed(1)} L ${px.toFixed(1)} ${ybOut.toFixed(1)} C ${px.toFixed(1)} ${yBot.toFixed(1)} ${rw.toFixed(1)} ${yBot.toFixed(1)} ${rxBot.toFixed(1)} ${ybOut.toFixed(1)} L ${(rxBot - 6).toFixed(1)} ${ybOut.toFixed(1)} Z`;
        if (sNeck) sNeck.setAttribute('d', bodyD);
      } else {
        if (sNeck) sNeck.setAttribute('d', '');
      }

      pop.style.left = `${(rw + gap).toFixed(1)}px`;
      pop.style.opacity = Math.max(0, (op - 0.18) / 0.82).toFixed(3);
      pop.style.transform = `translate3d(${((op - 1) * 14).toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${(0.95 + 0.05 * op).toFixed(3)})`;
    };

    const tick = (now) => {
      S.raf = 0;
      const dt = Math.min(0.05, Math.max(0.004, (now - (S.lastT || now)) / 1000));
      S.lastT = now;
      const kFast = 1 - Math.exp(-dt * 19);
      const kMed = 1 - Math.exp(-dt * 15);

      S.open += (S.tOpen - S.open) * kMed;
      S.thumbX += (S.tThumbX - S.thumbX) * kFast;
      S.thumbY += (S.tThumbY - S.thumbY) * kFast;
      S.neckY += (S.tNeckY - S.neckY) * kFast;
      S.pY += (S.tPY - S.pY) * kMed;
      S.pW += (S.tPW - S.pW) * kMed;
      S.pH += (S.tPH - S.pH) * kMed;

      drawShell();

      const err = Math.abs(S.tOpen - S.open) * 60 + Math.abs(S.tThumbX - S.thumbX) + Math.abs(S.tThumbY - S.thumbY) + Math.abs(S.tNeckY - S.neckY) + Math.abs(S.tPY - S.pY) + Math.abs(S.tPW - S.pW) + Math.abs(S.tPH - S.pH);
      if (err > 0.25) S.raf = requestAnimationFrame(tick);
      else {
        S.open = S.tOpen; S.thumbX = S.tThumbX; S.thumbY = S.tThumbY; S.neckY = S.tNeckY;
        S.pY = S.tPY; S.pW = S.tPW; S.pH = S.tPH;
        drawShell();
      }
    };

    const kick = () => {
      if (!S.raf) {
        S.lastT = performance.now();
        S.raf = requestAnimationFrame(tick);
      }
    };

    const aimAtTab = (tab) => {
      if (!tab) {
        btns.forEach((b) => b.classList.remove('active'));
        thumb.classList.remove('is-shown');
        kick();
        return;
      }
      const idx = btns.findIndex((b) => b.dataset.tab === tab);
      if (idx < 0) {
        btns.forEach((b) => b.classList.remove('active'));
        thumb.classList.remove('is-shown');
        kick();
        return;
      }
      const btn = btns[idx];
      btns.forEach((b) => b.classList.toggle('active', b === btn));
      thumb.classList.add('is-shown');
      const btnW = btn?.offsetWidth || 42;
      const btnH = btn?.offsetHeight || 42;
      const thumbW = thumb.offsetWidth || btnW;
      const thumbH = thumb.offsetHeight || btnH;
      const gap = parseFloat(getComputedStyle(pill).gap) || 6;
      const padT = parseFloat(getComputedStyle(pill).paddingTop) || 12;
      const padL = parseFloat(getComputedStyle(pill).paddingLeft) || 6;
      const bx = btn && btn.offsetWidth ? btn.offsetLeft : padL;
      const by = btn && btn.offsetHeight ? btn.offsetTop : (padT + idx * (btnH + gap));
      S.tThumbX = bx + (btnW - thumbW) * 0.5;
      S.tThumbY = by + (btnH - thumbH) * 0.5;
      S.tNeckY = by + btnH * 0.5;
      if (S.open < 0.01 && !S.raf) {
        S.thumbX = S.tThumbX;
        S.thumbY = S.tThumbY;
      }

      const rh = pill.offsetHeight || 210;
      const pw = Math.max(226, pop.offsetWidth || 236);
      const ph = Math.max(96, pop.offsetHeight || 110);
      S.tPW = pw;
      S.tPH = ph;
      // Align panel midpoint directly to the hovered icon's midpoint
      const idealY = S.tNeckY - ph * 0.5;
      S.tPY = Math.max(-44, Math.min(rh - ph + 44, idealY));
      if (S.open < 0.05) {
        S.pY = S.tPY;
        S.pW = S.tPW;
        S.pH = S.tPH;
        S.neckY = S.tNeckY;
      }
      kick();
    };

    const wireOptPill = () => {
      const list = pop.querySelector('.ai-rail-opts');
      const opts = [...pop.querySelectorAll('.ai-rail-opt')];
      if (!list || !opts.length) return;
      let pillBg = list.querySelector('.ai-opt-pill');
      if (!pillBg) {
        pillBg = document.createElement('div');
        pillBg.className = 'ai-opt-pill';
        list.prepend(pillBg);
      }
      const moveOptPill = (el) => {
        if (!el) { pillBg.style.opacity = '0'; return; }
        pillBg.style.opacity = '1';
        pillBg.style.height = `${el.offsetHeight}px`;
        pillBg.style.transform = `translateY(${el.offsetTop}px)`;
      };
      const initial = list.querySelector('.ai-rail-opt.selected');
      if (initial) requestAnimationFrame(() => moveOptPill(initial));
      opts.forEach((opt) => {
        opt.addEventListener('pointerenter', () => moveOptPill(opt));
      });
      list.addEventListener('pointerleave', () => {
        const sel = list.querySelector('.ai-rail-opt.selected');
        moveOptPill(sel || null);
      });
    };

    const syncDots = () => {
      const st = getState();
      rail.querySelector('[data-tab="distance"]')?.classList.toggle('has-filter', st.distance && st.distance !== 'regions');
      rail.querySelector('[data-tab="show"]')?.classList.toggle('has-filter', st.show && st.show !== 'all');
      rail.querySelector('[data-tab="when"]')?.classList.toggle('has-filter', st.when && st.when !== 'all');
      rail.querySelector('[data-tab="search"]')?.classList.toggle('has-filter', Boolean(st.search));
    };

    const closePop = () => {
      clearTimeout(leaveTimer);
      openTab = null;
      S.tOpen = 0;
      rail.classList.remove('is-open');
      aimAtTab(null);
      syncDots();
    };

    const showTab = (tab, autoFocusSearch = false) => {
      clearTimeout(leaveTimer);
      if (openTab === tab && S.tOpen === 1) {
        if (tab === 'search' && autoFocusSearch) pop.querySelector('#ai-rail-search-input')?.focus();
        aimAtTab(tab);
        return;
      }
      openTab = tab;
      S.tOpen = 1;
      rail.classList.add('is-open');
      renderPop(tab, autoFocusSearch);
      requestAnimationFrame(() => aimAtTab(tab));
      syncDots();
    };

    const renderPop = (tab, autoFocusSearch = false) => {
      const st = getState();
      if (tab === 'distance') {
        const val = typeof st.zoom === 'number' && Number.isFinite(st.zoom)
          ? Math.max(0, Math.min(2, st.zoom))
          : (st.distance === 'words' ? 2 : st.distance === 'titles' ? 1 : 0);
        const fmtMag = (v) => {
          const m = 1.4 * Math.pow(4.4 / 1.4, Math.max(0, Math.min(2, v)) / 2);
          return `${m.toFixed(1)}×`;
        };
        pop.innerHTML = `<div class="ai-rail-pop-inner">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <p class="ai-rail-title" style="margin:0;">Distance</p>
            <span class="ai-rail-zoom-mag" style="font:500 11px/1 ui-monospace,'SF Mono',Menlo,monospace;color:rgb(var(--pink, 240 123 180));text-shadow:0 0 10px rgb(var(--pink, 240 123 180) / 0.45);letter-spacing:0.04em;">${fmtMag(val)}</span>
          </div>
          <input class="ai-rail-slider" type="range" min="0" max="2" step="0.005" value="${val.toFixed(3)}" aria-label="Distance" />
          <div class="ai-rail-stops">
            <button type="button" data-d="regions" data-v="0" class="${st.distance === 'regions' ? 'selected' : ''}">Far</button>
            <button type="button" data-d="titles" data-v="1" class="${st.distance === 'titles' ? 'selected' : ''}">Titles</button>
            <button type="button" data-d="words" data-v="2" class="${st.distance === 'words' ? 'selected' : ''}">Words</button>
          </div>
        </div>`;
        const slider = pop.querySelector('.ai-rail-slider');
        const magEl = pop.querySelector('.ai-rail-zoom-mag');
        const stops = [...pop.querySelectorAll('.ai-rail-stops button')];
        const updateStops = (d, v) => {
          stops.forEach((b) => b.classList.toggle('selected', b.dataset.d === d));
          if (magEl && typeof v === 'number') magEl.textContent = fmtMag(v);
        };
        slider.addEventListener('input', () => {
          const v = parseFloat(slider.value) || 0;
          const d = v < 0.55 ? 'regions' : v < 1.35 ? 'titles' : 'words';
          window.__AI_COSMOS?.setDistance(d, v);
          updateStops(d, v);
          syncDots();
        });
        stops.forEach((b) => b.addEventListener('click', () => {
          const v = parseFloat(b.dataset.v);
          slider.value = v.toFixed(3);
          window.__AI_COSMOS?.setDistance(b.dataset.d, v);
          updateStops(b.dataset.d, v);
          syncDots();
        }));
      } else if (tab === 'show') {
        const forms = [
          ['all', 'All', PX.all],
          ['Passage', 'Passage', PX.passage],
          ['Scene', 'Scene', PX.scene],
          ['Dialogue', 'Dialogue', PX.dialogue],
          ['Moment', 'Moment', PX.moment],
          ['Concept', 'Concept', PX.concept],
        ];
        pop.innerHTML = `<div class="ai-rail-pop-inner"><p class="ai-rail-title">Filter by type</p><div class="ai-rail-opts">${forms.map(([v, lbl, ic]) => `<button type="button" class="ai-rail-opt ${String(st.show).toLowerCase() === v.toLowerCase() ? 'selected' : ''}" data-v="${v}">${ic}<span>${lbl}</span></button>`).join('')}</div></div>`;
        pop.querySelectorAll('.ai-rail-opt').forEach((b) => b.addEventListener('click', () => {
          window.__AI_COSMOS?.setShow(b.dataset.v);
          renderPop('show');
          syncDots();
        }));
        wireOptPill();
      } else if (tab === 'when') {
        const times = [
          ['all', 'Any time', PX.all],
          ['week', '1 week', PX.time],
          ['month', '1 month', PX.time],
          ['half', '6 months', PX.time],
        ];
        pop.innerHTML = `<div class="ai-rail-pop-inner"><p class="ai-rail-title">Sort by time</p><div class="ai-rail-opts">${times.map(([v, lbl, ic]) => `<button type="button" class="ai-rail-opt ${st.when === v ? 'selected' : ''}" data-v="${v}">${ic}<span>${lbl}</span></button>`).join('')}</div></div>`;
        pop.querySelectorAll('.ai-rail-opt').forEach((b) => b.addEventListener('click', () => {
          window.__AI_COSMOS?.setWhen(b.dataset.v);
          renderPop('when');
          syncDots();
        }));
        wireOptPill();
      } else if (tab === 'search') {
        pop.innerHTML = `<div class="ai-rail-pop-inner">
          <p class="ai-rail-title">Search cosmos</p>
          <div class="ai-rail-search-row">
            <svg viewBox="0 0 13 13" width="14" height="14" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 1h4v1H4zM3 2h1v1H3zM8 2h1v1H8zM2 3h1v4H2zM9 3h1v4H9zM3 7h1v1H3zM8 7h1v1H8zM4 8h4v1H4zM8 8h2v1H8zM9 9h2v1H9zM10 10h2v1h-2zM11 11h1v1h-1z"/></svg>
            <input type="search" id="ai-rail-search-input" placeholder="Search traces…" value="${(st.search || '').replace(/"/g, '&quot;')}" autocomplete="off" />
            <button type="button" class="ai-rail-search-clear" aria-label="Clear" ${st.search ? '' : 'hidden'}>×</button>
          </div>
        </div>`;
        const inp = pop.querySelector('#ai-rail-search-input');
        const clr = pop.querySelector('.ai-rail-search-clear');
        const apply = (val) => {
          clr.hidden = !String(val || '').trim();
          window.__AI_COSMOS?.setSearch(val);
          syncDots();
        };
        inp.addEventListener('input', () => apply(inp.value));
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Escape') {
            ev.stopPropagation();
            inp.value = '';
            apply('');
            closePop();
          }
        });
        clr.addEventListener('click', () => {
          inp.value = '';
          apply('');
          inp.focus();
        });
        if (autoFocusSearch) requestAnimationFrame(() => inp.focus());
      }
    };

    const moveThumb = (tab) => aimAtTab(tab);

    const scheduleClose = () => {
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => {
        const active = document.activeElement;
        if (active && rail.contains(active) && active.tagName === 'INPUT') return;
        closePop();
      }, 200);
    };

    rail.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType !== 'touch') clearTimeout(leaveTimer);
    });
    rail.addEventListener('pointerleave', (ev) => {
      if (ev.pointerType !== 'touch') scheduleClose();
    });

    btns.forEach((btn) => {
      btn.addEventListener('pointerenter', (ev) => {
        if (ev.pointerType === 'touch') return;
        showTab(btn.dataset.tab, false);
      });
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const tab = btn.dataset.tab;
        if (openTab === tab && ev.pointerType === 'touch') {
          closePop();
          return;
        }
        showTab(tab, tab === 'search');
      });
    });

    document.addEventListener('pointerdown', (ev) => {
      if (openTab && !ev.target.closest?.('#ai-cosmos-rail')) closePop();
    });
    document.addEventListener('keydown', (ev) => {
      if (document.body.dataset.view !== 'cosmos') return;
      if (ev.key === '/' && !ev.target.closest?.('input, textarea')) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        showTab('search', true);
      } else if (ev.key === 'Escape' && openTab) {
        closePop();
      }
    }, true);

    window.addEventListener('ai:cosmos-zoom', (ev) => {
      const z = ev?.detail?.zoom;
      const d = ev?.detail?.distance;
      if (openTab === 'distance' && typeof z === 'number') {
        const slider = pop.querySelector('.ai-rail-slider');
        const magEl = pop.querySelector('.ai-rail-zoom-mag');
        if (slider && !slider.matches(':active')) slider.value = z.toFixed(3);
        if (magEl) {
          const m = 1.4 * Math.pow(4.4 / 1.4, Math.max(0, Math.min(2, z)) / 2);
          magEl.textContent = `${m.toFixed(1)}×`;
        }
        if (d) pop.querySelectorAll('.ai-rail-stops button').forEach((b) => b.classList.toggle('selected', b.dataset.d === d));
      }
      syncDots();
    });

    new MutationObserver(() => {
      syncDots();
      if (document.body.dataset.view !== 'cosmos' && openTab) closePop();
      if (document.body.dataset.view === 'cosmos' && !openTab) moveThumb(null);
    }).observe(document.body, { attributes: true, attributeFilter: ['data-view', 'data-distance'] });

    moveThumb(null);
    syncDots();
  }

  /* ── Interactive Keep Meadow Grass: Forward Pointer Hover & Tap Ripples Through #keeping to GlyphMeadow ── */
  function initInteractiveMeadowGrass() {
    const getMeadowEl = () => document.querySelector('.meadow > div');
    const isInteractiveUI = (el) => Boolean(el?.closest?.('input, textarea, button, a, select, .dock, header, .keep-type-dd, .auth-backdrop, #ai-holo-share'));

    const forward = (type, ev) => {
      if (document.body.dataset.view !== 'keep') return;
      const target = getMeadowEl();
      if (!target) return;
      try {
        target.dispatchEvent(new PointerEvent(type, {
          clientX: ev.clientX || 0,
          clientY: ev.clientY || 0,
          pointerId: ev.pointerId ?? 1,
          pointerType: ev.pointerType || 'mouse',
          bubbles: false,
          cancelable: false,
        }));
      } catch {}
    };

    window.addEventListener('pointermove', (ev) => {
      forward('pointermove', ev);
    }, { passive: true });

    window.addEventListener('pointerdown', (ev) => {
      if (isInteractiveUI(ev.target)) return;
      forward('pointerdown', ev);
    }, { passive: true });

    window.addEventListener('pointerup', (ev) => {
      if (isInteractiveUI(ev.target)) return;
      forward('pointerup', ev);
    }, { passive: true });

    const relax = (ev) => forward('pointerleave', ev || {});
    window.addEventListener('pointerleave', relax, { passive: true });
    window.addEventListener('blur', relax, { passive: true });
  }

  /* ── Trails Nano-Mech Living ASCII Morphing Lattice (self-reformatting geometric shapes) ── */
  function initTrailsNanoAscii() {
    if (document.getElementById('ai-trails-nano')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'ai-trails-nano';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const RAMP = ' .·:-=+*#%@░▒▓◈';
    const SHAPES = [
      { name: 'GYRO_CORE', fn: (nx, ny, t) => {
        const r = Math.hypot(nx, ny);
        const a = Math.atan2(ny, nx);
        const ring1 = Math.exp(-Math.pow((r - 0.56 - Math.sin(t * 0.9) * 0.05) * 9.5, 2));
        const ring2 = Math.exp(-Math.pow((r - 0.31 + Math.cos(t * 1.1) * 0.04) * 11, 2));
        const spokes = Math.pow(Math.max(0, Math.cos(a * 6 + t * 0.7)), 8) * (r < 0.72 ? 0.85 : 0);
        const core = Math.exp(-r * r * 18) * (0.7 + 0.3 * Math.sin(t * 2.2));
        return Math.min(1, ring1 * 0.9 + ring2 * 0.85 + spokes * 0.7 + core);
      }},
      { name: 'NANO_HEX', fn: (nx, ny, t) => {
        const sx = nx * 4.2 + Math.sin(t * 0.35) * 0.6;
        const sy = ny * 4.2 + Math.cos(t * 0.28) * 0.6;
        const qx = Math.abs((sx % 1 + 1) % 1 - 0.5);
        const qy = Math.abs((sy % 1 + 1) % 1 - 0.5);
        const hex = Math.max(qx * 0.866 + qy * 0.5, qy);
        const edge = Math.exp(-Math.pow((hex - 0.38) * 14, 2));
        const wave = 0.5 + 0.5 * Math.sin(Math.hypot(nx, ny) * 6 - t * 1.9);
        return Math.min(1, edge * (0.45 + 0.55 * wave));
      }},
      { name: 'HELIX_SWARM', fn: (nx, ny, t) => {
        const y1 = Math.sin(nx * 4.6 + t * 1.35) * 0.36;
        const y2 = Math.sin(nx * 4.6 + t * 1.35 + Math.PI) * 0.36;
        const s1 = Math.exp(-Math.pow((ny - y1) * 10, 2));
        const s2 = Math.exp(-Math.pow((ny - y2) * 10, 2));
        const rung = (Math.abs(Math.sin(nx * 13.8 + t * 1.35)) > 0.92 && Math.abs(ny) < Math.abs(y1) + 0.04) ? 0.65 : 0;
        return Math.min(1, s1 * 0.95 + s2 * 0.9 + rung);
      }},
      { name: 'IRIS_APERTURE', fn: (nx, ny, t) => {
        const rot = t * 0.42;
        const rx = nx * Math.cos(rot) - ny * Math.sin(rot);
        const ry = nx * Math.sin(rot) + ny * Math.cos(rot);
        const d = Math.abs(rx) + Math.abs(ry);
        const pulse = 0.55 + Math.sin(t * 1.1) * 0.14;
        const b1 = Math.exp(-Math.pow((d - pulse) * 11, 2));
        const b2 = Math.exp(-Math.pow((d - pulse * 0.52) * 13, 2));
        const b3 = Math.exp(-Math.pow((d - pulse * 1.48) * 9, 2)) * 0.7;
        return Math.min(1, b1 + b2 * 0.85 + b3);
      }},
      { name: 'MECH_LATTICE', fn: (nx, ny, t) => {
        const gx = Math.abs(Math.sin(nx * 5.2 + t * 0.55));
        const gy = Math.abs(Math.sin(ny * 5.2 - t * 0.45));
        const grid = Math.pow(gx, 14) + Math.pow(gy, 14);
        const node = Math.pow(gx * gy, 6) * (0.7 + 0.3 * Math.sin(t * 2.5 + nx * 3 + ny * 3));
        const sweep = Math.exp(-Math.pow((nx + ny - Math.sin(t * 0.7) * 1.1) * 5, 2)) * 0.55;
        return Math.min(1, grid * 0.65 + node * 1.1 + sweep);
      }},
    ];

    let W = 0, H = 0, dpr = 1, cols = 0, rows = 0;
    const CELL_X = 13, CELL_Y = 18;
    let mx = -9999, my = -9999;
    let scrollPhase = 0;
    let running = false, rafId = 0, lastFrame = 0;
    let lastShapeName = '';

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      cols = Math.ceil(W / CELL_X) + 1;
      rows = Math.ceil(H / CELL_Y) + 1;
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    window.addEventListener('pointerleave', () => { mx = -9999; my = -9999; }, { passive: true });

    const syncHud = (shapeName, t) => {
      const root = document.getElementById('trails')?.shadowRoot;
      const shead = root?.querySelector('.shead');
      if (!shead) return;
      let hud = root.querySelector('.ai-nano-hud');
      if (!hud) {
        hud = document.createElement('div');
        hud.className = 'ai-nano-hud';
        hud.innerHTML = '<span class="nano-label"></span><span class="nano-glyphs"></span>';
        shead.appendChild(hud);
      }
      if (shapeName !== lastShapeName) {
        lastShapeName = shapeName;
        const lbl = hud.querySelector('.nano-label');
        if (lbl) lbl.textContent = `NANO::${shapeName}`;
      }
      const g = hud.querySelector('.nano-glyphs');
      if (g) {
        const bars = '░▒▓◈▓▒░';
        const shift = Math.floor(t * 4) % bars.length;
        g.textContent = bars.slice(shift) + bars.slice(0, shift);
      }
    };

    const draw = (now) => {
      if (!running) { rafId = 0; return; }
      rafId = requestAnimationFrame(draw);
      if (document.hidden || now - lastFrame < 58) return;
      lastFrame = now;

      const t = now * 0.001;
      const cycle = t / 5.2;
      const idxA = Math.floor(cycle) % SHAPES.length;
      const idxB = (idxA + 1) % SHAPES.length;
      const frac = cycle - Math.floor(cycle);
      const rawMix = frac > 0.62 ? (frac - 0.62) / 0.38 : 0;
      const mix = rawMix * rawMix * (3 - 2 * rawMix);

      const stripWrap = document.getElementById('trails')?.shadowRoot?.querySelector('.stripwrap');
      if (stripWrap) scrollPhase += ((stripWrap.scrollLeft * 0.0018) - scrollPhase) * 0.15;

      syncHud(mix > 0.5 ? SHAPES[idxB].name : SHAPES[idxA].name, t);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const aspect = W / Math.max(1, H);
      const sA = SHAPES[idxA].fn;
      const sB = SHAPES[idxB].fn;

      for (let r = 0; r < rows; r++) {
        const py = r * CELL_Y + CELL_Y * 0.5;
        const ny = (py / H) * 2 - 1;
        for (let c = 0; c < cols; c++) {
          const px = c * CELL_X + CELL_X * 0.5;
          const nx = ((px / W) * 2 - 1) * Math.min(1.65, aspect) + scrollPhase * 0.35;

          const jitter = Math.sin(r * 12.7 + c * 31.3 + t * 9) * mix * (1 - mix) * 0.35;
          const vA = sA(nx + jitter, ny - jitter, t);
          const vB = sB(nx - jitter, ny + jitter, t);
          let v = vA * (1 - mix) + vB * mix;

          const md = Math.hypot(px - mx, py - my);
          const hoverBoost = md < 150 ? Math.pow(1 - md / 150, 2) * 0.85 : 0;
          v = Math.min(1, v + hoverBoost);

          if (v < 0.14) continue;
          const gi = Math.min(RAMP.length - 1, Math.floor(v * (RAMP.length - 1)));
          const ch = RAMP[gi];
          if (ch === ' ') continue;

          const warm = 0.5 + 0.5 * Math.sin(nx * 2.1 - ny * 1.4 + t * 0.65);
          const cr = Math.round(90 + (242 - 90) * warm);
          const cg = 166;
          const cb = Math.round(242 + (90 - 242) * warm);
          const alpha = Math.min(0.68, (v - 0.1) * 0.48 + hoverBoost * 0.45);

          ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(2)})`;
          ctx.fillText(ch, px, py);
        }
      }
    };

    const syncRunning = () => {
      const want = document.body.dataset.view === 'trails';
      if (want && !running) {
        running = true;
        lastFrame = 0;
        rafId = requestAnimationFrame(draw);
      } else if (!want && running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
      }
    };

    syncRunning();
    new MutationObserver(syncRunning).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  function initCosmosUnlockGate() {
    const DRIFT_REQ = 10;
    const TRAIL_REQ = 3;
    const STORAGE_KEY = 'afterimage.driftMoves';
    let overlay = document.getElementById('ai-cosmos-lock');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'ai-cosmos-lock';
      overlay.setAttribute('role', 'status');
      overlay.setAttribute('aria-live', 'polite');
      overlay.innerHTML = `
        <div class="ai-cl-card">
          <div class="ai-cl-star" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3L12 2.5Z"/></svg>
          </div>
          <p class="ai-cl-msg">Cosmos will unlock after you do 10 drifts or save 3 trails.</p>
          <div class="ai-cl-stats"><span id="ai-cl-drifts">0 / 10 drifts</span><span>·</span><span id="ai-cl-trails">0 / 3 trails</span></div>
          <div class="ai-cl-bar"><i id="ai-cl-fill"></i></div>
          <button type="button" class="ai-cl-cta" id="ai-cl-go">Start drifting</button>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelector('#ai-cl-go')?.addEventListener('click', () => {
        const hasNodes = Object.keys(window.__AI?.T || {}).length > 0;
        const targetBtn = document.querySelector(hasNodes ? '.dock [data-view="drift"]' : '.dock [data-view="keep"]');
        targetBtn?.click();
      });
    }

    const getCounts = () => {
      let trails = 0;
      try {
        const seqs = JSON.parse(localStorage.getItem('afterimage.sequences') || '[]');
        if (Array.isArray(seqs)) {
          trails = seqs.filter((s) => Array.isArray(s?.items) && s.items.length > 0).length;
        }
      } catch {}
      let storedDrifts = 0;
      try { storedDrifts = Math.max(0, Number(localStorage.getItem(STORAGE_KEY) || 0) || 0); } catch {}
      const traceCount = Object.keys(window.__AI?.T || {}).length;
      const drifts = Math.max(storedDrifts, traceCount > 1 ? traceCount - 1 : 0);
      return { drifts, trails };
    };

    const syncLock = () => {
      const { drifts, trails } = getCounts();
      const locked = drifts < DRIFT_REQ && trails < TRAIL_REQ;
      document.body.classList.toggle('ai-cosmos-locked', locked);
      const dEl = overlay.querySelector('#ai-cl-drifts');
      const tEl = overlay.querySelector('#ai-cl-trails');
      const fEl = overlay.querySelector('#ai-cl-fill');
      if (dEl) dEl.textContent = `${Math.min(drifts, DRIFT_REQ)} / ${DRIFT_REQ} drifts`;
      if (tEl) tEl.textContent = `${Math.min(trails, TRAIL_REQ)} / ${TRAIL_REQ} trails`;
      if (fEl) {
        const pct = Math.min(100, Math.round(Math.max(drifts / DRIFT_REQ, trails / TRAIL_REQ) * 100));
        fEl.style.width = `${pct}%`;
      }
    };

    let lastSeenNode = '';
    window.addEventListener('ai:node', (ev) => {
      const nid = ev?.detail?.id || '';
      if (nid && lastSeenNode && nid !== lastSeenNode) {
        try {
          const cur = Math.max(0, Number(localStorage.getItem(STORAGE_KEY) || 0) || 0);
          localStorage.setItem(STORAGE_KEY, String(cur + 1));
        } catch {}
      }
      if (nid) lastSeenNode = nid;
      syncLock();
    });

    window.addEventListener('storage', syncLock);
    new MutationObserver(syncLock).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    syncLock();
  }

  function initOnboardingGuide() {
    const DONE_KEY = 'afterimage.guideDone';
    try { localStorage.setItem('afterimage.guided', '1'); } catch {}

    const isTouch = matchMedia('(pointer: coarse)').matches || innerWidth <= 640;
    const STEPS = [
      {
        kicker: '01 · Keep',
        title: 'Start with something that stayed',
        copy: 'Drop a line, film scene, dialogue, or personal moment into Keep something. Everything you type is automatically saved as the first trace of a new trail.',
      },
      {
        kicker: '02 · Drift',
        title: 'Move in four directions',
        copy: isTouch
          ? 'Swipe in any direction and hold until the pixelated star fills up, then release to move.'
          : 'Click any neighbour around your thought — or use your arrow keys — to drift from one idea to the next.',
        compass: [
          ['↑ Deeper', 'The underlying idea or tension'],
          ['↓ Closer', 'A specific scene, work, or moment'],
          ['← Kin', 'Something with the same feeling'],
          ['→ Stranger', 'A surprising leap (tune how far)'],
        ],
      },
      {
        kicker: '03 · Trail',
        title: 'Every step leaves a star',
        copy: 'Your path lights up across the top as you drift. Tap any star to jump back, or hit Save trail to keep the whole sequence together.',
      },
      {
        kicker: '04 · Trails',
        title: 'Browse your Trails',
        copy: 'Slide through your traces like cards, switch to View as a trail for a vertical read, or swipe down (or tap the trails icon) to see all your trails.',
      },
      {
        kicker: '05 · Cosmos',
        title: 'Your map of thoughts',
        copy: 'After 10 drifts or 3 saved trails, Cosmos unlocks — a 3D starfield of everything you’ve kept and found. Zoom from distant clusters right down to individual words.',
      },
    ];

    let modal = document.getElementById('ai-guide-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ai-guide-modal';
      modal.dataset.open = 'false';
      modal.setAttribute('aria-hidden', 'true');
      modal.innerHTML = `
        <div class="ai-gd-card" role="dialog" aria-modal="true" aria-labelledby="ai-gd-title">
          <div class="ai-gd-top">
            <span class="ai-gd-step" id="ai-gd-step">1 / 5</span>
            <button type="button" class="ai-gd-skip" id="ai-gd-skip">Skip</button>
          </div>
          <div class="ai-gd-body" id="ai-gd-body"></div>
          <div class="ai-gd-foot">
            <div class="ai-gd-dots" id="ai-gd-dots" role="tablist" aria-label="Guide steps"></div>
            <div class="ai-gd-nav">
              <button type="button" class="ai-gd-btn" id="ai-gd-prev" hidden>Back</button>
              <button type="button" class="ai-gd-btn primary" id="ai-gd-next">Next</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    let trigger = document.getElementById('ai-guide-trigger');
    if (!trigger) {
      trigger = document.createElement('button');
      trigger.id = 'ai-guide-trigger';
      trigger.type = 'button';
      trigger.textContent = '?';
      trigger.title = 'Quick guide';
      trigger.setAttribute('aria-label', 'Open quick guide');
      document.body.appendChild(trigger);
    }

    const stepEl = modal.querySelector('#ai-gd-step');
    const bodyEl = modal.querySelector('#ai-gd-body');
    const dotsEl = modal.querySelector('#ai-gd-dots');
    const prevBtn = modal.querySelector('#ai-gd-prev');
    const nextBtn = modal.querySelector('#ai-gd-next');
    const skipBtn = modal.querySelector('#ai-gd-skip');

    let idx = 0;

    const renderStep = () => {
      const s = STEPS[idx];
      stepEl.textContent = `${idx + 1} / ${STEPS.length}`;
      bodyEl.innerHTML = `
        <div class="ai-gd-kicker">${s.kicker}</div>
        <h2 class="ai-gd-title" id="ai-gd-title">${s.title}</h2>
        <p class="ai-gd-copy">${s.copy}</p>
        ${s.compass ? `<div class="ai-gd-compass">${s.compass.map(([k, v]) => `<div class="ai-gd-dir"><strong>${k}</strong>${v}</div>`).join('')}</div>` : ''}
      `;
      dotsEl.innerHTML = STEPS.map((_, i) => `<button type="button" class="ai-gd-dot${i === idx ? ' on' : ''}" data-i="${i}" aria-label="Step ${i + 1}"></button>`).join('');
      prevBtn.hidden = idx === 0;
      nextBtn.textContent = idx === STEPS.length - 1 ? 'Start exploring' : 'Next';
    };

    const openGuide = (start = 0) => {
      idx = Math.max(0, Math.min(STEPS.length - 1, start));
      renderStep();
      modal.dataset.open = 'true';
      modal.setAttribute('aria-hidden', 'false');
    };

    const closeGuide = () => {
      modal.dataset.open = 'false';
      modal.setAttribute('aria-hidden', 'true');
      try { localStorage.setItem(DONE_KEY, '1'); } catch {}
    };

    trigger.addEventListener('click', () => openGuide(0));
    skipBtn.addEventListener('click', closeGuide);
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) closeGuide();
    });
    dotsEl.addEventListener('click', (ev) => {
      const d = ev.target.closest('.ai-gd-dot');
      if (!d) return;
      idx = Number(d.dataset.i) || 0;
      renderStep();
    });
    prevBtn.addEventListener('click', () => {
      if (idx > 0) { idx--; renderStep(); }
    });
    nextBtn.addEventListener('click', () => {
      if (idx < STEPS.length - 1) { idx++; renderStep(); }
      else closeGuide();
    });
    document.addEventListener('keydown', (ev) => {
      if (modal.dataset.open !== 'true') return;
      if (ev.key === 'Escape') { ev.preventDefault(); closeGuide(); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); nextBtn.click(); }
      else if (ev.key === 'ArrowLeft' && idx > 0) { ev.preventDefault(); prevBtn.click(); }
    });

    window.__AI_OPEN_GUIDE = () => openGuide(0);

    try {
      if (!localStorage.getItem(DONE_KEY)) {
        setTimeout(() => {
          const authOpen = document.querySelector('.auth-backdrop[data-open="true"]');
          if (!authOpen) openGuide(0);
        }, 650);
      }
    } catch {}
  }

  function initAppDialog() {
    let modal = null;
    let resolvePending = null;
    let prevFocus = null;

    const ensureModal = () => {
      if (modal) return modal;
      modal = document.createElement('div');
      modal.id = 'ai-dialog-modal';
      modal.dataset.open = 'false';
      modal.setAttribute('aria-hidden', 'true');
      modal.innerHTML = `
        <div class="ai-dlg-card" role="alertdialog" aria-modal="true" aria-labelledby="ai-dlg-title" aria-describedby="ai-dlg-msg">
          <h2 class="ai-dlg-title" id="ai-dlg-title"></h2>
          <p class="ai-dlg-msg" id="ai-dlg-msg"></p>
          <div class="ai-dlg-actions">
            <button type="button" class="ai-dlg-btn" id="ai-dlg-cancel">Cancel</button>
            <button type="button" class="ai-dlg-btn primary" id="ai-dlg-ok">OK</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      const finish = (val) => {
        if (modal.dataset.open !== 'true') return;
        modal.dataset.open = 'false';
        modal.setAttribute('aria-hidden', 'true');
        const cb = resolvePending;
        resolvePending = null;
        if (prevFocus?.focus) {
          try { prevFocus.focus({ preventScroll: true }); } catch {}
        }
        prevFocus = null;
        if (cb) cb(val);
      };

      modal.querySelector('#ai-dlg-cancel').addEventListener('click', () => finish(false));
      modal.querySelector('#ai-dlg-ok').addEventListener('click', () => {
        try { window.__AI_HAPTIC?.('tick'); } catch {}
        finish(true);
      });
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) finish(false);
      });
      document.addEventListener('keydown', (ev) => {
        if (modal.dataset.open !== 'true') return;
        if (ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          finish(false);
        }
      }, true);
      return modal;
    };

    const openDialog = ({ title = '', message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, alertOnly = false } = {}) => {
      const m = ensureModal();
      if (resolvePending) {
        const prev = resolvePending;
        resolvePending = null;
        prev(false);
      }
      prevFocus = document.activeElement;
      const tEl = m.querySelector('#ai-dlg-title');
      const pEl = m.querySelector('#ai-dlg-msg');
      const cancelBtn = m.querySelector('#ai-dlg-cancel');
      const okBtn = m.querySelector('#ai-dlg-ok');
      tEl.textContent = title;
      tEl.hidden = !title;
      pEl.textContent = message;
      cancelBtn.textContent = cancelLabel;
      cancelBtn.hidden = Boolean(alertOnly);
      okBtn.textContent = confirmLabel;
      okBtn.className = `ai-dlg-btn ${danger ? 'danger' : 'primary'}`;
      m.dataset.open = 'true';
      m.setAttribute('aria-hidden', 'false');
      try { window.__AI_HAPTIC?.('tick'); } catch {}
      setTimeout(() => (alertOnly || !danger ? okBtn : cancelBtn).focus({ preventScroll: true }), 20);
      return new Promise((resolve) => {
        resolvePending = resolve;
      });
    };

    window.__AI_CONFIRM = (opts) => openDialog({ ...opts, alertOnly: false });
    window.__AI_ALERT = (opts) => openDialog({ confirmLabel: opts?.okLabel || 'OK', ...opts, danger: false, alertOnly: true }).then(() => {});
  }

  function initOfflineSync() {
    const QKEY = 'afterimage.offlineQueue';
    let draining = false;

    window.addEventListener('ai:offline-keep', () => {
      const note = document.getElementById('keep-note');
      if (note) note.textContent = 'Saved offline to your trail — directions will synthesize when you reconnect.';
    });

    const drain = async () => {
      if (draining || !navigator.onLine) return;
      let q = [];
      try { q = JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch {}
      if (!Array.isArray(q) || !q.length) return;
      draining = true;
      try {
        const remaining = [];
        for (const item of q) {
          if (!item?.raw_keep) continue;
          try {
            const res = await origFetch('/api/keeps', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ raw_keep: item.raw_keep, convert: true }),
            });
            if (res.ok) {
              const j = await res.json().catch(() => null);
              if (j?.keep?.keep_id) {
                try {
                  const lt = JSON.parse(localStorage.getItem('afterimage.localTraces') || '{}');
                  delete lt[item.lid];
                  localStorage.setItem('afterimage.localTraces', JSON.stringify(lt));
                } catch {}
                if (j.ui?.T) rememberNodes(j.ui.T);
                window.__AI_SWAP_TRAIL_ITEM?.(item.lid, j.keep.keep_id, item.raw_keep);
                continue;
              }
            }
            remaining.push(item);
          } catch {
            remaining.push(item);
          }
        }
        localStorage.setItem(QKEY, JSON.stringify(remaining));
      } finally {
        draining = false;
      }
    };

    window.addEventListener('online', drain);
    setTimeout(drain, 1800);
  }

  function initInAppReader() {
    let modal = null;
    let activeUrl = '';
    let selectedQuote = '';

    const ensureModal = () => {
      if (modal) return modal;
      modal = document.createElement('div');
      modal.id = 'ai-reader-modal';
      modal.dataset.open = 'false';
      modal.setAttribute('aria-hidden', 'true');
      modal.innerHTML = `
        <div class="ai-rd-sheet" role="dialog" aria-modal="true" aria-labelledby="ai-rd-title">
          <div class="ai-rd-bar">
            <span class="ai-rd-host" id="ai-rd-host"></span>
            <div class="ai-rd-bar-right">
              <a class="ai-rd-ext" id="ai-rd-ext" target="_blank" rel="noopener noreferrer">Open original ↗</a>
              <button type="button" class="ai-rd-close" id="ai-rd-close" aria-label="Close reader">×</button>
            </div>
          </div>
          <div class="ai-rd-scroll" id="ai-rd-scroll">
            <article class="ai-rd-body" id="ai-rd-body"></article>
          </div>
          <div class="ai-rd-keep-bar" id="ai-rd-keep-bar" hidden>
            <span class="ai-rd-keep-preview" id="ai-rd-keep-preview"></span>
            <button type="button" class="ai-rd-keep-btn" id="ai-rd-keep-btn">Keep this line</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      const close = () => {
        modal.dataset.open = 'false';
        modal.setAttribute('aria-hidden', 'true');
        selectedQuote = '';
        modal.querySelector('#ai-rd-keep-bar').hidden = true;
      };

      modal.querySelector('#ai-rd-close').addEventListener('click', close);
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) close();
      });
      // Keep pointer/touch/wheel events inside the reader so text selection & scrolling never trigger Drift/Cosmos gestures behind it
      for (const evtName of ['pointerdown', 'pointermove', 'wheel']) {
        modal.addEventListener(evtName, (ev) => ev.stopPropagation(), { passive: true });
      }
      document.addEventListener('keydown', (ev) => {
        if (modal.dataset.open === 'true' && ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          close();
        }
      }, true);

      const bodyEl = modal.querySelector('#ai-rd-body');
      const keepBar = modal.querySelector('#ai-rd-keep-bar');
      const keepPrev = modal.querySelector('#ai-rd-keep-preview');
      const keepBtn = modal.querySelector('#ai-rd-keep-btn');

      const checkSelection = () => {
        if (modal.dataset.open !== 'true') return;
        const sel = window.getSelection();
        const txt = String(sel || '').replace(/\s+/g, ' ').trim();
        const inBody = Boolean(
          (sel?.anchorNode && bodyEl.contains(sel.anchorNode)) ||
          (sel?.focusNode && bodyEl.contains(sel.focusNode))
        );
        if (txt.length >= 4 && inBody) {
          selectedQuote = txt.slice(0, 600);
          keepPrev.textContent = `“${selectedQuote.slice(0, 72)}${selectedQuote.length > 72 ? '…' : ''}”`;
          keepBar.hidden = false;
        } else {
          selectedQuote = '';
          keepBar.hidden = true;
        }
      };
      document.addEventListener('selectionchange', checkSelection);
      bodyEl.addEventListener('pointerup', () => setTimeout(checkSelection, 20));
      keepBtn.addEventListener('pointerdown', (ev) => ev.preventDefault());

      keepBtn.addEventListener('click', () => {
        if (!selectedQuote) return;
        const quote = selectedQuote;
        close();
        document.querySelector('.dock [data-view="keep"]')?.click();
        setTimeout(() => {
          const ta = document.getElementById('thought');
          if (ta) {
            ta.value = quote;
            ta.dispatchEvent(new Event('input', { bubbles: true }));
            ta.focus();
          }
        }, 120);
      });

      return modal;
    };

    const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    const openReader = async (url, fallbackTitle = '', meta = null) => {
      const rawUrl = String(url || '').trim();
      const isWiki = /(?:^|\/\/|\.)(wikipedia\.org|wikimedia\.org|wikiquote\.org|wiktionary\.org|wikidata\.org)/i.test(rawUrl);
      const isHttp = /^https?:\/\//i.test(rawUrl);
      const showDirectHost = isHttp && !isWiki;
      const q = String(meta?.q || meta?.title || '').trim();
      const src = String(meta?.src || '').trim();
      const form = String(meta?.form || '').trim();
      const filter = String(meta?.filter || (typeof window.__AI_GET_FILTER_MODE === 'function' ? window.__AI_GET_FILTER_MODE() : 'open')).trim();
      if (!isHttp && !q && !src) return;

      const m = ensureModal();
      const reqKey = `${rawUrl}|${q}|${src}`;
      activeUrl = reqKey;
      let host = '';
      if (showDirectHost) {
        try { host = new URL(rawUrl).hostname.replace(/^www\./, ''); } catch {}
      }
      const hostEl = m.querySelector('#ai-rd-host');
      const extEl = m.querySelector('#ai-rd-ext');
      const bodyEl = m.querySelector('#ai-rd-body');
      const scrollEl = m.querySelector('#ai-rd-scroll');
      m.querySelector('#ai-rd-keep-bar').hidden = true;

      hostEl.textContent = host || 'Finding article…';
      extEl.href = showDirectHost ? rawUrl : '#';
      extEl.hidden = !showDirectHost;
      bodyEl.innerHTML = `
        <h2 class="ai-rd-title" id="ai-rd-title">${esc(fallbackTitle || q || host || 'Loading…')}</h2>
        <p class="ai-rd-loading">${showDirectHost ? 'Opening inside Afterimage…' : 'Finding an article or discussion…'}</p>
      `;
      scrollEl.scrollTop = 0;
      m.dataset.open = 'true';
      m.setAttribute('aria-hidden', 'false');
      try { window.__AI_HAPTIC?.('tick'); } catch {}

      try {
        const params = new URLSearchParams();
        if (isHttp) params.set('url', rawUrl);
        if (q) params.set('q', q);
        if (src) params.set('src', src);
        if (form) params.set('form', form);
        if (filter) params.set('filter', filter);
        const res = await origFetch(`/api/reader?${params.toString()}`);
        const data = await res.json().catch(() => null);
        if (activeUrl !== reqKey || m.dataset.open !== 'true') return;
        if (!data || !data.ok) {
          extEl.hidden = true;
          bodyEl.innerHTML = `
            <h2 class="ai-rd-title" id="ai-rd-title">${esc(fallbackTitle || q || host || 'Unavailable')}</h2>
            <p class="ai-rd-desc">${esc(data?.error || 'No verified readable source was found for this trace yet.')}</p>
          `;
          return;
        }
        const finalHref = /^https?:\/\//i.test(data.url || '') ? data.url : (isHttp ? rawUrl : '');
        hostEl.textContent = data.site || data.host || host || 'Reader';
        if (finalHref) {
          extEl.href = finalHref;
          extEl.hidden = false;
        } else {
          extEl.hidden = true;
        }

        const metaParts = [data.site || data.host, data.author].filter(Boolean);
        if (data.recoveredFrom) metaParts.push('Live source · original link unavailable');
        const metaHtml = metaParts.length ? `<div class="ai-rd-meta">${esc(metaParts.join(' · '))}</div>` : '';
        const ctaHtml = finalHref
          ? `<div class="ai-rd-end"><a class="ai-rd-open-cta" href="${esc(finalHref)}" target="_blank" rel="noopener noreferrer">Read full source on ${esc(data.host || host || 'web')} ↗</a></div>`
          : '';

        if (data.mode === 'article' && Array.isArray(data.blocks) && data.blocks.length) {
          const blocksHtml = data.blocks.map((b) => {
            if (b.tag === 'h2' || b.tag === 'h3') return `<h3 class="ai-rd-h">${esc(b.text)}</h3>`;
            if (b.tag === 'blockquote') return `<blockquote class="ai-rd-q">${esc(b.text)}</blockquote>`;
            return `<p class="ai-rd-p">${esc(b.text)}</p>`;
          }).join('');
          bodyEl.innerHTML = `
            ${metaHtml}
            <h2 class="ai-rd-title" id="ai-rd-title">${esc(data.title || fallbackTitle || host)}</h2>
            ${blocksHtml}
            ${ctaHtml}
          `;
        } else if (data.mode === 'dead') {
          bodyEl.innerHTML = `
            ${metaHtml}
            <h2 class="ai-rd-title" id="ai-rd-title">${esc(fallbackTitle || host || 'Page unavailable')}</h2>
            <p class="ai-rd-desc">That page no longer exists or couldn’t be reached${data.status ? ` (HTTP ${esc(data.status)})` : ''}.</p>
          `;
        } else if (data.mode === 'blocked') {
          bodyEl.innerHTML = `
            ${metaHtml}
            <h2 class="ai-rd-title" id="ai-rd-title">${esc(fallbackTitle || host || 'Reader blocked')}</h2>
            <p class="ai-rd-desc">This site blocks in-app reading. You can open it directly in your browser if it’s still live.</p>
            ${ctaHtml}
          `;
        } else if (data.mode === 'search' || data.mode === 'empty') {
          bodyEl.innerHTML = `
            ${metaHtml}
            <h2 class="ai-rd-title" id="ai-rd-title">${esc(fallbackTitle || q || host || 'No readable page')}</h2>
            <p class="ai-rd-desc">No readable article could be found for this reference yet.</p>
          `;
        } else {
          bodyEl.innerHTML = `
            ${metaHtml}
            <h2 class="ai-rd-title" id="ai-rd-title">${esc(data.title || fallbackTitle || host)}</h2>
            <p class="ai-rd-desc">${esc(data.description || 'Only a brief preview is available for this source.')}</p>
            ${ctaHtml}
          `;
        }
      } catch {
        if (activeUrl !== reqKey || m.dataset.open !== 'true') return;
        bodyEl.innerHTML = `
          <h2 class="ai-rd-title" id="ai-rd-title">${esc(fallbackTitle || host || 'Offline')}</h2>
          <p class="ai-rd-desc">Couldn’t load reader view while offline or unreachable.</p>
          ${isHttp ? `<a class="ai-rd-open-cta" href="${esc(rawUrl)}" target="_blank" rel="noopener noreferrer">Open original page ↗</a>` : ''}
        `;
      }
    };

    window.__AI_OPEN_READER = openReader;

    // Intercept #read-more clicks in Drift so references open inside Afterimage
    document.addEventListener('click', (ev) => {
      const a = ev.target?.closest?.('#read-more');
      if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      const hrefAttr = a.getAttribute('href') || '';
      const isHttp = /^https?:\/\//i.test(hrefAttr);
      const meta = {
        q: a.dataset.q || '',
        src: a.dataset.src || '',
        form: a.dataset.form || '',
        filter: activeFilterMode,
      };
      if (!isHttp && !meta.q && !meta.src) return;
      ev.preventDefault();
      openReader(isHttp ? a.href : '', a.title || a.dataset.tip || meta.src || meta.q, meta);
    }, true);
  }

  /* Open | Academic pill: one glass thumb that slides between the two lenses with a pixel sweep,
     and pixel icons that fold down to a simple resting shape when their lens is off
     (globe -> ring, cap -> flat board) and build back up, frame by frame, when it is chosen. */
  function initLensPillMotion(bar, modes, getMode) {
    const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const key = (x, y) => x + ',' + y;
    const parse = (d) => {
      const px = new Set();
      const re = /M(\d+) (\d+)h(\d+)v1h-\d+z/g;
      let m;
      while ((m = re.exec(d))) for (let i = 0; i < +m[3]; i++) px.add(key(+m[1] + i, +m[2]));
      return px;
    };
    const toD = (px) => {
      const rows = new Map();
      px.forEach((k) => { const [x, y] = k.split(',').map(Number); (rows.get(y) || rows.set(y, []).get(y)).push(x); });
      let d = '';
      [...rows.keys()].sort((a, b) => a - b).forEach((y) => {
        const xs = rows.get(y).sort((a, b) => a - b);
        let start = xs[0], prev = xs[0];
        const flush = () => { const w = prev - start + 1; d += `M${start} ${y}h${w}v1h-${w}z`; };
        for (let i = 1; i < xs.length; i++) {
          if (xs[i] !== prev + 1) { flush(); start = xs[i]; }
          prev = xs[i];
        }
        flush();
      });
      return d;
    };
    const pick = (px, fn) => new Set([...px].filter((k) => { const [x, y] = k.split(',').map(Number); return fn(x, y); }));
    const union = (...sets) => new Set(sets.flatMap((s) => [...s]));
    const move = (px, dx, dy) => new Set([...px].map((k) => { const [x, y] = k.split(',').map(Number); return key(x + dx, y + dy); }));

    // A wireframe globe: rim, equator and one meridian. The meridian sweeps across, so it reads as turning.
    function globeFrames(full) {
      const globe = (m) => {
        const px = new Set();
        for (let y = 0; y <= 12; y++) for (let x = 1; x <= 13; x++) {
          const d = Math.hypot(x - 7, y - 6);
          if (d >= 5.5 && d < 6.5) px.add(key(x, y));
          else if (d < 5.5) {
            const h = Math.round(m * Math.sqrt(Math.max(0, 1 - ((y - 6) / 6) ** 2)));
            if (y === 6 || x === 7 - h || x === 7 + h) px.add(key(x, y));
          }
        }
        return px;
      };
      return { rest: full, full, on: [globe(0), globe(1.5), globe(4.5), globe(3.6), full], off: [full] };
    }
    function capFrames(full) {
      const tassel = pick(full, (x, y) => x >= 13 && y >= 5);
      const board = pick(full, (x, y) => !tassel.has(key(x, y)) && (y <= 6 || (y === 7 && x >= 6 && x <= 8)));
      const body = pick(full, (x, y) => !tassel.has(key(x, y)) && !board.has(key(x, y)));
      return {
        rest: full, full,
        // The board lifts off, the cap grows under it, the tassel drops, one small toss, then it lands
        on: [
          union(move(board, 0, 1), pick(body, (x, y) => y >= 10)),
          union(board, body, pick(tassel, (x, y) => y <= 6)),
          union(move(board, 0, -1), body, pick(tassel, (x, y) => y <= 8)),
          full,
        ],
        off: [full],
      };
    }

    const icons = new Map();
    modes.forEach(([id, , , d]) => {
      const btn = bar.querySelector(`button[data-mode="${id}"]`);
      if (!btn) return;
      const full = parse(d);
      const f = id === 'academic' ? capFrames(full) : globeFrames(full);
      icons.set(id, { paths: [...btn.querySelectorAll('.ai-lens-ico path')], f, timer: 0, state: null });
    });
    const paint = (ic, px) => { const d = toD(px); ic.paths.forEach((p) => p.setAttribute('d', d)); };
    const play = (ic, on, animate) => {
      if (ic.state === on) return;
      const first = ic.state === null;
      ic.state = on;
      clearTimeout(ic.timer);
      const frames = on ? ic.f.on : ic.f.off;
      if (!animate || first || reduce()) { paint(ic, on ? ic.f.full : ic.f.rest); return; }
      let i = 0;
      const step = () => {
        paint(ic, frames[i]);
        if (++i < frames.length) ic.timer = setTimeout(step, on ? 62 : 54);
      };
      step();
    };

    const thumb = document.createElement('span');
    thumb.className = 'ai-fp-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    thumb.innerHTML = '<i class="ai-px-sweep"></i>';
    bar.prepend(thumb);
    const sweep = thumb.firstElementChild;
    let lastX = null;
    const place = (animate) => {
      const on = bar.querySelector('button[aria-checked="true"]');
      if (!on || !on.offsetWidth) return;
      bar.classList.add('has-thumb');
      if (!animate) thumb.style.transition = 'none';
      thumb.style.width = on.offsetWidth + 'px';
      thumb.style.height = on.offsetHeight + 'px';
      thumb.style.transform = `translate3d(${on.offsetLeft}px, ${on.offsetTop}px, 0)`;
      if (!animate) { void thumb.offsetWidth; thumb.style.transition = ''; }
      if (animate && lastX !== null && lastX !== on.offsetLeft && !reduce()) {
        sweep.classList.remove('is-run');
        sweep.classList.toggle('is-rev', on.offsetLeft < lastX);
        void sweep.offsetWidth;
        sweep.classList.add('is-run');
      }
      lastX = on.offsetLeft;
    };
    const sync = (animate) => {
      const mode = getMode();
      bar.dataset.lens = mode;
      icons.forEach((ic, id) => play(ic, id === mode, animate));
      place(animate);
    };
    sync(false);
    // The pill is display:none outside Drift, so it has no size until Drift opens
    new MutationObserver(() => requestAnimationFrame(() => place(false)))
      .observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    window.addEventListener('resize', () => place(false), { passive: true });
    return sync;
  }

  function initFilterAndProAndSocial() {
    // 1. Open / Academic Filter Pill (Drift) — .mark8 pixel icons matching dock texture
    let filterBar = document.getElementById('ai-filter-pill');
    if (!filterBar) {
      const LENS_MODES = [
        [
          'open',
          'Open',
          'Open — everyday & cultural lens',
          'M5 0h5v1h-5zM3 1h3v1h-3zM9 1h3v1h-3zM2 2h2v1h-2zM5 2h1v1h-1zM9 2h1v1h-1zM11 2h2v1h-2zM2 3h1v1h-1zM4 3h1v1h-1zM10 3h1v1h-1zM12 3h1v1h-1zM1 4h1v1h-1zM4 4h1v1h-1zM10 4h1v1h-1zM13 4h1v1h-1zM1 5h1v1h-1zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM1 6h13v1h-13zM1 7h1v1h-1zM4 7h1v1h-1zM10 7h1v1h-1zM13 7h1v1h-1zM1 8h1v1h-1zM4 8h1v1h-1zM10 8h1v1h-1zM13 8h1v1h-1zM2 9h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM2 10h2v1h-2zM5 10h1v1h-1zM9 10h1v1h-1zM11 10h2v1h-2zM3 11h3v1h-3zM9 11h3v1h-3zM5 12h5v1h-5z',
        ],
        [
          'academic',
          'Academic',
          'Academic — papers & scholarly lens',
          'M6 1h3v1h-3zM4 2h7v1h-7zM2 3h11v1h-11zM0 4h15v1h-15zM2 5h11v1h-11zM14 5h1v1h-1zM4 6h7v1h-7zM14 6h1v1h-1zM3 7h1v1h-1zM6 7h3v1h-3zM11 7h1v1h-1zM14 7h1v1h-1zM3 8h3v1h-3zM9 8h3v1h-3zM14 8h1v1h-1zM3 9h9v1h-9zM13 9h2v1h-2zM4 10h7v1h-7zM13 10h2v1h-2zM5 11h5v1h-5z',
        ],
      ];
      filterBar = document.createElement('div');
      filterBar.id = 'ai-filter-pill';
      filterBar.setAttribute('role', 'radiogroup');
      filterBar.setAttribute('aria-label', 'Reference lens');
      filterBar.innerHTML = LENS_MODES.map(([id, tip, label, d]) => (
        `<button type="button" role="radio" data-mode="${id}" data-lens-tip="${tip}" aria-label="${label}" aria-checked="${activeFilterMode === id}">` +
          `<svg class="mark8 ai-lens-ico" viewBox="0 0 16 14" width="20" height="17.5" shape-rendering="crispEdges" aria-hidden="true">` +
            `<path class="shade" d="${d}" transform="translate(1 1)"/>` +
            `<path d="${d}"/>` +
          `</svg>` +
        `</button>`
      )).join('');
      document.body.appendChild(filterBar);
      const lensSync = initLensPillMotion(filterBar, LENS_MODES, () => activeFilterMode);
      const lensWide = window.matchMedia('(min-width: 641px)');
      const seatLens = () => {
        const dial = document.querySelector('header .controls .dial');
        if (lensWide.matches && dial) dial.parentNode.insertBefore(filterBar, dial);
        else if (filterBar.parentNode !== document.body) document.body.appendChild(filterBar);
        requestAnimationFrame(() => lensSync(false));
      };
      seatLens();
      lensWide.addEventListener?.('change', seatLens);
      // The "working it out" overlay: low-opacity pixelated mathematical drawings and 1-bit pixel formulas
      // fade in across three depth layers while slowly drifting toward the viewer, then clear.
      const playMaths = () => {
        const isLight = document.body.classList.contains('daylight');
        const ink = isLight ? [31, 31, 35] : [255, 255, 255];
        const inkCss = `rgb(${ink[0]},${ink[1]},${ink[2]})`;

        const makePixelCanvas = (w, h, draw) => {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          if (!ctx) return cv;
          ctx.fillStyle = inkCss;
          const plot = (x, y) => {
            const xi = Math.round(x), yi = Math.round(y);
            if (xi >= 0 && yi >= 0 && xi < w && yi < h) ctx.fillRect(xi, yi, 1, 1);
          };
          const line = (x0, y0, x1, y1, dash = 0) => {
            x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
            const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
            const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
            let err = dx + dy, step = 0;
            while (true) {
              if (!dash || (step % (dash * 2)) < dash) plot(x0, y0);
              if (x0 === x1 && y0 === y1) break;
              const e2 = 2 * err;
              if (e2 >= dy) { err += dy; x0 += sx; }
              if (e2 <= dx) { err += dx; y0 += sy; }
              step++;
            }
          };
          const circle = (cx, cy, r, dash = 0) => {
            let x = Math.round(r), y = 0, err = 1 - x, step = 0;
            while (x >= y) {
              if (!dash || (step % (dash * 2)) < dash) {
                plot(cx + x, cy + y); plot(cx + y, cy + x);
                plot(cx - y, cy + x); plot(cx - x, cy + y);
                plot(cx - x, cy - y); plot(cx - y, cy - x);
                plot(cx + y, cy - x); plot(cx + x, cy - y);
              }
              y++;
              if (err < 0) err += 2 * y + 1;
              else { x--; err += 2 * (y - x) + 1; }
              step++;
            }
          };
          const ellipse = (cx, cy, rx, ry, dash = 0) => {
            const steps = Math.max(24, Math.round((rx + ry) * 3.2));
            for (let i = 0; i < steps; i++) {
              if (dash && (i % (dash * 2)) >= dash) continue;
              const a = (i / steps) * Math.PI * 2;
              plot(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
            }
          };
          const arc = (cx, cy, r, a0, a1) => {
            const steps = Math.max(8, Math.round(Math.abs(a1 - a0) * r * 1.6));
            for (let i = 0; i <= steps; i++) {
              const a = a0 + (a1 - a0) * (i / steps);
              plot(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            }
          };
          draw({ plot, line, circle, ellipse, arc });
          return cv;
        };

        // Tiny 3x5 bitmap glyphs for crisp pixel figure labels
        const GLYPHS = {
          a: ['010', '101', '111', '101', '101'],
          b: ['110', '101', '110', '101', '110'],
          c: ['011', '100', '100', '100', '011'],
          h: ['100', '110', '101', '101', '101'],
          r: ['110', '101', '100', '100', '100'],
          x: ['101', '101', '010', '101', '101'],
          y: ['101', '101', '010', '010', '100'],
          p: ['111', '101', '101', '101', '101'], // pi
        };
        const stamp = (plot, ch, ox, oy) => {
          const g = GLYPHS[ch];
          if (!g) return;
          for (let r = 0; r < g.length; r++) {
            for (let c = 0; c < g[r].length; c++) {
              if (g[r][c] === '1') plot(ox + c, oy + r);
            }
          }
        };

        const FIGURES = [
          // Unit circle + angle + radius
          (d) => { d.circle(18, 18, 13); d.line(5, 18, 31, 18); d.line(18, 18, 29, 11); d.arc(18, 18, 6, -0.56, 0); stamp(d.plot, 'r', 21, 9); },
          // Right triangle + right-angle square
          (d) => { d.line(5, 29, 31, 29); d.line(5, 29, 5, 6); d.line(5, 6, 31, 29); d.line(5, 24, 10, 24); d.line(10, 24, 10, 29); d.arc(31, 29, 6, Math.PI, Math.PI + 0.72); stamp(d.plot, 'a', 1, 16); stamp(d.plot, 'b', 17, 31); stamp(d.plot, 'c', 20, 12); },
          // Parabola + coordinate axes
          (d) => { d.line(3, 28, 33, 28); d.line(18, 4, 18, 32); d.line(31, 26, 33, 28); d.line(31, 30, 33, 28); d.line(16, 6, 18, 4); d.line(20, 6, 18, 4); let px = 7, py = 5; for (let x = 8; x <= 29; x++) { const u = (x - 18) / 10.5; const y = 27 - u * u * 21; d.line(px, py, x, y); px = x; py = y; } stamp(d.plot, 'x', 31, 20); stamp(d.plot, 'y', 11, 3); },
          // Sine wave + axes + dashed extrema
          (d) => { d.line(3, 18, 33, 18); d.line(7, 4, 7, 32); let px = 7, py = 18; for (let x = 8; x <= 32; x++) { const y = 18 - Math.sin(((x - 7) / 25) * Math.PI * 2) * 11; d.line(px, py, x, y); px = x; py = y; } d.line(13, 7, 13, 18, 1); d.line(26, 18, 26, 29, 1); stamp(d.plot, 'p', 19, 11); },
          // Wireframe cube (with dashed hidden edges)
          (d) => { d.line(6, 13, 23, 13); d.line(23, 13, 23, 30); d.line(23, 30, 6, 30); d.line(6, 30, 6, 13); d.line(13, 6, 30, 6); d.line(30, 6, 30, 23); d.line(6, 13, 13, 6); d.line(23, 13, 30, 6); d.line(23, 30, 30, 23); d.line(13, 6, 13, 23, 1); d.line(13, 23, 30, 23, 1); d.line(6, 30, 13, 23, 1); stamp(d.plot, 'a', 13, 31); },
          // Cone + elliptical base + dashed height/radius
          (d) => { d.line(18, 4, 6, 28); d.line(18, 4, 30, 28); d.ellipse(18, 28, 12, 4); d.line(18, 4, 18, 28, 1); d.line(18, 28, 30, 28, 1); stamp(d.plot, 'h', 12, 16); stamp(d.plot, 'r', 23, 22); },
          // Sphere + dashed equator & meridian
          (d) => { d.circle(18, 18, 13); d.ellipse(18, 18, 13, 4, 1); d.line(18, 5, 18, 31, 1); d.line(18, 18, 31, 18); stamp(d.plot, 'r', 23, 11); },
          // Fibonacci / golden squares + arc
          (d) => { d.line(4, 9, 32, 9); d.line(32, 9, 32, 27); d.line(32, 27, 4, 27); d.line(4, 27, 4, 9); d.line(21, 9, 21, 27); d.line(21, 20, 32, 20); d.line(25, 20, 25, 27); d.arc(21, 27, 17, Math.PI, Math.PI * 1.5); d.arc(21, 20, 11, -Math.PI / 2, 0); d.arc(25, 20, 7, 0, Math.PI / 2); d.arc(25, 23, 4, Math.PI / 2, Math.PI); },
        ];

        const FORMULAS = [
          'A = πr²', 'C = 2πr', 'a² + b² = c²', 'e^(iπ) + 1 = 0',
          'Δ = b² − 4ac', 'sin²α + cos²α = 1', '∫ sin x dx',
          'Σ n = n(n+1)/2', 'V = ⅓ πr²h', 'tan θ = sin/cos',
          'f′(x) = Δy/Δx', 'P(A|B)', 'E = mc²', 'π ≈ 3.1415',
        ];

        // Rasterize short formulas to crisp 1-bit pixel canvases (zero anti-aliased haze)
        const makePixelFormula = (txt) => {
          const cv = document.createElement('canvas');
          const probe = document.createElement('canvas').getContext('2d');
          const font = 'italic 11px "Cambria Math", Georgia, serif';
          if (!probe) return cv;
          probe.font = font;
          const tw = Math.ceil(probe.measureText(txt).width);
          const w = Math.max(12, tw + 6);
          const h = 18;
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          if (!ctx) return cv;
          ctx.font = font;
          ctx.textBaseline = 'top';
          ctx.fillStyle = '#fff';
          ctx.fillText(txt, 3, 3);
          const img = ctx.getImageData(0, 0, w, h);
          const data = img.data;
          for (let i = 0; i < data.length; i += 4) {
            const on = data[i + 3] >= 104;
            data[i] = ink[0];
            data[i + 1] = ink[1];
            data[i + 2] = ink[2];
            data[i + 3] = on ? 255 : 0;
          }
          ctx.putImageData(img, 0, 0);
          return cv;
        };

        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const small = innerWidth <= 640;
        const shuffle = (list) => {
          const out = list.slice();
          for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
          return out;
        };
        const forms = shuffle(FORMULAS);
        const figs = shuffle(FIGURES);
        let fi = 0, gi = 0;
        const box = document.createElement('div');
        box.id = 'ai-maths';
        box.setAttribute('aria-hidden', 'true');
        // Lower-opacity depth layers leaning heavily toward pixelated drawings.
        // [cols, rows, figPxSize, formulaScale, opacity, figureEvery, startMs]
        const LAYERS = small
          ? [[2, 6, 72, 1.3, 0.14, 2, 0], [2, 4, 108, 1.8, 0.24, 2, 240], [1, 3, 144, 2.3, 0.34, 2, 560]]
          : [[5, 5, 86, 1.5, 0.13, 2, 0], [4, 3, 132, 2.2, 0.22, 2, 240], [3, 2, 180, 2.9, 0.32, 2, 560]];
        LAYERS.forEach(([cols, rows, figSize, fScale, op, every, start], li) => {
          const layer = document.createElement('div');
          layer.className = `l${li}`;
          shuffle([...Array(cols * rows).keys()]).forEach((cell, i) => {
            if (still && li !== 1) return;
            const el = document.createElement('span');
            if (i % every === 0) {
              el.className = 'fig';
              const cv = makePixelCanvas(36, 36, figs[gi++ % figs.length]);
              cv.style.width = `${figSize}px`;
              cv.style.height = `${figSize}px`;
              el.appendChild(cv);
            } else {
              const cv = makePixelFormula(forms[fi++ % forms.length]);
              cv.style.width = `${Math.round(cv.width * fScale)}px`;
              cv.style.height = `${Math.round(cv.height * fScale)}px`;
              el.appendChild(cv);
            }
            const x = ((cell % cols) + 0.5 + (Math.random() - 0.5) * 0.5) / cols;
            const y = (Math.floor(cell / cols) + 0.5 + (Math.random() - 0.5) * 0.6) / rows;
            el.style.cssText = `left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--o:${op};`
              + `--d:${(start + Math.random() * 650).toFixed(0)}ms;`;
            layer.appendChild(el);
          });
          box.appendChild(layer);
        });
        document.body.appendChild(box);
        setTimeout(() => box.remove(), 3700);
      };
      filterBar.addEventListener('click', (ev) => {
        const btn = ev.target.closest('button[data-mode]');
        if (!btn) return;
        const next = btn.dataset.mode;
        if (!['open', 'academic'].includes(next) || next === activeFilterMode) return;
        activeFilterMode = next;
        try { localStorage.setItem('afterimage.filterMode', next); } catch {}
        filterBar.querySelectorAll('button[data-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === next)));
        filterBar.classList.add('is-live');
        lensSync(true);
        // Academic: sums and figures drift past, as if the page were working something out. Open keeps the edge glow.
        document.getElementById('ai-maths')?.remove();
        if (next === 'academic') {
          document.getElementById('ai-lens-glow')?.classList.remove('on');
          playMaths();
        } else {
          // A short glow round the screen edge, so the lens change is seen and not only the small switch
          let glow = document.getElementById('ai-lens-glow');
          if (!glow) {
            glow = document.createElement('div');
            glow.id = 'ai-lens-glow';
            glow.setAttribute('aria-hidden', 'true');
            document.body.appendChild(glow);
            glow.addEventListener('animationend', () => glow.classList.remove('on'));
          }
          glow.dataset.lens = next;
          glow.classList.remove('on');
          void glow.offsetWidth;
          glow.classList.add('on');
        }
        try { window.__AI_HAPTIC?.('tick'); } catch {}
        resetPrefetchState();
        // Refresh directions if currently in Drift
        if (document.body.dataset.view === 'drift') {
          document.getElementById('refresh-all')?.click();
        }
      });
    }

    // 2. Afterimage Pro Liquid Glass Upgrade Sheet (UK/Intl £7 vs India ₹199 + Institute)
    let proModal = null;
    let region = 'intl';
    const openProSheet = (quotaInfo = null) => {
      if (!proModal) {
        proModal = document.createElement('div');
        proModal.id = 'ai-pro-modal';
        proModal.dataset.open = 'false';
        proModal.setAttribute('aria-hidden', 'true');
        proModal.innerHTML = `
          <div class="ai-pro-card" role="dialog" aria-modal="true" aria-labelledby="ai-pro-title">
            <div class="ai-pro-top">
              <span class="ai-pro-badge">Afterimage Pro</span>
              <div class="ai-pro-region" role="radiogroup" aria-label="Currency">
                <button type="button" data-reg="intl" aria-checked="true">UK / Intl</button>
                <button type="button" data-reg="in" aria-checked="false">India</button>
              </div>
              <button type="button" class="ai-pro-close" aria-label="Close">×</button>
            </div>
            <h2 class="ai-pro-title" id="ai-pro-title">Follow every trail without limits</h2>
            <p class="ai-pro-sub" id="ai-pro-sub">Built for deep note-taking, direction-giving, and shared thought maps.</p>
            <div class="ai-pro-grid">
              <div class="ai-pro-tier">
                <div class="t-name">Free</div>
                <div class="t-price" data-p-intl="£0" data-p-in="₹0">£0</div>
                <ul>
                  <li>50 drifts / month</li>
                  <li>Offline Keep & Trails</li>
                  <li>Personal Cosmos</li>
                </ul>
              </div>
              <div class="ai-pro-tier featured">
                <div class="t-name">Pro</div>
                <div class="t-price" data-p-intl="£7<small>/mo</small>" data-p-in="₹199<small>/mo</small>">£7<small>/mo</small></div>
                <ul>
                  <li>Unlimited drifts</li>
                  <li>Social Cosmos & Following</li>
                  <li>Custom LED Avatar & Reader Highlights</li>
                </ul>
              </div>
              <div class="ai-pro-tier">
                <div class="t-name">Institute</div>
                <div class="t-price" data-p-intl="Campus" data-p-in="Campus">Campus</div>
                <ul>
                  <li>Institute ID sign-in</li>
                  <li>Academic Filter Mode</li>
                  <li>In-app PDF & book vault</li>
                </ul>
              </div>
            </div>
            <div class="ai-pro-foot">
              <span class="ai-pro-quota" id="ai-pro-quota"></span>
              <button type="button" class="ai-pro-cta" id="ai-pro-cta">Join Pro Early Access</button>
            </div>
          </div>
        `;
        document.body.appendChild(proModal);
        const close = () => {
          proModal.dataset.open = 'false';
          proModal.setAttribute('aria-hidden', 'true');
        };
        proModal.querySelector('.ai-pro-close').addEventListener('click', close);
        proModal.addEventListener('click', (ev) => { if (ev.target === proModal) close(); });
        document.addEventListener('keydown', (ev) => {
          if (proModal.dataset.open === 'true' && ev.key === 'Escape') { ev.preventDefault(); close(); }
        }, true);
        proModal.querySelector('.ai-pro-region').addEventListener('click', (ev) => {
          const b = ev.target.closest('button[data-reg]');
          if (!b) return;
          region = b.dataset.reg;
          proModal.querySelectorAll('.ai-pro-region button').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.reg === region)));
          proModal.querySelectorAll('.t-price').forEach((el) => {
            el.innerHTML = region === 'in' ? el.dataset.pIn : el.dataset.pIntl;
          });
        });
        proModal.querySelector('#ai-pro-cta').addEventListener('click', async () => {
          close();
          await window.__AI_ALERT?.({
            title: 'Early Access Noted',
            message: 'Pro billing & Institute vaults are rolling out soon. You have full access during early testing.',
            okLabel: 'Got it',
          });
        });
      }
      const u = window.__AI?.user;
      const used = quotaInfo?.swipes_used ?? u?.swipes_used ?? 0;
      const lim = quotaInfo?.swipes_limit ?? u?.swipes_limit ?? 50;
      const qEl = proModal.querySelector('#ai-pro-quota');
      if (qEl) qEl.textContent = u ? `${used} / ${lim} drifts used this month` : 'Free plan · 50 drifts/month';
      proModal.dataset.open = 'true';
      proModal.setAttribute('aria-hidden', 'false');
    };
    window.__AI_OPEN_PRO = openProSheet;

    // 3. Cosmos Personal / Social layer now lives in social-cosmos.js + social-cosmos.css
  }

  function boot() {
    // Scrub any stray internal keep IDs ("k_0019", "k 19", "[k_0019]") from visible Drift DOM nodes
    const scrubIdRe = /\[(?:Previous Take:\s*)?k[_\s-]*0*\d+\]|\(\s*(?:Previous Take:\s*)?k[_\s-]*0*\d+\s*\)|\bext_k_\d+(?:_[a-z]+)?\b|\bk_\d+\b|\bk\s+0*\d{1,4}\b/gi;
    const scrubDriftIds = () => {
      document.querySelectorAll('#trace, #arrival, #hint, #drift .neighbour .title, #drift .neighbour .meta, #thoughts .thought').forEach((rootEl) => {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let tn;
        while ((tn = walker.nextNode())) {
          if (!tn.nodeValue || !scrubIdRe.test(tn.nodeValue)) continue;
          scrubIdRe.lastIndex = 0;
          tn.nodeValue = tn.nodeValue.replace(scrubIdRe, '').replace(/\s*·\s*·\s*/g, ' · ').replace(/\s{2,}/g, ' ').trim();
        }
      });
    };
    window.addEventListener('ai:node', () => requestAnimationFrame(scrubDriftIds));
    setTimeout(scrubDriftIds, 180);

    // A neighbour's source line often repeats its title ("Franz Kafka, The Trial" over
    // "Scene · Franz Kafka, The Trial (1925)"). Keep the kind and the year, drop the repeat.
    const tidyMeta = () => {
      document.querySelectorAll('#drift .neighbour').forEach((n) => {
        const title = n.querySelector('.title')?.textContent.replace(/\s+/g, ' ').trim() || '';
        const meta = n.querySelector('.meta');
        if (!meta || title.length < 6) return;
        const full = meta.textContent.replace(/\s+/g, ' ').trim();
        if (!full || full === meta.dataset.aiShort) return;
        if (!full.toLowerCase().includes(title.toLowerCase())) return;
        const kind = full.includes(' · ') ? full.split(' · ')[0].trim() : '';
        const year = (full.match(/\(([^()]*\d{3,4}[^()]*)\)\s*$/) || [])[1] || '';
        const short = [kind, year].filter(Boolean).join(' · ');
        if (!short) return;
        meta.title = full;
        meta.dataset.aiShort = short;
        meta.textContent = short;
      });
    };
    let tidyRaf = 0;
    const scheduleTidy = () => { if (!tidyRaf) tidyRaf = requestAnimationFrame(() => { tidyRaf = 0; tidyMeta(); }); };
    const driftEl = document.getElementById('drift');
    if (driftEl) new MutationObserver(scheduleTidy).observe(driftEl, { childList: true, subtree: true, characterData: true });
    scheduleTidy();

    // Keep #drift #trace strictly non-scrollable and auto-fit all keep/drift text cleanly within the clear center zone
    const initDriftNoScrollFit = () => {
      const fovea = document.querySelector('#drift .fovea');
      const trace = document.getElementById('trace');
      if (!fovea || !trace) return;

      let fitRaf = 0;
      const runFit = () => {
        fitRaf = 0;
        if (document.body.dataset.view !== 'drift') return;
        trace.scrollTop = 0;
        fovea.style.setProperty('--ai-fovea-scale', '1');
        fovea.classList.remove('is-tight');

        const deepEl = document.querySelector('#drift .neighbour[data-dir="deeper"]');
        const closeEl = document.querySelector('#drift .neighbour[data-dir="closer"]');
        const isPhone = window.matchMedia('(max-width: 640px)').matches;
        let availH = isPhone ? fovea.clientHeight : Math.max(260, window.innerHeight - 280);
        if (deepEl && closeEl) {
          const dRect = deepEl.getBoundingClientRect();
          const cRect = closeEl.getBoundingClientRect();
          if (cRect.top > dRect.bottom + 140) {
            availH = Math.max(180, cRect.top - dRect.bottom - (isPhone ? 24 : 36));
          }
        }
        if (availH <= 0) return;

        let scale = 1;
        for (let step = 0; step < 7; step++) {
          const traceOver = isPhone && trace.clientHeight > 40 ? Math.max(0, trace.scrollHeight - trace.clientHeight) : 0;
          const foveaOver = isPhone
            ? Math.max(0, fovea.scrollHeight - fovea.clientHeight)
            : Math.max(0, fovea.scrollHeight - availH);
          const over = Math.max(traceOver, foveaOver);
          if (over <= 2) break;
          if (step === 0) fovea.classList.add('is-tight');
          const basis = traceOver >= foveaOver && trace.clientHeight > 40 ? trace.clientHeight : availH;
          const ratio = Math.sqrt(basis / (basis + over));
          scale = Math.max(0.66, Math.min(scale - 0.04, scale * ratio));
          fovea.style.setProperty('--ai-fovea-scale', scale.toFixed(3));
          if (scale <= 0.661) break;
        }
        trace.scrollTop = 0;
      };
      const scheduleFit = () => {
        if (!fitRaf) fitRaf = requestAnimationFrame(runFit);
      };

      trace.addEventListener('scroll', () => { if (trace.scrollTop !== 0) trace.scrollTop = 0; }, { passive: true });
      new MutationObserver(scheduleFit).observe(trace, { childList: true, subtree: true, characterData: true });
      const imgEl = document.getElementById('trace-img');
      if (imgEl) new MutationObserver(scheduleFit).observe(imgEl, { childList: true, attributes: true, attributeFilter: ['hidden', 'class'] });
      window.addEventListener('ai:node', scheduleFit);
      window.addEventListener('resize', scheduleFit, { passive: true });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleFit);
      scheduleFit();
    };

    initDriftNoScrollFit();
    initOfflineSync();
    initInAppReader();
    initFilterAndProAndSocial();
    initAppDialog();
    initCosmosUnlockGate();
    initOnboardingGuide();
    initSkipIntroToKeep();
    initCosmosSearchIcon();
    initInteractiveMeadowGrass();
    initCosmosZoom();
    initAuthUI();
    initAsciiSynthesisLoader();
    initCommentRefineSystem();
    initPixelDitherLogo();
    initShareButtons();
    initDynamicAmbientBg();
    initKeepComposerUX();
    initKeyboardAndPolish();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

(() => {
  addEventListener("DOMContentLoaded", () => {
    const t = document.querySelector("#why-toggle");
    if (t?.getAttribute("aria-pressed") === "true") t.click();
  });
})();

/* ── Dock: one glass thumb that slides to the current tab ───── */
(function dockThumb() {
  const ways = document.querySelector('.dock .ways');
  if (!ways) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dockThumb, { once: true });
    return;
  }
  if (ways.dataset.thumb) return;
  ways.dataset.thumb = '1';
  let first = true;
  const place = () => {
    const cur = ways.querySelector('button[aria-current]');
    ways.classList.toggle('has-thumb', Boolean(cur));
    if (!cur || !cur.offsetWidth) return;
    ways.style.setProperty('--thumb-x', cur.offsetLeft + 'px');
    ways.style.setProperty('--thumb-w', cur.offsetWidth + 'px');
    if (first) {
      first = false;
      requestAnimationFrame(() => requestAnimationFrame(() => ways.classList.add('thumb-ready')));
    }
  };
  new MutationObserver(place).observe(ways, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  window.addEventListener('resize', place, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  place();
})();
