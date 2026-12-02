'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { root } = require('./package-layout');
const { name, version } = require('../package.json');

const args = process.argv.slice(2);

assert.ok(args.length <= 1, 'Usage: node scripts/check-ci-candidate.js [expected SHA-256]');
const [expected] = args;

if (expected !== undefined) {
  assert.match(expected, /^[a-f0-9]{64}$/, 'Expected the producer SHA-256 digest');
}

const archive = `artifacts/${name}-${version}.tgz`;
const tarball = path.join(root, archive);
const stat = fs.lstatSync(tarball);

assert.ok(stat.isFile() && stat.size > 0, 'CI candidate must be a nonempty regular archive');
const sha256 = createHash('sha256').update(fs.readFileSync(tarball)).digest('hex');

if (expected !== undefined) {
  assert.equal(sha256, expected, 'Candidate does not match the producer SHA-256 digest');
}

const output = process.env.GITHUB_OUTPUT;

assert.ok(output, 'GITHUB_OUTPUT is required to record the checked candidate');
fs.appendFileSync(output, `archive=${archive}\nsha256=${sha256}\n`);
