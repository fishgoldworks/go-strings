'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');

test('compiler compatibility checks reject ill-typed documentation in the selected package', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-type-doc-control-'));

  try {
    fs.cpSync(path.join(root, 'package'), directory, { recursive: true });
    fs.writeFileSync(
      path.join(directory, 'README.md'),
      "```typescript\nconst invalidDocumentedValue: number = 'text';\n```\n"
    );
    const result = spawnSync(process.execPath, ['scripts/test-types-compat.js', '--package', directory], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 4 * 1024 * 1024
    });

    assert.ifError(result.error);
    assert.notEqual(result.status, 0, 'Ill-typed installed documentation must fail compiler compatibility checks');
    assert.match(result.stdout + result.stderr, /example-0\.mts.*TS2322/);
  } finally {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
