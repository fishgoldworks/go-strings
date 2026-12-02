'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { caseOf } = require('..');

for (const [input, expected] of [
  ['İstanbul', 'title'],
  ['İstanbul City', 'title'],
  ['İstanbulCity', 'pascal'],
  ['İSTANBUL', 'upper'],
  ['i\u0307stanbul', 'lower'],
  ['ǅuro', 'title'],
  ['ǅuroTest', 'pascal'],
  ['ǅ', 'title'],
  ['ǆ', 'lower'],
  ['Ǆ', 'upper'],
  ['𝔘', 'upper'],
  ['𝔲', 'lower'],
  ['𝔘𝔲', 'title']
]) {
  test(`Unicode case classification is not inferred from lossy case conversion: ${input}`, () => {
    assert.equal(caseOf(input), expected);
  });
}
