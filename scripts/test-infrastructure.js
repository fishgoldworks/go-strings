'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function temporary(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-infrastructure-'));

  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  return directory;
}

function run(args, cwd = root) {
  const env = { ...process.env };

  delete env.NODE_TEST_CONTEXT; // The child owns its runner; do not inherit Node's internal worker protocol.
  delete env.NODE_PATH; // Fixtures must resolve their own explicit dependencies.
  const result = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 20000 });

  assert.ifError(result.error);

  return result;
}

// Exercise the actual mutation CLI against one disposable rule, not a copy of its verdict logic.
function mutation(t, after, testSource) {
  const directory = temporary(t);

  for (const name of ['scripts', 'src', 'test', 'package']) fs.mkdirSync(path.join(directory, name));
  fs.cpSync(path.join(root, 'scripts/lib'), path.join(directory, 'scripts/lib'), { recursive: true });
  const compiler = path.join(directory, 'node_modules/typescript');

  fs.mkdirSync(compiler, { recursive: true });
  fs.writeFileSync(
    path.join(compiler, 'index.js'),
    'module.exports = require(' + JSON.stringify(require.resolve('typescript')) + ');\n'
  );
  fs.writeFileSync(path.join(directory, 'package.json'), '{"type":"commonjs"}\n');
  fs.writeFileSync(path.join(directory, 'index.js'), "exports.probe = require('./src/probe.js');\n");
  const before = 'module.exports = () => 1;';

  fs.writeFileSync(path.join(directory, 'src/probe.js'), before);
  fs.writeFileSync(
    path.join(directory, 'test/probe.test.js'),
    testSource ||
      [
        "const assert = require('node:assert/strict');",
        "const { test } = require('node:test');",
        "const probe = require('../src/probe.js');",
        "test('selected evidence probe', () => assert.equal(probe(), 1));"
      ].join('\n')
  );
  const entry = {
    id: 'fixture fault',
    file: 'src/probe.js',
    before,
    after,
    suite: 'test/probe.test.js',
    test: 'selected evidence probe'
  };
  const script = fs.readFileSync(path.join(root, 'scripts/test-mutations.js'), 'utf8');
  const marker = 'try {\n  for (const file of';

  assert.equal(script.split(marker).length, 2, 'Mutation CLI fixture anchor must remain unambiguous');
  fs.writeFileSync(
    path.join(directory, 'scripts/test-mutations.js'),
    script.replace(marker, 'entries.splice(0, entries.length, ' + JSON.stringify(entry) + ');\n' + marker)
  );

  return run(['scripts/test-mutations.js'], directory);
}

test('mutation evidence accepts a selected assertion failure with a passing original control', (t) => {
  const result = mutation(t, 'module.exports = () => 2;');

  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);

  assert.equal(report.originalProbesPassed, 1);
  assert.equal(report.detected, 1);
});

test('mutation evidence rejects import-time assertions instead of counting them as behavioural detection', (t) => {
  const result = mutation(
    t,
    "require('node:assert/strict').equal(1, 2, 'initialization failure');\nmodule.exports = () => 2;"
  );

  assert.notEqual(result.status, 0, 'An initialization assertion must not be reported as a killed mutation');
  assert.match(result.stderr, /Probe cannot load the runtime/);
  assert.match(result.stderr, /initialization failure/);
});

test('mutation evidence rejects runtime errors containing assertion-marker text', (t) => {
  const result = mutation(t, "module.exports = () => { throw new TypeError('ERR_ASSERTION is just text'); };");

  assert.notEqual(result.status, 0, 'Matching a word in stderr is not proof of an assertion failure');
  assert.match(result.stderr, /assertion/i);
});

test('mutation evidence rejects skipped and missing original probes', (t) => {
  for (const source of [
    "require('node:test').test.skip('selected evidence probe', () => {});",
    "require('node:test').test('renamed probe', () => {});"
  ]) {
    const result = mutation(t, 'module.exports = () => 2;', source);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /original probe|probe did not execute/i);
  }
});

