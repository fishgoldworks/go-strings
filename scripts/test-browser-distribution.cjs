'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);

if (args.length && (args.length !== 2 || !['--package', '--tarball'].includes(args[0])))
  throw Error('Usage: test:browser -- [--package DIRECTORY | --tarball FILE]');
let temporary;

function run(args, cwd = root, env = process.env) {
  const result = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' });

  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Browser check failed: ' + args.join(' '));
}

try {
  let directory = path.join(root, 'package');

  if (args[0] === '--package') directory = path.resolve(args[1]);
  if (args[0] === '--tarball') {
    const tarball = path.resolve(args[1]);

    if (!fs.statSync(tarball).isFile()) throw Error('Tarball must be a file');
    temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-browser-'));
    fs.writeFileSync(path.join(temporary, 'package.json'), '{"private":true}\n');
    const npmCli =
      process.env.npm_execpath || path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');

    run(
      [npmCli, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', tarball],
      temporary
    );
    directory = path.join(temporary, 'node_modules', require('../package.json').name);
  }

  run(['--test', 'scripts/test-browser-bundles.cjs', 'scripts/browser.test.cjs'], root, {
    ...process.env,
    GO_BROWSER_PACKAGE: directory
  });
  // Preserve the existing native ESM, host-capability and negative browser checks.
  run(['scripts/test-browser.js', '--package', directory], root, {
    ...process.env,
    CHROMIUM_PATH: process.env.CHROMIUM_PATH || require('playwright').chromium.executablePath()
  });
} finally {
  if (temporary) fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
