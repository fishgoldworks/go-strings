'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

function runProbe(directory, item) {
  const preload =
    item.file === 'src/internal/escape-regexp.js'
      ? ['--require', path.join(directory, 'force-escape-fallback.cjs')]
      : [];
  const options = { cwd: directory, encoding: 'utf8', timeout: 16000, maxBuffer: 4 * 1024 * 1024 };
  const marker = 'go-strings mutation module loaded';
  const loaded = spawnSync(
    process.execPath,
    [
      ...preload,
      '-e',
      'require(' +
        JSON.stringify(path.join(directory, 'index.js')) +
        ');\n' +
        'process.stdout.write(' +
        JSON.stringify(marker + '\n') +
        ');'
    ],
    options
  );

  assert.ifError(loaded.error);
  assert.equal(loaded.status, 0, `Probe cannot load the runtime: ${item.id}\n${loaded.stderr}`);
  assert.ok(loaded.stdout.split(/\r?\n/).includes(marker), `Probe load did not complete: ${item.id}`);
  const exact = '^' + item.test.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';

  return spawnSync(
    process.execPath,
    [
      ...preload,
      '--test',
      '--test-timeout=12000',
      '--test-reporter=' + pathToFileURL(path.join(__dirname, 'mutation-reporter.js')).href,
      '--test-name-pattern=' + exact,
      item.suite
    ],
    options
  );
}

function verifyProbe(result, item, mutant) {
  const label = mutant ? 'Mutant probe' : 'Original probe';

  assert.ifError(result.error);
  assert.equal(
    result.status,
    mutant ? 1 : 0,
    `${label} unexpected exit: ${item.id}\n${result.stdout}\n${result.stderr}`
  );
  const report = JSON.parse(result.stdout);

  assert.ok(report.summary, `${label} did not finish: ${item.id}`);
  const counts = report.summary.counts;

  assert.equal(counts.tests, 1, `${label} must execute exactly one selected test: ${item.id}`);
  for (const key of ['cancelled', 'skipped', 'todo'])
    assert.equal(counts[key], 0, `${label} must not ${key}: ${item.id}`);
  assert.equal(report.tests.length, 1, `${label} must produce one selected result: ${item.id}`);
  const selected = report.tests[0];

  assert.equal(selected.name, item.test, `${label} did not execute the selected test: ${item.id}`);
  assert.equal(selected.skip, false, `${label} was skipped: ${item.id}`);
  assert.equal(selected.todo, false, `${label} was TODO: ${item.id}`);
  assert.equal(selected.type, mutant ? 'test:fail' : 'test:pass', `${label} incorrect result: ${item.id}`);
  assert.equal(counts.failed, mutant ? 1 : 0, `${label} incorrect failure count: ${item.id}`);
  assert.equal(counts.passed, mutant ? 0 : 1, `${label} incorrect pass count: ${item.id}`);
  if (mutant) {
    assert.equal(selected.failureType, 'testCodeFailure', `Do not count cancellation/timeout: ${item.id}`);
    assert.equal(
      selected.causeCode,
      'ERR_ASSERTION',
      `Selected test must fail by assertion, not printed text or a runtime error: ${item.id}\n${selected.message}`
    );
  }
}

module.exports = { runProbe, verifyProbe };
