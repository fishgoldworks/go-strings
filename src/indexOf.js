'use strict';

const { string, position } = require('./internal/validation');

/**
 * Returns the position of the first literal match at or after a position.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').StringInput} targetStr The case-sensitive literal text to find; regular expressions are
 * not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {number} The UTF-16 start index, or `-1` when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.indexOf('a/b/c', '/');   // => 1
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#indexofstr-targetstr-fromindex
 */
function indexOf(str, targetStr, fromIndex) {
  str = string(str);
  targetStr = string(targetStr, 'targetStr');
  fromIndex = position(fromIndex, str.length);

  return str.indexOf(targetStr, fromIndex);
}

module.exports = indexOf;
