'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const S = require('..');

const additions = ['replaceRange', 'splitOnce', 'splitLast', 'removePrefix', 'removeSuffix'];

for (const name of additions)
  test(`${name}: approved export is available`, () => {
    assert.equal(typeof S[name], 'function');
  });

test('contains supports literal and regex filters, keeping full context and caller state', () => {
  const re = /timeout|unavailable/gi;

  re.lastIndex = 99;
  assert.equal(S.contains('Upload failed: timeout', re), true);
  assert.equal(S.contains('Upload failed: timeout', re), true);
  assert.equal(re.lastIndex, 99);
  assert.equal(S.contains('saved successfully', re), false);
  assert.equal(S.contains('abc', /^b/, 1), false);
  assert.equal(S.contains('ab', /(?<=a)b/, 1), true);
  assert.equal(S.contains('foobar', /\bbar/, 3), false);
  assert.equal(S.contains('ab', /b/y), false);
  assert.equal(S.contains('ab', /b/y, 1), true);
  assert.equal(S.contains('', /(?:)/u), true);
  assert.equal(S.contains('😀x', /./uy, 1), false);
  assert.equal(S.contains('😀x', /x/u, 1), true);
  assert.equal(S.contains('abc', /$/, 99), true);
  assert.equal(S.contains('abc', Object.freeze(/b/g)), true);
});

test('replaceRange clamps valid half-open ranges; empty spans insert', () => {
  for (const [args, expected] of [
    [['Hello @Mic!', 6, 10, '@Michael'], 'Hello @Michael!'],
    [['Hello!', 5, 5, ', Michael'], 'Hello, Michael!'],
    [['abc', -9, 1, 'X'], 'Xbc'],
    [['abc', 2, 99, 'X'], 'abX'],
    [['abc', 9, 10, 'X'], 'abcX'],
    [['abc', -9, -2, 'X'], 'Xabc'],
    [['abc', 0, 3, ''], ''],
    [['', 0, 0, 'X'], 'X'],
    [['abc', 1, 2, '[$&]'], 'a[$&]c']
  ])
    assert.equal(S.replaceRange(...args), expected);
  for (const value of [null, undefined, 12, 1n, false, Symbol('x'), ['x'], { a: 1 }]) {
    assert.equal(S.replaceRange('ab', 1, 1, value), 'a' + String(value) + 'b');
    assert.equal(
      S.replaceRange('ab', 1, 1, () => value),
      'a' + String(value) + 'b'
    );
  }
});

test('replaceRange invokes callbacks once with the clamped range and propagates user errors', () => {
  const calls = [];
  const result = S.replaceRange(new String('abc'), -9, 2, function (value, index, input) {
    calls.push([value, index, input, this]);

    return value.toUpperCase();
  });

  assert.equal(result, 'ABc');
  assert.deepEqual(calls, [['ab', 0, 'abc', 'abc']]);
  const failure = new Error('user failure');

  assert.throws(
    () =>
      S.replaceRange('a', 0, 1, () => {
        throw failure;
      }),
    (e) => e === failure
  );
  assert.throws(
    () =>
      S.replaceRange('a', 0, 1, {
        toString() {
          throw failure;
        }
      }),
    (e) => e === failure
  );
  let called = false;

  for (const [start, end, error] of [
    [2, 1, RangeError],
    [9, 8, RangeError],
    [-1, -2, RangeError],
    [null, 0, TypeError],
    [0, undefined, TypeError],
    [0.5, 1, RangeError],
    [0, Infinity, RangeError]
  ]) {
    assert.throws(
      () =>
        S.replaceRange('', start, end, () => {
          called = true;
        }),
      error
    );
  }

  assert.equal(called, false);
});

for (const name of ['splitOnce', 'splitLast'])
  test(`${name} preserves the remainder and distinguishes absent from empty`, () => {
    assert.deepEqual(S[name]('key=', '='), ['key', '']);
    assert.deepEqual(S[name]('=value', '='), ['', 'value']);
    assert.deepEqual(S[name]('=', '='), ['', '']);
    assert.equal(S[name]('key', '='), undefined);
    assert.equal(S[name]('', '='), undefined);
    assert.deepEqual(S[name]('', ''), ['', '']);
    assert.deepEqual(S[name]('a:b', new String(':')), ['a', 'b']);
    assert.deepEqual(S[name]('a:b', /:/), ['a', 'b']);
    assert.deepEqual(S[name]('a::b', /:+/), ['a', 'b']);
    const re = /:/g;

    re.lastIndex = 9;
    S[name]('a:b:c', re);
    assert.equal(re.lastIndex, 9);
    assert.throws(() => S[name]('abc', []), TypeError);
  });

