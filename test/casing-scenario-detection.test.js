'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { caseOf, CASES } = require('..');
const literals = [
  ['0', null],
  ['0_12', null],
  ['字-語', null],
  ['\u0301\u200d', null],
  ['👩‍💻🇳🇿', null],
  ['a', 'lower'],
  ['A', 'upper'],
  ['Aa', 'title'],
  ['aB', 'camel'],
  ['ABc', 'pascal'],
  ['aBCd', 'camel'],
  ['ABCd', 'pascal'],
  ['foo2ABC', 'camel'],
  ['123Hello', 'camel'],
  ['1HELLO', 'upper'],
  ['1Hello', 'camel'],
  ['Aa2b', 'title'],
  ['a字B', 'mixed'],
  ['A-B', 'title_kebab'],
  ['A_B', 'upper_snake'],
  ['AB-CD', 'mixed'],
  ['Ab-CD', 'mixed'],
  ['Ab-Cd', 'title_kebab'],
  ['Ab_cd', 'mixed'],
  ['a__b', 'snake'],
  ['0-abc', 'kebab'],
  ['0-Abc', 'title_kebab'],
  ['0-ABC', 'mixed'],
  ['abc-字-123', 'kebab'],
  ['Abc-字-123', 'title_kebab'],
  ['ABC_字_123', 'upper_snake'],
  ['ǅ_ǅ', 'mixed'],
  ['ǅ-ǅ', 'title_kebab'],
  ['ǅ', 'title'],
  ['Ⅳ', 'upper'],
  ['ⅳ', 'lower'],
  ['𝔘𝔲', 'title'],
  ['𝔲𝔘', 'camel'],
  ['\u0301A', 'upper'],
  ['hello—world', 'lower'],
  ['Hello—world', 'sentence'],
  ['hello_world.again', 'mixed'],
  ['Hello-World Again', 'mixed'],
  ['hello_字 world', 'mixed'],
  ["don't", 'lower'],
  ["Don't", 'title'],
  ["DON'T", 'upper'],
  ["O'Neill", 'mixed'],
  ['Hello 世界 123 world', 'sentence'],
  ['Hello 世界 123 WRONG', 'mixed'],
  ['hello 世界 123 World', 'mixed'],
  ['HELLO 世界 123 WORLD', 'upper']
];
const wrappers = [
  ['', ''],
  ['  ', '\t'],
  ['(__', '__!)'],
  ['\u0301', '\ud800'],
  ['👩‍💻', '🇳🇿']
];

for (const [input, expected] of literals) {
  test(`detection precedence ${JSON.stringify(input)} => ${expected}, including outer literals`, () => {
    for (const [before, after] of wrappers) assert.equal(caseOf(before + input + after), expected);
  });
}

const forms = { lower: 'alpha', upper: 'ALPHA', title: 'Alpha', mixed: 'aLPHA' };
const pairTable = {
  text: { 'lower:lower': 'lower', 'upper:upper': 'upper', 'title:title': 'title', 'title:lower': 'sentence' },
  snake: { 'lower:lower': 'snake', 'upper:upper': 'upper_snake' },
  kebab: { 'lower:lower': 'kebab', 'title:title': 'title_kebab' }
};

for (const [separator, shape] of [
  [' ', 'text'],
  [', ', 'text'],
  ['\ud800', 'text'],
  ['_', 'snake'],
  ['___', 'snake'],
  ['-', 'kebab'],
  ['---', 'kebab']
]) {
  for (const [a, first] of Object.entries(forms)) {
    for (const [b, second] of Object.entries(forms)) {
      test(`detection two-word shape ${shape} ${JSON.stringify(separator)} ${a}:${b}`, () => {
        assert.equal(caseOf(first + separator + second), pairTable[shape][`${a}:${b}`] ?? 'mixed');
      });
    }
  }
}

test('all words participate: a contradiction at any late position changes classification', () => {
  for (let position = 1; position <= 80; position++) {
    const words = ['Hello', ...Array(80).fill('world')];

    assert.equal(caseOf(words.join(' ')), 'sentence');
    words[position] = 'WRONG';
    assert.equal(caseOf(words.join(' ')), 'mixed', `contradiction at ${position}`);
  }
});

test('uncased words do not excuse mixed internal naming separators', () => {
  for (const word of ['123', '世界', '𠀀']) {
    assert.equal(caseOf(`hello_${word}_world`), 'snake');
    assert.equal(caseOf(`hello_${word}-world`), 'mixed');
    assert.equal(caseOf(`hello_${word} world`), 'mixed');
    assert.equal(caseOf(`hello_${word}.world`), 'mixed');
  }
});

test('caseOf remains a heuristic: ambiguous one-word and repeated-separator cases are intentional', () => {
  assert.equal(caseOf('hello'), CASES.LOWER);
  assert.equal(caseOf('Hello'), CASES.TITLE);
  assert.equal(caseOf('hello__world'), CASES.SNAKE);
  assert.equal(caseOf('hello-world!'), CASES.KEBAB);
  assert.equal(caseOf('hello world'), CASES.LOWER);
  assert.notEqual(caseOf('hello world'), CASES.NO);
});

test('mixed separator evidence cannot be overwritten by a later valid naming separator', () => {
  for (const naming of ['_', '-']) {
    for (const other of [' ', '.', ', ', '—', naming === '_' ? '-' : '_']) {
      for (const [a, b, c] of [
        ['hello', 'world', 'again'],
        ['Hello', 'World', 'Again'],
        ['HELLO', 'WORLD', 'AGAIN'],
        ['hello', '東京', 'again']
      ]) {
        assert.equal(caseOf(a + other + b + naming + c), 'mixed');
        assert.equal(caseOf(a + naming + b + other + c), 'mixed');
      }
    }
  }
});
