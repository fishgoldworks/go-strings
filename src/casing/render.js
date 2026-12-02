'use strict';

const { lower, upper, sentence } = require('./casing');
const UPPER = /\p{Uppercase}/u;
const NON_UPPER_CASED = /[\p{Lowercase}\p{Lt}]/u;

/** Preserve spelling, not a dictionary of abbreviations or brand names.
 * @param {string} word
 * @returns {boolean}
 */
function isAcronym(word) {
  if (NON_UPPER_CASED.test(word)) {
    return false;
  }

  let count = 0;

  for (const character of word) {
    if (UPPER.test(character) && ++count >= 2) {
      return true;
    }
  }

  return false;
}

/** @typedef {Readonly<import('./options').Settings>} Settings */

/** @param {string} word @param {number} _index @param {Settings} options */
function lowerWord(word, _index, options) {
  return lower(word, options.locale);
}

/** @param {string} word @param {number} _index @param {Settings} options */
function upperWord(word, _index, options) {
  return upper(word, options.locale);
}

/** @param {string} word @param {number} _index @param {Settings} options */
function titleWord(word, _index, options) {
  return options.preserveAcronyms && isAcronym(word) ? word : sentence(word, options.locale);
}

/** @param {string} word @param {number} index @param {Settings} options */
function camelWord(word, index, options) {
  return index === 0 ? lower(word, options.locale) : titleWord(word, index, options);
}

/** @param {string} word @param {number} index @param {Settings} options */
function sentenceWord(word, index, options) {
  if (options.preserveAcronyms && isAcronym(word)) {
    return word;
  }

  return index === 0 ? sentence(word, options.locale) : lower(word, options.locale);
}

module.exports = { lowerWord, upperWord, titleWord, camelWord, sentenceWord };
