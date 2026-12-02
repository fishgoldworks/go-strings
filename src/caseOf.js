'use strict';

const { string } = require('./casing/validate');
const { tokenize } = require('./casing/tokenize');
const guessCase = require('./casing/guessCase');

/**
 * Detects the case of a string.
 * Detection is a heuristic with documented precedence, not strict identifier validation. It
 * ignores outer punctuation and ignores uncased words when comparing letter case; internal
 * separators still affect the classification.
 * @param {string} value A primitive string; values are not coerced.
 * @returns {string | null} A `CASES` value other than `CASES.NO`, or `null` when no cased words
 * are found. Ambiguous patterns return `CASES.MIXED`.
 * @throws {TypeError} For non-string input.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#caseofvalue
 * @example
 * strings.caseOf('helloWorld');          // => 'camel'
 */
function caseOf(value) {
  return guessCase(tokenize(string(value), false));
}

module.exports = caseOf;
