'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { root, packageRoot } = require('./package-layout');
const runtime = require('./test-runtime');
const args = process.argv.slice(2);

assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--tarball'),
  'Usage: npm run test:package -- [--tarball PATH]'
);
const selectedTarball = args.length ? args[1] : process.env.GO_STRINGS_TARBALL;

if (selectedTarball !== undefined)
  assert.ok(selectedTarball.trim() && !selectedTarball.startsWith('--'), 'Selected tarball requires a value');
const suppliedTarball = selectedTarball && path.resolve(selectedTarball);

if (suppliedTarball) assert.ok(fs.statSync(suppliedTarball).isFile(), 'Supplied tarball must be a file');
const cases = require('../test/fixtures/all-cases');
const checkTypes = require('./test-types.js');
const checkPackageIntegrity = require('./package-integrity.js');
const npmCli = process.env.npm_execpath;

assert.ok(npmCli, 'Run this check through npm run test:package so npm_execpath is available');
// Anchor byte integrity to current authored source before packing/installing anything.
// Comparing a candidate only with an equally stale package/ tree is not sufficient.
require('./build.js').build(true);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-package-'));
const env = { ...process.env, npm_config_cache: path.join(temp, 'cache'), npm_config_update_notifier: 'false' };

function run(commandArgs, cwd, phase) {
  const result = spawnSync(process.execPath, commandArgs, {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 4 * 1024 * 1024
  });

  assert.equal(result.error, undefined, `${phase}: ${result.error?.message}`);
  assert.equal(result.status, 0, `${phase}\n${result.stdout}\n${result.stderr}`);

  return result.stdout;
}

