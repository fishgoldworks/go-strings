'use strict';

const validate = require('./internal/validation');
const scan = require('./internal/scan');
const stop = () => false;

/**
 * Determines whether a string contains a literal or regular-expression match at or after a
 * position.
 *
 * Stops at the first eligible match. Arrays are not accepted; regex state is unchanged.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {boolean} `true` if an eligible match exists; otherwise `false`.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.contains('draft-final-draft', 'draft', 1);   // => true
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#containsstr-target-fromindex
 */
function contains(str, target, fromIndex) {
  str = validate.string(str);
  target = validate.target(target);
  fromIndex = validate.position(fromIndex, str.length);
  if (typeof target === 'string') {
    return str.indexOf(target, fromIndex) >= 0;
  }

  return scan(str, target, fromIndex, stop) !== 0;
}

module.exports = contains;
