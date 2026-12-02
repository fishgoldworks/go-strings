'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const S = require('..');

test('the package provides genuine ESM and no runtime CommonJS bridge', async () => {
  const file = path.resolve(__dirname, '../package/esm/index.mjs');

  assert.equal(fs.existsSync(file), true, 'generated ESM entry is missing');
  const esm = await import(pathToFileURL(file));

  assert.deepEqual(
    Object.keys(esm)
      .filter((x) => x !== 'default')
      .sort(),
    Object.keys(S).sort()
  );
  assert.equal(esm.replaceMany('a', [{ target: 'a', replacement: 'A' }]), 'A');
  assert.equal(esm.countGraphemes('👩🏽‍💻'), 1);
  assert.equal(esm.truncate('a, b, c', 5, { separator: ', ' }), 'a, b');
  const all = fs
    .readdirSync(path.resolve(__dirname, '../package/esm'), { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile() && x.name.endsWith('.mjs'));

  for (const f of all)
    assert.doesNotMatch(fs.readFileSync(path.join(f.parentPath, f.name), 'utf8'), /\brequire\s*\(|module\.exports/);
  assert.deepEqual(require('../package/package.json').sideEffects, [
    './dist/go-strings.js',
    './dist/go-strings.min.js'
  ]);
  assert.notEqual(
    require('../package/package.json').exports['.'][0].import.default,
    require('../package/package.json').exports['.'][0].require.default
  );
});
