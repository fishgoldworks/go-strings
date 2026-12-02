'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..');

function temporary(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-pack-test-'));

  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  return directory;
}

function fixture(t) {
  const directory = temporary(t);

  fs.mkdirSync(path.join(directory, 'scripts'));
  fs.mkdirSync(path.join(directory, 'package'));
  fs.mkdirSync(path.join(directory, 'artifacts'));
  fs.copyFileSync(path.join(root, 'scripts/pack.js'), path.join(directory, 'scripts/pack.js'));
  fs.copyFileSync(
    path.join(root, 'scripts/check-ci-candidate.js'),
    path.join(directory, 'scripts/check-ci-candidate.js')
  );
  fs.writeFileSync(
    path.join(directory, 'scripts/package-layout.js'),
    "const path = require('node:path'); const root = path.resolve(__dirname, '..');\n" +
      "module.exports = {root, packageRoot: path.join(root, 'package')};\n"
  );
  const metadata = { name: 'go-strings', version: '1.0.0' };

  for (const name of ['package.json', 'package/package.json'])
    fs.writeFileSync(path.join(directory, name), JSON.stringify(metadata));
  const archive = path.join(directory, 'artifacts/go-strings-1.0.0.tgz');

  fs.writeFileSync(archive, 'previous verified archive');
  const npm = path.join(directory, 'npm.cjs');

  fs.writeFileSync(
    npm,
    [
      "const fs = require('node:fs'); const path = require('node:path');",
      "const { createHash } = require('node:crypto');",
      "const directory = process.argv[process.argv.indexOf('--pack-destination') + 1];",
      'const mode = process.env.PACK_TEST_MODE;',
      "const filename = 'go-strings-1.0.0.tgz'; const expected = 'new candidate archive';",
      "const archive = mode === 'corrupt' ? 'New candidate archive' : mode === 'truncated' ? expected.slice(1) : expected;",
      "if (mode !== 'dry-run') fs.writeFileSync(path.join(directory, filename), archive);",
      "if (mode === 'failure') { console.error('injected npm failure'); process.exit(7); }",
      "if (mode === 'malformed') { console.log('not JSON'); process.exit(0); }",
      "const integrity = mode === 'missing-integrity' ? undefined : 'sha512-' + createHash('sha512').update(expected).digest('base64');",
      "console.log(JSON.stringify([{name:'go-strings', version:'1.0.0', filename:mode === 'outside' ? '../outside.tgz' : filename, size:expected.length, integrity}]));"
    ].join('\n')
  );

  return { directory, archive, npm };
}

function pack(setup, mode, args = []) {
  const env = { ...process.env, npm_execpath: setup.npm, PACK_TEST_MODE: mode };

  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ['scripts/pack.js', ...args], {
    cwd: setup.directory,
    env,
    encoding: 'utf8',
    timeout: 20000
  });

  assert.ifError(result.error);

  return result;
}

test('packing replaces the previous candidate only with a newly produced archive', (t) => {
  const setup = fixture(t);
  const result = pack(setup, 'success');

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(setup.archive, 'utf8'), 'new candidate archive');
  assert.equal(JSON.parse(result.stdout)[0].filename, path.basename(setup.archive));
  assert.deepEqual(fs.readdirSync(path.dirname(setup.archive)), [path.basename(setup.archive)]);
});

for (const mode of ['dry-run', 'failure', 'malformed', 'outside']) {
  test(`packing rejects ${mode} output and preserves the previous candidate`, (t) => {
    const setup = fixture(t);
    const result = pack(setup, mode);

    assert.notEqual(result.status, 0, 'Invalid or absent fresh output must not report successful packing');
    assert.equal(fs.readFileSync(setup.archive, 'utf8'), 'previous verified archive');
    assert.deepEqual(fs.readdirSync(path.dirname(setup.archive)), [path.basename(setup.archive)]);
    assert.equal(result.stdout, '', 'Candidate metadata is emitted only after validation and replacement');
  });
}

for (const [mode, message] of [
  ['truncated', /size does not match/],
  ['corrupt', /integrity does not match/],
  ['missing-integrity', /integrity does not match/]
]) {
  test(`packing rejects ${mode} archive evidence and preserves the previous candidate`, (t) => {
    const setup = fixture(t);
    const result = pack(setup, mode);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.equal(fs.readFileSync(setup.archive, 'utf8'), 'previous verified archive');
    assert.deepEqual(fs.readdirSync(path.dirname(setup.archive)), [path.basename(setup.archive)]);
    assert.equal(result.stdout, '');
  });
}

