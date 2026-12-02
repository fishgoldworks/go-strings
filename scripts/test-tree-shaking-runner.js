'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

test('tree-shaking executes the selected consumer package rather than checkout output', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-bundler-candidate-'));

  try {
    const selected = path.join(directory, 'node_modules/go-strings');

    fs.cpSync(path.join(root, 'package'), selected, { recursive: true });
    fs.writeFileSync(
      path.join(selected, 'esm/src/contains.mjs'),
      'export default function contains() { return false; }\n'
    );
    const result = spawnSync(process.execPath, ['scripts/test-tree-shaking.js', '--package', selected], {
      cwd: root,
      encoding: 'utf8',
      timeout: 60000
    });

    assert.ifError(result.error);
    assert.notEqual(result.status, 0, 'A broken selected candidate must fail even when checkout output passes');
    assert.match(result.stderr, /false !== true/);
  } finally {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  }
});