test('benchmark selections must be nonempty and cannot overwrite evidence with an empty report', (t) => {
  const directory = temporary(t);
  const output = path.join(directory, 'report.json');

  for (const selection of [
    ['--filter', 'NO-SUCH-WORKLOAD'],
    ['--offset', '99999']
  ]) {
    fs.writeFileSync(output, 'previous evidence');
    const result = run(['scripts/benchmark.js', ...selection, '--output', output]);

    assert.notEqual(result.status, 0, 'Zero measurements must not be a successful run');
    assert.equal(fs.readFileSync(output, 'utf8'), 'previous evidence');
  }

  const result = run([
    'scripts/benchmark.js',
    '--filter',
    'contains/literal-short',
    '--samples',
    '1',
    '--sample-ms',
    '1',
    '--output',
    output
  ]);

  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(fs.readFileSync(output, 'utf8'));

  assert.equal(report.results.length, 1);
  for (const key of ['beforeNs', 'afterNs', 'speedup']) assert.ok(Number.isFinite(report.results[0][key]));
  assert.equal(report.results[0].runs.before.length, 1);
  assert.equal(report.results[0].runs.after.length, 1);
});

test('runtime documentation inventory does not execute the separate documentation integration gate', (t) => {
  const directory = temporary(t);
  const preload = path.join(directory, 'forbid-example-spawn.cjs');

  fs.writeFileSync(
    preload,
    "require('node:child_process').spawnSync = () => { throw Error('Unexpected documentation example subprocess'); };\n"
  );
  const result = run(['--require', preload, '--test', 'test/documentation.test.js']);

  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('the dedicated documentation check still executes and rejects incorrect results', (t) => {
  const directory = temporary(t);

  fs.mkdirSync(path.join(directory, 'docs'));
  fs.mkdirSync(path.join(directory, 'src'));
  fs.writeFileSync(path.join(directory, 'index.js'), 'exports.example = (value) => value;\n');
  fs.writeFileSync(path.join(directory, 'src/example.js'), 'module.exports = (value) => value;\n');
  fs.writeFileSync(path.join(directory, 'README.md'), '# Fixture\n');
  const reference = [
    '# API',
    '### `example(value)`',
    'Returns a value.',
    '**Parameters**',
    '| Parameter | Type | Description |',
    '| --- | --- | --- |',
    '| value | number | Value. |',
    '**Returns:** `number` — Value.',
    '**Examples**',
    '```javascript',
    '1; // => 2',
    '```'
  ].join('\n\n');

  fs.writeFileSync(path.join(directory, 'docs/API.md'), reference);
  const check = require('./test-doc-examples.js');

  assert.throws(() => check(directory), /example 1/);
  fs.writeFileSync(path.join(directory, 'docs/API.md'), reference.replace('// => 2', '// => 1'));
  const actual = check(directory);

  assert.equal(actual.functions, 1);
  assert.equal(actual.blocks, 1);
  assert.equal(actual.examples, 2);
});

test('runtime discovery excludes tooling and forwards passing, failing and terminated children', (t) => {
  const directory = temporary(t);

  fs.mkdirSync(path.join(directory, 'scripts'));
  fs.mkdirSync(path.join(directory, 'test'));
  for (const file of ['test.js', 'coverage-inventory.js']) {
    fs.copyFileSync(path.join(root, 'scripts', file), path.join(directory, 'scripts', file));
  }

  fs.writeFileSync(path.join(directory, 'scripts/ignored.test.js'), "throw Error('tooling must not be discovered');");
  fs.writeFileSync(path.join(directory, 'test/ignored.js'), "throw Error('not a test filename');");
  const testFile = path.join(directory, 'test/observed.test.js');

  fs.writeFileSync(testFile, "require('node:test').test('observed', () => {});");
  assert.equal(run(['scripts/test.js'], directory).status, 0);
  fs.writeFileSync(testFile, "require('node:test').test('observed', () => { throw Error('failure'); });");
  assert.notEqual(run(['scripts/test.js'], directory).status, 0);
  fs.writeFileSync(testFile, "process.kill(process.pid, 'SIGTERM');");
  assert.notEqual(run(['scripts/test.js'], directory).status, 0);
  fs.unlinkSync(testFile);
  const empty = run(['scripts/test.js'], directory);

  assert.notEqual(empty.status, 0);
  assert.match(empty.stderr, /No runtime tests found/);
});
