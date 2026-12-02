'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { splitWords } = require('..');

// Known category representatives, deliberately independent of the production classifier.
const alphabets = [
  ['ASCII', ['a', 'A', '1', '字']],
  ['accented / Arabic numeral', ['é', 'É', '٢', '한']],
  ['supplementary-plane', ['𐐨', '𐐀', '𝟙', '𠀀']],
  ['unmapped mathematical case', ['𝔲', '𝔘', '９', 'א']]
];
const categories = ['lower', 'upper', 'number', 'uncased'];
const capPairs = new Set(['lower:upper', 'number:upper']);
const numberPairs = new Set([
  'lower:number',
  'upper:number',
  'uncased:number',
  'number:lower',
  'number:upper',
  'number:uncased'
]);
const attachments = ['', '\u0301', '\u0301\u0327', '\u200c', '\u200d', '\ufe0f'];

for (const [label, letters] of alphabets) {
  for (let left = 0; left < letters.length; left++) {
    for (let right = 0; right < letters.length; right++) {
      const pair = `${categories[left]}:${categories[right]}`;

      test(`two-character boundary ${label} ${pair}, all flags and attachments`, () => {
        for (const attachment of attachments) {
          const first = letters[left] + attachment;
          const second = letters[right];

          for (const splitCase of [false, true]) {
            for (const splitNumbers of [false, true]) {
              const options = { splitCase, splitNumbers };
              const boundary = (splitCase && capPairs.has(pair)) || (splitNumbers && numberPairs.has(pair));
              const expected = boundary ? [first, second] : [first + second];

              assert.deepEqual(
                splitWords(first + second, options),
                expected,
                JSON.stringify({ label, pair, attachment, options })
              );
            }
          }
        }
      });
    }
  }
}

// Expected word lists are literal: [no splitting, caps only, digits only, both].
const fixtures = [
  ['ABCd', ['ABCd'], ['AB', 'Cd'], ['ABCd'], ['AB', 'Cd']],
  ['ABcD', ['ABcD'], ['A', 'Bc', 'D'], ['ABcD'], ['A', 'Bc', 'D']],
  ['aBCDefG', ['aBCDefG'], ['a', 'BC', 'Def', 'G'], ['aBCDefG'], ['a', 'BC', 'Def', 'G']],
  ['HTTP2Server', ['HTTP2Server'], ['HTTP2', 'Server'], ['HTTP', '2', 'Server'], ['HTTP', '2', 'Server']],
  ['AB12cd', ['AB12cd'], ['AB12cd'], ['AB', '12', 'cd'], ['AB', '12', 'cd']],
  ['a1BCd', ['a1BCd'], ['a1', 'B', 'Cd'], ['a', '1', 'BCd'], ['a', '1', 'B', 'Cd']],
  ['001ABc2d', ['001ABc2d'], ['001', 'A', 'Bc2d'], ['001', 'ABc', '2', 'd'], ['001', 'A', 'Bc', '2', 'd']],
  ['123abc', ['123abc'], ['123abc'], ['123', 'abc'], ['123', 'abc']],
  ['123ABC', ['123ABC'], ['123', 'ABC'], ['123', 'ABC'], ['123', 'ABC']],
  ['abc123', ['abc123'], ['abc123'], ['abc', '123'], ['abc', '123']],
  ['AB\u0301Cd', ['AB\u0301Cd'], ['AB\u0301', 'Cd'], ['AB\u0301Cd'], ['AB\u0301', 'Cd']],
  ['ABC\u0301d', ['ABC\u0301d'], ['AB', 'C\u0301d'], ['ABC\u0301d'], ['AB', 'C\u0301d']],
  ['AB\u200dCd', ['AB\u200dCd'], ['AB\u200d', 'Cd'], ['AB\u200dCd'], ['AB\u200d', 'Cd']],
  ['𐐀𐐁𐐨', ['𐐀𐐁𐐨'], ['𐐀', '𐐁𐐨'], ['𐐀𐐁𐐨'], ['𐐀', '𐐁𐐨']],
  ['ǅuroTest', ['ǅuroTest'], ['ǅuro', 'Test'], ['ǅuroTest'], ['ǅuro', 'Test']],
  ['aǅuro', ['aǅuro'], ['a', 'ǅuro'], ['aǅuro'], ['a', 'ǅuro']],
  ['a²b', ['a²b'], ['a²b'], ['a', '²', 'b'], ['a', '²', 'b']],
  ['AⅣB', ['AⅣB'], ['AⅣB'], ['A', 'Ⅳ', 'B'], ['A', 'Ⅳ', 'B']],
  ['xⅱy', ['xⅱy'], ['xⅱy'], ['x', 'ⅱ', 'y'], ['x', 'ⅱ', 'y']],
  ['版本٢名称', ['版本٢名称'], ['版本٢名称'], ['版本', '٢', '名称'], ['版本', '٢', '名称']],
  ['１２3٤', ['１２3٤'], ['１２3٤'], ['１２3٤'], ['１２3٤']],
  ['a1\u0301B', ['a1\u0301B'], ['a1\u0301', 'B'], ['a', '1\u0301', 'B'], ['a', '1\u0301', 'B']],
  ["O'Neill", ["O'Neill"], ["O'Neill"], ["O'Neill"], ["O'Neill"]],
  ["isn'tHTTP", ["isn'tHTTP"], ["isn't", 'HTTP'], ["isn'tHTTP"], ["isn't", 'HTTP']],
  ['l’étéHTTP', ['l’étéHTTP'], ['l’été', 'HTTP'], ['l’étéHTTP'], ['l’été', 'HTTP']],
  ["a'B", ["a'B"], ["a'B"], ["a'B"], ["a'B"]],
  ["a''b", ['a', 'b'], ['a', 'b'], ['a', 'b'], ['a', 'b']],
  ['a‘b', ['a', 'b'], ['a', 'b'], ['a', 'b'], ['a', 'b']],
  ['a’b', ['a’b'], ['a’b'], ['a’b'], ['a’b']],
  ['\u0301a\u0301_\u0301B', ['a\u0301', 'B'], ['a\u0301', 'B'], ['a\u0301', 'B'], ['a\u0301', 'B']],
  ['😀a👩‍💻B🇳🇿', ['a', 'B'], ['a', 'B'], ['a', 'B'], ['a', 'B']],
  ['a\ud800B\udfff', ['a', 'B'], ['a', 'B'], ['a', 'B'], ['a', 'B']],
  ['\u200ca\u200cB\u200d', ['a\u200cB\u200d'], ['a\u200c', 'B\u200d'], ['a\u200cB\u200d'], ['a\u200c', 'B\u200d']],
  ['\x00a\x00B\x00', ['a', 'B'], ['a', 'B'], ['a', 'B'], ['a', 'B']]
];

for (const [input, neither, caps, numbers, both] of fixtures) {
  for (const [splitCase, splitNumbers, expected] of [
    [false, false, neither],
    [true, false, caps],
    [false, true, numbers],
    [true, true, both]
  ]) {
    test(`literal split ${JSON.stringify(input)} caps=${splitCase} digits=${splitNumbers}`, () => {
      const options = Object.freeze({ splitCase, splitNumbers });

      assert.deepEqual(splitWords(input, options), expected);
      assert.deepEqual(splitWords([input], options), expected);
    });
  }
}
