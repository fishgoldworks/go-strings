/**
 * Counts distinct literal or regular-expression matches, including different overlapping spans.
 *
 * Identical spans are deduplicated; different overlaps count separately and can exceed selected
 * edits.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
 * targets. An empty array selects no matches.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {number} The number of distinct matched spans; `0` when no matches exist.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
 * nonnumeric array lengths are invalid.
 * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
 * invalid numeric target-array length.
 * @example
 * strings.count('cat dog cat', 'cat');   // => 2
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#countstr-targets-fromindex
 */
import { count } from '../index';
export = count;
