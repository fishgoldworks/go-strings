'use strict';

const { string } = require('./internal/validation');
const { getSegmenter } = require('./internal/graphemes');
// Full ASCII detection intentionally includes control characters.
// eslint-disable-next-line no-control-regex
const nonAscii = /[^\x00-\x7F]/;

/**
 * Counts grapheme clusters, such as joined emoji and letters with combining marks.
 *
 * Uses runtime Unicode data, not byte length or terminal width. Empty input does not require
 * `Intl.Segmenter`.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @returns {number} The number of grapheme clusters; `0` for an empty string.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for nonempty input when `Intl.Segmenter` is unavailable.
 * @example
 * strings.countGraphemes('👩🏽‍💻');   // => 1
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#countgraphemesstr
 */
function countGraphemes(str) {
  str = string(str);
  if (str.length === 0) {
    return 0;
  }

  // Retain the existing capability check even when the exact ASCII shortcut
  // applies. In ASCII the only multi-code-unit grapheme is CRLF (UAX #29 GB3).
  const segmenter = getSegmenter();

  if (!nonAscii.test(str)) {
    let count = str.length;
    let index = str.indexOf('\r\n');

    while (index !== -1) {
      count--;
      index = str.indexOf('\r\n', index + 2);
    }

    return count;
  }

  let count = 0;

  // Counting segments needs no segment value; mutation checks use it to detect code-unit counting.
  // eslint-disable-next-line no-unused-vars
  for (const part of segmenter.segment(str)) count++;

  return count;
}

module.exports = countGraphemes;
