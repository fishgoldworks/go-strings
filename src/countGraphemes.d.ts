/**
 * Counts grapheme clusters, such as joined emoji and letters with combining marks.
 *
 * Uses runtime Unicode data, not byte length or terminal width. Empty input does not require
 * `Intl.Segmenter`.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @returns {number} The number of grapheme clusters; `0` for an empty string.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for nonempty input when `Intl.Segmenter` is unavailable.
 * @example
 * strings.countGraphemes('👩🏽‍💻');   // => 1
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#countgraphemesstr
 */
import strings = require('../index');
export = strings.countGraphemes;
