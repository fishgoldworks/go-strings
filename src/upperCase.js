'use strict';

const { string } = require('./casing/validate');
const resolveOptions = require('./casing/options');
const { upper } = require('./casing/casing');

/**
 * Converts the complete string to uppercase without splitting words.
 * Inputs are not mutated. Only primitive strings are accepted; values are not coerced. Omitted
 * locale settings use locale-independent Unicode casing.
 * @param {string} value A primitive string; values are not coerced.
 * @param {import('../index').LocaleOptions} [options] Explicit locale settings; omission uses
 * locale-independent casing.
 * @returns {string} The uppercase text, preserving its structure. Unicode mappings can change
 * its length.
 * @throws {TypeError} For non-string input, invalid options or unsupported option keys.
 * @throws {RangeError} For malformed locale tags.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#uppercasevalue-options
 * @example
 * strings.upperCase('hello');            // => 'HELLO'
 */
function upperCase(value, options) {
  const settings = resolveOptions(options, 'text');

  return upper(string(value), settings.locale);
}

module.exports = upperCase;
