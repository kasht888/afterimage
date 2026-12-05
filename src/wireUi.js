import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR_HTML = join(HERE, '..', 'vendor', 'app.html');
const PROTO_HTML = existsSync(VENDOR_HTML) ? VENDOR_HTML : join(HERE, '..', '..', 'afterimage', 'app.html');

function literalAfter(src, marker) {
  const at = src.indexOf(marker);
  if (at < 0) throw new Error(`wireUi: couldn't find "${marker}" in afterimage/app.html`);
  let i = src.indexOf('=', at) + 1;
  while (/\s/.test(src[i])) i++;
  const open = src[i], close = open === '{' ? '}' : ']';
  let depth = 0, quote = null;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (quote) { if (c === '\\') j++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); continue; }
    if (c === '/' && src[j + 1] === '*') { j = src.indexOf('*/', j + 2) + 1; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return src.slice(i, j + 1);
  }
  throw new Error(`wireUi: unclosed literal after "${marker}"`);
}

function bodyEnd(src, start) {
  let depth = 0, quote = null;
  for (let j = src.indexOf('{', start); j < src.length; j++) {
    const c = src[j];
    if (quote) { if (c === '\\') j++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return j + 1;
  }
  throw new Error('wireUi: unclosed function body');
}

const NEIGHBOUR = `function neighbour(id, d){
  var t=T[id]; if(!t || !t.n) return null;
  return t.n[d] || null;
}`;

const REASON = `function reason(id, d){
  var t=T[id]; if(!t) return '';
  return (t.r && t.r[d]) || ('Suggested · '+DIRS[d].note);
}`;

const DEVELOP = `function develop(text, area, onboarding){
  var id=null, res=null, err=null;
  var devBtn=$('#devBtn'); if(devBtn) devBtn.disabled=true;
  area.scrollIntoView({behavior:reduce?'auto':'smooth', block:'start'});
  area.innerHTML='<div class="dev">'+
    '<div class="dev-out raw" id="devOut"><article class="trace passage" style="--glow:var(--bone)"><p class="lit">'+esc(text)+'</p></article></div>'+
    '<div><ul class="steps" id="steps">'+['Reading form & context','Deeper · Named principle','Closer · Same technique','Kin · Different angle','Stranger · Key element missing'].map(function(s){ return '<li><i></i><div><b>'+s+'</b><span>…</span></div></li>'; }).join('')+'</ul>'+
    '<p class="sample-note" id="devNote" hidden></p><div id="after" hidden></div></div></div>';
  var lis=$$('#steps li', area), i=0, step=reduce?20:55;
  lis[0].className='run';
  function advance(){
    if(err){ lis.forEach(function(li){ li.className=''; }); var n=$('#devNote', area); n.hidden=false; n.style.color='var(--rose)'; n.textContent='Nothing was saved: '+(err.message||'server error'); return; }
    if(!res) return;
    var steps=[
      FORMN[res.keep.keep_form] || 'Passage',
      res.stage1.deeper.thread_title,
      (res.stage1.closer.external_examples[0]||{}).specimen || 'Real specimen grounded',
      res.stage1.kin.feeling_tension,
      (res.stage1.stranger.external_executions[0]||{}).execution || res.stage1.stranger.shared_engine
    ];
    if(i>0) lis[i-1].className='ok';
    if(i<lis.length){ $('span', lis[i]).textContent=steps[i]||''; lis[i].className='run'; i++; setTimeout(advance, step); return; }
    id=res.keep.keep_id; S.fresh=id;
    show(T[id]);
  }
  AIX.keep(text).then(function(r){ res=r; if(devBtn) devBtn.disabled=false; advance(); }, function(e){ err=e; if(devBtn) devBtn.disabled=false; advance(); });
  function show(t){
    $('#devOut', area).innerHTML=renderTrace(t,'full',false); $('#devOut', area).classList.remove('raw');
    var art=$('#devOut .trace', area); if(art && !reduce) art.classList.add('ghosting');
    var after=$('#after', area);
    after.innerHTML='<div style="margin-top:22px"><span class="field-label" id="formLab">Not a '+FORMN[t.form].toLowerCase()+'? Change it:</span><div class="formpick">'+FORMS.map(function(f){ return '<button class="chip" type="button" data-f="'+f+'" aria-pressed="'+(f===t.form)+'">'+FORMN[f]+'</button>'; }).join('')+'</div></div>'+
      '<div class="stayed" style="margin-top:22px"><label class="field-label" for="stayedIn">Essence extracted</label><input id="stayedIn" type="text" readonly value="'+esc(res.keep.essence||'')+'"></div>'+
      '<div class="actions" style="margin-top:18px"><button class="act primary" type="button" id="finishBtn">Done</button><span class="sample-note">Saved to data/synthesis.md as '+esc(id)+'.</span></div>';
    after.hidden=false;
    $$('[data-f]', area).forEach(function(c){
      c.addEventListener('click', function(){
        var f=c.dataset.f;
        $$('[data-f]', area).forEach(function(x){ x.setAttribute('aria-pressed', String(x===c)); });
        var fl=$('#formLab', area); if(fl) fl.textContent='Not a '+FORMN[f].toLowerCase()+'? Change it:';
        AIX.setForm(id, f).then(function(){ if(T[id]) $('#devOut', area).innerHTML=renderTrace(T[id],'full',false); }, function(e){ toast(e.message||'Could not update form'); });
      });
    });
    $('#finishBtn', area).addEventListener('click', function(){
      toast('Kept as '+id+'.'); S.cur=id; S.openId=id; S.trail=[id]; go('drift');
    });
  }
}`;

let cachedPage = null;

export function buildNeoPage() {
  if (cachedPage) return cachedPage;
  let s = readFileSync(PROTO_HTML, 'utf8');

  const sub = (label, find, repl, { first = false } = {}) => {
    const i = s.indexOf(find);
    if (i < 0 || (!first && s.indexOf(find, i + 1) >= 0)) {
      throw new Error(`wireUi: "${label}" not found uniquely in afterimage/app.html`);
    }
    s = s.slice(0, i) + repl + s.slice(i + find.length);
  };
  const lit = (marker, repl) => {
    const at = s.indexOf(marker), text = literalAfter(s, marker), start = s.indexOf(text, at);
    let end = start + text.length;
    if (s[end] === ';') end++;
    s = s.slice(0, at) + repl + s.slice(end);
  };
  const fn = (name, repl) => {
    const at = s.indexOf(`function ${name}(`);
    if (at < 0) throw new Error(`wireUi: function ${name} not found`);
    s = s.slice(0, at) + repl + s.slice(bodyEnd(s, at));
  };

  // Replace prototype static data with live window.__AI from data/synthesis.md
  lit('var T = ', 'var T = window.__AI.T;');
  lit('var REG = ', 'var REG = window.__AI.REG;');
  lit('var SEQ = ', 'var SEQ = window.__AI.SEQ;');

  fn('neighbour', NEIGHBOUR);
  fn('reason', REASON);
  fn('develop', DEVELOP);

  // Guard empty neighbours on Drift / Open / Field / Sequences & live re-synthesise on Drift + Stranger dial
  sub('empty peri',
    "var peri = function(d, pos){ var nb=T[neighbour(S.cur,d)]; return",
    "var expNow=AIX.canExpand(S.cur) || AIX.isExpanding(S.cur); var expStr=AIX.isExpandingStranger(S.cur); var peri = function(d, pos){ if(expNow || (d==='stranger' && expStr)) return '<button class=\"peri '+pos+'\" type=\"button\" data-dir=\"'+d+'\" style=\"--g:var(--'+gl(t)+')\" aria-label=\"Synthesising '+DIRS[d].lab+'\"><span class=\"dl\">'+DIRS[d].lab+' <kbd>'+DIRS[d].key+'</kbd></span><span class=\"pt\" style=\"filter:blur(3px)\">Synthesising…</span><span class=\"pf\">'+(d==='stranger'&&expStr?('How far · '+S.far+'/5'):('Applying '+DIRS[d].lab+' rules'))+'</span></button>'; var nb=T[neighbour(S.cur,d)]; if(!nb) return '<span class=\"peri '+pos+'\" aria-hidden=\"true\"></span>'; return"
  );
  sub('drift null check',
    'function renderDrift(enter){\n  var t=T[S.cur], el=$(\'#s-drift\');',
    'function renderDrift(enter){\n  var t=T[S.cur], el=$(\'#s-drift\'); if(!t){ go(\'keep\'); return; } var arrInfo=AIX.arrivalInfo(S.cur, S.trail); var arrHtml=arrInfo?(\'<div class="arrival" style="--g:var(--\'+gl(t)+\')"><span class="arr-how"><b>\'+esc(arrInfo.how)+\'</b></span>\'+(arrInfo.why?\'<span class="arr-why">\'+esc(arrInfo.why)+\'</span>\':\'\')+\'</div>\'):\'\';'
  );
  sub('drift arrival and img',
    '\'<div id="centerWrap" data-why="d-center">\'+renderTrace(t,\'full\',true)+\'</div>\'+',
    '\'<div id="centerWrap" data-why="d-center"><figure class="trace-img" id="traceImg" hidden></figure>\'+renderTrace(t,\'full\',true)+arrHtml+\'</div>\'+'
  );
  sub('remove drift keepBtn',
    '<button class="act" type="button" id="keepBtn" data-why="g-silver"><i class="o" style="--o:var(--\'+gl(t)+\')"></i>\'+(t.mine?\'Kept\':\'Keep\')+\'</button>',
    ''
  );
  sub('guard drift keepBtn hook',
    "$('#keepBtn').addEventListener('click',",
    "if($('#keepBtn')) $('#keepBtn').addEventListener('click',"
  );
  sub('drift actions refresh and readmore',
    '<button class="act" type="button" id="addSeqBtn">Add to sequence</button></div>',
    '<button class="act" type="button" id="addSeqBtn">Add to sequence</button><button class="act" type="button" id="refreshBtn" title="Re-synthesise all four directions">Refresh</button><a class="act" id="readMoreBtn" target="_blank" rel="noopener" hidden>Read more ↗</a></div>'
  );
  sub('drift expand',
    '  bindSwipe($(\'#driftGrid\'));\n  renderTrail();\n}',
    '  bindSwipe($(\'#driftGrid\'));\n  renderTrail();\n' +
    '  var rBtn=$(\'#refreshBtn\'); if(rBtn) rBtn.addEventListener(\'click\', function(){ var cid=S.cur; if(!cid || !T[cid] || AIX.isExpanding(cid)) return; T[cid].x_open=true; AIX.clearExpandError(cid); AIX.expand(cid, S.trail, S.far, true).then(function(){ if(S.screen===\'drift\' && S.cur===cid) renderDrift(); }, function(err){ if(S.screen===\'drift\' && S.cur===cid){ renderDrift(); setHint(\'<b>Synthesis paused</b> · \'+esc(err.message), \'rose\'); } }); renderDrift(); });\n' +
    '  (function(cid, ct){\n' +
    '    AIX.sourceFor(cid, ct).then(function(info){\n' +
    '      if(!info || !info.url || S.screen!==\'drift\' || S.cur!==cid) return;\n' +
    '      var a=$(\'#readMoreBtn\'); if(!a) return; a.href=info.url; a.title=info.label||\'Read more\'; a.hidden=false;\n' +
    '    });\n' +
    '    AIX.imageFor(cid, ct).then(function(img){\n' +
    '      if(!img || !img.url || S.screen!==\'drift\' || S.cur!==cid) return;\n' +
    '      var fig=$(\'#traceImg\'); if(!fig) return;\n' +
    '      var im=new Image(); im.alt=img.title||ct.title||\'\'; im.decoding=\'async\'; im.referrerPolicy=\'no-referrer\';\n' +
    '      im.onload=function(){ if(S.screen!==\'drift\' || S.cur!==cid) return; fig.innerHTML=\'\'; fig.appendChild(im); if(img.attribution){ var cap=document.createElement(\'figcaption\'); cap.innerHTML=img.pageUrl?(\'<a href="\'+esc(img.pageUrl)+\'" target="_blank" rel="noopener">\'+esc(img.attribution)+\'</a>\'):esc(img.attribution); fig.appendChild(cap); } fig.hidden=false; requestAnimationFrame(function(){ fig.classList.add(\'loaded\'); }); };\n' +
    '      im.onerror=function(){ fig.hidden=true; };\n' +
    '      im.src=img.url;\n' +
    '    });\n' +
    '  })(S.cur, t);\n' +
    '  if(AIX.canExpand(S.cur)){\n' +
    '    var curId=S.cur;\n' +
    '    setHint(\'<b>Synthesising</b> four fresh directions from here…\', gl(t));\n' +
    '    var dot=$(\'#hint .dotg\'); if(dot && !reduce) dot.style.animation=\'pulse 1s ease-in-out infinite\';\n' +
    '    AIX.expand(curId, S.trail, S.far).then(function(){ if(S.screen===\'drift\' && S.cur===curId){ renderDrift(); } }, function(err){ if(S.screen===\'drift\' && S.cur===curId){ renderDrift(); setHint(\'<b>Synthesis paused</b> · \'+esc(err.message), \'rose\'); } });\n' +
    '  } else if(AIX.expandError(S.cur)){\n' +
    '    setHint(\'<b>Synthesis paused</b> · \'+esc(AIX.expandError(S.cur))+\' <button class="linkbtn" type="button" id="retryExpBtn" style="margin-left:6px;padding:0 4px;color:var(--ink)">Retry</button>\', \'rose\');\n' +
    '    var rb=$(\'#retryExpBtn\'); if(rb) rb.addEventListener(\'click\', function(){ AIX.clearExpandError(S.cur); renderDrift(); });\n' +
    '  }\n}'
  );
  sub('drift guard',
    'function drift(d, fromDrag){\n  if(busy) return; var next=neighbour(S.cur,d);',
    'function drift(d, fromDrag){\n  if(busy) return; if(AIX.isExpanding(S.cur) || (d===\'stranger\' && AIX.isExpandingStranger(S.cur))){ toast(\'Synthesising…\'); return; } AIX.clearExpandError(S.cur); var next=neighbour(S.cur,d);'
  );

  // How far (1-5) dial re-synthesises ONLY Stranger
  sub('dial resynth stranger',
    "$$('#dial button').forEach(function(b){ b.addEventListener('click', function(){ S.far=+b.dataset.far; syncDial(); toast(S.far<=2?'Strangers stay close: same region of your field.':'Strangers come from further away.'); if(S.screen==='drift'){ renderDrift(); placeWhy(); } }); });",
    "$$('#dial button').forEach(function(b){ b.addEventListener('click', function(){ S.far=+b.dataset.far; syncDial(); if(S.screen==='drift' && S.cur && T[S.cur]){ var cid=S.cur; toast('Re-synthesising Stranger ('+S.far+'/5)…'); AIX.resynthStranger(cid, S.trail, S.far).then(function(){ if(S.screen==='drift' && S.cur===cid) renderDrift(); }, function(e){ toast(e.message||'Could not refresh Stranger'); if(S.screen==='drift' && S.cur===cid) renderDrift(); }); renderDrift(); } }); });"
  );

  sub('open links',
    "var links=['kin','stranger','deeper','closer'].map(function(d){ var nb=T[neighbour(S.openId,d)]; return",
    "var links=['kin','stranger','deeper','closer'].filter(function(d){ return T[neighbour(S.openId,d)]; }).map(function(d){ var nb=T[neighbour(S.openId,d)]; return"
  );
  sub('open null check',
    'function renderOpen(){\n  var t=T[S.openId], el=$(\'#s-trace\');',
    'function renderOpen(){\n  var t=T[S.openId], el=$(\'#s-trace\'); if(!t){ go(\'keep\'); return; } if(AIX.canExpand(S.openId)){ var oid=S.openId; AIX.expand(oid, S.trail, S.far).then(function(){ if(S.screen===\'trace\' && S.openId===oid){ renderOpen(); } }, function(){}); }'
  );
  sub('open readmore btn',
    '<button class="act" type="button" id="oShare">Copy link</button></div>',
    '<button class="act" type="button" id="oShare">Copy link</button><a class="act" id="openReadMore" target="_blank" rel="noopener" hidden>Read more ↗</a></div>'
  );
  sub('first four',
    "['kin','stranger','deeper','closer'].map(function(d){ var nb=T[t.n[d]]; return",
    "['kin','stranger','deeper','closer'].filter(function(d){ return T[t.n[d]]; }).map(function(d){ var nb=T[t.n[d]]; return"
  );
  sub('source note', '<p class="sample-note" style="margin-top:6px">Verified against Open Library · 97% sure</p>', '');
  sub('came back text', '<span>“And suddenly the memory revealed itself.” It relates to the moment you kept on Thursday.</span>', "<span>'+esc(AIX.cameBackText())+'</span>");
  sub('came back click', "$('#cameBack').addEventListener('click', function(){ jump('proust'); });", "$('#cameBack').addEventListener('click', function(){ var c=AIX.cameBackId(); if(c) jump(c); });");
  sub('region count', '<span>4 regions</span>', "<span>'+Object.keys(REG).length+' regions</span>");

  // Remove First run, Guide, Why?, and Synthesis from top bar
  sub('remove first guide why',
    '<button class="linkbtn firstrun" type="button" id="firstBtn">First run</button>\n      <button class="linkbtn" type="button" id="guideBtn">Guide</button>\n      <button class="chip why" type="button" id="whyBtn" aria-pressed="false" data-why="g-why">Why?</button>',
    ''
  );
  sub('disable firstBtn hook', "$('#firstBtn').addEventListener('click', function(){ go('first-run'); });", '');
  sub('disable guideBtn hook', "$('#guideBtn').addEventListener('click', startGuide);", '');
  sub('disable gxMaybe', 'function gxMaybe(){', 'function gxMaybe(){ return;');
  sub('disable whyBtn', "var whyBtn=$('#whyBtn');", 'var whyBtn={addEventListener:function(){},setAttribute:function(){}};');
  sub('disable placeWhy', 'function placeWhy(){', 'function placeWhy(){ return;');

  // Temporary top-left Converter toggle (default OFF)
  sub('top left converter toggle',
    '<button class="brand" type="button" id="brand" data-why="g-field" aria-label="Afterimage, go to drift"><svg aria-hidden="true"><use href="#mark"/></svg><span class="silver">afterimage</span></button>',
    '<button class="brand" type="button" id="brand" aria-label="Afterimage, go to drift"><svg aria-hidden="true"><use href="#mark"/></svg><span class="silver">afterimage</span></button><button class="chip" type="button" id="convBtn" aria-pressed="false" style="flex:none;font-size:12.5px;padding:5px 11px;min-height:30px" title="Temporary toggle: run post-synthesis style converter">Converter</button>'
  );
  sub('wire converter toggle',
    "dayBtn.addEventListener('click', function(){ setDay(!document.documentElement.classList.contains('daylight')); });",
    "dayBtn.addEventListener('click', function(){ setDay(!document.documentElement.classList.contains('daylight')); });\n" +
    "var convBtn=$('#convBtn'); if(convBtn){ var syncConv=function(){ var on=AIX.converterOn(); convBtn.setAttribute('aria-pressed', String(on)); convBtn.textContent=on?'Converter · On':'Converter'; }; syncConv(); convBtn.addEventListener('click', function(){ var on=AIX.setConverter(!AIX.converterOn()); syncConv(); toast(on?'Converter ON: matches sourced quotes to your prompt style.':'Converter OFF: raw synthesis only.'); }); }"
  );

  // Boot onto latest Keep (k_*) as trail point #1, or Keep screen when empty
  sub('boot trail',
    "go(SCREENS.indexOf(h0)>=0 ? h0 : 'drift', true);",
    "var keptIds = (window.__AI.keepIds || []);\n" +
    "if(keptIds.length){ var k0 = keptIds[keptIds.length - 1]; S.cur = k0; S.openId = k0; S.trail = [k0]; } else { S.trail = []; }\n" +
    "go(SCREENS.indexOf(h0)>=0 && h0!=='first-run' ? h0 : (keptIds.length ? 'drift' : 'keep'), true);"
  );

  sub('fonts nonblocking', 'rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Imbue:opsz,wght@10..100,100..900&family=Literata:ital,opsz,wght@0,7..72,200..900;1,7..72,200..900&family=Familjen+Grotesk:ital,wght@0,400..700;1,400..700&family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap">', 'rel="stylesheet" media="print" onload="this.media=\'all\'" href="https://fonts.googleapis.com/css2?family=Imbue:opsz,wght@10..100,100..900&family=Literata:ital,opsz,wght@0,7..72,200..900;1,7..72,200..900&family=Familjen+Grotesk:ital,wght@0,400..700;1,400..700&family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap">');
  sub('open arrival and img', '<div class="bigtrace" data-why="t-form">\'+renderTrace(t,\'full\',false).replace(\' data-why="t-source"\',\'\')+\'</div>\'+', '<div class="bigtrace"><figure class="trace-img" id="openImg" hidden></figure>\'+renderTrace(t,\'full\',false).replace(\' data-why="t-source"\',\'\')+(function(){ var a=AIX.arrivalInfo(S.openId, S.trail); return a?\'<div class="arrival" style="--g:var(--\'+gl(t)+\')"><span class="arr-how"><b>\'+esc(a.how)+\'</b></span>\'+(a.why?\'<span class="arr-why">\'+esc(a.why)+\'</span>\':\'\')+\'</div>\':\'\'; })()+\'</div>\'+');
  sub('open form picker', '\'<div data-why="t-mine"><h3>What stayed for you</h3>', '(t.mine && /^k_/.test(S.openId)?\'<div><span class="field-label">Not a \'+FORMN[t.form].toLowerCase()+\'? Change it:</span><div class="formpick">\'+FORMS.map(function(f){ return \'<button class="chip" type="button" data-of="\'+f+\'" aria-pressed="\'+(f===t.form)+\'">\'+FORMN[f]+\'</button>\'; }).join(\'\')+\'</div></div>\':\'\')+\'<div data-why="t-mine"><h3>What stayed for you</h3>');
  sub('open img and readmore loader',
    '$(\'#oAdd\').addEventListener(\'click\', function(){ addToSeq(S.openId); });',
    '$(\'#oAdd\').addEventListener(\'click\', function(){ addToSeq(S.openId); });\n' +
    '  $$(\'[data-of]\', el).forEach(function(c){ c.addEventListener(\'click\', function(){ var f=c.dataset.of; AIX.setForm(S.openId, f).then(function(){ renderOpen(); toast(\'Changed to \'+FORMN[f]+\'.\'); }, function(e){ toast(e.message||\'Could not update form\'); }); }); });\n' +
    '  (function(oid, ot){\n' +
    '    AIX.sourceFor(oid, ot).then(function(info){ if(!info || !info.url || S.screen!==\'trace\' || S.openId!==oid) return; var a=$(\'#openReadMore\'); if(!a) return; a.href=info.url; a.title=info.label||\'Read more\'; a.hidden=false; });\n' +
    '    AIX.imageFor(oid, ot).then(function(img){ if(!img || !img.url || S.screen!==\'trace\' || S.openId!==oid) return; var fig=$(\'#openImg\'); if(!fig) return; var im=new Image(); im.alt=img.title||ot.title||\'\'; im.decoding=\'async\'; im.referrerPolicy=\'no-referrer\'; im.onload=function(){ if(S.screen!==\'trace\' || S.openId!==oid) return; fig.innerHTML=\'\'; fig.appendChild(im); if(img.attribution){ var cap=document.createElement(\'figcaption\'); cap.innerHTML=img.pageUrl?(\'<a href="\'+esc(img.pageUrl)+\'" target="_blank" rel="noopener">\'+esc(img.attribution)+\'</a>\'):esc(img.attribution); fig.appendChild(cap); } fig.hidden=false; requestAnimationFrame(function(){ fig.classList.add(\'loaded\'); }); }; im.onerror=function(){ fig.hidden=true; }; im.src=img.url; });\n' +
    '  })(S.openId, t);'
  );
  sub('remove fake scene frames', '<div class="frames" aria-hidden="true">\'' + '+fr.map(function(b){return \'<div class="frame" style="background:\'+b+\'"></div>\';}).join(\'\')+\'</div>\'+rhythm(t.rhythm)+\'', '');
  sub('remove fake concept diag', '+(DIAG[t.diag]||\'\')+', '+');
  sub('remove keep samples', '\'<div class="samples" data-why="k-samples"><span>Try a sample:</span><button class="chip" type="button" data-s="passage">A passage</button><button class="chip" type="button" data-s="scene">A scene</button><button class="chip" type="button" data-s="dialogue">Dialogue</button><button class="chip" type="button" data-s="moment">A moment</button></div>\'+', '');
  sub('remove keep samples hook', "$$('[data-s]', el).forEach(function(b){ b.addEventListener('click', function(){ $('#keepIn').value=SAMPLES[b.dataset.s]; $('#keepIn').focus(); }); });", '');
  sub('remove seed example btn', '<button class="chip" type="button" id="seedEx">Use an example</button>', '');
  sub('remove seed example hook', "$('#seedEx').addEventListener('click', function(){ $('#seedIn').value='My grandmother said goodnight in two languages, Punjabi first and then English, as if the second one was for the house.'; });", '');
  sub('remove fake moment stamp', ", 'Add a place', 'Weather added if location is on'", '');
  sub('remove fake dialogue action', "t.act='Add a line of action, or leave it.';", "t.act='';");
  sub('remove fake concept src', "t.diag='estrange'; t.src=['Your concept','written by you',String(new Date().getFullYear())];", "t.src=null;");
  sub('remove fake others block', '\'<div data-why="t-others"><h3>What stayed for others</h3>\'+(others?\'<p class="count">\'+(t.kept||0).toLocaleString(\'en-GB\')+\'<small>people kept this</small></p><ul class="others" style="margin-top:16px">\'+others+\'</ul>\':\'<p class="sample-note">Private trace. Only you can see it.</p>\')+\'</div>\'+', '');
  sub('arrival and img css', '</style>', '\n.arrival{margin:12px 0 0;padding:2px 0 0;background:transparent;font-family:var(--f-read);font-style:italic;font-size:14px;line-height:1.45;color:color-mix(in oklab,var(--faint) 72%,var(--field))}\n.arrival .arr-how{display:block;font-size:12px;margin-bottom:2px;color:color-mix(in oklab,var(--faint) 68%,var(--field))}\n.arrival .arr-how b{font-weight:400;color:inherit}\n.arrival .arr-why{display:block;font-style:italic;font-size:14px;color:color-mix(in oklab,var(--faint) 75%,var(--field))}\n.trace-img{margin:0 0 14px;position:relative;border-radius:10px;overflow:hidden;background:var(--lid);max-height:210px;opacity:0;transition:opacity .45s var(--ease)}\n.trace-img.loaded{opacity:1}\n.trace-img img{display:block;width:100%;max-height:210px;object-fit:cover;filter:saturate(.92) contrast(1.02)}\n.trace-img figcaption{position:absolute;left:0;right:0;bottom:0;padding:18px 10px 6px;background:linear-gradient(transparent,rgba(9,9,12,.78));font-family:var(--f-ui);font-size:11px;color:rgba(236,231,223,.82);text-align:right}\n.trace-img figcaption a{color:inherit;text-decoration:none}\n.trace-img figcaption a:hover{text-decoration:underline}\na.act{text-decoration:none;display:inline-flex;align-items:center}\n.passage .ctx.before,.passage .ctx.after,.read{-webkit-mask-image:none!important;mask-image:none!important}\n.fovea{background:radial-gradient(closest-side,color-mix(in oklab,var(--fg,var(--ember)) calc(var(--fp,1) * 9%),transparent),transparent) center / min(100%,980px) 100% no-repeat}\n.moment .aura,.fovea .moment .aura{opacity:.2!important}\n</style>', { first: true });
  sub('state', '<script>', '<script>window.__AI=/*STATE*/null;</script>\n<script src="/neo.js"></script>\n<script>', { first: true });
  sub('title', '<title>Afterimage Prototype</title>', '<title>After Image · neo</title>');

  // Strip all input/textarea placeholder attributes
  s = s.replace(/\splaceholder="[^"]*"/g, '');

  cachedPage = s;
  return cachedPage;
}
