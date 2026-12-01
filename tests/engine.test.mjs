import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {analyze,enumerate,sha256} from '../src/engine.mjs';

const sample=()=>JSON.parse(readFileSync(new URL('../examples/case.json',import.meta.url),'utf8'));
const fixture='[vendor]\nname = Example\n[print:*one*]\ndensity = 5%\n[print:*two*]\ninherits = *one*\ndensity = 8%\n[print:Kid]\ninherits = *two*\n';
const compare=(base=fixture,cand=base,presets=['print:Kid'],keys=['density'])=>
  analyze({title:'Comparison',baseline:base,candidate:cand,presets,keys});
const one=(...args)=>compare(...args).rows[0];

test('hashes agree with independent SHA256 on well-known and Unicode block boundaries',()=>{
  for(const s of ['','abc','a'.repeat(56),'ü'.repeat(86),'📎'.repeat(1000)])
    assert.equal(sha256(s),createHash('sha256').update(s).digest('hex'));
});

test('original sample independently exercises physical lines, three stages and both masking modes',()=>{
  const d=sample(),old=JSON.stringify(d),r=analyze(d);
  assert.equal(old,JSON.stringify(d));
  assert.deepEqual(r.counts,{unchanged:3,masked:2,changed:1,rewired:2,blocked:0,added:0,removed:0});
  const tray=r.rows.find(x=>x.preset==='print:Tray series'&&x.key==='perimeters');
  assert.deepEqual(tray.after.path,['print:Tray series','print:*skin*']);
  assert.deepEqual([tray.before.value,tray.after.value],['3','4']);
  const j=r.rows.find(x=>x.preset==='print:Service jig'&&x.key==='perimeters');
  assert.equal(j.after.source,'print:*bracket*');
  assert.equal(j.after.trace.filter(x=>x.winning).length,1);
  assert.deepEqual(j.evidence.maskedSources,['print:*skin*']);
  for(const t of j.after.trace)assert.equal(d.candidate.split('\n')[t.line-1],'perimeters = '+t.value);
});

test('rightmost parent contributes its effective inherited value, not only its local options',()=>{
  const s='[print:Left]\nx = L\n[print:Base]\nx = R\n[print:Right]\ninherits = Base\n[print:Kid]\ninherits = Left; Right';
  const r=one(s,s,['print:Kid'],['x']);
  assert.deepEqual(r.after.path,['print:Kid','print:Right','print:Base']);
  assert.deepEqual(r.after.trace.map(a=>a.value),['L','R']);
  const v=one(s,s.replace('Left; Right','Right; Left'),['print:Kid'],['x']);
  assert.equal(v.status,'changed');assert.equal(v.after.value,'L');
});

test('same literal new winning origin or reordered parents still requires review',()=>{
  const x='[print:A]\nx = 7\n[print:B]\nx = 7\n[print:Kid]\ninherits = A; B';
  const r=one(x,x.replace('A; B','B; A'),['print:Kid'],['x']);
  assert.equal(r.status,'rewired');
  assert.equal(r.before.source,'print:B');assert.equal(r.after.source,'print:A');
});

test('losing values retain their line and path under unchanged local override; no broad impact guess',()=>{
  const a=fixture+'density = 12%',b=a.replace('density = 5%','density = 6%');
  const r=one(a,b);
  assert.equal(r.status,'masked');
  assert.equal(r.after.line,10);assert.equal(r.after.value,'12%');
  assert.deepEqual(r.evidence.maskedSources,['print:*one*']);
  assert.deepEqual(r.after.trace.map(x=>x.path.length),[3,2,1]);
});

test('missing parent and cycle are blocked even when a plausible local override exists',()=>{
  for(const replacement of ['*missing*','Kid','*two*; *two*']){
    const r=one(fixture,fixture.replace('inherits = *two*','inherits = '+replacement)+'density = 99%\n');
    assert.equal(r.status,'blocked');
    assert.equal(r.after,null);assert.ok(r.before);
    assert.match(r.evidence.issues.join('\n'),/parent|cycle/i);
  }
});

test('metadata, aliases, renamed-from and printer/filament namespaces never resolve as same-family parents',()=>{
  const a='[print:base]\nalias = Pretty\nrenamed_from = Old\nx = 1\n[filament:base]\nx = 22\n[printer:base]\nx = 33\n[print:Kid]\ninherits = base\n';
  assert.equal(one(a,a,['print:Kid'],['x']).after.value,'1');
  for(const v of ['Pretty','Old','filament:base'])
    assert.equal(one(a,a.replace('inherits = base','inherits = '+v),['print:Kid'],['x']).status,'blocked');
  assert.deepEqual(enumerate(a).keys,['x']);
  for(const k of ['alias','renamed_from','inherits'])assert.throws(()=>compare(a,a,['print:Kid'],[k]),/metadata/);
});

