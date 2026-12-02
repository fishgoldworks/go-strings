'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { parseArguments } = require('./test-runtime');

test('an explicitly supplied missing tarball fails before any packing or installation', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-runtime-options-'));

  try {
    assert.throws(() => parseArguments(['--tarball', path.join(temporary, 'missing.tgz')]), { code: 'ENOENT' });
    assert.throws(() => parseArguments(['--tarball', temporary]), /must be a file/);
    assert.throws(() => parseArguments(['--tarball']), /requires a value/);
    assert.throws(() => parseArguments(['--node', '--esm']), /requires a value/);
    assert.throws(() => parseArguments(['--unknown']), /Usage/);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});
