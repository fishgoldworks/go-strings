'use strict';

// One build and tarball per verification; every installed consumer sees those exact bytes.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { root } = require('./package-layout');
const metadata = require('../package.json');
const args = process.argv.slice(2);
const all = args[0] === '--all';

if (all) args.shift();
assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--tarball'),
  'Usage: node scripts/verify.js [--all] [--tarball PATH]'
);
assert.ok(process.env.npm_execpath, 'Run through npm run verify or npm run verify:all');

function resolveTarball(selection) {
  if (selection === undefined) {
    return undefined;
  }

  assert.ok(selection.trim() && !selection.startsWith('--'), 'Selected tarball requires a value');

  return path.resolve(selection);
}

const requested = resolveTarball(args[1]);
const configured = resolveTarball(process.env.GO_STRINGS_TARBALL);

assert.ok(!requested || !configured || requested === configured, 'Conflicting tarball selections');
let tarball = requested ?? configured;

if (tarball !== undefined) {
  assert.ok(fs.statSync(tarball).isFile(), 'Supplied tarball must be a file');
}

// Only this runner selects the archive. Child checks receive its absolute path when needed.
delete process.env.GO_STRINGS_TARBALL;
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-verify-'));

function npm(args, cwd = root) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, stdio: 'inherit', env: process.env });
}

try {
  // A supplied candidate already has built output; freshness and byte-integrity checks reject drift.
  if (!tarball) {
    npm(['run', 'pack:package', '--', '--destination', temporary]);
    tarball = path.join(temporary, metadata.name + '-' + metadata.version + '.tgz');
    assert.ok(fs.statSync(tarball).isFile(), 'Packing must produce the consumer tarball');
  }

  const digest = () => createHash('sha256').update(fs.readFileSync(tarball)).digest('hex');
  const sha256 = digest();
  const checkTarball = () => assert.equal(digest(), sha256, 'Tarball changed during verification');

  for (const name of [
    'lint',
    'format:check',
    'test:docs',
    'coverage',
    'test:types',
    'test:build',
    'test:tooling',
    'test:release',
    'test:artifacts'
  ])
    npm(['run', name]);
  checkTarball();
  npm(['run', 'test:package', '--', '--tarball', tarball]);
  checkTarball();
  npm(['run', 'test:mutations']);
  {
    const consumer = path.join(temporary, 'consumer');

    fs.mkdirSync(consumer);
    fs.writeFileSync(path.join(consumer, 'package.json'), ' {"private":true}\n');
    checkTarball();
    npm(
      ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', tarball],
      consumer
    );
    checkTarball();
    const installed = path.join(consumer, 'node_modules', metadata.name);

    npm(['run', 'test:tree-shaking', '--', '--package', installed]);
    if (all) npm(['run', 'test:browser', '--', '--package', installed]);
  }

  checkTarball();
  console.log('Verified tarball SHA-256: ' + sha256);
} finally {
  assert.equal(path.dirname(temporary), path.resolve(os.tmpdir()));
  fs.rmSync(temporary, { recursive: true, force: true });
}
