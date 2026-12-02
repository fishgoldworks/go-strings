'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');
const { truncateReference, assertSearchFamily } = require('./fixtures/scenario-oracles.js');

const clusterCases = [
  ['empty', []],
  ['ASCII', ['a', 'b', 'c']],
  ['CRLF', ['\r\n']],
  ['isolated controls', ['\r', 'a', '\n', '\0']],
  ['combining acute', ['e\u0301']],
  ['several combining marks', ['a\u0301\u0308']],
  ['leading combining marks', ['\u0301\u0308', 'a']],
  ['Hangul syllable', ['각']],
  ['Hangul Jamo sequence', ['각']],
  ['supplementary character', ['😀']],
  ['emoji modifier', ['👍🏽']],
  ['emoji ZWJ', ['👩🏽‍💻']],
  ['family ZWJ', ['👨‍👩‍👧‍👦']],
  ['regional indicator pair', ['🇳🇿']],
  ['three regional indicators', ['🇳🇿', '🇦']],
  ['two flags', ['🇳🇿', '🇦🇺']],
  ['keycap', ['1️⃣']],
  ['variation selector', ['✈️']],
  ['prepend', ['\u0600a']],
  ['joiner after ordinary letter', ['a\u200d', 'b']],
  ['lone high surrogate', ['\ud800']],
  ['lone low surrogate', ['\udc00']],
  ['repeated high surrogates', ['\ud800', '\ud800']],
  ['broken surrogate order', ['\udc00', '\ud800']],
  ['text around clusters', ['a', '👩🏽‍💻', 'e\u0301', 'b']]
];

for (const [label, expectedClusters] of clusterCases) {
  test(`Unicode partitions: ${label}`, (t) => {
    const text = expectedClusters.join('');

    assert.equal(S.countGraphemes(text), expectedClusters.length);
    let comparisons = 0;

    for (const unit of ['codeUnit', 'grapheme']) {
      for (const suffix of ['', '…', '...', '😀', 'e\u0301', '\r\n', '\ud800', '\udc00', '👩🏽‍💻!']) {
        for (let limit = 0; limit <= text.length + 2; limit++) {
          const options = { unit, suffix };
          const expected = truncateReference(text, limit, options);

          assert.equal(S.truncate(text, limit, options), expected, JSON.stringify({ label, limit, options }));
          comparisons++;
        }
      }
    }

    t.diagnostic(`${comparisons} full-segmentation truncation comparisons`);
  });
}

const whiteSpace = [
  0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007,
  0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff
];

for (const cp of whiteSpace) {
  test(`word boundaries: whitespace U+${cp.toString(16).toUpperCase().padStart(4, '0')}`, () => {
    const gap = String.fromCodePoint(cp);

    for (const unit of ['codeUnit', 'grapheme']) {
      assert.equal(S.truncate(`one${gap.repeat(3)}two`, 6, { unit, suffix: '…', avoidSlicingWord: true }), 'one…');
      assert.equal(S.truncate(`one${gap}two`, 4, { unit, suffix: '…', avoidSlicingWord: true }), 'one…');
      assert.equal(S.truncate(`${gap.repeat(4)}word`, 3, { unit, suffix: '…', avoidSlicingWord: true }), '…');
    }
  });
}

for (const gap of ['\u0085', '\u180e', '\u200b']) {
  test(`word boundaries: non-whitespace U+${gap.charCodeAt(0).toString(16)} is not an artificial delimiter`, () => {
    assert.equal(S.truncate(`one${gap}two`, 5, true), '');
  });
}

test('Unicode range semantics: ordinary indices are code units and may select one half of a pair', () => {
  const text = 'a😀b';

  assert.equal(S.replaceRange(text, 1, 2, 'X'), 'aX\ude00b');
  assert.equal(S.removeRange(text, 2, 3), 'a\ud83db');
  assert.equal(S.insert(text, 2, 'X'), 'a\ud83dX\ude00b');
  assert.equal(S.removePrefix('😀x', '\ud83d'), '\ude00x');
  assert.equal(S.removeSuffix('x😀', '\ude00'), 'x\ud83d');
  assertSearchFamily(S, text, '\ude00', 0);
  // Truncate is intentionally safer than position-based editing.
  assert.equal(S.truncate(text, 2), 'a');
});

