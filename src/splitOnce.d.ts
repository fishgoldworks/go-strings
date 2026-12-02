/**
 * Returns the two parts of a string around the first eligible delimiter, excluding the delimiter.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {SplitResult | undefined} A new `[before, after]` pair, or `undefined` when no
 * delimiter exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.splitOnce('token=a=b=c', '=');   // => ['token', 'a=b=c']
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#splitoncestr-target-fromindex
 */
import { splitOnce } from '../index';
export = splitOnce;
