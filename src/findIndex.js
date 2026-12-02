'use strict';

const search = require('./search');

/**
 * Returns the position of the first literal or regular-expression match.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {number} The UTF-16 start index, or `-1` when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.findIndex('job-42', /\d/);   // => 4
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findindexstr-target-fromindex
 */
function findIndex(str, target, fromIndex) {
  const match = search(str, target, fromIndex);

  return match === undefined ? -1 : match.index;
}

module.exports = findIndex;
