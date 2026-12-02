'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('package can be loaded without dependencies or preinstalled globals', () => {
  assert.doesNotThrow(() => require('..'));
});

for (const [name, cases] of Object.entries({
  lowerCase: [
    ['', ''],
    ['HELLO, WORLD!', 'hello, world!'],
    ['ÉCOLE', 'école'],
    ['ΟΣ', 'ος'],
    ['İ', 'i\u0307']
  ],
  upperCase: [
    ['', ''],
    ['Straße', 'STRASSE'],
    ['mañana', 'MAÑANA'],
    ['𐐨', '𐐀']
  ],
  capitalise: [
    ['', ''],
    ['hello', 'Hello'],
    [' hELLO', ' hELLO'],
    ['hELLO', 'HELLO'],
    ['𐐨abc', '𐐀abc'],
    ['école', 'École'],
    ['e\u0301cole', 'E\u0301cole'],
    ['ßeta', 'SSeta']
  ],
  sentenceCase: [
    ['', ''],
    [' \t\n', ' \t\n'],
    ['  hELLO WORLD', '  Hello world'],
    ['\u2003𐐨ABC', '\u2003𐐀abc'],
    ['ΟΣ', 'Ος'],
    ['"HELLO"', '"hello"'],
    ['123HELLO', '123hello'],
    ['e\u0301COLE', 'E\u0301cole']
  ]
})) {
  for (const [input, expected] of cases) {
    test(`${name}: ${JSON.stringify(input)}`, () => {
      assert.equal(require(`../src/${name}`)(input), expected);
    });
  }

  for (const [index, value] of [undefined, null, 12, NaN, true, {}, [], new String('x'), Symbol('x'), 1n].entries()) {
    test(`${name} rejects invalid input ${index} deliberately`, () => {
      assert.throws(() => require(`../src/${name}`)(value), TypeError);
    });
  }
}

test('input validation does not invoke custom coercion', () => {
  const value = {
    toString() {
      throw new Error('must not coerce');
    }
  };

  assert.throws(() => require('../src/lowerCase')(value), TypeError);
});
