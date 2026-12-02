'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');

const root = path.resolve(__dirname, '../..');

function runFixture(t, files = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-coverage-'));
  const checkout = path.join(directory, '.tmp', 'checkout');

  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  for (const [name, source] of Object.entries({
    'package.json': '{"type":"commonjs"}',
    'index.js': "module.exports = require('./src/used');",
    'src/used.js': 'module.exports = 42;',
    'test/fixture.test.js':
      "require('node:test')('loads source', () => require('node:assert/strict').equal(require('..'), 42));",
    ...files
  })) {
    const target = path.join(checkout, name);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, source);
  }

  for (const name of ['scripts/test.js', 'scripts/coverage-inventory.js']) {
    const source = path.join(root, name);
    const target = path.join(checkout, name);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }

  const env = { ...process.env };

  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(
    process.execPath,
    [
      'scripts/test.js',
      '--test-reporter=tap',
      '--experimental-test-coverage',
      '--test-coverage-include=index.js',
      '--test-coverage-include=src/**/*.js',
      '--test-coverage-exclude=src/**/temp/**',
      '--test-coverage-exclude=src/**/.tmp/**',
      '--test-coverage-lines=100',
      '--test-coverage-branches=100',
      '--test-coverage-functions=100'
    ],
    { cwd: checkout, env, encoding: 'utf8', timeout: 15000 }
  );

  assert.ifError(result.error);

  return result;
}

test('coverage rejects an unloaded maintained source even when measured totals are 100%', (t) => {
  const result = runFixture(t, { 'src/unloaded.js': 'module.exports = 99;' });

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /Missing source coverage entry: src\/unloaded\.js/);
});

test('coverage requires the maintained root entry to be measured too', (t) => {
  const result = runFixture(t, {
    'test/fixture.test.js': "require('node:test')('loads source', () => require('../src/used'));"
  });

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /Missing source coverage entry: index\.js/);
});

test('coverage includes nested runtime sources and excludes nested experiments', (t) => {
  const result = runFixture(t, {
    'src/used.js':
      "require('./nested/temp/local'); require('./.tmp/local'); module.exports = require('./nested/value');",
    'src/nested/value.js': 'module.exports = 42;',
    'src/nested/temp/local.js': 'module.exports = 99;',
    'src/.tmp/local.js': 'module.exports = 99;'
  });

  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /\bvalue\.js\s+\|/);
  assert.doesNotMatch(result.stdout, /\blocal\.js\s+\|/);
});
