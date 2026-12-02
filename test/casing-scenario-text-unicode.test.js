'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
// Literal Unicode fixtures pin both expansions and representations: no NFC/NFD assumptions.
const examples = [
  ['lowerCase', 'İ', undefined, 'i\u0307'],
  ['lowerCase', 'I\u0307', { locale: 'tr' }, 'i'],
  ['lowerCase', 'I\u0301', { locale: 'lt' }, 'i\u0307\u0301'],
  ['lowerCase', 'I\u0301', undefined, 'i\u0301'],
  ['lowerCase', 'ΟΣ ΟΣΑ', undefined, 'ος οσα'],
  ['upperCase', 'ßﬃ', undefined, 'SSFFI'],
  ['upperCase', 'iı', { locale: 'tr' }, 'İI'],
  ['upperCase', 'iı', undefined, 'II'],
  ['capitalise', 'ßETA', undefined, 'SSETA'],
  ['capitalise', 'ﬃLE', undefined, 'FFILE'],
  ['capitalise', 'ǅuro', undefined, 'Ǆuro'],
  ['capitalise', 'i\u0307\u0301Rest', { locale: 'lt' }, 'I\u0301Rest'],
  ['capitalise', 'i\u0307Rest', undefined, 'I\u0307Rest'],
  ['capitalise', '\nistanbul', { locale: 'tr' }, '\nistanbul'],
  ['capitalise', '\u0301hello', { locale: 'tr' }, '\u0301hello'],
  ['capitalise', '𐐨\u0301REST', undefined, '𐐀\u0301REST'],
  ['capitalise', '𐐨\u0301REST', { locale: 'en' }, '𐐀\u0301REST'],
  ['capitalise', '👩‍💻hello', undefined, '👩‍💻hello'],
  ['capitalise', '\ud800hello', { locale: 'en' }, '\ud800hello'],
  ['capitalise', '\udfffhello', undefined, '\udfffhello'],
  ['capitalise', '\x00hello', undefined, '\x00hello'],
  ['sentenceCase', '\x00HELLO', undefined, '\x00hello'],
  ['sentenceCase', '\u200bHELLO', undefined, '\u200bhello'],
  ['sentenceCase', '\u0085HELLO', undefined, '\u0085hello'],
  ['sentenceCase', '\r\nΟΣ ΟΣΑ', undefined, '\r\nΟς οσα'],
  ['sentenceCase', 'ﬃLE', undefined, 'FFIle'],
  ['sentenceCase', 'ßETA', undefined, 'SSeta'],
  ['sentenceCase', 'I\u0301 REST', { locale: 'lt' }, 'I\u0301 rest'],
  ['sentenceCase', '👩‍💻HELLO', undefined, '👩‍💻hello'],
  ['sentenceCase', '👩‍💻HELLO', { splitWords: true }, '👩‍💻Hello'],
  ['sentenceCase', '👩‍💻HELLO', { splitWords: true, mode: 'normalize' }, 'Hello'],
  ['titleCase', 'école e\u0301cole', undefined, 'École E\u0301cole'],
  ['noCase', 'École E\u0301cole', undefined, 'école e\u0301cole'],
  ['titleCase', 'ΟΣ', undefined, 'Ος'],
  ['titleCase', 'ΟΣ', { preserveAcronyms: true }, 'ΟΣ'],
  ['titleCase', '𝔲ser', undefined, '𝔲ser'],
  ['upperCase', '𝔲ser', undefined, '𝔲SER'],
  ['snakeCase', 'a\u200dB', { mode: 'normalize' }, 'a\u200d_b'],
  ['snakeCase', '\u0301a\u0301_\u0301b', { mode: 'normalize' }, 'a\u0301_b'],
  ['snakeCase', '👩‍💻alpha\ud800beta🇳🇿', { mode: 'normalize' }, 'alpha_beta'],
  ['camelCase', '123 value', { mode: 'normalize' }, '123Value'],
  ['titleCase', 'hello world', undefined, 'Hello World'],
  ['sentenceCase', 'hello. NEXT SENTENCE!', undefined, 'Hello. next sentence!'],
  ['sentenceCase', 'read A1 AB1', { splitWords: true, preserveAcronyms: true }, 'Read a1 AB1'],
  ['sentenceCase', 'read I ID', { splitWords: true, preserveAcronyms: true, locale: 'tr' }, 'Read ı ID'],
  ['titleCase', 'ǅA', { splitCase: false, preserveAcronyms: true }, 'Ǆa'],
  ['titleCase', 'API’URL', { preserveAcronyms: true }, 'API’URL'],
  ['titleCase', 'API’URL', { preserveAcronyms: true, mode: 'normalize' }, 'APIURL'],
  ['titleCase', 'A B AB', { preserveAcronyms: true }, 'A B AB']
];

for (const [name, input, options, expected] of examples) {
  test(`Unicode literal ${name} ${JSON.stringify(input)} ${JSON.stringify(options)}`, () => {
    assert.equal(api[name](input, options), expected);
    const target = {
      lowerCase: 'lower',
      upperCase: 'upper',
      sentenceCase: 'sentence',
      titleCase: 'title',
      noCase: 'no',
      snakeCase: 'snake',
      camelCase: 'camel'
    }[name];

    if (target) assert.equal(api.convertCase(input, target, options), expected);
  });
}

for (const locale of ['tr', 'TR', 'tr-TR', 'az', 'az-Latn-AZ', ['tr', 'tr', 'en'], ['TR-tr', 'en']]) {
  test(`locale canonicalization ${JSON.stringify(locale)} keeps the explicitly requested casing`, () => {
    assert.equal(api.upperCase('i', { locale }), 'İ');
    assert.equal(api.lowerCase('I', { locale }), 'ı');
  });
}

test('lossy casing and normalization are explicitly not universal round trips', () => {
  assert.equal(api.lowerCase(api.upperCase('ß')), 'ss');
  assert.notEqual(api.lowerCase(api.upperCase('ß')), 'ß');
  assert.equal(api.camelCase(['a', 'b']), 'aB');
  assert.equal(api.camelCase('a-b'), api.camelCase('a.b', { mode: 'normalize' }));
  assert.notEqual(api.noCase('é'), api.noCase('e\u0301'), 'do not silently normalize Unicode representations');
  assert.equal(api.pascalCase(['A', 'B']), 'AB');
  assert.equal(api.pascalCase('AB'), 'Ab', 'single-letter boundaries can be erased on re-conversion');
});
