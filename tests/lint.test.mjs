import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const checker = fileURLToPath(new URL('../tools/check.mjs', import.meta.url));
function fixture(t, sources) {
  const directory = mkdtempSync(path.join(tmpdir(), 'preset syntax check '));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  for (const [name, source] of Object.entries(sources)) {
    const file = path.join(directory, name);
    mkdirSync(path.dirname(file), {recursive: true});
    writeFileSync(file, source);
  }
  return () => spawnSync(process.execPath, [checker], {cwd: directory, encoding: 'utf8', windowsHide: true});
}

test('syntax gate checks nested ESM and CommonJS without executing them or checking generated files', t => {
  const run = fixture(t, {
    'src/valid.mjs': 'export const answer = 42; throw new Error("Do not execute source");',
    'tests/nested/valid.cjs': 'module.exports = 42; throw new Error("Do not execute tests");',
    'node_modules/invalid/index.mjs': 'export const = ;',
    'dist/bundle.cjs': 'const = ;',
  });
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Checked 2 JavaScript modules\./);
});

for (const extension of ['mjs', 'cjs']) {
  test(`syntax gate fails for an invalid nested .${extension} file`, t => {
    const run = fixture(t, {
      'valid.mjs': 'export const ok = true;',
      [`nested/broken.${extension}`]: 'const broken = ;',
    });
    const result = run();
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Syntax check failed:.*broken\./);
    assert.match(result.stderr, /SyntaxError/);
    assert.doesNotMatch(result.stdout, /Checked \d+ JavaScript modules\./);
  });
}

test('syntax gate does not pass when no modules were checked', t => {
  const result = fixture(t, {})();
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /No \.mjs or \.cjs files found/);
});
