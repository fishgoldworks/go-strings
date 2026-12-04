'use strict';

const validate = require('./internal/validation');
const scan = require('./internal/scan');
const { allMatches } = require('./internal/matches');

/**
 * Returns the text of each distinct matched span in position order. Equal text at different
 * positions is retained.
 *
 * Each target contributes a non-overlapping scan. Identical spans are deduplicated. Ordering
 * is by start, then longest first.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTargets} target A literal string, genuine `RegExp`, or dense array of these
 * targets. An empty array selects no matches.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {string[]} A new array of matched strings; `[]` when no matches exist.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
 * nonnumeric array lengths are invalid.
 * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
 * invalid numeric target-array length.
 * @example
 * strings.findAll('2 apples, 12 pears', /\d+/);  // => ['2', '12']
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findallstr-targets-fromindex
 */
function findAll(str, target, fromIndex) {
  str = validate.string(str);
  target = validate.targets(target);
  fromIndex = validate.position(fromIndex, str.length);
  if (Array.isArray(target)) {
    return allMatches(str, target, fromIndex).map((match) => match.value);
  }

  const values = [];

  scan(str, target, fromIndex, (index, value) => {
    values.push(value);
  });

  return values;
}

module.exports = findAll;
