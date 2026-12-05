// Neo UI wiring helper: talks to /api/keeps, /api/drift/expand, /api/drift/stranger, /api/source, /api/image.
(function(){
  var A = window.__AI || { T: {}, REG: {}, SEQ: [], version: 0 }, hooks = {};
  var inflightExpand = {}, inflightStranger = {}, expandErrors = {};
  var imgCache = {}, imgInflight = {}, srcCache = {}, srcInflight = {};
  var DIR_LABELS = { deeper: '↑ Deeper', closer: '↓ Closer', kin: '← Kin', stranger: '→ Stranger' };
  var convertOn = false;
  try { convertOn = localStorage.getItem('ai-conv') === '1'; } catch(e){}
  function api(method, path, body){
    return fetch(path, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if(!r.ok) throw new Error(j.error || ('Server returned ' + r.status));
        return j;
      });
    });
  }

  function applyState(ui){
    if(!ui) return;
    Object.keys(A.T).forEach(function(k){ if(!ui.T[k]) delete A.T[k]; });
    Object.keys(ui.T || {}).forEach(function(k){ A.T[k] = ui.T[k]; });
    Object.keys(ui.REG || {}).forEach(function(k){ A.REG[k] = ui.REG[k]; });
    if(Array.isArray(ui.SEQ)){ A.SEQ.length = 0; ui.SEQ.forEach(function(q){ A.SEQ.push(q); }); }
    A.version = ui.version || 0;
    A.cameBack = ui.cameBack;
    A.keepIds = ui.keepIds || [];
  }

  function normCmp(s){
    return String(s || '')
      .replace(/^(underneath|an instance|both|a leap):\s*/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  window.AIX = {
    bind: function(h){ hooks = h || {}; },
    converterOn: function(){ return convertOn; },
    setConverter: function(on){
      convertOn = Boolean(on);
      try { localStorage.setItem('ai-conv', convertOn ? '1' : '0'); } catch(e){}
      return convertOn;
    },
    keep: function(raw_keep, convo_topic){
      return api('POST', '/api/keeps', { raw_keep: raw_keep, convo_topic: convo_topic || '', convert: convertOn }).then(function(r){
        applyState(r.ui);
        return r;
      });
    },
    setForm: function(keep_id, form){
      return api('POST', '/api/keeps/form', { keep_id: keep_id, form: form }).then(function(r){
        applyState(r.ui);
        return r;
      });
    },
    canExpand: function(id){ return Boolean(id && A.T[id] && A.T[id].x_open && !expandErrors[id]); },
    isExpanding: function(id){ return Boolean(id && inflightExpand[id]); },
    isExpandingStranger: function(id){ return Boolean(id && inflightStranger[id]); },
    expandError: function(id){ return expandErrors[id] || ''; },
    clearExpandError: function(id){ if(id) delete expandErrors[id]; },
    expand: function(node_id, trail, far, force){
      if(!node_id || !A.T[node_id]) return Promise.resolve(null);
      if(!force && !A.T[node_id].x_open) return Promise.resolve({ id: node_id, already: true });
      if(inflightExpand[node_id]) return inflightExpand[node_id];
      delete expandErrors[node_id];
      var p = api('POST', '/api/drift/expand', { node_id: node_id, trail: trail || [], far: far || 4, convert: convertOn, force: Boolean(force) }).then(function(r){
        if(r && r.nodes){
          Object.keys(r.nodes).forEach(function(k){ A.T[k] = r.nodes[k]; });
        }
        if(r && r.node && A.T[node_id]){
          A.T[node_id].n = r.node.n || A.T[node_id].n;
          A.T[node_id].r = r.node.r || A.T[node_id].r;
          A.T[node_id].x_open = false;
        }
        delete inflightExpand[node_id];
        return r;
      }, function(err){
        delete inflightExpand[node_id];
        expandErrors[node_id] = err.message || 'expansion failed';
        throw err;
      });
      inflightExpand[node_id] = p;
      return p;
    },
    resynthStranger: function(node_id, trail, far){
      if(!node_id || !A.T[node_id]) return Promise.resolve(null);
      var p = api('POST', '/api/drift/stranger', { node_id: node_id, trail: trail || [], far: far || 4, convert: convertOn }).then(function(r){
        if(r && r.stranger_id && r.node){
          A.T[r.stranger_id] = r.node;
          if(A.T[node_id]){
            A.T[node_id].n = Object.assign({}, A.T[node_id].n || {}, { stranger: r.stranger_id });
            A.T[node_id].r = Object.assign({}, A.T[node_id].r || {}, { stranger: r.reason || '' });
          }
        }
        if(inflightStranger[node_id] === p) delete inflightStranger[node_id];
        return r;
      }, function(err){
        if(inflightStranger[node_id] === p) delete inflightStranger[node_id];
        throw err;
      });
      inflightStranger[node_id] = p;
      return p;
    },
    interpret: function(input, mode){
      return api('POST', '/api/interpret', { input: input, mode: mode || 'conversational' });
    },
    cameBackText: function(){ return (A.cameBack && A.cameBack.text) || 'Keep an idea to begin.'; },
    cameBackId: function(){ return A.cameBack && A.T[A.cameBack.id] ? A.cameBack.id : null; },
    arrivalInfo: function(id, trail){
      var t = A.T[id];
      if(!t) return null;
      var cardNorm = normCmp([t.lit, t.ctxA, t.say, t.body, t.res, t.title].filter(Boolean).join(' '));
      function cleanWhy(w){
        var wn = normCmp(w);
        if(!wn) return '';
        if(cardNorm && (cardNorm.indexOf(wn) >= 0 || wn.indexOf(normCmp(t.lit || t.say || t.body || '')) >= 0 && (t.lit || t.say || t.body || '').length > 18)) return '';
        return w;
      }
      var path = Array.isArray(trail) ? trail.filter(function(x){ return A.T[x]; }) : [];
      var idx = path.lastIndexOf(id);
      if(idx > 0){
        var prevId = path[idx - 1], prev = A.T[prevId];
        var dir = ['deeper','closer','kin','stranger'].find(function(d){ return prev && prev.n && prev.n[d] === id; }) || (t.meta && t.meta.lens) || '';
        var steps = [];
        for(var i = 1; i <= idx; i++){
          var p0 = A.T[path[i - 1]];
          var d0 = ['deeper','closer','kin','stranger'].find(function(d){ return p0 && p0.n && p0.n[d] === path[i]; }) || (A.T[path[i]] && A.T[path[i]].meta && A.T[path[i]].meta.lens) || '';
          if(d0) steps.push(DIR_LABELS[d0] || d0);
        }
        var how = (dir ? (DIR_LABELS[dir] || dir) : 'Moved') + (prev ? (' from “' + prev.title + '”') : '');
        if(steps.length > 1) how = steps.slice(-4).join(' · ') + (prev ? (' · from “' + prev.title + '”') : '');
        var rawWhy = (prev && prev.r && dir && prev.r[dir]) || (t.meta && t.meta.why) || '';
        return { how: how, why: cleanWhy(rawWhy), dir: dir, steps: idx };
      }
      if(t.mine){
        return { how: 'Trail origin · Your keep', why: '', dir: '', steps: 0 };
      }
      if(t.meta && (t.meta.lens || t.meta.why)){
        return { how: 'Reached via ' + (DIR_LABELS[t.meta.lens] || t.meta.lens || 'drift'), why: cleanWhy(t.meta.why || ''), dir: t.meta.lens || '', steps: 1 };
      }
      return null;
    },
    imageFor: function(id, t){
      if(!id || !t || t.mine || /^k_/.test(id) || t.show_image !== true) return Promise.resolve(null);
      if(id in imgCache) return Promise.resolve(imgCache[id]);
      if(imgInflight[id]) return imgInflight[id];
      var q = t.title || '';
      var src = (t.meta && t.meta.source) || (t.src && t.src[0]) || t.film || (t.stamp && t.stamp[0]) || t.slug || '';
      var p = api('GET', '/api/image?q=' + encodeURIComponent(q) + '&src=' + encodeURIComponent(src)).then(function(r){
        var res = (r && r.url) ? r : null;
        imgCache[id] = res;
        delete imgInflight[id];
        return res;
      }, function(){
        imgCache[id] = null;
        delete imgInflight[id];
        return null;
      });
      imgInflight[id] = p;
      return p;
    },
    sourceFor: function(id, t){
      if(!id || !t) return Promise.resolve(null);
      // Only link to external sources (or user Keeps that have a verified external source_attribution)
      var rawSrc = (t.meta && t.meta.source) || (t.src && t.src[0]) || t.film || (t.stamp && t.stamp[0]) || t.slug || '';
      if(t.mine || /^k_/.test(id)){
        if(!rawSrc || /^k_\d+$/i.test(rawSrc) || /Kept|Dialogue ·|Scene ·/i.test(rawSrc)) return Promise.resolve(null);
      }
      if(id in srcCache) return Promise.resolve(srcCache[id]);
      if(srcInflight[id]) return srcInflight[id];
      var q = t.title || '';
      var p = api('GET', '/api/source?q=' + encodeURIComponent(q) + '&src=' + encodeURIComponent(rawSrc) + '&form=' + encodeURIComponent(t.form || '')).then(function(r){
        var res = (r && r.url) ? r : null;
        srcCache[id] = res;
        delete srcInflight[id];
        return res;
      }, function(){
        srcCache[id] = null;
        delete srcInflight[id];
        return null;
      });
      srcInflight[id] = p;
      return p;
    },
  };
})();
