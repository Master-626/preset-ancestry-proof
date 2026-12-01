'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{createInterface}=require('node:readline'),fs=require('node:fs/promises'),path=require('node:path'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const repo=path.resolve(__dirname,'..');
async function server(){
 const proc=spawn(process.execPath,['cli.mjs','serve','--port','0'],{cwd:repo,stdio:['ignore','pipe','pipe'],windowsHide:true});let stderr='';proc.stderr.on('data',b=>{stderr+=String(b).slice(0,500)});
 try{const url=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Timed out: '+stderr)),15000),rl=createInterface({input:proc.stdout});
  const finish=(fn,v)=>{clearTimeout(t);rl.close();fn(v)};rl.on('line',line=>{const m=line.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)finish(resolve,m[0]);});proc.once('error',e=>finish(reject,e));proc.once('exit',()=>finish(reject,Error('Server exited: '+stderr)));});return [proc,url];}
 catch(e){proc.kill();throw e;}
}
(async()=>{
 const [proc,url]=await server();let browser;
 try{
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),p=await ctx.newPage(),errors=[],consoleErrors=[],bad=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});p.on('response',r=>{if(r.status()>=400)bad.push(r.url())});p.on('dialog',d=>d.accept());
  const l=s=>p.locator(s),click=s=>l(s).click(),select=(s,v)=>l(s).selectOption(v),fill=(s,x)=>l(s).fill(x);
  const msg=t=>p.waitForFunction(t=>document.getElementById('message').textContent.includes(t),t);
  const setting=key=>click('#key-list button[data-key="'+key+'"]');
  const upload=(id,name,text)=>l(id).setInputFiles({name,mimeType:name.endsWith('.ini')?'text/plain':'application/json',buffer:Buffer.from(text)});
  const dl=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);assert.equal(await d.failure(),null);return fs.readFile(await d.path(),'utf8');};
  const fixture=JSON.parse(await fs.readFile(path.join(repo,'examples/case.json'),'utf8'));
  await p.goto(url);await l('#key-list button').first().waitFor();assert.equal(await l('#preset-filter option').count(),4);assert.equal(await l('#key-list button').count(),2);
  assert.equal(await l('#preset-filter').inputValue(),'print:Service jig');assert.match(await l('#proof').innerText(),/Masked change/);
  assert.deepEqual(await l('#proof .literal').allTextContents(),['3','3']);assert.deepEqual(await l('#proof .shadow-note code').allTextContents(),['3','4']);
  if(process.env.PRESET_QA_SCREENSHOT)await p.screenshot({path:process.env.PRESET_QA_SCREENSHOT});
  await select('#preset-filter','print:Tray series');await setting('perimeters');assert.deepEqual(await l('#proof .literal').allTextContents(),['3','4']);
  await click('#trace-details summary');assert.match(await l('#trace-details pre').innerText(),/"line": 12/);
  await select('#preset-filter','print:Corner bracket');await setting('perimeters');assert.match(await l('#proof').innerText(),/Rewired source/);
  await select('#preset-filter','print:Tray series');await setting('perimeters');await click('#review-decision summary');await select('#decision-state','retest');
  await fill('#reviewer','Profile QA');await fill('#decision-note','Recheck the effective perimeter count.');await click('#save-decision');await msg('Retest decision recorded');
  await click('#tab-handoff');const report=JSON.parse(await dl('#export-json')),session=JSON.parse(await dl('#save-session'));const key=report.rows.find(r=>r.preset==='print:Tray series'&&r.key==='perimeters').id;
  assert.equal(report.rows.length,8);assert.equal(report.decisions[key].state,'retest');assert.equal(session.decisions[key].auditId,report.auditId);
  const csv=await dl('#export-csv');assert.match(csv,/candidate_trace_json/);assert.match(csv,/Profile QA/);
  console.log('ok - grouped atlas, local/later-parent masking vs exposed value, rewired path, full source lines, decision and evidence exports');

  await click('#tab-sources');await upload('#candidate-file','malformed.ini','[print:bad\nsetting = 1\n');await msg('malformed.ini loaded');await click('#apply-sources');
  assert(await l('#source-error').isVisible());assert.match(await l('#source-error').innerText(),/Draft not applied/);
  await click('#tab-handoff');assert.deepEqual(JSON.parse(await dl('#export-json')),report);
  const raw='\uFEFF'+fixture.candidate.replace('[print:*skin*]','[print:*skin*]\nnew_field = <b>literal only</b>').replaceAll('\n','\r\n');
  await click('#tab-sources');await upload('#candidate-file','candidate.ini',raw);await msg('candidate.ini loaded');await click('#discover');await msg('Indexed');
  await select('#key-picker','new_field');await click('#append-key');await select('#preset-picker','filament:Studio spool');await click('#append-preset');
  await click('#apply-sources');await msg('Sources compared');await select('#preset-filter','print:Tray series');await setting('new_field');assert.match(await l('#proof').innerText(),/<b>literal only<\/b>/);assert.equal(await l('#proof .literal b').count(),0);
  await select('#preset-filter','filament:Studio spool');await select('#status-filter','blocked');assert((await l('#key-list button').count())>=1);await click('#review-decision summary');assert.equal(await l('#save-decision').count(),0);
  await click('#tab-handoff');const revised=JSON.parse(await dl('#export-json'));assert.equal(revised.rows.length,15);assert.deepEqual(revised.decisions,{});assert.notEqual(revised.auditId,report.auditId);
  assert.equal(revised.fingerprints.candidate,createHash('sha256').update(raw).digest('hex'));assert.equal(JSON.parse(await dl('#save-session')).case.candidate,raw);
  console.log('ok - malformed import rollback, native name picker, scope change invalidation, literal text rendering, blocked decisions and exact BOM/CRLF fingerprint');

  await upload('#session-file','restore.json',JSON.stringify(session));await msg('Session restored');
  await select('#preset-filter','print:Tray series');await setting('perimeters');assert.match(await l('#review-decision summary').innerText(),/Profile QA/);
  await click('#tab-handoff');const stale=structuredClone(session);stale.case.candidate+='\n# changed';await upload('#session-file','stale.json',JSON.stringify(stale));await msg('fingerprint mismatch');
  const invalid=structuredClone(session);invalid.decisions[key].preset='print:Wrong';await upload('#session-file','invalid.json',JSON.stringify(invalid));await msg('eligible setting');
  await upload('#session-file','bad.json','{');await msg('Invalid session JSON');assert.deepEqual(JSON.parse(await dl('#export-json')),report);
  await p.setViewportSize({width:375,height:820});for(const k of ['atlas','sources','handoff']){await click('#tab-'+k);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Phone overflows '+k);}
  assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);assert.deepEqual(bad,[]);console.log('ok - full session round trip, malformed/stale/misbound recovery, 375px layout, no console/network errors');
 }finally{if(browser)await browser.close();proc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
