import {readdirSync} from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

// Check source and test modules without installing dependencies or using shell globs.
const root = process.cwd();
const ignored = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', 'test-results', '__pycache__']);
const files = [];
function collect(directory) {
  for (const entry of readdirSync(directory, {withFileTypes: true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory() && !ignored.has(entry.name)) collect(file);
    else if (entry.isFile() && /\.[mc]js$/.test(entry.name)) files.push(file);
  }
}
collect(root);
if (!files.length) {
  console.error('No .mjs or .cjs files found to check. Run this command from the source checkout.');
  process.exitCode = 1;
}
for (const file of files.sort()) {
  const result = spawnSync(process.execPath, ['--check', file], {encoding: 'utf8', windowsHide: true});
  if (result.status !== 0) {
    console.error(`Syntax check failed: ${path.relative(root, file)}`);
    if (result.error) console.error(result.error.message);
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log(`Checked ${files.length} JavaScript modules.`);