test('CI passes the checked archive and digest to each job and rejects missing or changed evidence', (t) => {
  const setup = fixture(t);
  const output = path.join(setup.directory, 'job output.txt');
  const digest = createHash('sha256').update(fs.readFileSync(setup.archive)).digest('hex');
  const archiveOutput = 'archive=artifacts/go-strings-1.0.0.tgz\nsha256=' + digest + '\n';
  const check = (...args) =>
    spawnSync(process.execPath, ['scripts/check-ci-candidate.js', ...args], {
      cwd: setup.directory,
      env: { ...process.env, GITHUB_OUTPUT: output },
      encoding: 'utf8',
      timeout: 20000
    });

  for (const args of [[], [digest]]) {
    fs.writeFileSync(output, '');
    const result = check(...args);

    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.readFileSync(output, 'utf8'), archiveOutput);
  }

  fs.writeFileSync(setup.archive, 'Previous verified archive');
  fs.writeFileSync(output, '');
  const mismatch = check(digest);

  assert.ifError(mismatch.error);
  assert.notEqual(mismatch.status, 0);
  assert.match(mismatch.stderr, /does not match the producer SHA-256 digest/);
  const empty = check('');

  assert.ifError(empty.error);
  assert.notEqual(empty.status, 0);
  assert.match(empty.stderr, /Expected the producer SHA-256 digest/);
  fs.unlinkSync(setup.archive);
  const missing = check(digest);

  assert.ifError(missing.error);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /ENOENT/);
  assert.equal(fs.readFileSync(output, 'utf8'), '');
});

test('packing rejects an empty destination instead of writing in the working directory', (t) => {
  const setup = fixture(t);
  const result = pack(setup, 'success', ['--destination', '']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage|requires a value/);
  assert.equal(fs.existsSync(path.join(setup.directory, 'go-strings-1.0.0.tgz')), false);
});

test('explicit invalid package selections fail before build, pack or install', (t) => {
  const directory = temporary(t);
  const script = path.join(__dirname, 'test-package.js');
  const realRequire = createRequire(script);
  const source = fs.readFileSync(script, 'utf8');

  for (const args of [
    ['--tarball', ''],
    ['--tarball'],
    ['--tarball', '--unexpected'],
    ['--tarball', path.join(directory, 'missing.tgz')],
    ['--tarball', directory]
  ]) {
    const touched = [];

    assert.throws(() =>
      vm.runInNewContext(source, {
        require: (name) => {
          if (name === './build.js') {
            return {
              build: () => {
                touched.push('build');
                throw Error('Unexpected build');
              }
            };
          }

          if (name === 'node:child_process') {
            return {
              spawnSync: () => {
                touched.push('spawn');
                throw Error('Unexpected child');
              }
            };
          }

          return realRequire(name);
        },
        process: { argv: ['node', script, ...args], env: { npm_execpath: 'unused' } }
      })
    );
    assert.deepEqual(touched, [], JSON.stringify(args));
  }
});

test('real root npm pack and prepublishOnly execute the lifecycle guards', (t) => {
  const directory = temporary(t);

  fs.mkdirSync(path.join(directory, 'scripts'));
  fs.mkdirSync(path.join(directory, 'artifacts'));
  fs.copyFileSync(path.join(root, 'package.json'), path.join(directory, 'package.json'));
  fs.copyFileSync(path.join(root, 'scripts/guard-publish.js'), path.join(directory, 'scripts/guard-publish.js'));
  const archive = path.join(directory, 'artifacts/go-strings-1.0.0.tgz');

  fs.writeFileSync(archive, 'previous verified archive');
  const npm = process.env.npm_execpath || path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');

  assert.ok(fs.statSync(npm).isFile(), 'A real npm CLI is required for the lifecycle control');
  const env = { ...process.env, npm_config_cache: path.join(directory, 'cache'), npm_config_ignore_scripts: 'false' };

  delete env.NODE_TEST_CONTEXT;
  delete env.npm_config_dry_run;
  for (const args of [
    ['pack', '--pack-destination', 'artifacts'],
    ['run', 'prepublishOnly']
  ]) {
    const result = spawnSync(process.execPath, [npm, ...args], {
      cwd: directory,
      env,
      encoding: 'utf8',
      timeout: 30000
    });

    assert.ifError(result.error);
    assert.notEqual(result.status, 0, args.join(' '));
    assert.match(result.stdout + result.stderr, /publish only a separately verified package tarball/);
    assert.equal(fs.readFileSync(archive, 'utf8'), 'previous verified archive');
    assert.deepEqual(fs.readdirSync(path.dirname(archive)), [path.basename(archive)]);
  }
});
