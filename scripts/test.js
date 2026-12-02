'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const assertCoverageInventory = require('./coverage-inventory');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const coverage = args.includes('--experimental-test-coverage');
// Discover only runtime tests; artifact and tooling gates have their own commands.
const files = fs
  .readdirSync(path.join(root, 'test'))
  .filter((name) => name.endsWith('.test.js'))
  .sort()
  .map((name) => path.join('test', name));

if (!files.length) throw Error('No runtime tests found.');
const result = spawnSync(process.execPath, ['--test', ...args, ...files], {
  cwd: root,
  stdio: coverage ? ['inherit', 'pipe', 'inherit'] : 'inherit',
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024
});

if (coverage) process.stdout.write(result.stdout || '');
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
if (coverage && result.status === 0) assertCoverageInventory(root, result.stdout);
