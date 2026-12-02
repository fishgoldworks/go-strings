'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');

// Literal output fixtures protect rendering contracts, not the implementation's
// private token representation. Unicode 16 distinguishes the derived Uppercase /
// Lowercase properties from Lu / Ll, notably for cased Roman-numeral numbers:
// https://www.unicode.org/versions/Unicode16.0.0/core-spec/chapter-4/
const apostropheRows = [
  ['camelCase', 'camel', "  rock’n’rollD'artagnan's!  ", 'rocknrollDartagnans'],
  ['pascalCase', 'pascal', "  Rock’n’rollD'artagnan's!  ", 'RocknrollDartagnans'],
  ['snakeCase', 'snake', "  rock’n’roll_d'artagnan's!  ", 'rocknroll_dartagnans'],
  ['upperSnakeCase', 'upper_snake', "  ROCK’N’ROLL_D'ARTAGNAN'S!  ", 'ROCKNROLL_DARTAGNANS'],
  ['kebabCase', 'kebab', "  rock’n’roll-d'artagnan's!  ", 'rocknroll-dartagnans'],
  ['titleCase', 'title', "  Rock’n’roll D'artagnan's!  ", 'Rocknroll Dartagnans'],
  ['titleKebabCase', 'title_kebab', "  Rock’n’roll-D'artagnan's!  ", 'Rocknroll-Dartagnans'],
  ['noCase', 'no', "  rock’n’roll d'artagnan's!  ", 'rocknroll dartagnans'],
  ['sentenceCase', 'sentence', "  Rock’n’roll d'artagnan's!  ", 'Rocknroll dartagnans']
];

for (const [name, target, preserved, normalized] of apostropheRows) {
  test(`${name} removes every internal apostrophe only in normalization mode`, () => {
    const text = "  ROCK’N’ROLL D'ARTAGNAN'S!  ";
    const base = name === 'sentenceCase' ? { splitWords: true } : {};
    const options = Object.freeze({ ...base, mode: 'normalize' });
    const preserve = Object.freeze({ ...base, mode: 'preserve' });
    const fragments = Object.freeze(['  ', 'ROCK’N’ROLL', ' ', "D'ARTAGNAN'S", '!  ']);

    for (let repeat = 0; repeat < 3; repeat++) {
      assert.equal(api[name](text, options), normalized);
      assert.equal(api[name](text, preserve), preserved);
      assert.equal(api.convertCase(text, target, options), normalized);
      if (name !== 'sentenceCase') {
        assert.equal(api[name](fragments, options), normalized);
        assert.equal(api[name](fragments, preserve), preserved);
      }
    }

    assert.deepEqual(fragments, ['  ', 'ROCK’N’ROLL', ' ', "D'ARTAGNAN'S", '!  ']);
  });
}

// AⅠ and ⅠⅤ qualify as two-uppercase-code-point tokens; Ⅳ is one code point,
// not two letters. ABⅰ and AB + U+0345 have derived Lowercase characters, despite
// the last characters not being Ll. splitCase:false isolates the rendering rule.
const acronymRows = [
  ['camelCase', 'camel', 'readAⅠⅠⅤⅣAbⅰAb\u0345', 'readAⅰⅠⅴⅣAbⅰAb\u0345'],
  ['pascalCase', 'pascal', 'ReadAⅠⅠⅤⅣAbⅰAb\u0345', 'ReadAⅰⅠⅴⅣAbⅰAb\u0345'],
  ['titleCase', 'title', 'Read AⅠ ⅠⅤ Ⅳ Abⅰ Ab\u0345', 'Read Aⅰ Ⅰⅴ Ⅳ Abⅰ Ab\u0345'],
  ['titleKebabCase', 'title_kebab', 'Read-AⅠ-ⅠⅤ-Ⅳ-Abⅰ-Ab\u0345', 'Read-Aⅰ-Ⅰⅴ-Ⅳ-Abⅰ-Ab\u0345'],
  ['sentenceCase', 'sentence', 'Read AⅠ ⅠⅤ ⅳ abⅰ ab\u0345', 'Read aⅰ ⅰⅴ ⅳ abⅰ ab\u0345']
];

