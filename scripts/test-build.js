'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function fixture(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-build-test-'));

  try {
    for (const file of [
      'index.js',
      'index.d.ts',
      'package.json',
      'src',
      'scripts',
      'test/fixtures',
      'README.md',
      'docs',
      'CHANGELOG.md',
      'LICENSE.md',
      'THIRD-PARTY-NOTICES.md'
    ]) {
      fs.cpSync(path.join(root, file), path.join(directory, file), { recursive: true });
    }

    fs.mkdirSync(path.join(directory, 'package'));
    fs.writeFileSync(path.join(directory, 'package', 'previous.txt'), 'previous distribution');
    fs.writeFileSync(
      path.join(directory, 'inject.cjs'),
      `
const fs = require('node:fs');
const path = require('node:path');
const mode = process.env.BUILD_FAILURE;
const write = fs.writeFileSync;
fs.writeFileSync = (file, content, ...options) => {
    if (String(file).endsWith('.mjs')) {
        if (mode === 'write' || mode === 'write-cleanup') throw Error('Injected write failure');
        if (mode === 'validation' && path.basename(file) === 'index.mjs') content += '// injected stale output';
    }
    return write(file, content, ...options);
};
const childProcess = require('node:child_process');
const spawn = childProcess.spawnSync;
childProcess.spawnSync = (command, args, options) => {
    if (mode === 'smoke' && args[0] === '--input-type=module') {
        args = ['--input-type=module', '-e', 'throw Error("Injected smoke failure");'];
    }
    return spawn(command, args, options);
};
const rename = fs.renameSync;
let failed = false;
fs.renameSync = (from, to) => {
    if (path.resolve(to) === path.join(__dirname, 'package') &&
        (mode.startsWith('rollback') || (mode === 'replace' && !failed))) {
        failed = true;
        throw Object.assign(Error('Injected replacement failure'), { code: 'EACCES' });
    }
    return rename(from, to);
};
const remove = fs.rmSync;
fs.rmSync = (file, options) => {
    if (mode.endsWith('cleanup') && path.dirname(file) === __dirname && path.basename(file).startsWith('.go-strings-build-')) {
        throw Error('Injected cleanup failure at ' + file);
    }
    return remove(file, options);
};
`
    );
    const build = (mode = '', args = []) =>
      spawnSync(
        process.execPath,
        ['--require', path.join(directory, 'inject.cjs'), path.join(directory, 'scripts/build.js'), ...args],
        {
          cwd: directory,
          encoding: 'utf8',
          timeout: 30000,
          env: {
            ...process.env,
            BUILD_FAILURE: mode,
            NODE_PATH: [path.join(root, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter)
          }
        }
      );

    run(directory, build);
  } finally {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function preserved(directory, result) {
  assert.ifError(result.error);
  assert.notEqual(result.status, 0, 'Failed build must report failure');
  assert.deepEqual(fs.readdirSync(path.join(directory, 'package')), ['previous.txt']);
  assert.equal(fs.readFileSync(path.join(directory, 'package/previous.txt'), 'utf8'), 'previous distribution');
}

function staging(directory) {
  return fs.readdirSync(directory).filter((name) => name.startsWith('.go-strings-build-'));
}

function link(t, target, alias, kind) {
  try {
    fs.symlinkSync(target, alias, kind);

    return true;
  } catch (error) {
    if (process.platform !== 'win32' || kind !== 'file' || error.code !== 'EPERM') throw error;
    t.skip('Windows file symlinks require Developer Mode or the Create symbolic links privilege');

    return false;
  }
}

for (const mode of ['write', 'validation', 'smoke', 'replace']) {
  test(`${mode} failure preserves the previous consumer distribution`, () =>
    fixture((directory, build) => {
      const result = build(mode);

      preserved(directory, result);
      if (mode === 'smoke') {
        assert.match(result.stderr, /Generated ESM smoke checks failed/);
        assert.match(result.stderr, /Injected smoke failure/);
      }

      assert.deepEqual(staging(directory), []);
    }));
}

for (const mode of ['rollback', 'rollback-cleanup']) {
  test(`${mode} failure reports a recoverable previous distribution`, () =>
    fixture((directory, build) => {
      const result = build(mode);

      assert.ifError(result.error);
      assert.notEqual(result.status, 0);
      const backups = staging(directory).filter((name) => name.endsWith('-previous'));

      assert.equal(backups.length, 1);
      const backup = path.join(directory, backups[0]);

      assert.equal(fs.readFileSync(path.join(backup, 'previous.txt'), 'utf8'), 'previous distribution');
      assert.ok(result.stderr.includes(backup), 'Error must identify the backup');
      assert.ok(!fs.existsSync(path.join(directory, 'package')));
      fs.renameSync(backup, path.join(directory, 'package'));
      if (mode.endsWith('cleanup')) assert.match(result.stderr, /cleanup also failed/);
      else assert.deepEqual(staging(directory), []);
    }));
}

test('cleanup failure retains the original build error', () =>
  fixture((directory, build) => {
    const result = build('write-cleanup');

    preserved(directory, result);
    assert.match(result.stderr, /Injected write failure/);
    assert.match(result.stderr, /cleanup also failed/);
    assert.equal(staging(directory).length, 1);
  }));

test('backup cleanup failure reports both usable new output and recoverable backup', () =>
  fixture((directory, build) => {
    const result = build('cleanup');

    assert.notEqual(result.status, 0);
    assert.ok(fs.existsSync(path.join(directory, 'package/esm/index.mjs')));
    const backups = staging(directory).filter((name) => name.endsWith('-previous'));

    assert.equal(backups.length, 1);
    const backup = path.join(directory, backups[0]);

    assert.ok(result.stderr.includes(backup));
    assert.equal(fs.readFileSync(path.join(backup, 'previous.txt'), 'utf8'), 'previous distribution');
  }));

test('complete build replaces obsolete files and freshness checking is read-only', () =>
  fixture((directory, build) => {
    const result = build();

    assert.equal(result.status, 0, result.stderr);
    assert.ok(!fs.existsSync(path.join(directory, 'package/previous.txt')));
    const entry = path.join(directory, 'package/esm/index.mjs');

    assert.ok(fs.readFileSync(entry, 'utf8').includes('export default'));
    assert.equal(build('', ['--check']).status, 0);
    fs.appendFileSync(entry, '// stale\n');
    const stale = fs.readFileSync(entry);

    assert.notEqual(build('', ['--check']).status, 0);
    assert.deepEqual(fs.readFileSync(entry), stale);
    assert.deepEqual(staging(directory), []);
  }));

test('first build works without an existing distribution', () =>
  fixture((directory, build) => {
    fs.rmSync(path.join(directory, 'package'), { recursive: true });
    const result = build();

    assert.equal(result.status, 0, result.stderr);
    assert.ok(fs.existsSync(path.join(directory, 'package/esm/index.mjs')));
    assert.deepEqual(staging(directory), []);
  }));

test('unknown build arguments fail without replacing output', () =>
  fixture((directory, build) => {
    preserved(directory, build('', ['--unknown']));
    assert.deepEqual(staging(directory), []);
  }));

test('public and casing-helper JSDoc type references resolve in CommonJS and generated ESM source', () => {
  const ts = require('typescript');
  const names = Object.keys(require(root));
  const files = names
    .flatMap((name) => ['src/' + name + '.js', 'package/esm/src/' + name + '.mjs'])
    .map((file) => path.join(root, file));

  for (const directory of ['src/casing', 'package/esm/src/casing']) {
    files.push(
      ...fs
        .readdirSync(path.join(root, directory))
        .filter((name) => /\.(?:js|mjs)$/.test(name))
        .map((name) => path.join(root, directory, name))
    );
  }

  const program = ts.createProgram(files, {
    allowJs: true,
    checkJs: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext
  });
  const problems = [];

  for (const file of files) {
    const source = program.getSourceFile(file);
    const comments = [];

    function visit(node) {
      if (node.jsDoc) comments.push(...node.jsDoc);
      ts.forEachChild(node, visit);
    }

    visit(source);
    for (const diagnostic of program.getSemanticDiagnostics(source)) {
      if (comments.some((comment) => diagnostic.start >= comment.pos && diagnostic.start < comment.end)) {
        problems.push(path.relative(root, file) + ': ' + ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      }
    }
  }

  assert.deepEqual(problems, [], 'Public JSDoc annotations must resolve without relying on implicit type names');
});

// a zero exit status alone is not proof that the complete smoke gate ran.
test('a smoke fixture exiting successfully before completion preserves the previous build', () =>
  fixture((directory, build) => {
    fs.appendFileSync(
      path.join(directory, 'test/fixtures/installed-scenarios.js'),
      '\nmodule.exports = () => process.exit(0);\n'
    );
    const result = build();

    preserved(directory, result);
    assert.match(result.stderr, /smoke checks did not complete/);
    assert.deepEqual(staging(directory), []);
  }));

// inventory checks must not count a link as an absent regular file and
// compensate for it with an unexpected payload of the same total file count.
test('freshness rejects a linked expected module plus an unexpected regular payload', (t) =>
  fixture((directory, build) => {
    const initial = build();

    assert.equal(initial.status, 0, initial.stderr);
    const linked = path.join(directory, 'package/src/count.js');

    fs.unlinkSync(linked);
    if (!link(t, path.join(directory, 'src/count.js'), linked, 'file')) {
      return;
    }

    fs.writeFileSync(path.join(directory, 'package/UNREVIEWED.js'), 'module.exports = "unexpected";\n');
    const result = build('', ['--check']);

    assert.ifError(result.error);
    assert.notEqual(result.status, 0, 'Linked output must not be accepted as a complete generated package');
    assert.match(result.stderr, /regular file or directory/);
    assert.equal(fs.lstatSync(linked).isSymbolicLink(), true, 'Freshness must remain read-only');
    assert.ok(fs.existsSync(path.join(directory, 'package/UNREVIEWED.js')));
  }));

for (const kind of ['file', 'dir']) {
  test(`freshness rejects an unexpected ${kind} link even if regular-file counts match`, (t) =>
    fixture((directory, build) => {
      const initial = build();

      assert.equal(initial.status, 0, initial.stderr);
      const target = path.join(directory, kind === 'file' ? 'src/count.js' : 'empty-link-target');

      if (kind === 'dir') fs.mkdirSync(target);
      const alias = path.join(directory, 'package/unexpected-link');

      if (!link(t, target, alias, kind === 'dir' ? 'junction' : 'file')) {
        return;
      }

      const result = build('', ['--check']);

      assert.ifError(result.error);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /regular file or directory/);
      assert.equal(fs.lstatSync(alias).isSymbolicLink(), true);
    }));
}

test('build omits the migration guide and freshness rejects it as obsolete output', () =>
  fixture((directory, build) => {
    const obsolete = path.join(directory, 'package/MIGRATION.md');
    const initial = build();

    assert.equal(initial.status, 0, initial.stderr);
    assert.equal(fs.existsSync(obsolete), false, 'The migration guide must stay out of the consumer package');
    fs.writeFileSync(obsolete, '# Obsolete migration guide\n');
    const result = build('', ['--check']);

    assert.ifError(result.error);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /obsolete/);
    assert.ok(fs.existsSync(obsolete));
  }));

test('standalone package verification rejects stale output instead of approving its own old snapshot', () =>
  fixture((directory, build) => {
    const initial = build();

    assert.equal(initial.status, 0, initial.stderr);
    fs.cpSync(path.join(root, 'test'), path.join(directory, 'test'), { recursive: true });
    // The real installed-consumer runner uses this project-local compiler path.
    const compilerDirectory = path.dirname(require.resolve('typescript/package.json'));

    fs.mkdirSync(path.join(directory, 'node_modules'));
    fs.symlinkSync(compilerDirectory, path.join(directory, 'node_modules/typescript'), 'junction');
    const source = path.join(directory, 'src/count.js');

    fs.appendFileSync(source, '\n// Authored source changed after the distribution was built.\n');
    const built = fs.readFileSync(path.join(directory, 'package/src/count.js'));
    const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'test:package'], {
      cwd: directory,
      shell: process.platform === 'win32',
      encoding: 'utf8',
      timeout: 60000,
      env: {
        ...process.env,
        NODE_PATH: [path.join(root, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter)
      }
    });

    assert.ifError(result.error);
    assert.notEqual(result.status, 0, 'Stale source/package pairs must not pass installed-package verification');
    assert.match(result.stderr, /src\/count\.(?:mjs|js) is stale/);
    assert.deepEqual(fs.readFileSync(path.join(directory, 'package/src/count.js')), built);
  }));

test('freshness rejects a linked distribution root without modifying its target', () =>
  fixture((directory, build) => {
    const initial = build();

    assert.equal(initial.status, 0, initial.stderr);
    const target = path.join(directory, 'retained-package');
    const linked = path.join(directory, 'package');

    fs.renameSync(linked, target);
    fs.symlinkSync(target, linked, 'junction');
    const result = build('', ['--check']);

    assert.ifError(result.error);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /regular directory/);
    assert.equal(fs.lstatSync(linked).isSymbolicLink(), true);
    assert.ok(fs.existsSync(path.join(target, 'index.js')));
  }));
