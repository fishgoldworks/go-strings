/**
 * Escapes literal text for inclusion in a regular-expression pattern.
 *
 * Uses native `RegExp.escape` or a local fallback; no global polyfill is installed.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @returns {string} The escaped pattern text, following `RegExp.escape` output.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`.
 * @example
 * strings.escapeRegExp('a-z');   // => '\\x61\\x2dz'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#escaperegexpstr
 */
import strings = require('../index');
export = strings.escapeRegExp;
