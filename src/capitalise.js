'use strict';

const { string } = require('./casing/validate');
const resolveOptions = require('./casing/options');
const { upperFirst } = require('./casing/casing');

/**
 * Converts the first Unicode code point to uppercase, preserving the rest of the string.
 * Inputs are not mutated. Only primitive strings are accepted; values are not coerced. Omitted
 * locale settings use locale-independent Unicode casing. Leading whitespace, punctuation and
 * symbols are not skipped. An explicit locale includes attached combining marks in the
 * first-character mapping.
 * @param {string} value A primitive string; values are not coerced.
 * @param {import('../index').LocaleOptions} [options] Explicit locale settings; omission uses
 * locale-independent casing.
 * @returns {string} The text with its first code point uppercased, or `''` for empty input.
 * Leading whitespace is not skipped.
 * @throws {TypeError} For non-string input, invalid options or unsupported option keys.
 * @throws {RangeError} For malformed locale tags.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#capitalisevalue-options
 * @example
 * strings.capitalise('hELLO');           // => 'HELLO'
 */
function capitalise(value, options) {
  const settings = resolveOptions(options, 'text');

  return upperFirst(string(value), settings.locale);
}

module.exports = capitalise;
