import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url));
test('native file inventory -> selected impact -> no-clobber handoff',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'native-impact-')),run=(...a)=>spawnSync(process.execPath,[cli,...a],{cwd:dir,encoding:'utf8'});
 try{const c=JSON.parse(readFileSync(new URL('../examples/case.json',import.meta.url)));writeFileSync(path.join(dir,'old.ini'),c.baseline);writeFileSync(path.join(dir,'new.ini'),c.candidate);
 const inventory=run('inventory','old.ini','new.ini');assert.equal(inventory.status,0,inventory.stderr);const items=JSON.parse(inventory.stdout);assert.ok(items.presets.includes(c.presets[0]));
 const args=['impact','old.ini','new.ini','--preset',c.presets[0],'--key',c.keys[0],'--out','audit.json'];const result=run(...args);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(readFileSync(path.join(dir,'audit.json'))).rows.length,1);assert.equal(run(...args).status,2)
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('impact findings gate is opt-in and matches every report status',async(t)=>{
 const parent='[print:Base]\nperimeters = 3\n[print:Target]\ninherits = Base\n';
 const local=parent+'perimeters = 5\n';
 const branch='[print:Base]\nperimeters = 3\n[print:Alternate]\nperimeters = 3\n[print:Target]\ninherits = Base\n';
 const cases=[
  ['unchanged',parent,parent,0],
  ['masked',local,local.replace('perimeters = 3','perimeters = 4'),0],
  ['changed',parent,parent.replace('perimeters = 3','perimeters = 4'),3],
  ['rewired',branch,branch.replace('inherits = Base','inherits = Alternate'),3],
  ['blocked',parent,parent.replace('inherits = Base','inherits = Missing'),3],
  ['added','[print:Other]\nperimeters = 3\n','[print:Target]\nperimeters = 3\n',3],
  ['removed','[print:Target]\nperimeters = 3\n','[print:Other]\nperimeters = 3\n',3]
 ];
 for(const [status,baseline,candidate,exit] of cases){
  await t.test(status,()=>{
   const dir=mkdtempSync(path.join(tmpdir(),'impact-gate-'));
   const run=(...args)=>spawnSync(process.execPath,[cli,'impact','old.ini','new.ini',...args],{cwd:dir,encoding:'utf8'});
   try{
    writeFileSync(path.join(dir,'old.ini'),baseline);writeFileSync(path.join(dir,'new.ini'),candidate);
    const selection=['--preset','print:Target','--key','perimeters'];
    const original=run(...selection);assert.equal(original.status,0,original.stderr);
    const report=JSON.parse(original.stdout);assert.equal(report.rows[0].status,status);
    const gated=run('--fail-on-findings',...selection);assert.equal(gated.status,exit,gated.stderr);
    assert.deepEqual(JSON.parse(gated.stdout),report);
   }finally{rmSync(dir,{recursive:true,force:true})}
  });
 }
});

test('impact findings gate accepts option ordering and preserves output/I/O behavior',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'impact-output-'));
 const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:'utf8'});
 try{
  writeFileSync(path.join(dir,'old.ini'),'[print:Target]\nperimeters = 3\n');
  writeFileSync(path.join(dir,'new.ini'),'[print:Target]\nperimeters = 4\n');
  const selection=['impact','old.ini','new.ini','--preset','print:Target','--key','perimeters'];
  const expected=run(...selection);assert.equal(expected.status,0,expected.stderr);
  for(const options of [
   ['--preset','print:Target','--fail-on-findings','--key','perimeters'],
   ['--preset','print:Target','--key','perimeters','--fail-on-findings']
  ]){
   const result=run('impact','old.ini','new.ini',...options);assert.equal(result.status,3,result.stderr);
   assert.deepEqual(JSON.parse(result.stdout),JSON.parse(expected.stdout));
  }
  const args=[...selection,'--out','report.json','--fail-on-findings'];
  const written=run(...args);assert.equal(written.status,3,written.stderr);assert.equal(written.stdout,'');
  const saved=readFileSync(path.join(dir,'report.json'),'utf8');assert.equal(saved,expected.stdout);
  const existing=run(...args);assert.equal(existing.status,2,existing.stderr);
  assert.equal(readFileSync(path.join(dir,'report.json'),'utf8'),saved);
  const missing=run('impact','missing.ini','new.ini','--fail-on-findings','--preset','print:Target','--key','perimeters');
  assert.equal(missing.status,2,missing.stderr);assert.equal(missing.stdout,'');
  for(const options of [['--key','--fail-on-findings'],['--out','--fail-on-findings'],['--unknown']]){
   const invalid=run(...selection,...options);assert.equal(invalid.status,2,invalid.stderr);assert.equal(invalid.stdout,'');
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('CLI help lists native commands and the optional findings gate',()=>{
 const result=spawnSync(process.execPath,[cli,'--help'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/node cli\.mjs inventory <old\.ini> <new\.ini>/);
 assert.match(result.stdout,/node cli\.mjs impact[^\n]+\[--fail-on-findings\]/);
});
