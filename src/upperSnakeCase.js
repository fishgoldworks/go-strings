'use strict';

const transform = require('./casing/transform');
const resolveOptions = require('./casing/options');
const { upperWord } = require('./casing/render');

/**
 * Converts words to uppercase and joins their boundaries with underscores.
 * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
 * separators before joining words. Inputs are not mutated; configuration is validated even for
 * empty input.
 * @param {string | readonly string[]} value A primitive string or dense, ordered string
 * fragments. Inputs are not mutated.
 * @param {import('../index').WordOptions | string} [options] Supported word options or a legacy
 * source hint. Omission uses the converter defaults.
 * @returns {string} The uppercase words joined with underscores, preserving punctuation and
 * outer padding by default.
 * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
 * unsupported option keys.
 * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#uppersnakecasevalue-options
 * @example
 * strings.upperSnakeCase('hello world');   // => 'HELLO_WORLD'
 */
function upperSnakeCase(value, options) {
  return transform(value, resolveOptions(options, 'word', true), upperWord, '_');
}

module.exports = upperSnakeCase;
