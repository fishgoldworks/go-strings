'use strict';

const searchLast = require('./searchLast');

/**
 * Returns the last eligible literal or regular-expression match as a substring.
 *
 * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
 * non-overlapping forward scan from zero; the bound applies to the match start.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
 * start, clamped to `[0, str.length]`.
 * @returns {string | undefined} The matched text, preserving its original casing, or `undefined`
 * when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.findLast('version 2, revision 7', /\d+/);  // => '7'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findlaststr-target-fromindex
 */
function findLast(str, target, fromIndex) {
  const match = searchLast(str, target, fromIndex);

  return match === undefined ? undefined : match.value;
}

module.exports = findLast;
