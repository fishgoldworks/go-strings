'use strict';

const { string, integer, clamp } = require('./internal/validation');

/**
 * Removes a range of a string using UTF-16 positions, with an exclusive end.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {number} fromIndex Required finite safe-integer UTF-16 start, inclusive.
 * @param {number} [toIndex=str.length] Finite safe-integer UTF-16 end, exclusive. Explicit
 * reversed endpoints are rejected before clamping.
 * @returns {string} The input without the clamped range; unchanged for an empty range.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for a missing required index or a nonnumeric index.
 * @throws {RangeError} If an index is not a finite safe integer, or explicit `fromIndex > toIndex`
 * before clamping.
 * @example
 * strings.removeRange('abcXYZdef', 3, 6);  // => 'abcdef'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removerangestr-fromindex-toindex
 */
function removeRange(str, fromIndex, toIndex) {
  str = string(str);
  fromIndex = integer(fromIndex, 'fromIndex');
  const explicitEnd = toIndex !== undefined;

  toIndex = explicitEnd ? integer(toIndex, 'toIndex') : str.length;
  if (explicitEnd && fromIndex > toIndex) throw new RangeError('fromIndex must not exceed toIndex');

  return str.slice(0, clamp(fromIndex, str.length)) + str.slice(clamp(toIndex, str.length));
}

module.exports = removeRange;
