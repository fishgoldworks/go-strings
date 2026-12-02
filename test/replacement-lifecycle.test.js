'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');

function observeMatchRecords(fn) {
  const original = Array.prototype.push;
  let records = 0;

  Array.prototype.push = function (...items) {
    for (const item of items) {
      if (item && typeof item === 'object' && typeof item.index === 'number' && typeof item.value === 'string')
        records++;
    }

    return Reflect.apply(original, this, items);
  };

  try {
    return { output: fn(), records };
  } finally {
    Array.prototype.push = original;
  }
}

function observeSorts(fn) {
  const original = Array.prototype.sort;
  let sorts = 0;

  Array.prototype.sort = function (...args) {
    sorts++;

    return Reflect.apply(original, this, args);
  };

  try {
    return { output: fn(), sorts };
  } finally {
    Array.prototype.sort = original;
  }
}

test('replacement lifecycle: singleton replaceMany primitive replacement reuses the scalar streaming path', () => {
  const input = 'alpha-beta-'.repeat(128);
  const { output, records } = observeMatchRecords(() => S.replaceMany(input, [{ target: 'alpha', replacement: 'x' }]));

  assert.equal(output, 'x-beta-'.repeat(128));
  assert.equal(records, 0);
});

test('replacement lifecycle: singleton replaceMany callback avoids sorting while preserving captures', () => {
  const { output, sorts } = observeSorts(() =>
    S.replaceMany(
      'a1 a2',
      [{ target: /a(\d)/d, replacement: (match, index, input, metadata) => `${metadata.captures[0]}@${index}` }],
      { includeCaptures: true }
    )
  );

  assert.equal(output, '1@0 2@3');
  assert.equal(sorts, 0);
});

test('replacement lifecycle: empty replaceMany avoids match sorting after validating options', () => {
  const { output, sorts } = observeSorts(() => S.replaceMany('abc', [], { fromIndex: 2 }));

  assert.equal(output, 'abc');
  assert.equal(sorts, 0);
  assert.throws(() => S.replaceMany('abc', [], { fromIndex: 0.5 }), RangeError);
});

test('replacement lifecycle: rejected Promise callback results do not leak an unhandled rejection', () => {
  const { spawnSync } = require('node:child_process');
  const path = require('node:path');
  const root = path.resolve(__dirname, '..');
  const source = `
        const S = require(${JSON.stringify(root)});
        let unhandled = false;
        process.on('unhandledRejection', () => { unhandled = true; });
        try {
            S.replace('a', 'a', async () => { throw new Error('boom'); });
        } catch (error) {
            if (!(error instanceof TypeError) || !/synchronous/.test(error.message)) process.exitCode = 2;
        }
        setTimeout(() => { if (unhandled) process.exitCode = 3; }, 20);
    `;
  const result = spawnSync(process.execPath, ['-e', source], { encoding: 'utf8', timeout: 3000 });

  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
