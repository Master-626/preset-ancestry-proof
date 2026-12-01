import {analyze, enumerate} from './engine.mjs';

const $=id=>document.getElementById(id),own=(x,k)=>Object.hasOwn(x,k),isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const el=(tag,text=null,cls='')=>{const n=document.createElement(tag);if(text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const btn=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const named=(tag,id)=>Object.assign(el(tag),{id});
const valid=(s,len=4000)=>typeof s==='string'&&!!s.trim()&&s.length<=len;
const names={changed:'Value changed',masked:'Masked change',rewired:'Rewired source',blocked:'Blocked',added:'Added',removed:'Removed',unchanged:'Unchanged'};
const states={retest:'Retest requested',verified:'Retest checked',defer:'Deferred with note'};
const places={atlas:['Impact atlas','Inheritance atlas','Follow one setting from the selected preset to the assignment that wins.'],sources:['Source volumes','Source volumes','Index two vendor INI files and define the settings you want to follow.'],handoff:['Retest handoff','Retest handoff','Carry the evidence forward without changing either vendor file.']};
let data=null,audit=null,decisions=Object.create(null),sample=false,dirty=false,busy=false,chosen=null,page=0;
const originals=new Map(),perPage=50;
function say(s='',bad=false){const b=$('message');b.textContent=s;b.hidden=!s;b.classList.toggle('bad',bad);}
function formError(s=''){const b=$('source-error');b.textContent=s;b.hidden=!s;}
function protect(fn){return async(...args)=>{if(busy)return;busy=true;try{await fn(...args);}catch(e){say(e.message+' The current comparison has been retained.',true);}finally{busy=false;}};}
function replaceOK(){return !dirty||confirm('Replace this review? Save the current session first to keep local edits and retest notes.');}
function go(k){if(!own(places,k))k='atlas';for(const p of Object.keys(places)){$('panel-'+p).hidden=p!==k;if(p===k)$('tab-'+p).setAttribute('aria-current','page');else $('tab-'+p).removeAttribute('aria-current');}[$('bread').textContent,$('page-title').textContent,$('deck').textContent]=places[k];}
for(const k of Object.keys(places))$('tab-'+k).onclick=()=>go(k);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
function setSource(key,text){originals.set(key,text);$(key).value=text;}
function source(key){return originals.get(key)??$(key).value;}
function options(id,arr){const s=$(id),frag=document.createDocumentFragment();for(const v of arr)frag.append(new Option(v,v));s.replaceChildren(frag);}
function clearIndex(){for(const k of ['preset','key']){options(k+'-picker',[]);$(k+'-picker').disabled=$( 'append-'+k).disabled=true;}}
function discover(){
 const idx=enumerate(source('baseline'),source('candidate'));
 for(const [k,arr] of [['preset',idx.presets],['key',idx.keys]]){options(k+'-picker',arr);$(k+'-picker').disabled=$('append-'+k).disabled=!arr.length;}
 return idx;
}
$('discover').onclick=()=>{try{const idx=discover();formError();say('Indexed '+idx.presets.length+' preset names and '+idx.keys.length+' settings across the two source texts.');}catch(e){clearIndex();formError(e.message+' Draft not applied.');}};
function lines(id){return $(id).value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);}
for(const k of ['preset','key'])$('append-'+k).onclick=()=>{const v=$(k+'-picker').value,vals=lines(k+'-input');if(v&&!vals.includes(v)){$(k+'-input').value=[...vals,v].join('\n');say((k==='key'?'Setting':'Preset')+' added to the draft scope.');}};
for(const k of ['baseline','candidate']){
 $(k).addEventListener('input',()=>{originals.delete(k);clearIndex();});
 $(k+'-file').onchange=protect(async()=>{const f=$(k+'-file').files[0];$(k+'-file').value='';if(!f)return;if(f.size>8*1024*1024)throw Error('Choose an INI file of 8 MiB or less.');
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());setSource(k,text);clearIndex();say(f.name+' loaded into the draft. Index names or compare sources to continue.');});
}
function fillForm(){
 if(!data)return;$('case-input').value=data.title||'';for(const k of ['baseline','candidate'])setSource(k,data[k]);
 $('preset-input').value=data.presets.join('\n');$('key-input').value=data.keys.join('\n');formError();
 // An uncertain file may still have reviewable blocked rows. Name listing is optional.
 try{discover();}catch{clearIndex();}
}
$('reset-sources').onclick=()=>{fillForm();say('Source and scope drafts restored to the current comparison.');};
function loadCase(d,a,ds,example){
 data=d;audit=a;decisions=ds;sample=example;
 $('case-title').textContent=d.title||'Untitled review';$('sample-label').hidden=!sample;
 const first=a.rows.filter(r=>r.status==='masked').reduce((best,r)=>!best||(r.after?.path?.length||0)>(best.after?.path?.length||0)?r:best,null)||a.rows.find(r=>r.status==='changed')||a.rows[0];
 const presets=[...new Set(a.rows.map(r=>r.preset))];options('preset-filter',presets);
 chosen=first?.id||null;$('preset-filter').value=first?.preset||presets[0]||'';$('status-filter').value='';page=0;
 fillForm();draw();
}
$('source-form').onsubmit=e=>{
 e.preventDefault();if(busy)return;
 try{const d={title:$('case-input').value.trim(),baseline:source('baseline'),candidate:source('candidate'),presets:lines('preset-input'),keys:lines('key-input')};
  if(!d.presets.length||!d.keys.length)throw Error('Choose at least one preset and one exact setting.');
  const a=analyze(d),different=a.auditId!==audit?.auditId;
  if(different&&Object.keys(decisions).length&&!confirm('Changed inputs or monitoring scope invalidate existing retest decisions. Compare with a fresh worklist?'))return;
  loadCase(d,a,different?Object.create(null):decisions,!different&&sample);dirty=true;go('atlas');say('Sources compared. Select a setting to inspect its winning assignments.');
 }catch(err){formError(err.message+' Draft not applied; the current comparison is unchanged.');}
};
const demo=protect(async(initial=false)=>{if(!initial&&!replaceOK())return;const res=await fetch('./examples/case.json',{cache:'no-store'});if(!res.ok)throw Error('The bundled example could not be loaded.');const d=await res.json(),a=analyze(d);loadCase(d,a,Object.create(null),true);dirty=false;go('atlas');say(initial?'':'Bundled vendor example restored.');});
$('demo').onclick=()=>demo(false);
function proofLeaf(which,x,issues,maskedSources){
 const isOld=which==='before',leaf=el('section',null,'leaf');leaf.dataset.revision=which;
 const h=el('header');h.append(el('i',isOld?'I':'II'),document.createTextNode(isOld?'Baseline':'Candidate'));leaf.append(h);
 if(!x){leaf.append(el('p',issues.length?'No proven value in this volume. See evidence below.':'No assignment resolved in this volume.','no-literal'));return leaf;}
 leaf.append(el('p','Effective literal','caption'),el('code',x.value===''?'(empty string)':x.value,'literal'),el('p','Winning ancestry','caption'));
 const path=Array.isArray(x.path)?x.path:[],list=el('ol',null,'chain');for(const name of path)list.append(el('li',name));
 leaf.append(list,el('p',x.source+(x.line?' · line '+x.line:''),'cite'));
 const losses=(x.trace||[]).filter(t=>!t.winning&&maskedSources.includes(t.source));if(losses.length){const box=el('div',null,'shadow-note');box.append(el('span','Shadowed assignment','caption'));for(const t of losses.slice(0,3))box.append(el('p',t.source+' · line '+t.line),el('code',t.value===''?'(empty string)':t.value));if(losses.length>3)box.append(el('small','More assignments in the full trace'));leaf.append(box);}return leaf;
}
function renderProof(r){
 const root=$('proof');root.replaceChildren();const bar=el('div',null,'proof-label');bar.append(el('span','Assignment proof'),el('small',r?.preset||'No setting selected'));root.append(bar);
 if(!r){root.append(el('p','No settings match this filter for the selected preset. Choose All findings, or open another preset.','blank'));return;}
 const head=el('div',null,'proof-head'),title=el('div',null,'headline');title.append(el('h2',r.key),el('span',names[r.status],'pill '+r.status));head.append(title,el('p',r.evidence?.reason||names[r.status]));root.append(head);
 const facing=el('div',null,'facing'),issues=r.evidence?.issues||[];
 facing.append(proofLeaf('before',r.before,issues,r.evidence?.maskedSources||[]),proofLeaf('after',r.after,issues,r.evidence?.maskedSources||[]));root.append(facing);
 const notes=el('div',null,'annotations');
 if(r.status==='masked')notes.append(el('p','An upstream assignment changed, but a higher-precedence value still wins.'+(r.evidence?.maskedSources?.length?' Masked source: '+r.evidence.maskedSources.join(', '):''),'key-summary'));
 if(r.status==='rewired')notes.append(el('p','The literal is unchanged. Compare the winning paths and ordered parent graph in the assignment traces.','key-summary'));
 if(issues.length)notes.append(el('p',issues.join(' · '),'key-summary'));
 const tr=el('details');tr.id='trace-details';tr.append(el('summary','Read assignment traces and physical line numbers'));
 tr.ontoggle=()=>{if(tr.open&&!tr.querySelector('pre'))tr.append(el('pre',JSON.stringify({preset:r.preset,setting:r.key,baseline:r.before,candidate:r.after,evidence:r.evidence},null,2)));};notes.append(tr);
 const rd=el('details');rd.id='review-decision';const d=decisions[r.id];rd.append(el('summary',d?'Retest: '+states[d.state]+' · '+d.reviewer:'Record a retest decision'));
 if(r.status==='blocked'){rd.append(el('p','The source proof is incomplete. Resolve the blocking issue before recording a disposition.','key-summary'));}
 else{
  const f=el('form',null,'review-form'),sl=el('label','Disposition'),status=named('select','decision-state');for(const [v,t] of Object.entries(states))status.add(new Option(t,v));status.value=d?.state||'retest';sl.append(status);
  const wl=el('label','Reviewer'),who=named('input','reviewer');who.required=true;who.maxLength=4000;who.value=d?.reviewer||'';who.placeholder='Name or initials';wl.append(who);
  const nl=el('label','Retest note','wide'),note=named('textarea','decision-note');note.rows=2;note.required=true;note.maxLength=4000;note.value=d?.note||'';nl.append(note);
  const b=named('button','save-decision');b.type='submit';b.className='primary';b.textContent='Save decision';f.append(sl,wl,nl,b);
  f.onsubmit=e=>{e.preventDefault();if(!valid(who.value)||!valid(note.value)){say('Enter a reviewer and a non-empty retest note.',true);return;}decisions[r.id]={rowId:r.id,auditId:audit.auditId,preset:r.preset,key:r.key,state:status.value,reviewer:who.value.trim(),note:note.value.trim()};dirty=true;draw();say('Retest decision recorded. Save a session to keep it.');};rd.append(f);
 }
 notes.append(rd);root.append(notes);
}
function draw(){
 if(!audit)return;const preset=$('preset-filter').value,st=$('status-filter').value,group=audit.rows.filter(r=>r.preset===preset),list=group.filter(r=>!st||(st==='unreviewed'?!decisions[r.id]:r.status===st));
 const pages=Math.max(1,Math.ceil(list.length/perPage));page=Math.min(Math.max(0,page),pages-1);
 const slice=list.slice(page*perPage,(page+1)*perPage);if(!slice.some(r=>r.id===chosen))chosen=slice[0]?.id||null;
 $('scope-count').textContent=group.length+' settings';
 const keys=document.createDocumentFragment();
 for(const r of slice){const b=btn('',()=>{chosen=r.id;draw();const el=[...$('key-list').children].find(x=>x.dataset.key===r.key);el?.focus({preventScroll:true});},'key');b.dataset.key=r.key;b.setAttribute('aria-pressed',String(r.id===chosen));b.append(el('b',r.key),el('small',names[r.status]+(decisions[r.id]?' · noted':''),'pill '+r.status));keys.append(b);}
 if(!slice.length)keys.append(el('p','No matching settings.','blank'));
 $('key-list').replaceChildren(keys);
 const pg=$('pager');pg.hidden=pages<=1;if(pages>1){const prev=btn('Previous',()=>{page--;draw()}),next=btn('Next',()=>{page++;draw()});prev.disabled=!page;next.disabled=page===pages-1;pg.replaceChildren(prev,el('span',(page+1)+' / '+pages),next);}
 renderProof(slice.find(r=>r.id===chosen));
 const strip=$('scope-strip'),title=el('span','Whole monitored scope','scope-heading');strip.replaceChildren(title);
 const counts=Object.create(null);for(const r of audit.rows)counts[r.status]=(counts[r.status]||0)+1;
 for(const k of Object.keys(names)){if(!counts[k])continue;const s=el('span');s.append(el('b',counts[k]),document.createTextNode(' '+names[k].toLowerCase()));strip.append(s);}
}
$('preset-filter').onchange=$('status-filter').onchange=()=>{page=0;draw();};
function download(name,text,type){const a=el('a'),url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function cell(v){let s=String(v??'');if(/^[=+@-]/.test(s.trimStart())||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
$('export-json').onclick=()=>{if(!audit)return;download('preset-retest-worklist.json',JSON.stringify({format:'preset-retest-evidence',version:1,...audit,decisions},null,2),'application/json');say('JSON worklist download requested. All monitored rows included.');};
$('export-csv').onclick=()=>{if(!audit)return;const lines=[['row_id','preset','setting','finding','baseline_literal','baseline_source','baseline_line','candidate_literal','candidate_source','candidate_line','baseline_trace_json','candidate_trace_json','evidence_json','decision','reviewer','note','audit_id']];
 for(const r of audit.rows){const d=decisions[r.id];lines.push([r.id,r.preset,r.key,r.status,r.before?.value,r.before?.source,r.before?.line,r.after?.value,r.after?.source,r.after?.line,JSON.stringify(r.before?.trace||[]),JSON.stringify(r.after?.trace||[]),JSON.stringify(r.evidence),d?.state,d?.reviewer,d?.note,audit.auditId]);}
 download('preset-retest-worklist.csv','\uFEFF'+lines.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');say('CSV worklist download requested. Literal text has not been evaluated.');};
$('save-session').onclick=()=>{if(!data)return;download('preset-review-session.json',JSON.stringify({format:'preset-ancestry-session',version:1,case:data,auditId:audit.auditId,decisions},null,2),'application/json');dirty=false;say('Session download requested. Reopen it for a fingerprint-checked review.');};
function checked(s){
 if(!isObj(s)||s.format!=='preset-ancestry-session'||s.version!==1||!isObj(s.case)||!isObj(s.decisions))throw Error('Not a version 1 Preset Ancestry Proof session.');
 const a=analyze(s.case);if(a.auditId!==s.auditId)throw Error('Source or scope fingerprint mismatch.');
 const ids=new Map(a.rows.map(r=>[r.id,r])),ds=Object.create(null);for(const [id,d] of Object.entries(s.decisions)){const r=ids.get(id);
  if(!r||r.status==='blocked'||!isObj(d)||d.rowId!==id||d.preset!==r.preset||d.key!==r.key||d.auditId!==a.auditId||!own(states,d.state)||!valid(d.reviewer)||!valid(d.note))throw Error('Retest decision does not bind to an eligible setting in this comparison.');
  ds[id]={rowId:id,auditId:a.auditId,preset:r.preset,key:r.key,state:d.state,reviewer:d.reviewer,note:d.note};
 }
 return [s.case,a,ds];
}
$('session-file').onchange=protect(async()=>{const f=$('session-file').files[0];$('session-file').value='';if(!f||!replaceOK())return;if(f.size>40*1024*1024)throw Error('Session exceeds the 40 MiB limit.');
 let s;try{s=JSON.parse(await f.text());}catch{throw Error('Invalid session JSON.');}const c=checked(s);loadCase(...c,false);dirty=false;go('atlas');say('Session restored. Source and decision fingerprints checked.');});
go('atlas');await demo(true);