test('quoted semicolon/quote names, same-name sections and inline semicolons',()=>{
  const a='\ufeff[printer:Base; studio]\r\nx = first ; remains literal\r\n[printer:Kit "B"]\r\nx = blue=light # not an inline comment\r\n'+
          '[printer:Kid]\r\ninherits = "Base; studio"; "Kit \\"B\\""\r\n';
  const r=one(a,a,['printer:Kid'],['x']);
  assert.equal(r.status,'unchanged');assert.equal(r.after.value,'blue=light # not an inline comment');
  assert.equal(r.after.trace[0].value,'first ; remains literal');assert.equal(r.after.line,4);
  for(const v of ['"Base; studio','"Base; studio"oops','"Bad\\z"','Base;','Base;;studio']){
    const b=a.slice(0,a.indexOf('inherits = '))+'inherits = '+v;
    assert.equal(one(a,b,['printer:Kid'],['x']).status,'blocked');
  }
});

test('duplicated sections, duplicated keys and malformed scoped assignments block their descendant only',()=>{
  for(const extra of ['[print:*two*]\nother = 1\n','[print:Other]\nbad\n[print:*two*]\nx = 8','']){
    const bad=extra?fixture+extra:fixture.replace('density = 8%','density = 8%\ndensity = 8%');
    const b=bad+'\n[print:Fine]\nx = yes\n';
    const r=compare(b,b,['print:Kid','print:Fine'],['density','x']);
    assert.equal(r.rows.find(x=>x.preset==='print:Kid'&&x.key==='density').status,'blocked');
    assert.equal(r.rows.find(x=>x.preset==='print:Fine'&&x.key==='x').status,'unchanged');
  }
  const bad=fixture.replace('density = 5%','orphan line without equals');
  assert.equal(one(fixture,bad).status,'blocked');
});

test('added and removed mean availability of file evidence; absent defaults are not inferred',()=>{
  assert.equal(one('[print:Kid]\nother = a',fixture).status,'added');
  assert.equal(one(fixture,'[print:Kid]\nother = a').status,'removed');
  assert.equal(one(fixture,'[print:Other]\ndensity = 8%').status,'removed');
  assert.equal(one(fixture,fixture,['print:Nope'],['density']).status,'blocked');
  assert.equal(one(fixture,fixture,['print:Kid'],['unspecified']).status,'blocked');
  const r=one(fixture,fixture.replace('density = 8%','density = '));
  assert.equal(r.status,'changed');assert.equal(r.after.value,'');
});

test('custom JSON merge options cannot be represented as a last-wins literal',()=>{
  const k='custom_parameters_print',s=fixture.replaceAll('density',k);
  const r=one(s,s,['print:Kid'],[k]);
  assert.equal(r.status,'blocked');assert.equal(r.before,null);
  assert.match(r.evidence.issues[0],/JSON merge/);
});

test('comments and line movements do not change verdict; edited inputs invalidate proofs',()=>{
  const b='; comment\n'+fixture+'\n# other comment';
  const v=compare(fixture,b),orig=compare(fixture,fixture);
  assert.equal(v.rows[0].status,'unchanged');assert.notEqual(v.rows[0].before.line,v.rows[0].after.line);
  assert.notEqual(v.auditId,orig.auditId);assert.notEqual(v.rows[0].id,orig.rows[0].id);
  assert.equal(v.rows[0].id,compare(fixture,b).rows[0].id);
  assert.equal(v.fingerprints.candidate,createHash('sha256').update(b).digest('hex'));
});

test('enumeration includes hidden templates and union, excludes non-FFF sections and unsafe transport fields',()=>{
  const a='[vendor]\nurl = do-not-fetch\n[print:*base*]\nx = {do_not_evaluate}\nstart_gcode = no\nprinthost_apikey = secret\n'+
          '[sla_print:S]\ny = resin\n[printer_model:Test]\nmodel_name = X\n';
  const b='[filament:Fabric]\nm = around\n';
  const r=enumerate(a,b);
  assert.deepEqual(r.presets,['filament:Fabric','print:*base*']);assert.deepEqual(r.keys,['m','x']);
  assert.equal(r.metadata.baseline.ignoredSections,3);
  assert.equal(one(a,a,['print:*base*'],['x']).before.value,'{do_not_evaluate}');
  assert.throws(()=>compare(a,a,['print:*base*'],['start_gcode']),/metadata/);
});

test('limits and malformed top-level input error cleanly; valid retry unaffected',()=>{
  for(const bad of ['key=value','[print:bad] tail\nx=4','[vendor]\nname=foo','']){
    assert.throws(()=>compare(fixture,bad));
  }
  assert.throws(()=>compare(fixture,fixture,['print:Kid','print:Kid']),/distinct/);
  const nodes=['[print:p0]\nx = base','[print:p1]\ninherits = p0'];
  for(let i=2;i<32;i++)nodes.push('[print:p'+i+']\ninherits = p'+(i-2)+'; p'+(i-1));
  const giant=nodes.join('\n');
  assert.throws(()=>compare(giant,giant,['print:p31'],['x']),/traversal limit/);
  assert.equal(one().status,'unchanged');
});
