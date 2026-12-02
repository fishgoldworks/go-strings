'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function inFreshApi(mode, action, scenario) {
  const entries = Object.fromEntries(
    ['root', 'escapeRegExp', 'search', 'count'].map((name) => [
      name,
      mode === 'commonjs'
        ? path.resolve(__dirname, name === 'root' ? '../index.js' : `../src/${name}.js`)
        : pathToFileURL(
            path.resolve(__dirname, name === 'root' ? '../package/esm/index.mjs' : `../package/esm/src/${name}.mjs`)
          ).href
    ])
  );
  const load =
    mode === 'commonjs'
      ? `async (name = 'root') => require((${JSON.stringify(entries)})[name])`
      : `async (name = 'root') => (await import((${JSON.stringify(entries)})[name])).default`;
  const code = `const assert = require('node:assert/strict');
    (${action.toString()})(assert, ${load}, ${JSON.stringify(scenario)}).then(() => {
      process.stdout.write('SCAN_CAPABILITY_COMPLETE\\n');
    }).catch(error => { console.error(error); process.exitCode = 1; });`;
  const child = spawnSync(process.execPath, ['-e', code], {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: 1024 * 1024
  });

  assert.equal(child.error, undefined, `${mode}: ${child.error?.message}`);
  assert.equal(child.status, 0, `${mode}: ${child.stderr}${child.stdout}`);
  assert.equal(child.stdout, 'SCAN_CAPABILITY_COMPLETE\n', `${mode}: incomplete child`);
}

for (const mode of ['commonjs', 'module']) {
  for (const getter of ['unicodeSets', 'unicode', 'sticky']) {
    for (const order of ['utility-first', 'scanner-first']) {
      test(`scan capability lifecycle: ${mode} ${getter} stays consistent across ${order} standalone imports`, () => {
        inFreshApi(
          mode,
          async (assert, load, scenario) => {
            const target = new RegExp(
              '(?:)',
              scenario.getter === 'unicodeSets' ? 'v' : scenario.getter === 'sticky' ? 'uy' : 'u'
            );
            const first = await load(scenario.order === 'utility-first' ? 'escapeRegExp' : 'search');

            if (scenario.order === 'utility-first') assert.equal(first('a-z'), '\\x61\\x2dz');
            else assert.deepEqual(first('😀', /(?:)/u, 1), { index: 2, value: '' });
            delete RegExp.prototype[scenario.getter];
            const escapeRegExp = await load('escapeRegExp');
            const search = await load('search');
            const count = await load('count');

            assert.equal(escapeRegExp('a-z'), '\\x61\\x2dz');
            assert.deepEqual(
              search('😀', target, 1),
              scenario.getter === 'sticky' ? undefined : { index: 2, value: '' },
              'standalone modules retain one capability snapshot'
            );
            // A stale Unicode snapshot can loop forever; the fresh-process timeout bounds counting.
            assert.equal(
              count('😀', target, scenario.getter === 'sticky' ? 1 : 0),
              scenario.getter === 'sticky' ? 0 : 2
            );
            assert.equal(count('aba', 'a'), 2, 'literal control');
          },
          { getter, order }
        );
      });
    }
  }

  test(`scan capability lifecycle: ${mode} retained Unicode flags survive optional getter removal`, () => {
    inFreshApi(mode, async (assert, load) => {
      const api = await load();
      const target = /(?:)/v;

      assert.equal(api.count('😀', target), 2, 'native-present control');
      assert.deepEqual(api.search('😀', target, 1), { index: 2, value: '' });
      delete RegExp.prototype.unicodeSets;
      assert.deepEqual(api.search('😀', target, 1), { index: 2, value: '' });
      // The child timeout bounds the regression: code-unit progress would let
      // Unicode exec rewind from the trailing surrogate and loop indefinitely.
      assert.equal(api.count('😀', target), 2);
      assert.deepEqual(api.searchAll('😀', target), [
        { index: 0, value: '' },
        { index: 2, value: '' }
      ]);
      assert.equal(api.replaceAll('😀', target, '-'), '-😀-');
      assert.equal(api.removeAll('😀', target), '😀');
      let reads = 0;

      Object.defineProperty(RegExp.prototype, 'unicodeSets', {
        configurable: true,
        get() {
          reads++;
          throw new Error('changed capability getter');
        }
      });
      assert.equal(api.count('😀', target), 2);
      assert.equal(reads, 0, 'captured intrinsics ignore a later throwing getter');
      assert.equal(api.contains('abc', /b/), true, 'ordinary regex control');
      assert.equal(api.count('aba', 'a'), 2, 'literal control');
    });
  });

  test(`scan capability lifecycle: ${mode} captured required Unicode and sticky intrinsics stay consistent`, () => {
    inFreshApi(mode, async (assert, load) => {
      const api = await load();
      const unicode = /(?:)/u;
      const sticky = /(?:)/uy;

      assert.equal(api.count('😀', unicode), 2);
      assert.equal(api.search('😀', sticky, 1), undefined);
      delete RegExp.prototype.sticky;
      assert.equal(api.search('😀', sticky, 1), undefined);
      delete RegExp.prototype.unicode;
      assert.deepEqual(api.search('😀', unicode, 1), { index: 2, value: '' });
      assert.equal(api.count('😀', unicode), 2);
    });
  });

  test(`scan capability lifecycle: ${mode} absent optional descriptors leave ordinary regexes usable`, () => {
    inFreshApi(mode, async (assert, load) => {
      delete RegExp.prototype.dotAll;
      delete RegExp.prototype.hasIndices;
      delete RegExp.prototype.unicodeSets;
      const api = await load();

      assert.deepEqual(api.search('A', /a/i), { index: 0, value: 'A' });
      assert.equal(api.count('😀', /(?:)/u), 2);
      assert.equal(api.replaceAll('aba', /a/, 'X'), 'XbX');
    });
  });
}