test('truncation boundaries: separators inside a grapheme/pair do not become cut positions', () => {
  for (const separator of ['\u0301', /\u0301/, /(?=\u0301)/]) {
    assert.equal(S.truncate('e\u0301xyz', 2, { unit: 'grapheme', separator }), 'e\u0301x');
  }

  for (const separator of ['\ude00', /\ude00/, /(?=\ude00)/]) {
    assert.equal(S.truncate('😀xyz', 3, { separator }), '😀x');
  }

  assert.equal(S.truncate('a::bc', 2, { separator: '::' }), 'a');
  assert.equal(S.truncate('a::bc', 2, { separator: /(?<=a)::/ }), 'a');
});

const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

for (const first of alphabet) {
  test(`escape composition: leading ${first}`, () => {
    const value = first + '-[x]/\\+?';
    const escaped = S.escapeRegExp(value);

    assert.equal(escaped.slice(0, 4), '\\x' + first.charCodeAt(0).toString(16));
    for (const flags of ['', 'u', 'v']) {
      const pattern = new RegExp('^(a)\\1' + escaped + '$', flags);

      assert.equal(pattern.exec('aa' + value)?.[0], 'aa' + value);
      assert.equal(pattern.test('aa' + value + 'extra'), false);
      assert.equal(pattern.test('aa' + value.replace('-', 'z')), false);
    }
  });
}

test('escape composition: metacharacters remain literal in both groups and Unicode character classes', () => {
  const cls = new RegExp('^[' + S.escapeRegExp('a-z]^&') + ']$', 'v');

  for (const char of 'a-z]^&') assert.equal(cls.test(char), true);
  assert.equal(cls.test('b'), false);
  const values = ['\0a', '\r\n', '\u2028', '\ud800\ud800\udc00\udc00', 'e\u0301', '👩🏽‍💻', '$&$1$$'];

  for (const value of values) {
    const pattern = new RegExp('^(?:' + S.escapeRegExp(value) + ')$', 'u');

    assert.equal(pattern.exec(value)?.[0], value);
    assert.equal(pattern.test('!' + value), false);
  }
});

test('large input: indices above single digits and long repeated runs retain correct positions', () => {
  const text = 'x'.repeat(12000) + 'NEEDLE' + 'x'.repeat(12000) + 'NEEDLE';

  assert.deepEqual(S.searchAll(text, 'NEEDLE'), [
    { index: 12000, value: 'NEEDLE' },
    { index: 24006, value: 'NEEDLE' }
  ]);
  assert.equal(S.count('a'.repeat(30000), 'a'), 30000);
  assert.equal(S.count('a'.repeat(30000), ''), 30001);
  assert.equal(S.removeAll(text, 'NEEDLE'), 'x'.repeat(24000));
  assert.equal(S.replaceMany('a'.repeat(12000), [{ target: 'aa', replacement: 'x' }]), 'x'.repeat(6000));
});

test('truncation boundaries: separator chooses the last eligible boundary, not the first', () => {
  for (const separator of [', ', /, /, /(?=, )/]) {
    assert.equal(S.truncate('cat, dog, mouse', 12, { separator, suffix: '…' }), 'cat, dog…');
  }
});

test('escape fallback: every BMP code unit agrees with the public route regardless of native availability', (t) => {
  const fallback = require('../src/internal/escape-regexp');

  for (let cp = 0; cp <= 0xffff; cp++) {
    const text = String.fromCharCode(cp);

    assert.equal(fallback(text), S.escapeRegExp(text), `U+${cp.toString(16)}`);
  }

  // When no native implementation is present this is route parity, not an
  // independent oracle. It keeps the complete fallback exercised on newer Node.
  t.diagnostic('65536 fallback/public route-parity comparisons');
});
