'use strict';

const { string, integer, clamp } = require('./internal/validation');

/**
 * Inserts values into a string at a clamped UTF-16 position after converting each value with
 * `String(value)`.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {number} index A finite safe-integer UTF-16 position, clamped to `[0, str.length]`.
 * @param {...unknown} values Values to append or insert, converted from left to right with
 * `String(value)`. Explicit `undefined` becomes `"undefined"`.
 * @returns {string} The input with the converted values inserted; unchanged when no values are
 * supplied.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown if
 * `index` is not a number.
 * @throws {RangeError} If `index` is not a finite safe integer.
 * Errors from value conversion propagate unchanged.
 * @example
 * strings.insert('report.csv', 6, '-final');   // => 'report-final.csv'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#insertstr-index-values
 */
function insert(str, index, ...values) {
  str = string(str);
  index = clamp(integer(index, 'index'), str.length);
  let insertion = '';

  for (const value of values) insertion += String(value);

  return str.slice(0, index) + insertion + str.slice(index);
}

module.exports = insert;
