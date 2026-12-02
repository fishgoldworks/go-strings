'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const S = require('..');

test('escapeRegExp follows standard spelling for leading ASCII, syntax, punctuation and whitespace', () => {
  assert.equal(typeof S.escapeRegExp, 'function');
  for (const [input, expected] of [
    ['', ''],
    ['foo', '\\x66oo'],
    ['1a', '\\x31a'],
    ['a-z', '\\x61\\x2dz'],
    ['^$\\.*+?()[]{}|/', '\\^\\$\\\\\\.\\*\\+\\?\\(\\)\\[\\]\\{\\}\\|\\/'],
    [',-=<>#&!%:;@~\'`"', '\\x2c\\x2d\\x3d\\x3c\\x3e\\x23\\x26\\x21\\x25\\x3a\\x3b\\x40\\x7e\\x27\\x60\\x22'],
    ['\t\n\v\f\r ', '\\t\\n\\v\\f\\r\\x20'],
    ['\u00a0\u2028\u2029\ufeff', '\\xa0\\u2028\\u2029\\ufeff'],
    ['\ud800X\udfff', '\\ud800X\\udfff'],
    ['😀한글', '😀한글'],
    ['\0', '\0']
  ])
    assert.equal(S.escapeRegExp(input), expected, JSON.stringify(input));
  assert.equal(S.escapeRegExp(new String('foo')), '\\x66oo');
  assert.equal(S.escapeRegExp(vm.runInNewContext('new String("foo")')), '\\x66oo');
  for (const input of [null, undefined, 1, {}, /a/, []]) assert.throws(() => S.escapeRegExp(input), TypeError);
});

test('escapeRegExp round-trips every BMP code unit in Unicode and non-Unicode patterns', (t) => {
  for (let i = 0; i <= 0xffff; i++) {
    const value = String.fromCharCode(i);
    const escaped = S.escapeRegExp(value);

    for (const flags of ['', 'u', 'v']) assert.equal(new RegExp(`^(?:${escaped})$`, flags).test(value), true);
  }

  for (const value of ['C++ (beginner)', '👩🏽‍💻', '123', 'ab/c', '\ud800\udfff\ud800', '\u2028-', 'e\u0301']) {
    const escaped = S.escapeRegExp(value);

    assert.equal(new RegExp(`^(a)\\1${escaped}$`, 'u').test('aa' + value), true);
  }

  t.diagnostic('196608 BMP round-trip comparisons plus composition cases');
});

test('escapeRegExp can dispatch to a native implementation without polyfilling globally', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(RegExp, 'escape');
  const modulePath = require.resolve('..');
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `RegExp.escape=x=>'native:'+x; const S=require(${JSON.stringify(modulePath)}); if(S.escapeRegExp(new String('a'))!=='native:a')process.exit(2);`
    ],
    { encoding: 'utf8', timeout: 3000 }
  );

  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(Object.getOwnPropertyDescriptor(RegExp, 'escape'), originalDescriptor);
});

test('countGraphemes shares truncation segmentation without confusing code units/points', () => {
  for (const [str, count] of [
    ['', 0],
    ['abc', 3],
    ['👩🏽‍💻', 1],
    ['e\u0301', 1],
    ['🇳🇿🇦🇺', 2],
    ['\r\n', 1],
    ['각', 1],
    ['a👩🏽‍💻b', 3],
    ['\ud800', 1]
  ]) {
    assert.equal(S.countGraphemes(str), count);
    for (let limit = 0; limit <= count; limit++)
      assert.equal(S.countGraphemes(S.truncate(str, limit, { unit: 'grapheme' })), limit);
  }

  assert.equal(S.countGraphemes(new String('👩🏽‍💻')), 1);
  for (const bad of [null, 2, {}, /a/]) assert.throws(() => S.countGraphemes(bad), TypeError);
});

