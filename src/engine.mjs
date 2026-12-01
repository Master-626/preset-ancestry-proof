/** Read-only Prusa vendor bundle ancestry evidence. Portable ESM for browser and Node. */
const K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
const rotr = (x,n) => (x >>> n) | (x << (32-n));

/** Synchronous SHA-256 over UTF-8; used identically in file://, workers & Node. */
export function sha256(text) {
  const src = new TextEncoder().encode(text);
  const bytes = new Uint8Array(Math.ceil((src.length+9)/64)*64);
  bytes.set(src); bytes[src.length]=128;
  const dv=new DataView(bytes.buffer);
  dv.setUint32(bytes.length-8,Math.floor(src.length/2**29));
  dv.setUint32(bytes.length-4,src.length*8);
  const h=Uint32Array.from([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const w=new Uint32Array(64);
  for (let offset=0; offset<bytes.length; offset+=64) {
    for(let i=0;i<16;i++) w[i]=dv.getUint32(offset+i*4);
    for(let i=16;i<64;i++){
      const a=w[i-15], b=w[i-2];
      w[i]=(rotr(a,7)^rotr(a,18)^(a>>>3))+w[i-16]+(rotr(b,17)^rotr(b,19)^(b>>>10))+w[i-7];
    }
    let [a,b,c,d,e,f,g,q]=h;
    for(let i=0;i<64;i++){
      const t1=q+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^((~e)&g))+K[i]+w[i];
      const t2=(rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(a&c)^(b&c));
      q=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    const v=[a,b,c,d,e,f,g,q];
    for(let i=0;i<8;i++) h[i]+=v[i];
  }
  return Array.from(h,n=>n.toString(16).padStart(8,'0')).join('');
}

const sectionName = /^(print|filament|printer):(.+)$/;
const optionName = /^[A-Za-z_][A-Za-z0-9_]*$/;
const metadata = new Set(['inherits','alias','renamed_from','setting_id','printer_settings_id',
  'print_settings_id','filament_settings_id','compatible_printers','compatible_printers_condition',
  'compatible_prints','compatible_prints_condition','printer_notes','filament_notes','notes']);
const excluded = k => metadata.has(k) || /(?:_gcode$|^gcode_substitutions$|^printhost_|^print_host$|api_?key|password|authorization)/i.test(k);
function fail(msg){throw new Error(msg);}
const limit = 'Watchlist exceeds the evidence or traversal limit; select fewer presets/keys or a narrower native bundle';
const plain = t=>t && typeof t==='object'&&!Array.isArray(t);
const eq = (a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sectionLimit=8192, keyLimit=8192, rowsLimit=8192;

// Native unescape_strings_cstyle accepts semicolon lists and double-quoted
// names (including literal semicolons). Never resolve aliases/renamed_from,
// never split commas, and never silently concatenate malformed tokens.
function parentNames(value){
  if(!value)return [];
  let i=0,parents=[];
  while(i<value.length){
    while(i<value.length && /[ \t]/.test(value[i]))i++;
    let word='';
    if(value[i]==='"'){
      let ended=false;i++;
      while(i<value.length){
        let c=value[i++];
        if(c==='"'){ended=true;break;}
        if(c==='\\'){
          if(i>=value.length)fail('Dangling escape in quoted parent');
          c=value[i++];
          if(c!=='"'&&c!=='\\')fail('Unsupported quoted escape in parent name');
        }
        word+=c;
      }
      if(!ended)fail('Unclosed quote in inherits');
      while(i<value.length && /[ \t]/.test(value[i]))i++;
    } else {
      while(i<value.length && value[i]!==';')word+=value[i++];
      if(word!==word.trim() || word.includes('"'))fail('Ambiguous unquoted parent; quote the complete name');
    }
    if(!word || word.length>512 || /[\u0000-\u001f]/.test(word))fail('Empty or invalid parent name');
    parents.push(word);
    if(parents.length>128)fail('More than 128 parents');
    if(i===value.length)break;
    if(value[i++]!==';'||i===value.length)fail('Expected semicolon and another parent name');
  }
  if(new Set(parents).size!==parents.length)fail('Duplicate parent in inherits');
  return parents;
}

function parse(text,label,optional=false) {
  const sections=new Map(), keys=new Set();let skipped=0;
  if(optional&&text==='')return {sections,keys,metadata:{sections:0,ignoredSections:0,issues:0}};
  if(typeof text!=='string'||!text.trim()||text.length>8*1024*1024)
    fail(label+': supply a native INI text file (maximum 8 Mi characters)');
  const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  if(lines.length>150000)fail(label+': more than 150000 lines');
  let curr=null,sawHeader=false;
  for(let j=0;j<lines.length;j++){
    const line=j+1, s=lines[j].trim();
    if(!s || s[0]==='#' || s[0]===';')continue;
    if(s.length>131072)fail(label+':'+line+': line exceeds 128 Ki characters');
    if(s[0]==='['){
      const m=/^\[([^\r\n\[\]]+)\]$/.exec(s);
      if(!m)fail(label+':'+line+': malformed section header; cannot establish setting scope');
      const full=m[1];sawHeader=true;
      if(!sectionName.test(full)){curr=null;skipped++;continue;}
      if(full!==full.trim()||full.length>512 || /[\x00-\x1f]/.test(full))
        fail(label+':'+line+': invalid preset name');
      if(sections.has(full)){
        curr=sections.get(full);curr.issues.push('Duplicate section ['+full+'] at lines '+curr.line+' and '+line);
      } else {
        if(sections.size>=sectionLimit)fail(label+': too many presets');
        curr={full,line,family:full.slice(0,full.indexOf(':')),opts:new Map(),parents:[],
          inheritsLine:null,issues:[],seen:new Set()};
        sections.set(full,curr);
      }
      continue;
    }
    if(!sawHeader)fail(label+':'+line+': value outside of an INI section');
    if(!curr)continue;
    const at=s.indexOf('='),k=s.slice(0,at).trim();
    if(at<=0||!optionName.test(k)){curr.issues.push('Unsupported assignment in ['+curr.full+'] line '+line);continue;}
    if(curr.seen.has(k)){curr.issues.push('Duplicate key '+k+' in ['+curr.full+'] line '+line);continue;}
    curr.seen.add(k);
    const value=s.slice(at+1).trim(); // inline comments/semicolons in values are literal
    if(k==='inherits'){
      curr.inheritsLine=line;
      try {curr.parents=parentNames(value).map(n=>curr.family+':'+n);}
      catch(e){curr.issues.push('['+curr.full+'] line '+line+': '+e.message);}
    } else if(!excluded(k)){
      curr.opts.set(k,{value,line});keys.add(k);
      if(keys.size>keyLimit)fail(label+': too many distinct keys');
    }
  }
  if(!sections.size)fail(label+': no supported [print:...], [filament:...] or [printer:...] presets');
  let issues=0;for(const sec of sections.values())issues+=sec.issues.length;
  return {sections,keys,metadata:{sections:sections.size,ignoredSections:skipped,issues}};
}

/** Enumerate literal section IDs (not display aliases) and selectable keys. */
export function enumerate(baseline,candidate=''){
  const a=parse(baseline,'baseline',true),b=parse(candidate,'candidate',true);
  return {presets:[...new Set([...a.sections.keys(),...b.sections.keys()])].sort(),
    keys:[...new Set([...a.keys,...b.keys])].sort(), metadata:{baseline:a.metadata,candidate:b.metadata}};
}

function graph(doc,preset,budget) {
  if(!doc.sections.has(preset))return {exists:false,issues:[],visits:[],edges:[],shape:''};
  const visits=[],issues=new Set(),active=new Set(),edgeMap=new Map();let graphSize=0;
  function walk(name,path,parent){
    if(--budget.walk<0 || visits.length>12000 || path.length>96 || graphSize>1500000)fail(limit);
    const parentRef=parent?' from ['+parent.full+'] line '+parent.inheritsLine:'';
    if(active.has(name)){issues.add('Inheritance cycle: '+[...path,name].join(' → ')+parentRef);return;}
    const sec=doc.sections.get(name);
    if(!sec){issues.add('Missing same-bundle, same-family parent ['+name+']'+parentRef);return;}
    const route=[...path,name];
    for(const i of sec.issues)issues.add(i);
    if(issues.size>128)fail('Too many source issues to report: correct the bundle or choose fewer presets');
    active.add(name);
    if(!edgeMap.has(name))edgeMap.set(name,{preset:name,line:sec.line,parents:sec.parents,inheritsLine:sec.inheritsLine});
    for(const p of sec.parents)walk(p,route,sec);
    active.delete(name);
    // Postorder DFS: rightmost parent's inherited effective value supersedes
    // earlier parents, and local declarations supersede the complete parent set.
    const pathCost=route.reduce((sum,s)=>sum+s.length+4,0);
    graphSize+=pathCost;visits.push({sec,path:route,pathCost});
  }
  walk(preset,[],null);
  const edges=[...edgeMap.values()].sort((a,b)=>a.preset<b.preset?-1:a.preset>b.preset?1:0);
  return {exists:true,issues:[...issues],visits,edges,shape:JSON.stringify(edges.map(e=>[e.preset,e.parents]))};
}

function valueTrace(g,key,budget){
  if(g.issues.length || !g.exists)return null;
  const trace=[];
  for(const v of g.visits){
    if(--budget.scan<0)fail(limit);
    const a=v.sec.opts.get(key);
    if(a){
      budget.chars-=v.pathCost+a.value.length+160;
      if(budget.chars<0)fail(limit);
      trace.push({source:v.sec.full,value:a.value,line:a.line,path:v.path,winning:false});
    }
  }
  if(!trace.length)return null;
  const last=trace[trace.length-1];last.winning=true;
  return {value:last.value,source:last.source,path:last.path,line:last.line,trace,ancestry:g.edges};
}

function watchList(a,re,label){
  if(!Array.isArray(a)||!a.length||a.length>8192||a.some(x=>
    typeof x!=='string'||x.length>512||x!==x.trim()||!re.test(x)||/[\x00-\x1f]/.test(x))||new Set(a).size!==a.length)
    fail(label+': supply a nonempty list of distinct exact identifiers');
  return [...a];
}

function shadowDelta(a,b){
  const key=x=>JSON.stringify([x.source,x.path]);
  const from=new Map((a?.trace??[]).filter(t=>!t.winning).map(x=>[key(x),x]));
  const into=new Map((b?.trace??[]).filter(t=>!t.winning).map(x=>[key(x),x]));
  const changed=new Set();
  for(const k of new Set([...from.keys(),...into.keys()])){
    const x=from.get(k),y=into.get(k);
    if(!x||!y||x.value!==y.value)changed.add((x??y).source);
  }
  return [...changed].sort();
}

/** Literal bundle assignments only: no default substitution, macro execution,
 * numeric equivalence, cross-file lookup, compatibility inference or slicing. */
export function analyze(input){
  if(!plain(input))fail('Expected a native vendor-bundle comparison case');
  const presets=watchList(input.presets,sectionName,'presets'),keys=watchList(input.keys,optionName,'keys');
  if(presets.length*keys.length>rowsLimit)fail(limit);
  if(keys.some(excluded))fail('Watchlist contains metadata, script text, or transport credentials; select literal setting keys');
  if(input.title!==undefined&&(typeof input.title!=='string'||input.title.length>2048))fail('Invalid case title');
  const a=parse(input.baseline,'baseline'),b=parse(input.candidate,'candidate');
  const fingerprints={baseline:sha256(input.baseline),candidate:sha256(input.candidate)};
  const auditId=sha256(JSON.stringify(['preset-ancestry-v1',fingerprints,input.title??'',presets,keys]));
  const counts={unchanged:0,masked:0,changed:0,rewired:0,blocked:0,added:0,removed:0},rows=[];
  const budget={walk:150000,scan:2000000,chars:20*1024*1024}, maxPacket=24*1024*1024;let packet=0;
  for(const preset of presets){
    const x=graph(a,preset,budget),y=graph(b,preset,budget);
    for(const key of keys){
      const issues=[...x.issues.map(s=>'Baseline: '+s),...y.issues.map(s=>'Candidate: '+s)];
      const special=key.startsWith('custom_parameters_');
      if(special)issues.push('Structured custom_parameters_* JSON merge is outside literal last-wins scope');
      const before=special?null:valueTrace(x,key,budget),after=special?null:valueTrace(y,key,budget);
      const maskedSources=shadowDelta(before,after);
      let status,reason;
      if(issues.length){status='blocked';reason='Ancestry or parameter semantics cannot be established; inspect source diagnostics.';}
      else if(!before && !after){
        status='blocked';reason=!x.exists&&!y.exists?'Preset is absent from both bundles.':'No explicit or inherited literal for this key on either side; runtime defaults are unknown.';
        issues.push(reason);
      }else if(!before){status='added';reason=x.exists?'A bundle assignment became available; the former runtime default is not inferred.':'The selected preset and assignment appear in the candidate.';}
      else if(!after){status='removed';reason=y.exists?'The effective bundle assignment disappeared; runtime fallback is not inferred.':'The selected preset or its effective assignment is absent in the candidate.';}
      else if(before.value!==after.value){status='changed';reason='The winning literal changed for the selected preset.';}
      else if(!eq(before.path,after.path)||x.shape!==y.shape){status='rewired';reason='Winning literal is identical, but its origin/path or the ordered inheritance graph changed.';}
      else if(maskedSources.length){status='masked';reason='A shadowed assignment changed; a higher-precedence assignment still supplies the same literal.';}
      else {status='unchanged';reason='Same literal, winning path, ordered parent graph and shadowed assignments (line moves ignored).';}
      const evidence={reason,issues,maskedSources,baselinePresetPresent:x.exists,candidatePresetPresent:y.exists,
        baselinePath:before?.path??null,candidatePath:after?.path??null};
      const row={id:sha256(JSON.stringify([auditId,preset,key])),preset,key,status,before,after,evidence};
      packet+=JSON.stringify(row).length;
      if(packet>maxPacket)fail(limit);
      counts[status]++;rows.push(row);
    }
  }
  return {auditId,title:input.title??'',fingerprints,presets,keys,counts,rows,
    metadata:{baseline:a.metadata,candidate:b.metadata},scope:'Literal assignments in one vendor bundle per side; no runtime defaults applied.'};
}

