'use strict';

const transform = require('./casing/transform');
const resolveOptions = require('./casing/options');
const { titleWord } = require('./casing/render');

/**
 * Converts words to title kebab case, capitalising each word and joining their boundaries with
 * hyphens.
 * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
 * separators before joining words. Inputs are not mutated; configuration is validated even for
 * empty input.
 * @param {string | readonly string[]} value A primitive string or dense, ordered string
 * fragments. Inputs are not mutated.
 * @param {import('../index').AcronymOptions | string} [options] Supported word options or a
 * legacy source hint. Omission uses the converter defaults.
 * @returns {string} The capitalised words joined with hyphens, preserving punctuation and outer
 * padding by default.
 * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
 * unsupported option keys.
 * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#titlekebabcasevalue-options
 * @example
 * strings.titleKebabCase('hello world');   // => 'Hello-World'
 */
function titleKebabCase(value, options) {
  return transform(value, resolveOptions(options, 'acronym', true), titleWord, '-');
}

module.exports = titleKebabCase;
