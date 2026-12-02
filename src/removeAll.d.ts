/**
 * Removes every matched span, combining overlapping spans so each character is removed once.
 *
 * Removal uses the union of spans; zero-width matches remove no characters.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
 * targets. An empty array selects no matches.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {string} The input without the union of matched spans; unchanged for missing or empty
 * matches.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
 * nonnumeric array lengths are invalid.
 * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
 * invalid numeric target-array length.
 * @example
 * strings.removeAll('01-02-03', '-');  // => '010203'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removeallstr-targets-fromindex
 */
import { removeAll } from '../index';
export = removeAll;
