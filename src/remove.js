'use strict';

const { string } = require('./internal/validation');
const search = require('./search');

/**
 * Removes the first literal or regular-expression match at or after a position.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {string} The input without that match; unchanged for a missing or empty match.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.remove('red blue red', 'red');   // => ' blue red'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removestr-target-fromindex
 */
function remove(str, target, fromIndex) {
  str = string(str);
  const match = search(str, target, fromIndex);

  return match === undefined ? str : str.slice(0, match.index) + str.slice(match.index + match.value.length);
}

module.exports = remove;
