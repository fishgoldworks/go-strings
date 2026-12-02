/**
 * Removes a range of a string using UTF-16 positions, with an exclusive end.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {number} fromIndex Required finite safe-integer UTF-16 start, inclusive.
 * @param {number} [toIndex=str.length] Finite safe-integer UTF-16 end, exclusive. Explicit
 * reversed endpoints are rejected before clamping.
 * @returns {string} The input without the clamped range; unchanged for an empty range.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for a missing required index or a nonnumeric index.
 * @throws {RangeError} If an index is not a finite safe integer, or explicit `fromIndex > toIndex`
 * before clamping.
 * @example
 * strings.removeRange('abcXYZdef', 3, 6);  // => 'abcdef'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removerangestr-fromindex-toindex
 */
import { removeRange } from '../index';
export = removeRange;
