'use strict';

const { tokenize } = require('./casing/tokenize');
const resolveOptions = require('./casing/options');

/**
 * Splits text into words, preserving their spelling and order.
 * Separators, padding, punctuation-only fragments and emoji are discarded. Internal apostrophes,
 * attached combining marks and in-word join controls are retained. Only `splitCase` and
 * `splitNumbers` options are accepted; inputs are not mutated.
 * @param {string | readonly string[]} value A primitive string or dense, ordered string
 * fragments. Inputs are not mutated.
 * @param {import('../index').SplitOptions} [options] Boundary flags; `splitCase` defaults to
 * `true` and `splitNumbers` to `false`.
 * @returns {string[]} A fresh array of words, or an empty array when no words are found.
 * Internal apostrophes are retained.
 * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
 * unsupported option keys.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#splitwordsvalue-options
 * @example
 * strings.splitWords('XMLHttpRequest');  // => ['XML', 'Http', 'Request']
 */
function splitWords(value, options) {
  const settings = resolveOptions(options, 'split');
  const words = [];

  for (const token of tokenize(value, settings.splitCase, settings.splitNumbers)) {
    if (token.word) words.push(token.text);
  }

  return words;
}

module.exports = splitWords;
