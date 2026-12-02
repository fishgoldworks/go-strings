'use strict';

const search = require('./search');

/**
 * Returns the first literal or regular-expression match as a substring.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {string | undefined} The matched text, preserving its original casing, or `undefined`
 * when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.find('order #42', /\d+/);  // => '42'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findstr-target-fromindex
 */
function find(str, target, fromIndex) {
  const match = search(str, target, fromIndex);

  return match === undefined ? undefined : match.value;
}

module.exports = find;
