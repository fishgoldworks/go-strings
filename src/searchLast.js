'use strict';

const validate = require('./internal/validation');
const { lastMatch } = require('./internal/matches');

/**
 * Returns the last eligible literal or regular-expression match together with its position.
 *
 * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
 * non-overlapping forward scan from zero; the bound applies to the match start.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
 * start, clamped to `[0, str.length]`.
 * @returns {import('../index.js').Match | undefined} A new `{ index, value }` object, or `undefined` when no match
 * exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.searchLast('file-v2-v3', /v\d/);   // => { index: 8, value: 'v3' }
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#searchlaststr-target-fromindex
 */
function searchLast(str, target, fromIndex) {
  str = validate.string(str);
  target = validate.target(target);
  fromIndex = validate.position(fromIndex, str.length, str.length);

  return lastMatch(str, target, fromIndex);
}

module.exports = searchLast;
