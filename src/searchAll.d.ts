/**
 * Returns all distinct literal or regular-expression matches in position order, including
 * different overlapping spans.
 *
 * Identical spans are deduplicated; ordering is by start, then longest first.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
 * targets. An empty array selects no matches.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {Match[]} A new array of `{ index, value }` objects; `[]` when no matches exist.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
 * nonnumeric array lengths are invalid.
 * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
 * invalid numeric target-array length.
 * @example
 * strings.searchAll('red, blue, red', /red|blue/);   // => [{ index: 0, value: 'red' }, { index: 5, value: 'blue' }, { index: 11, value: 'red' }]
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#searchallstr-targets-fromindex
 */
import { searchAll } from '../index';
export = searchAll;
