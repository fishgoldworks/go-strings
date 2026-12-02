'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createRequire } = require('node:module');
const packageRequire = createRequire(require.resolve('../package/index.js'));
const S = require('../package/index.js');
const pkg = require('../package/package.json');

test('all public functions have stable and legacy typed export paths', () => {
  for (const name of Object.keys(S)) {
    for (const alias of [name, name + '.js', 'src/' + name, 'src/' + name + '.js']) {
      assert.equal(packageRequire('go-strings/' + alias), S[name], alias);
      assert.deepEqual(pkg.exports['./' + alias], [
        {
          import: { types: `./esm/src/${name}.d.mts`, default: `./esm/src/${name}.mjs` },
          require: { types: `./src/${name}.d.ts`, default: `./src/${name}.js` },
          default: `./src/${name}.js`
        },
        `./src/${name}.js`
      ]);
    }
  }

  for (const alias of ['', '/index', '/index.js', '/src/Strings', '/src/Strings.js']) {
    assert.equal(packageRequire('go-strings' + alias), S);
  }

  assert.equal(packageRequire('go-strings/package.json'), pkg);
});

test('unsupported internal and accidental wildcard subpaths are not exported', () => {
  for (const alias of [
    'src/internal/scan',
    'src/internal/scan.js',
    'internal/scan',
    'internal/scan.js',
    'Strings',
    'missing',
    'src/missing',
    'src/contains.d.ts'
  ]) {
    assert.throws(() => packageRequire('go-strings/' + alias), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  }
});
