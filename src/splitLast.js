'use strict';

const { string } = require('./internal/validation');
const searchLast = require('./searchLast');

/**
 * Returns the two parts of a string around the last eligible delimiter, excluding the delimiter.
 *
 * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
 * non-overlapping forward scan from zero; the bound applies to the match start.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
 * start, clamped to `[0, str.length]`.
 * @returns {import('../index.js').SplitResult | undefined} A new `[before, after]` pair, or `undefined` when no
 * delimiter exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.splitLast('report.final.pdf', '.');  // => ['report.final', 'pdf']
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#splitlaststr-target-fromindex
 */
function splitLast(str, target, fromIndex) {
  str = string(str);
  const match = searchLast(str, target, fromIndex);

  return match === undefined ? undefined : [str.slice(0, match.index), str.slice(match.index + match.value.length)];
}

module.exports = splitLast;
