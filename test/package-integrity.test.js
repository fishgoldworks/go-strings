'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

// These tests use real files: file lists and smoke tests alone cannot detect a
// stale declaration, altered documentation, or a changed but still valid module.
function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-integrity-'));

  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const source = path.join(directory, 'source');
  const installed = path.join(directory, 'installed');
  const entries = {
    'src/count.js': 'module.exports = () => 1;\n',
    'index.d.ts': 'export declare const count: () => number;\n',
    'README.md': Buffer.from([0, 13, 10, 255, 128, 65])
  };

  for (const base of [source, installed]) {
    for (const [name, contents] of Object.entries(entries)) {
      const file = path.join(base, name);

      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, contents);
    }
  }

  return { source, installed, files: Object.keys(entries) };
}

function check(state) {
  return require('../scripts/package-integrity.js')(state.source, state.installed, state.files);
}

test('package integrity: every identical file including binary content is accepted', (t) => {
  const state = fixture(t);

  assert.equal(check(state), 3);
});

for (const [name, replacement] of [
  ['src/count.js', 'module.exports = () => 2;\n'],
  ['index.d.ts', 'export declare const count: () => string;\n'],
  ['README.md', Buffer.from([0, 13, 10, 255, 128, 66])]
]) {
  test(`package integrity: altered ${name} is rejected even when filenames still match`, (t) => {
    const state = fixture(t);

    fs.writeFileSync(path.join(state.installed, name), replacement);
    assert.throws(
      () => check(state),
      (error) => error.code === 'ERR_ASSERTION' && error.message.includes(name) && error.message.includes('differs')
    );
  });
}

test('package integrity: missing installed files are not silently skipped', (t) => {
  const state = fixture(t);

  fs.unlinkSync(path.join(state.installed, 'index.d.ts'));
  assert.throws(
    () => check(state),
    (error) => error.code === 'ENOENT' && error.path === path.join(state.installed, 'index.d.ts')
  );
});

test('package integrity: a directory cannot substitute for an expected file', (t) => {
  const state = fixture(t);
  const file = path.join(state.installed, 'index.d.ts');

  fs.unlinkSync(file);
  fs.mkdirSync(file);
  assert.throws(
    () => check(state),
    (error) =>
      error.code === 'ERR_ASSERTION' && error.message.includes('index.d.ts') && error.message.includes('regular file')
  );
});
