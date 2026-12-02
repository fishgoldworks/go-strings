/**
 * Removes one matching literal suffix, using case-sensitive comparison.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {StringInput} suffix The case-sensitive primitive or genuine boxed string at the end of
 * the input. Regular expressions are not accepted.
 * @returns {string} The input without that suffix; unchanged when the suffix is absent or empty.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown if
 * `suffix` is not a primitive or genuine boxed string.
 * @example
 * strings.removeSuffix('report.csv', '.csv');  // => 'report'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removesuffixstr-suffix
 */
import { removeSuffix } from '../index';
export = removeSuffix;
