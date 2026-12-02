'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

// Load inside each case so a broken package reports an assertion failure, not an unhandled module error.
function library() {
  let value;

  assert.doesNotThrow(() => {
    value = require('..');
  });

  return value;
}

const match = (index, value) => ({ index, value });

test('removeAll orders numeric positions, including positions beyond 9 and 99', () => {
  const S = library();

  assert.equal(S.removeAll('0123456789a2', '2'), '013456789a');
  const str = 'ab2'.repeat(100);

  assert.equal(S.removeAll(str, '2'), 'ab'.repeat(100));
});

test('empty matching regressions terminate in an externally bounded child process', () => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `
        const assert = require('node:assert/strict');
        const S = require(${JSON.stringify(path.resolve(__dirname, '..'))});
        for (const target of ['', /(?:)/g, /(?:)/, /(?:)/u, /(?:)/v]) {
            assert.deepEqual(S.searchAll('abc', target).map(m => m.index), [0, 1, 2, 3]);
            assert.equal(S.count('abc', target), 4);
            assert.equal(S.replaceAll('abc', target, '-'), '-a-b-c-');
            assert.equal(S.removeAll('abc', target), 'abc');
            assert.deepEqual(S.searchAll('', target), [{ index: 0, value: '' }]);
        }
        assert.deepEqual(S.searchAll('abc', /(?=a)/g), [{ index: 0, value: '' }]);
        assert.deepEqual(S.searchAll('abc', /$/g), [{ index: 3, value: '' }]);
        assert.deepEqual(S.searchLast('abc', /$/g), { index: 3, value: '' });
        assert.equal(S.count('a'.repeat(100000), ''), 100001);
    `
    ],
    { encoding: 'utf8', timeout: 10000 }
  );

  assert.equal(child.error, undefined, child.error?.message);
  assert.equal(child.status, 0, child.stderr);
});

test('regex calls are repeatable and do not read or change the caller lastIndex', () => {
  const S = library();

  for (const re of [/a/, /a/g, /a/y, /a/gy]) {
    re.lastIndex = 2;
    assert.equal(S.findIndex('aba', re), 0);
    assert.equal(S.findIndex('aba', re), 0);
    assert.equal(S.findIndex('aba', re), 0);
    assert.equal(re.lastIndex, 2);
  }

  const re = /a/g;

  re.lastIndex = 2;
  assert.deepEqual(S.searchAll('aba', re), [match(0, 'a'), match(2, 'a')]);
  assert.equal(re.lastIndex, 2);
  assert.deepEqual(S.searchAll('aba', Object.freeze(re)), [match(0, 'a'), match(2, 'a')]);
});

test('regex scanning preserves anchors, boundaries and lookbehind context', () => {
  const S = library();

  assert.equal(S.search('abc', /^b/, 1), undefined);
  assert.deepEqual(S.search('ab', /(?<=a)b/, 1), match(1, 'b'));
  assert.equal(S.search('foobar', /\bbar/, 3), undefined);
  assert.deepEqual(S.searchAll('aaa', /^a/), [match(0, 'a')]);
  assert.deepEqual(S.searchAll('aaa', /^a/g), [match(0, 'a')]);
  assert.deepEqual(S.searchAll('x\na\na', /^a/m, 2), [match(2, 'a'), match(4, 'a')]);
  assert.deepEqual(S.searchAll('ab ab', /(?<=a)b/), [match(1, 'b'), match(4, 'b')]);
});

test('all-target results use position order and deduplicate identical spans', () => {
  const S = library();

  assert.deepEqual(S.searchAll('a-b', ['b', 'a']), [match(0, 'a'), match(2, 'b')]);
  assert.deepEqual(S.searchAll('abc', ['a', /ab/, /a/]), [match(0, 'ab'), match(0, 'a')]);
  assert.deepEqual(S.findAll('a-b', ['b', 'a']), ['a', 'b']);
  assert.equal(S.count('a-b', ['a', 'b']), 2);
  assert.equal(S.count('a', ['a', /a/, 'a']), 1);
  assert.equal(S.count('abc', ['ab', 'bc']), 2);
});

