'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');

function random(seed) {
  return (max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

    return Math.floor((seed / 0x100000000) * max);
  };
}

test('2,000 generated range replacements match independent slice reconstruction', (t) => {
  const rand = random(0x15999abc);
  const replacements = ['!', '', '$&', '👩🏽‍💻'];
  const testedReplacements = new Set();

  for (let i = 0; i < 2000; i++) {
    const str = '0123456789😀abc '.repeat(rand(8));
    const a = rand(str.length + 20) - 10;
    const b = rand(str.length + 20) - 10;
    const start = Math.min(a, b),
      end = Math.max(a, b);
    const replacement = replacements[rand(replacements.length)];
    const from = Math.max(0, Math.min(start, str.length));
    const to = Math.max(0, Math.min(end, str.length));

    assert.equal(S.replaceRange(str, start, end, replacement), str.slice(0, from) + replacement + str.slice(to));
    testedReplacements.add(replacement);
  }

  assert.deepEqual(testedReplacements, new Set(replacements), 'Every replacement must reach the slice oracle');
  t.diagnostic('2000 native-slice range-reference comparisons');
});

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function tokens(text, unit) {
  return unit === 'grapheme' ? [...segmenter.segment(text)].map((part) => part.segment) : Array.from(text);
}

function units(text, unit) {
  return unit === 'grapheme' ? tokens(text, unit).length : text.length;
}

function take(text, limit, unit) {
  // Full tokenization is intentionally different from the production bounded iterator.
  const parts = [];
  let used = 0;

  for (const part of tokens(text, unit)) {
    used += unit === 'grapheme' ? 1 : part.length;
    if (used > limit) break;
    parts.push(part);
  }

  return parts;
}

function oracle(str, limit, { suffix, avoidSlicingWord, unit }) {
  if (units(str, unit) <= limit) {
    return str;
  }

  const tail = take(suffix, limit, unit).join('');
  const content = take(str, limit - units(tail, unit), unit);

  if (avoidSlicingWord) {
    while (content.length && !/\s/.test(str[content.join('').length])) content.pop();
    while (content.length && /^\s+$/.test(content[content.length - 1])) content.pop();
  }

  return content.join('') + tail;
}

test('8,000 generated truncations agree with full-tokenization reference and budget invariants', (t) => {
  const rand = random(0xcaf01234);
  const atoms = [
    'a',
    'b',
    ' ',
    '\t',
    '\r',
    '\n',
    '\r\n',
    '👩🏽‍💻',
    '🇳🇿',
    '🇦',
    'e\u0301',
    '\u0301',
    '\u200d',
    '😀',
    '\ud800',
    '\udc00',
    '각',
    '1️⃣',
    '。'
  ];
  const text = () => Array.from({ length: rand(16) }, () => atoms[rand(atoms.length)]).join('');
  let comparisons = 0;

  for (let i = 0; i < 2000; i++) {
    const str = text(),
      suffix = text(),
      limit = rand(20);

    for (const unit of ['codeUnit', 'grapheme'])
      for (const avoidSlicingWord of [false, true]) {
        const options = { suffix, unit, avoidSlicingWord };
        const result = S.truncate(str, limit, options);

        assert.equal(result, oracle(str, limit, options), JSON.stringify({ str, limit, options }));
        assert.ok(units(result, unit) <= limit);
        if (str.isWellFormed() && suffix.isWellFormed()) assert.ok(result.isWellFormed());
        comparisons++;
      }
  }

  t.diagnostic(`${comparisons} full-tokenization comparisons plus output-budget and well-formedness invariants`);
});