for (const [name, target, preserved, ordinary] of acronymRows) {
  test(`${name} uses derived case properties when qualifying preserved acronyms`, () => {
    const input = 'read AⅠ ⅠⅤ Ⅳ ABⅰ AB\u0345';
    const base = { splitCase: false };

    if (name === 'sentenceCase') base.splitWords = true;
    const options = Object.freeze({ ...base, preserveAcronyms: true });
    const controls = Object.freeze({ ...base, preserveAcronyms: false });

    assert.equal(api[name](input, options), preserved);
    assert.equal(api.convertCase(input, target, options), preserved);
    assert.equal(api[name](input, controls), ordinary);
    // There is no punctuation to discard: normalization must not alter eligibility.
    assert.equal(api[name](input, { ...options, mode: 'normalize' }), preserved);
  });
}

test('sentence acronym thresholds count supplementary characters, not code units or visible letters', () => {
  const input = 'read 𐐀 𐐀𐐁 Ⅳ ⅠⅤ A AB';
  const options = Object.freeze({ splitWords: true, preserveAcronyms: true });

  assert.equal(api.sentenceCase(input, options), 'Read 𐐨 𐐀𐐁 ⅳ ⅠⅤ a AB');
  assert.equal(api.convertCase(input, api.CASES.SENTENCE, options), 'Read 𐐨 𐐀𐐁 ⅳ ⅠⅤ a AB');
  assert.equal(api.sentenceCase(input, { splitWords: true }), 'Read 𐐨 𐐨𐐩 ⅳ ⅰⅴ a ab');
});

test('preserved acronyms retain original spelling rather than being remapped through an explicit locale', () => {
  const options = Object.freeze({ locale: 'el', preserveAcronyms: true });

  assert.equal(api.titleCase('read ΆΊ', options), 'Read ΆΊ');
  assert.equal(api.titleKebabCase('read ΆΊ', options), 'Read-ΆΊ');
  assert.equal(api.pascalCase('read ΆΊ', options), 'ReadΆΊ');
  assert.equal(api.camelCase('read ΆΊ', options), 'readΆΊ');
  assert.equal(api.sentenceCase('read ΆΊ', { ...options, splitWords: true }), 'Read ΆΊ');
  // Upper-snake explicitly requests locale uppercase; it does not preserve raw spelling.
  assert.equal(api.upperSnakeCase('read ΆΊ', { locale: 'el' }), 'READ_ΑΪ');
  // First-word lowercasing remains mandatory for camel case, including preserved acronyms.
  assert.equal(api.camelCase('ΆΊ read', options), 'άίRead');
});

test('normalization strips apostrophes without rediscovering boundaries inside the joined token', () => {
  const options = Object.freeze({ mode: 'normalize' });

  assert.equal(api.camelCase('a’BC d’EF', options), 'abcDef');
  assert.equal(api.snakeCase('a’BC d’EF', options), 'abc_def');
  assert.equal(api.pascalCase('a’BC d’EF', options), 'AbcDef');
  assert.equal(api.sentenceCase('a’BC d’EF', { ...options, splitWords: true }), 'Abc def');
  assert.equal(api.camelCase('a’BC d’EF'), 'a’bcD’ef');
  // Boundary selection still runs on the original input when explicitly requested.
  assert.equal(api.camelCase('aBC dEF', options), 'aBcDEf');
});

test('word-aware sentence position is not reset by numeric words, uncased words or sentence punctuation', () => {
  const options = Object.freeze({ splitWords: true });

  assert.equal(api.sentenceCase('  123 ABC. DEF! GHI?  ', options), '  123 abc. def! ghi?  ');
  assert.equal(api.sentenceCase('世界 ABC. DEF! GHI?', options), '世界 abc. def! ghi?');
  assert.equal(api.sentenceCase('"ALPHA.BETA—GAMMA"', options), '"Alpha.beta—gamma"');
  assert.equal(api.sentenceCase('  123 ABC. DEF! GHI?  ', { ...options, mode: 'normalize' }), '123 abc def ghi');
  assert.equal(
    api.sentenceCase('  123 ABC. DEF! GHI?  ', { ...options, preserveAcronyms: true }),
    '  123 ABC. DEF! GHI?  '
  );
  // Without word mode an opening quote, rather than the first letter, is selected.
  assert.equal(api.sentenceCase('"ALPHA.BETA—GAMMA"'), '"alpha.beta—gamma"');
});
