/**
 * Shortens a string to a total length limit, including an optional suffix, without splitting valid
 * surrogate pairs.
 *
 * The suffix counts toward the limit. Code-unit mode is the default; grapheme mode uses
 * `Intl.Segmenter` when segmentation is needed. The legacy boolean controls whitespace-based word
 * preservation.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {number} maxLength A nonnegative safe-integer total limit, including any suffix.
 * @param {boolean | TruncateOptions} [optionsOrAvoidSlicingWord] An options record or legacy
 * `avoidSlicingWord` boolean. Defaults: `suffix = ""`, `avoidSlicingWord = false`, `unit =
 * "codeUnit"`, no `separator`.
 * @returns {string} The shortened text and suffix within the limit, or the input unchanged when it
 * already fits.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for invalid option records, unknown own keys, invalid field types, nonnumeric limits, or combining
 * `separator` with `avoidSlicingWord: true`. Required grapheme segmentation without
 * `Intl.Segmenter` throws `TypeError`.
 * @throws {RangeError} If `maxLength` is negative or not a finite safe integer, or `unit` is an
 * unsupported string.
 * @example
 * strings.truncate('Hello, World', 8);   // => 'Hello, W'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#truncatestr-maxlength-optionsoravoidslicingword
 */
import { truncate } from '../index';
export = truncate;