test('unavailable segmentation fails only for calls requiring it, not importing the library', () => {
  for (const setup of ['delete Intl.Segmenter', 'globalThis.Intl = undefined']) {
    const code = `${setup}; const assert=require('node:assert/strict'); const S=require(${JSON.stringify(require.resolve('..'))}); assert.equal(S.contains('abc','b'),true); assert.equal(S.countGraphemes(''),0); assert.throws(()=>S.countGraphemes('a'),{name:'TypeError',message:/Intl.Segmenter/}); assert.throws(()=>S.truncate('ab',1,{unit:'grapheme'}),{name:'TypeError',message:/Intl.Segmenter/});`;
    const child = spawnSync(process.execPath, ['-e', code], { encoding: 'utf8', timeout: 3000 });

    assert.equal(child.status, 0, child.stderr);
  }
});

test('truncate separator retains complete components inside the total suffix budget', () => {
  for (const separator of [', ', /, /, /, /g, new String(', ')]) {
    assert.equal(S.truncate('cat, dog, mouse', 12, { separator, suffix: '…' }), 'cat, dog…');
  }

  assert.equal(S.truncate('src/components/Button.tsx', 20, { suffix: '/…', separator: '/' }), 'src/components/…');
  assert.equal(S.truncate('abcdefgh', 5, { suffix: '…', separator: ',' }), 'abcd…');
  assert.equal(S.truncate('one, two', 4, { separator: ', ' }), 'one'); // delimiter crosses cutoff
  assert.equal(S.truncate('one, two', 3, { separator: ', ' }), 'one'); // delimiter starts exactly at cutoff
  assert.equal(S.truncate('abc', 3, { separator: ',' }), 'abc');
  assert.equal(S.truncate('abc', 0, { separator: ',' }), '');
  assert.equal(S.truncate('abc', 2, { separator: undefined }), 'ab');
});

test('truncate separators use original regex context, zero-width progress and isolated state', () => {
  const re = /, /g;

  re.lastIndex = 7;
  assert.equal(S.truncate('cat, dog, mouse', 12, { separator: re, suffix: '…' }), 'cat, dog…');
  assert.equal(re.lastIndex, 7);
  assert.equal(S.truncate('foobarXY', 6, { separator: /\bbar/ }), 'foobar');
  assert.equal(S.truncate('foobarXY', 6, { separator: /(?<=foo)bar/ }), 'foo');
  assert.equal(S.truncate('abcdef', 3, { separator: '' }), 'abc');
  assert.equal(S.truncate('abcdef', 3, { separator: /(?:)/ }), 'abc');
  assert.equal(S.truncate('abcdef', 3, { separator: /^/ }), '');
});

test('separator/word boundaries never split a grapheme or valid surrogate pair', () => {
  assert.equal(S.truncate('👩🏽‍💻, dog, mouse', 7, { unit: 'grapheme', separator: ', ', suffix: '…' }), '👩🏽‍💻, dog…');
  assert.equal(S.truncate('e\u0301XYZ', 2, { unit: 'grapheme', separator: /\u0301/ }), 'e\u0301X');
  assert.equal(S.truncate('😀abc', 3, { separator: '\ude00' }), '😀a');
  assert.equal(S.truncate('Hello   world', 9, { avoidSlicingWord: true, suffix: '…' }), 'Hello…');
  assert.equal(S.truncate('Hello   world', 9, { avoidSlicingWord: true, suffix: '…', unit: 'grapheme' }), 'Hello…');
});

test('separator option rejects invalid/conflicting configuration even for unchanged input', () => {
  for (const separator of [null, 1, {}, [], () => {}]) assert.throws(() => S.truncate('', 0, { separator }), TypeError);
  assert.throws(() => S.truncate('', 0, { separator: ',', avoidSlicingWord: true }), {
    name: 'TypeError',
    message: /separator.*avoidSlicingWord/
  });
  assert.equal(S.truncate('abc', 2, { separator: ',', avoidSlicingWord: false }), 'ab');
  assert.equal(S.truncate('abc', 2, Object.create({ separator: 1 })), 'ab');
});