try {
  const [pack] = suppliedTarball
    ? [
        {
          filename: suppliedTarball,
          version: require('../package.json').version,
          size: fs.statSync(suppliedTarball).size
        }
      ]
    : JSON.parse(
        run([npmCli, 'pack', '--ignore-scripts', '--json', '--pack-destination', temp], packageRoot, 'npm pack')
      );
  const tarball = suppliedTarball || path.join(temp, pack.filename);
  const expectedFiles = [...require('./build').expectedFiles().keys()].sort();

  if (pack.files) assert.deepEqual(pack.files.map((file) => file.path).sort(), expectedFiles, 'Tarball inventory');

  const consumer = path.join(temp, 'consumer');

  fs.mkdirSync(consumer);
  fs.writeFileSync(
    path.join(consumer, 'package.json'),
    JSON.stringify({ name: 'go-strings-clean-consumer', version: '1.0.0', private: true })
  );
  run(
    [npmCli, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', tarball],
    consumer,
    'offline tarball install'
  );
  const installed = path.join(consumer, 'node_modules', 'go-strings');

  assert.ok(fs.existsSync(installed), 'test consumer must have a real installed package');
  assert.equal(fs.lstatSync(installed).isSymbolicLink(), false, 'test must not use a symlink back to source');
  const actualFiles = fs
    .readdirSync(installed, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => path.relative(installed, path.join(file.parentPath, file.name)).split(path.sep).join('/'))
    .sort();

  assert.deepEqual(actualFiles, expectedFiles, 'Installed inventory must match the exact consumer allowlist');
  const integrityCheckedFiles = checkPackageIntegrity(packageRoot, installed, actualFiles);

  require('./lib/check-library-readme.cjs').checkPackage(installed);
  const licence = fs.readFileSync(path.join(root, 'LICENSE.md'), 'utf8');

  assert.equal(fs.readFileSync(path.join(installed, 'LICENSE.md'), 'utf8'), licence, 'Installed licence');
  const notice = licence.replace(/\r\n/g, '\n').trim();

  for (const file of ['dist/go-strings.js', 'dist/go-strings.min.js']) {
    const banner = /^\/\*![\s\S]*?\*\//.exec(fs.readFileSync(path.join(installed, file), 'utf8'))?.[0];

    assert.ok(banner?.includes('\n\n' + notice + '\n\n'), file + ' must carry the canonical licence in its banner');
  }

  const runtimeChecks = runtime.runInstalled(consumer);
  const sha256 = require('node:crypto').createHash('sha256').update(fs.readFileSync(tarball)).digest('hex');

  fs.copyFileSync(
    path.join(root, 'test/fixtures', 'installed-scenarios.js'),
    path.join(consumer, 'runtime-scenarios.cjs')
  );
  run(
    [
      '-e',
      `
        const assert = require('node:assert/strict');
        const S = require('go-strings');
        require('./runtime-scenarios.cjs')(S);
        const cases = ${JSON.stringify(cases)};
        assert.deepEqual(Object.keys(S).sort(), Object.keys(cases).concat('CASES').sort());
        assert.equal(require('go-strings/src/Strings'), S);
        assert.equal(require('go-strings/src/Strings.js'), S);
        assert.equal(require('go-strings/index'), S);
        assert.equal(require('go-strings/index.js'), S);
        assert.equal(require('go-strings/package.json').types, 'index.d.ts');
        for (const alias of ['internal/scan', 'src/internal/scan', 'src/internal/scan.js', 'not-a-function']) {
            assert.throws(() => require('go-strings/' + alias), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
        }
        for (const [name, [args, expected]] of Object.entries(cases)) {
            for (const alias of [name, name + '.js', 'src/' + name, 'src/' + name + '.js']) {
                assert.equal(S[name], require('go-strings/' + alias));
            }
            assert.deepEqual(S[name](...args), expected);
        }
        assert.equal(S.removeAll('0123456789a2', '2'), '013456789a');
        assert.equal(S.replaceAll('abc', '', '-'), '-a-b-c-');
        assert.equal(S.replaceAll('a-b', ['b', 'a'], 'X'), 'X-X');
        assert.deepEqual(S.search('ab', /(?<=a)b/, 1), { index: 1, value: 'b' });
        const re = /a/g; re.lastIndex = 2;
        assert.equal(S.count('aba', re), 2);
        assert.equal(re.lastIndex, 2);
        assert.equal(S.contains('ab', /(?<=a)b/, 1), true);
        assert.equal(S.truncate('👩🏽‍💻 developer', 2, {unit:'grapheme', suffix:'…'}), '👩🏽‍💻…');
        assert.equal(S.truncate('Hello world', 8, {suffix:'…'}), 'Hello w…');
    `
    ],
    consumer,
    'CommonJS/root/direct consumer checks'
  );
  run(
    [
      '--input-type=module',
      '-e',
      `
        import assert from 'node:assert/strict';
        import S, * as named from 'go-strings';
        import checkRuntimeScenarios from './runtime-scenarios.cjs';
        checkRuntimeScenarios(S);
        import { count, replaceAll } from 'go-strings';
        import directCount from 'go-strings/src/count.js';
        const cases = ${JSON.stringify(cases)};
        for (const [name, [args, expected]] of Object.entries(cases)) {
            assert.equal(named[name], S[name]);
            assert.deepEqual(named[name](...args), expected);
            for (const alias of [name, name + '.js', 'src/' + name, 'src/' + name + '.js']) {
                const direct = await import('go-strings/' + alias);
                assert.equal(direct.default, S[name]);
            }
        }
        assert.equal(count, directCount);
        assert.equal(count('aba', /a/), 2);
        assert.equal(replaceAll('ab', '', '-'), '-a-b-');
    `
    ],
    consumer,
    'ESM default/named/direct consumer checks'
  );
  const declarationChecks = checkTypes(consumer);
  const documentationChecks = require('./test-doc-examples.js')(installed, consumer);

  require('./test-examples.js').checkTypes(installed);
  console.log(
    JSON.stringify(
      {
        version: pack.version,
        tarball: pack.filename,
        files: actualFiles.length,
        sha256,
        runtimeChecks,
        packedBytes: pack.size,
        unpackedBytes: pack.unpackedSize,
        publicFunctions: Object.keys(cases).length,
        offlineTarballInstallation: 'passed',
        installedByteIntegrity: 'passed',
        integrityCheckedFiles,
        commonJSRootAndDirectImports: 'passed',
        esmDefaultNamedAndDirectImports: 'passed',
        installedRegressionChecks: 'passed',
        licensePreserved: 'passed',
        sharedReadmeConsistency: 'passed',
        installedDeclarations: declarationChecks,
        installedDocumentation: documentationChecks,
        privateSubpathsBlocked: 'passed',
        genuineESM: 'passed',
        advancedScenariosBothFormats: 'passed'
      },
      null,
      2
    )
  );
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
