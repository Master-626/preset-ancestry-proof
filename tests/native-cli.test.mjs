import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url));
test('native file inventory -> selected impact -> no-clobber handoff',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'native-impact-')),run=(...a)=>spawnSync(process.execPath,[cli,...a],{cwd:dir,encoding:'utf8'});
 try{const c=JSON.parse(readFileSync(new URL('../examples/case.json',import.meta.url)));writeFileSync(path.join(dir,'old.ini'),c.baseline);writeFileSync(path.join(dir,'new.ini'),c.candidate);
 const inventory=run('inventory','old.ini','new.ini');assert.equal(inventory.status,0,inventory.stderr);const items=JSON.parse(inventory.stdout);assert.ok(items.presets.includes(c.presets[0]));
 const args=['impact','old.ini','new.ini','--preset',c.presets[0],'--key',c.keys[0],'--out','audit.json'];const result=run(...args);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(readFileSync(path.join(dir,'audit.json'))).rows.length,1);assert.equal(run(...args).status,2)
 }finally{rmSync(dir,{recursive:true,force:true})}
});
