'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const { splitWord } = require('../src/casing/tokenize');

// Literal expectations, independent of the optimized algorithm. These fixtures
// pin the boundary-equivalent ASCII and Unicode paths before optimization.
const fixtures = [
  ['aBCDef12Gh', ['a', 'BC', 'Def12', 'Gh'], ['a', 'BC', 'Def', '12', 'Gh']],
  ["O'NeillHTTP", ["O'Neill", 'HTTP'], ["O'Neill", 'HTTP']],
  ['A12BCd34e', ['A12', 'B', 'Cd34e'], ['A', '12', 'B', 'Cd', '34', 'e']],
  ['ABCD', ['ABCD'], ['ABCD']],
  ['already_lower', ['already', 'lower'], ['already', 'lower']],
  ['éBCDef12Gh', ['é', 'BC', 'Def12', 'Gh'], ['é', 'BC', 'Def', '12', 'Gh']],
  ['𐐨BCDef12Gh', ['𐐨', 'BC', 'Def12', 'Gh'], ['𐐨', 'BC', 'Def', '12', 'Gh']]
];

for (const [value, normal, numbers] of fixtures) {
  test(`performance-path boundary ${JSON.stringify(value)}`, () => {
    assert.deepEqual(api.splitWords(value), normal);
    assert.deepEqual(api.splitWords(value, { splitNumbers: true }), numbers);
    assert.equal(api.snakeCase(value), normal.map((s) => s.toLowerCase()).join('_'));
  });
}

test('repeated calls alternate scripts, fragments, flags and nested calls without cursor leaks', () => {
  for (let i = 0; i < 40; i++) {
    const input = ['placeholder', ' ', 'mañanaHTTP', '_', 'X12Value'];

    Object.defineProperty(input, 0, {
      get() {
        assert.deepEqual(api.splitWords('𐐨APIExample'), ['𐐨', 'API', 'Example']);
        assert.deepEqual(api.splitWords('a12BC', { splitNumbers: true }), ['a', '12', 'BC']);

        return 'XMLHttp';
      }
    });
    assert.equal(api.snakeCase(input), 'xml_http_mañana_http_x12_value');
    assert.deepEqual(api.splitWords('a12B', { splitCase: false, splitNumbers: false }), ['a12B']);
    assert.deepEqual(api.splitWords('a12B', { splitCase: false, splitNumbers: true }), ['a', '12', 'B']);
    assert.equal(api.camelCase(''), '');
    assert.equal(api.caseOf('hello world WRONG'), 'mixed');
  }
});

test('long uppercase run and long undelimited lowercase word retain their exact boundaries', () => {
  const prefix = 'A'.repeat(10000);

  assert.deepEqual(api.splitWords(prefix + 'HttpRequest'), [prefix, 'Http', 'Request']);
  const lower = 'a'.repeat(10000);

  assert.deepEqual(api.splitWords(lower), [lower]);
  assert.equal(api.caseOf(prefix + 'HttpRequest'), 'pascal');
});

test('internal splitter remains total for empty and nonsplitting inputs', () => {
  assert.deepEqual(splitWord(''), []);
  assert.deepEqual(splitWord('', false, false), []);
  assert.deepEqual(splitWord('a12B', false, false), ['a12B']);
  assert.deepEqual(splitWord('é12B', false, false), ['é12B']);
});

test('later apostrophe-interrupted uppercase runs invalidate camel and Pascal detection', () => {
  assert.equal(api.caseOf("aB'Cd"), 'mixed');
  assert.equal(api.caseOf("AB'Cd"), 'mixed');
  assert.deepEqual(api.splitWords("é'A"), ["é'A"]);
});

// Independent bounded-domain model: match whole ASCII words with a regex, then
// examine adjacent categories and one-character lookahead. The runtime fast
// path scans backwards when an acronym run ends, so this checks a different model.
function referenceWords(value, splitCase, splitNumbers) {
  const result = [];
  const kind = (character) =>
    character >= 'a' && character <= 'z'
      ? 1
      : character >= 'A' && character <= 'Z'
        ? 2
        : character >= '0' && character <= '9'
          ? 3
          : 0;

  for (const [word] of value.matchAll(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)*/g)) {
    let start = 0;

    for (let i = 1; i < word.length; i++) {
      const prev = kind(word[i - 1]),
        curr = kind(word[i]),
        next = kind(word[i + 1] || '');
      const caps = splitCase && curr === 2 && (prev === 1 || prev === 3 || (prev === 2 && next === 1));
      const nums =
        splitNumbers && ((prev === 3 && (curr === 1 || curr === 2)) || (curr === 3 && (prev === 1 || prev === 2)));

      if (caps || nums) {
        result.push(word.slice(start, i));
        start = i;
      }
    }

    result.push(word.slice(start));
  }

  return result;
}

const alphabet = ['a', 'A', 'B', '1', "'", '-'];

for (const splitCase of [false, true])
  for (const splitNumbers of [false, true]) {
    for (let length = 0; length <= 6; length++) {
      test(`ASCII model: every ${length}-character sequence, caps=${splitCase}, numbers=${splitNumbers}`, () => {
        const options = { splitCase, splitNumbers };

        for (let code = 0; code < alphabet.length ** length; code++) {
          let value = '',
            cursor = code;

          for (let i = 0; i < length; i++) {
            value += alphabet[cursor % alphabet.length];
            cursor = Math.floor(cursor / alphabet.length);
          }

          assert.deepEqual(api.splitWords(value, options), referenceWords(value, splitCase, splitNumbers), value);
        }
      });
    }
  }

test('Unicode fragments interleaved with ASCII words exercise both scanners under every split policy', () => {
  for (const splitCase of [false, true])
    for (const splitNumbers of [false, true]) {
      const options = { splitCase, splitNumbers };

      for (const value of ['a12B', 'ABcD', "O'NeillHTTP", 'x09Value', "a'B", 'A12BCd34e']) {
        const expected = referenceWords(value, splitCase, splitNumbers);

        assert.deepEqual(api.splitWords(`é_${value}`, options), ['é', ...expected]);
        assert.deepEqual(api.splitWords(['é', '_', value], options), ['é', ...expected]);
        assert.deepEqual(splitWord(value, splitCase, splitNumbers), expected);
      }
    }
});

test('long inputs with splitting disabled retain their whole-word and delimiter behavior', () => {
  const word = 'a'.repeat(16384);

  assert.deepEqual(api.splitWords(word, { splitCase: false }), [word]);
  assert.equal(api.snakeCase(word, 'lower'), word);
  assert.equal(api.caseOf(word), 'lower');
  const text = Array(200).fill('hello world').join(' ');

  assert.equal(
    api.snakeCase(text, 'lower'),
    Array(400)
      .fill('hello')
      .map((_, i) => (i % 2 ? 'world' : 'hello'))
      .join('_')
  );
});
