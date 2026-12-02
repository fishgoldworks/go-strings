'use strict';

const searchLast = require('./searchLast');

/**
 * Returns the position of the last eligible literal or regular-expression match.
 *
 * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
 * non-overlapping forward scan from zero; the bound applies to the match start.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
 * start, clamped to `[0, str.length]`.
 * @returns {number} The UTF-16 start index, or `-1` when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.findLastIndex('a1b2', /\d/);   // => 3
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findlastindexstr-target-fromindex
 */
function findLastIndex(str, target, fromIndex) {
  const match = searchLast(str, target, fromIndex);

  return match === undefined ? -1 : match.index;
}

module.exports = findLastIndex;
