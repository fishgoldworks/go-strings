'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const S = require('..');

test('truncate options preserve defaults and the legacy boolean signature', () => {
  assert.equal(S.truncate('Hello world', 8, {}), 'Hello wo');
  assert.equal(S.truncate('Hello world', 8, { avoidSlicingWord: true }), 'Hello');
  assert.equal(S.truncate('Hello world', 8, { avoidSlicingWord: false }), 'Hello wo');
  assert.equal(S.truncate('Hello world', 8, Object.create(null)), 'Hello wo');
  assert.equal(S.truncate('Hello world', 8, vm.runInNewContext('({suffix:"…"})')), 'Hello w…');
  assert.equal(S.truncate('abc', 2, { suffix: undefined, unit: undefined, avoidSlicingWord: undefined }), 'ab');
  assert.equal(S.truncate('abc', 2, Object.create({ suffix: '!' })), 'ab');
});

test('truncate suffix shares the total budget and appears only for shortened input', () => {
  for (const [args, expected] of [
    [['Hello world', 8, { suffix: '…' }], 'Hello w…'],
    [['Hello world', 8, { suffix: '…', avoidSlicingWord: true }], 'Hello…'],
    [['abc', 3, { suffix: '…' }], 'abc'],
    [['', 0, { suffix: '…' }], ''],
    [['abc', 0, { suffix: '…' }], ''],
    [['abcd', 1, { suffix: '...' }], '.'],
    [['abcd', 2, { suffix: '...' }], '..'],
    [['abcdef', 3, { suffix: '...' }], '...'],
    [['abcdef', 3, { suffix: new String('…') }], 'ab…'],
    [['supercalifragilistic', 5, { suffix: '…', avoidSlicingWord: true }], '…'],
    [['one  two', 5, { suffix: '', avoidSlicingWord: true }], 'one']
  ])
    assert.equal(S.truncate(...args), expected);
});

test('code-unit truncation protects pairs in input and suffix, without changing its unit', () => {
  assert.equal(S.truncate('😀x', 2, { suffix: '…' }), '…');
  assert.equal(S.truncate('abcdef', 3, { suffix: '😀' }), 'a😀');
  assert.equal(S.truncate('abcdef', 1, { suffix: '😀' }), 'a');
  assert.equal(S.truncate('abcdef', 2, { suffix: '😀x' }), '😀');
  assert.equal(S.truncate('e\u0301x', 1, { unit: 'codeUnit' }), 'e');
});

test('grapheme mode preserves joined emoji, modifiers, combining marks, flags and CRLF', () => {
  for (const cluster of ['👩🏽‍💻', '👨‍👩‍👧‍👦', 'e\u0301', '🇳🇿', '\r\n', '각', '각', '1️⃣']) {
    assert.equal(S.truncate(cluster + 'xy', 1, { unit: 'grapheme' }), cluster);
    assert.equal(S.truncate(cluster, 1, { unit: 'grapheme', suffix: '…' }), cluster);
    assert.equal(S.truncate(cluster + 'xy', 2, { unit: 'grapheme', suffix: '…' }), cluster + '…');
  }

  assert.equal(S.truncate('abcdef', 1, { unit: 'grapheme', suffix: '👩🏽‍💻!' }), '👩🏽‍💻');
  assert.equal(S.truncate('abcdef', 2, { unit: 'grapheme', suffix: '👩🏽‍💻!' }), '👩🏽‍💻!');
  assert.equal(S.truncate('abc', 0, { unit: 'grapheme' }), '');
  assert.equal(S.truncate('', 0, { unit: 'grapheme' }), '');
  assert.equal(S.truncate('abc', 99, { unit: 'grapheme' }), 'abc');
});

test('grapheme word preservation moves only to cluster boundaries and retains whitespace convention', () => {
  assert.equal(S.truncate('👩🏽‍💻 hi all', 5, { unit: 'grapheme', suffix: '…', avoidSlicingWord: true }), '👩🏽‍💻 hi…');
  assert.equal(S.truncate('👩🏽‍💻hello world', 3, { unit: 'grapheme', suffix: '…', avoidSlicingWord: true }), '…');
  assert.equal(S.truncate('one  two', 5, { unit: 'grapheme', avoidSlicingWord: true }), 'one');
  assert.equal(S.truncate('e\u0301\r\nhello', 3, { unit: 'grapheme', avoidSlicingWord: true }), 'e\u0301');
});

test('all truncate options validate even for input that would otherwise return unchanged', () => {
  for (const value of [null, 0, 'true', [], /a/, new Boolean(true), new String('x'), () => {}]) {
    assert.throws(() => S.truncate('', 0, value), TypeError);
  }

  for (const value of [null, 0, 'true', {}, new Boolean(true)]) {
    assert.throws(() => S.truncate('', 0, { avoidSlicingWord: value }), {
      name: 'TypeError',
      message: /avoidSlicingWord/
    });
  }

  for (const value of [null, 0, {}, /a/]) {
    assert.throws(() => S.truncate('', 0, { suffix: value }), { name: 'TypeError', message: /suffix/ });
  }

  for (const value of [null, 0, {}, new String('grapheme')]) {
    assert.throws(() => S.truncate('', 0, { unit: value }), { name: 'TypeError', message: /unit/ });
  }

  for (const value of ['', 'word', 'codePoint']) {
    assert.throws(() => S.truncate('', 0, { unit: value }), { name: 'RangeError', message: /unit/ });
  }

  for (const key of ['sufix', 'ellipsis', Symbol('x')]) {
    assert.throws(() => S.truncate('', 0, { [key]: 'x' }), TypeError);
  }

  const failure = new Error('option getter');

  assert.throws(
    () =>
      S.truncate('abc', 2, {
        get suffix() {
          throw failure;
        }
      }),
    (e) => e === failure
  );
  const options = Object.freeze({ unit: 'grapheme', suffix: '…' });

  assert.equal(S.truncate('abcdef', 2, options), 'a…');
});
