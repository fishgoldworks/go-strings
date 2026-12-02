'use strict';

const transform = require('./casing/transform');
const resolveOptions = require('./casing/options');
const { camelWord } = require('./casing/render');

/**
 * Converts words to camel case, lowercasing the first word and capitalising later words.
 * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
 * separators before joining words. Inputs are not mutated; configuration is validated even for
 * empty input.
 * @param {string | readonly string[]} value A primitive string or dense, ordered string
 * fragments. Inputs are not mutated.
 * @param {import('../index').AcronymOptions | string} [options] Supported word options or a
 * legacy source hint. Omission uses the converter defaults.
 * @returns {string} The camel-case text, preserving punctuation and outer padding by default.
 * The first word is always lowercased.
 * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
 * unsupported option keys.
 * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#camelcasevalue-options
 * @example
 * strings.camelCase('hello world');      // => 'helloWorld'
 */
function camelCase(value, options) {
  return transform(value, resolveOptions(options, 'acronym', true), camelWord, '');
}

module.exports = camelCase;
