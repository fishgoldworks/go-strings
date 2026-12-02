'use strict';

const { string } = require('./internal/validation');
const fallback = require('./internal/escape-regexp');
const nativeEscape = RegExp.escape;

/**
 * Escapes literal text for inclusion in a regular-expression pattern.
 *
 * Uses native `RegExp.escape` or a local fallback; no global polyfill is installed.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @returns {string} The escaped pattern text, following `RegExp.escape` output.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`.
 * @example
 * strings.escapeRegExp('a-z');   // => '\\x61\\x2dz'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#escaperegexpstr
 */
function escapeRegExp(str) {
  str = string(str);

  return typeof nativeEscape === 'function' ? nativeEscape(str) : fallback(str);
}

module.exports = escapeRegExp;
