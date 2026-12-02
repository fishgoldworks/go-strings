/**
 * Removes the last eligible literal or regular-expression match.
 *
 * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
 * non-overlapping forward scan from zero; the bound applies to the match start.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
 * start, clamped to `[0, str.length]`.
 * @returns {string} The input without that match; unchanged for a missing or empty match.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.removeLast('a/b/c', '/');  // => 'a/bc'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removelaststr-target-fromindex
 */
import { removeLast } from '../index';
export = removeLast;
