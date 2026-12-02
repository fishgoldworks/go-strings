'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const fs = require('node:fs');
const cases = require('./fixtures/all-cases');

test('package root loads without relying on globals or absent modules', () => {
  let Strings;

  assert.doesNotThrow(() => {
    Strings = require('..');
  });
  assert.deepEqual(Object.keys(Strings).sort(), Object.keys(cases).concat('CASES').sort());
});

for (const [name, [args, expected]] of Object.entries(cases)) {
  test(`${name}: direct module executes independently`, () => {
    const fn = require(`../src/${name}`);
    let result;

    assert.doesNotThrow(() => {
      result = fn(...args);
    });
    assert.deepEqual(result, expected);
  });

  test(`${name}: root export matches the direct function`, () => {
    const Strings = require('..');

    assert.equal(Strings[name], require(`../src/${name}`));
    assert.deepEqual(Strings[name](...args), expected);
  });
}

test('legacy Strings entry is a compatibility alias, not a circular dependency', () => {
  assert.equal(require('../src/Strings'), require('..'));
});

test('production modules have no undeclared historical helper dependencies', () => {
  for (const name of Object.keys(cases)) {
    const source = fs.readFileSync(path.join(__dirname, '..', 'src', `${name}.js`), 'utf8');

    assert.doesNotMatch(source, /\b(?:Types|Numbers|Objects|Arrays|Strings)\./);
  }
});

test('package metadata points to real verification tooling and no runtime dependencies', () => {
  const pkg = require('../package/package.json');
  const development = require('../package.json');

  assert.equal(development.private, true);
  assert.equal(development.exports, undefined);
  assert.equal(development.engines.node, '>=22.16.0');
  assert.equal(pkg.type, 'commonjs');
  assert.equal(pkg.main, 'index.js');
  assert.equal(pkg.engine, undefined);
  assert.equal(pkg.engines.node, '>=8.0.0');
  assert.deepEqual(Object.keys(pkg.dependencies || {}), []);
  assert.equal(pkg.devDependencies, undefined);
  assert.deepEqual(development.devDependencies, {
    typescript: '5.8.3',
    acorn: '8.15.0',
    'regexpu-core': '6.2.0',
    '@eslint/js': '10.0.1',
    '@stylistic/eslint-plugin': '5.10.0',
    'eslint-plugin-jsdoc': '63.3.3',
    esbuild: '0.25.12',
    eslint: '10.11.0',
    globals: '16.5.0',
    playwright: '1.57.0',
    prettier: '3.9.6',
    'typescript-eslint': '8.70.1'
  });
  assert.equal(pkg.types, 'index.d.ts');
  assert.equal(pkg.license, 'MIT');
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes('src/*.js'));
  assert.ok(pkg.files.includes('src/internal/*.js'));
  assert.ok(!pkg.files.includes('src'), 'historical nested directories must not be published');
  for (const metric of ['lines', 'branches', 'functions']) {
    assert.ok(development.scripts.coverage.includes(`--test-coverage-${metric}=100`));
  }

  assert.equal(pkg.scripts, undefined);
  assert.equal(development.scripts.prepublishOnly, 'node scripts/guard-publish.js');
  for (const file of ['scripts/test-doc-examples.js', 'scripts/test-package.js']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', file)), `${file} must exist`);
  }
});
