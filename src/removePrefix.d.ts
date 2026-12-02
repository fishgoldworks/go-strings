/**
 * Removes one matching literal prefix, using case-sensitive comparison.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {StringInput} prefix The case-sensitive primitive or genuine boxed string at the start of
 * the input. Regular expressions are not accepted.
 * @returns {string} The input without that prefix; unchanged when the prefix is absent or empty.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown if
 * `prefix` is not a primitive or genuine boxed string.
 * @example
 * strings.removePrefix('draft-report', 'draft-');  // => 'report'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removeprefixstr-prefix
 */
import { removePrefix } from '../index';
export = removePrefix;