test('splitOnce shares forward-search offsets, anchors, lookbehind, sticky and empty rules', () => {
  assert.deepEqual(S.splitOnce('token=a=b=c', '='), ['token', 'a=b=c']);
  assert.deepEqual(S.splitOnce('a:b:c', ':', 2), ['a:b', 'c']);
  assert.deepEqual(S.splitOnce('abc', ''), ['', 'abc']);
  assert.deepEqual(S.splitOnce('abc', '', 99), ['abc', '']);
  assert.equal(S.splitOnce('abc', /^b/, 1), undefined);
  assert.deepEqual(S.splitOnce('ab', /(?<=a)b/, 1), ['a', '']);
  assert.deepEqual(S.splitOnce('ab', /(?=b)/), ['a', 'b']);
  assert.equal(S.splitOnce('a:b', /:/y), undefined);
  assert.deepEqual(S.splitOnce('a:b', /:/y, 1), ['a', 'b']);
});

test('splitLast shares backward forward-scan regex rules and literal overlapping behavior', () => {
  assert.deepEqual(S.splitLast('report.final.pdf', '.'), ['report.final', 'pdf']);
  assert.deepEqual(S.splitLast('a:b:c', ':', 2), ['a', 'b:c']);
  assert.deepEqual(S.splitLast('abc', ''), ['abc', '']);
  assert.deepEqual(S.splitLast('abc', '', -99), ['', 'abc']);
  assert.deepEqual(S.splitLast('aaa', 'aa'), ['a', '']);
  assert.deepEqual(S.splitLast('aaa', /aa/), ['', 'a']);
  assert.deepEqual(S.splitLast('aa-aa', /a/y), ['a', '-aa']);
  assert.deepEqual(S.splitLast('abc', /abc/, 1), ['', '']);
});

test('boundary removals are literal, case-sensitive, once-only, and empty-safe', () => {
  assert.equal(S.removePrefix('draft-report', 'draft-'), 'report');
  assert.equal(S.removePrefix('notes-draft-report', 'draft-'), 'notes-draft-report');
  assert.equal(S.removePrefix('draft-draft-report', 'draft-'), 'draft-report');
  assert.equal(S.removePrefix('Draft-report', 'draft-'), 'Draft-report');
  assert.equal(S.removeSuffix('report.csv', '.csv'), 'report');
  assert.equal(S.removeSuffix('report.csv.backup', '.csv'), 'report.csv.backup');
  assert.equal(S.removeSuffix('report.csv.csv', '.csv'), 'report.csv');
  assert.equal(S.removeSuffix('report.CSV', '.csv'), 'report.CSV');
  for (const name of ['removePrefix', 'removeSuffix']) {
    assert.equal(S[name]('abc', ''), 'abc');
    assert.equal(S[name]('', ''), '');
    assert.equal(S[name]('', 'abc'), '');
    assert.equal(S[name]('a', 'abc'), 'a');
    assert.equal(S[name]('abc', 'abc'), '');
    assert.equal(S[name](new String('abc'), new String('abc')), '');
    assert.throws(() => S[name]('abc', /a/), TypeError);
  }
});

const validArgs = {
  replaceRange: ['abc', 1, 2, 'X'],
  splitOnce: ['abc', 'b'],
  splitLast: ['abc', 'b'],
  removePrefix: ['abc', 'a'],
  removeSuffix: ['abc', 'c']
};

for (const [name, args] of Object.entries(validArgs))
  test(`${name} validates input and normalizes genuine boxed strings`, () => {
    for (const bad of [
      undefined,
      null,
      0,
      false,
      {},
      [],
      {
        toString() {
          throw new Error('not called');
        }
      }
    ]) {
      assert.throws(() => S[name](bad, ...args.slice(1)), { name: 'TypeError', message: /str/ });
    }

    assert.deepEqual(S[name](vm.runInNewContext('new String("abc")'), ...args.slice(1)), S[name](...args));
  });
