/**
 * Returns the position of the rightmost literal match starting at or before a position.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {StringInput} targetStr The case-sensitive literal text to find; regular expressions are
 * not accepted.
 * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
 * start, clamped to `[0, str.length]`.
 * @returns {number} The UTF-16 start index, or `-1` when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.lastIndexOf('a/b/c', '/');   // => 3
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#lastindexofstr-targetstr-fromindex
 */
import { lastIndexOf } from '../index';
export = lastIndexOf;
