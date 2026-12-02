/**
 * Returns the first literal or regular-expression match together with its position.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
 * str.length]`.
 * @returns {Match | undefined} A new `{ index, value }` object, or `undefined` when no match
 * exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.search('invoice-2026.txt', /\d+/);   // => { index: 8, value: '2026' }
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#searchstr-target-fromindex
 */
import { search } from '../index';
export = search;
