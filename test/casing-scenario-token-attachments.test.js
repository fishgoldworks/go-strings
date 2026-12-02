'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { splitWords, snakeCase, CASES, convertCase } = require('..');
const { tokenize } = require('../src/casing/tokenize');

// These literal expectations protect two gaps not covered by BMP-only marks:
// U+1D185 spans two UTF-16 code units; U+0345 also has a lowercase property.
// Neither attachment is a word start or a capitalization/number boundary.
const astralMark = '\u{1d185}';
const casedMark = '\u0345';
const joined = `A${astralMark}BC${astralMark}d9${astralMark}E`;
const deseret = `𐐀${astralMark}𐐁${astralMark}𐐨`;
const cased = `A${casedMark}B${casedMark}c${casedMark}D`;

for (const splitCase of [false, true]) {
  for (const splitNumbers of [false, true]) {
    const options = Object.freeze({ splitCase, splitNumbers });
    const label = `caps=${splitCase}, numbers=${splitNumbers}`;

    test(`supplementary combining marks retain their complete code units: ${label}`, () => {
      const expected = splitCase
        ? splitNumbers
          ? [`A${astralMark}B`, `C${astralMark}d`, `9${astralMark}`, 'E']
          : [`A${astralMark}B`, `C${astralMark}d9${astralMark}`, 'E']
        : splitNumbers
          ? [`A${astralMark}BC${astralMark}d`, `9${astralMark}`, 'E']
          : [joined];

      assert.deepEqual(splitWords(joined, options), expected);
      assert.deepEqual(splitWords(Object.freeze([joined]), options), expected);
      assert.deepEqual(splitWords(deseret, options), splitCase ? [`𐐀${astralMark}`, `𐐁${astralMark}𐐨`] : [deseret]);
    });

    test(`case-bearing combining marks do not participate in capitalization runs: ${label}`, () => {
      const expected = splitCase ? [`A${casedMark}`, `B${casedMark}c${casedMark}`, 'D'] : [cased];

      assert.deepEqual(splitWords(cased, options), expected);
      // Adjacent capitals distinguish ignored marks from lowercase boundaries.
      for (const run of [`A${casedMark}B`, `AB${casedMark}C`]) {
        assert.deepEqual(splitWords(run, options), [run]);
      }

      assert.deepEqual(splitWords(`x${casedMark}Y`, options), splitCase ? [`x${casedMark}`, 'Y'] : [`x${casedMark}Y`]);
      assert.deepEqual(splitWords(`${casedMark}${astralMark}`, options), []);
    });

    test(`apostrophes require a following base, not an orphan mark: ${label}`, () => {
      for (const quote of ["'", '’']) {
        const attached = `a${astralMark}${quote}B`;

        // A mark before an internal apostrophe belongs to its preceding base.
        assert.deepEqual(splitWords(attached, options), [attached]);
        // A mark after an apostrophe cannot start a word or repair that join.
        assert.deepEqual(splitWords(`a${quote}${astralMark}B`, options), ['a', 'B']);
        assert.deepEqual(splitWords(`a${quote}${casedMark}B`, options), ['a', 'B']);
      }
    });

    test(`fragment seams neither attach orphan marks nor repair surrogate pairs: ${label}`, () => {
      const fragments = Object.freeze([
        '',
        'e',
        astralMark,
        casedMark,
        ' ',
        '\ud801',
        '\udc28',
        '',
        joined,
        '',
        '!',
        ' '
      ]);
      const joinedWords = splitCase
        ? splitNumbers
          ? [`A${astralMark}B`, `C${astralMark}d`, `9${astralMark}`, 'E']
          : [`A${astralMark}B`, `C${astralMark}d9${astralMark}`, 'E']
        : splitNumbers
          ? [`A${astralMark}BC${astralMark}d`, `9${astralMark}`, 'E']
          : [joined];
      const expected = ['e', ...joinedWords];

      assert.deepEqual(splitWords(fragments, options), expected);
      const tokens = tokenize(fragments, splitCase, splitNumbers);

      assert.equal(tokens.map((token) => token.text).join(''), fragments.join(''));
      assert.deepEqual(
        tokens.filter((token) => token.word).map((token) => token.text),
        expected
      );
      assert.ok(tokens.every((token) => token.text.length > 0));
      assert.ok(tokens.every((token, index) => index === 0 || token.word || tokens[index - 1].word));
      const again = tokenize(fragments, splitCase, splitNumbers);

      tokens[0].text = 'caller mutation';
      assert.equal(again[0].text, 'e');
      assert.equal(tokenize(fragments, splitCase, splitNumbers)[0].text, 'e');
    });
  }
}

test('word-converter neighbours retain attached marks at acronym and numeric boundaries', () => {
  const options = Object.freeze({ mode: 'normalize', splitNumbers: true });
  const expected = `a${astralMark}b_c${astralMark}d_9${astralMark}_e`;

  assert.equal(snakeCase(joined, options), expected);
  assert.equal(convertCase(joined, CASES.SNAKE, options), expected);
  assert.equal(snakeCase(deseret, options), `𐐨${astralMark}_𐐩${astralMark}𐐨`);
});