test('multi-target replacement is simultaneous, leftmost-longest, and non-overlapping', () => {
  const S = library();

  assert.equal(S.replaceAll('a-b', ['b', 'a'], 'X'), 'X-X');
  assert.equal(S.replaceAll('a', ['a', 'a'], 'X'), 'X');
  assert.equal(S.replaceAll('abc', ['ab', 'bc'], 'X'), 'Xc');
  assert.equal(S.replaceAll('abc', ['a', 'ab'], 'X'), 'Xc');
  assert.equal(S.replaceAll('abc', ['ab', 'a'], 'X'), 'Xc');
  assert.equal(S.replaceAll('a', ['a', 'X'], 'XX'), 'XX');
  assert.equal(S.replaceAll('ab', ['', 'a'], 'X'), 'XXbX');
});

test('multi-target removal merges intersecting and nested ranges', () => {
  const S = library();

  assert.equal(S.removeAll('abcdef', ['bcd', 'c']), 'aef');
  assert.equal(S.removeAll('abc', ['a', 'ab']), 'c');
  assert.equal(S.removeAll('abc', ['ab', 'a']), 'c');
  assert.equal(S.removeAll('abcdef', ['ab', 'bc', 'cde']), 'f');
  assert.equal(S.removeAll('abcdef', ['', 'bcd', 'cd', 'de']), 'af');
});

test('indices clamp consistently and empty last search includes the final boundary', () => {
  const S = library();

  assert.equal(S.findLastIndex('aba', 'a', -1), 0);
  assert.equal(S.lastIndexOf('aba', 'a', -1), 0);
  assert.equal(S.findLastIndex('abc', ''), 3);
  assert.equal(S.lastIndexOf('abc', ''), 3);
  assert.deepEqual(S.search('abc', /$/, 99), match(3, ''));
  assert.deepEqual(S.searchAll('abc', '', 99), [match(3, '')]);
  assert.deepEqual(S.searchLast('', ''), match(0, ''));
});

test('regex-last retains the documented final non-overlapping forward match model', () => {
  const S = library();

  assert.equal(S.findLastIndex('aaa', 'aa'), 1);
  assert.equal(S.findLastIndex('aaa', /aa/), 0);
  assert.equal(S.findLastIndex('aaaa', /aa/, 1), 0);
  assert.equal(S.replaceLast('aaaa', /aa/, 'X', 1), 'Xaa');
  assert.equal(S.findLastIndex('abc', /abc/, 1), 0);
});

test('invalid range and numeric positions produce intentional validation errors', () => {
  const S = library();

  assert.throws(() => S.removeRange('abcdef', 4, 2), { name: 'RangeError', message: /fromIndex/ });
  for (const position of [0.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => S.searchAll('abc', /a/, position), { name: 'RangeError', message: /fromIndex/ });
    assert.throws(() => S.search('abc', /a/, position), { name: 'RangeError', message: /fromIndex/ });
  }

  assert.equal(S.removeRange('abcdef', -2, 2), 'cdef');
  assert.equal(S.removeRange('abcdef', 4, 99), 'abcd');
  assert.equal(S.removeRange('abcdef', 2, 2), 'abcdef');
});

test('truncate never splits a valid surrogate pair, but keeps the UTF-16 length ceiling', () => {
  const S = library();

  assert.equal(S.truncate('😀x', 1), '');
  assert.equal(S.truncate('a😀x', 2), 'a');
  assert.equal(S.truncate('😀x', 2), '😀');
  assert.equal(S.truncate('Hello, World', 8, true), 'Hello,');
  assert.equal(S.truncate('supercalifragilistic', 5, true), '');
});

test('replacement text is literal and callbacks preserve the existing three-argument contract', () => {
  const S = library();

  assert.equal(S.replace('abc', /b/, '[$&]'), 'a[$&]c');
  assert.equal(S.replaceAll('aba', /(a)/, '$1'), '$1b$1');
  const calls = [];

  assert.equal(
    S.replaceAll('aba', /(a)/, function (...args) {
      calls.push([this, args]);

      return args[1];
    }),
    '0b2'
  );
  assert.deepEqual(calls, [
    ['aba', ['a', 0, 'aba']],
    ['aba', ['a', 2, 'aba']]
  ]);
  const error = new Error('callback failure');

  assert.throws(
    () =>
      S.replace('a', 'a', () => {
        throw error;
      }),
    (e) => e === error
  );
});
