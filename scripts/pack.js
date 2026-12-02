'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { root, packageRoot } = require('./package-layout');
const assert = require('node:assert/strict');
const args = process.argv.slice(2);

assert.ok(
  args.length === 0 ||
    (args.length === 2 && args[0] === '--destination' && args[1].trim() && !args[1].startsWith('--')),
  'Usage: node scripts/pack.js [--destination PATH]'
);
const destination = args.length ? path.resolve(args[1]) : path.join(root, 'artifacts');

assert.ok(process.env.npm_execpath, 'Run this check through npm run pack:package so npm_execpath is available');
const metadata = require('../package.json');

fs.mkdirSync(destination, { recursive: true });
// A dry run or interrupted npm invocation must never reuse or damage an older candidate.
const staging = fs.mkdtempSync(path.join(destination, '.go-strings-pack-'));
let output;
let failed = false;
let failure;

try {
  output = execFileSync(
    process.execPath,
    [process.env.npm_execpath, 'pack', '--ignore-scripts', '--json', '--pack-destination', staging],
    { cwd: packageRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
  );
  const records = JSON.parse(output);

  assert.ok(Array.isArray(records) && records.length === 1, 'npm pack must describe exactly one archive');
  const record = records[0];
  const filename = `${metadata.name}-${metadata.version}.tgz`;

  assert.equal(record.name, metadata.name, 'Packed package name');
  assert.equal(record.version, metadata.version, 'Packed package version');
  assert.equal(record.filename, filename, 'Packed archive filename');
  const candidate = path.join(staging, filename);
  const stat = fs.lstatSync(candidate);

  assert.ok(stat.isFile() && stat.size > 0, 'npm pack must produce a fresh, nonempty regular archive');
  const bytes = fs.readFileSync(candidate);

  assert.equal(bytes.length, record.size, 'Packed archive size does not match npm pack output');
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');

  assert.equal(integrity, record.integrity, 'Packed archive integrity does not match npm pack output');
  fs.renameSync(candidate, path.join(destination, filename));
} catch (error) {
  failed = true;
  failure = error;
} finally {
  try {
    fs.rmSync(staging, { recursive: true, force: true });
  } catch (error) {
    if (!failed) {
      failed = true;
      failure = error;
    }
  }
}

if (failed) throw failure;
process.stdout.write(output.endsWith('\n') ? output : output + '\n');
