import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {analyze} from '../src/engine.mjs';

const file=process.env.PRESET_PROOF_VENDOR_INI;
const expectedHash='5fb95a72866064d28a53a3643922f7af62c663594ee99f377238e2584a71c4e7';
const hash = data => createHash('sha256').update(data).digest('hex');
test('official 0.1.18 INI: two manual line witnesses; no external code executed', {skip:!file},()=>{
  const bytes=readFileSync(file);
  assert.equal(hash(bytes),expectedHash,'See docs/vendor-control.md for the exact upstream revision');
  const text=bytes.toString('utf8'), lines=text.split(/\r?\n/);
  const literalAt = (line,key) => {
    const [name,...value]=lines[line-1].split('=');
    assert.equal(name.trim(),key);
    return value.join('=').trim();
  };
  const preset='print:0.20mm NORMAL SOLUBLE FULL';
  assert.equal(lines[465].trim(),'['+preset+']');
  assert.deepEqual(literalAt(467,'inherits').split(';').map(v=>v.trim()),['*0.20mm*','*soluble_support*']);
  const r=analyze({baseline:text,candidate:text,presets:[preset],keys:['skirts','layer_height']});
  assert.equal(r.counts.unchanged,2);
  assert.equal(r.rows.length,2);
  assert.deepEqual(r.fingerprints,{baseline:expectedHash,candidate:expectedHash});
  for(const [key,section,line,expected] of [
    ['skirts','print:*soluble_support*',162,'0'],
    ['layer_height','print:*0.20mm*',409,'0.2'],
  ]){
    const row=r.rows.find(x=>x.key===key);
    assert.equal(literalAt(line,key),expected);
    for(const side of [row.before,row.after]){
      assert.equal(side.value,expected);
      assert.equal(side.source,section);
      assert.equal(side.line,line);
      assert.deepEqual(side.path,[preset,section]);
    }
  }
  const masked=r.rows.find(x=>x.key==='skirts').before.trace.find(x=>!x.winning);
  assert.equal(masked.line,93);
  assert.equal(masked.value,literalAt(93,'skirts'));
  assert.equal(hash(readFileSync(file)),expectedHash);
});
