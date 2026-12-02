'use strict';

const { string } = require('./internal/validation');

/**
 * Appends values to a string after converting each value with `String(value)`.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {...unknown} values Values to append or insert, converted from left to right with
 * `String(value)`. Explicit `undefined` becomes `"undefined"`.
 * @returns {string} The input followed by the converted values; unchanged when no values are
 * supplied.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`.
 * Errors from value conversion propagate unchanged.
 * @example
 * strings.append('build-', 42, '.zip');  // => 'build-42.zip'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#appendstr-values
 */
function append(str, ...values) {
  str = string(str);
  for (const value of values) str += String(value);

  return str;
}

module.exports = append;
