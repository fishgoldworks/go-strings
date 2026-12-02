'use strict';

const { string, integer } = require('./internal/validation');
const { options, safeEnd, boundaries, separatorEnd } = require('./internal/truncation');
const { isSurrogatePairAt } = require('./internal/unicode');
const whitespace = /\s/;

/**
 * Shortens a string to a total length limit, including an optional suffix, without splitting valid
 * surrogate pairs.
 *
 * The suffix counts toward the limit. Code-unit mode is the default; grapheme mode uses
 * `Intl.Segmenter` when segmentation is needed. The legacy boolean controls whitespace-based word
 * preservation.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {number} maxLength A nonnegative safe-integer total limit, including any suffix.
 * @param {boolean | import('../index.js').TruncateOptions} [optionsOrAvoidSlicingWord] An options record or legacy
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
function truncate(str, maxLength, optionsOrAvoidSlicingWord) {
  str = string(str);
  maxLength = integer(maxLength, 'maxLength');
  if (maxLength < 0) throw new RangeError('maxLength must be zero or positive');
  const { suffix, avoidSlicingWord, unit, separator } = options(optionsOrAvoidSlicingWord);

  // Grapheme count cannot exceed UTF-16 length; this fast path works for both units.
  if (str.length <= maxLength) {
    return str;
  }

  if (maxLength === 0) {
    return '';
  }

  if (unit === 'grapheme') {
    const inputEnds = boundaries(str, maxLength);

    if (inputEnds[inputEnds.length - 1] === str.length) {
      return str;
    }

    const suffixEnds = boundaries(suffix, maxLength);
    const suffixUnits = suffixEnds.length - 1;
    const ending = suffix.slice(0, suffixEnds[suffixUnits]);
    let keep = maxLength - suffixUnits;

    while (keep > 0) {
      if (avoidSlicingWord) {
        while (keep > 0 && !whitespace.test(str[inputEnds[keep]])) keep--;
        while (keep > 0 && /^\s+$/.test(str.slice(inputEnds[keep - 1], inputEnds[keep]))) keep--;
      }

      const end = separator === undefined ? inputEnds[keep] : separatorEnd(str, separator, inputEnds[keep], inputEnds);
      const result = str.slice(0, end) + ending;

      // Joining two lone surrogates can change the break class on both sides.
      if (!isSurrogatePairAt(result, end - 1) || boundaries(result, maxLength + 1).length <= maxLength + 1) {
        return result;
      }

      keep = inputEnds.indexOf(end) - 1;
    }

    return ending;
  }

  const suffixEnd = safeEnd(suffix, Math.min(suffix.length, maxLength));
  let end = maxLength - suffixEnd;

  if (avoidSlicingWord) {
    while (end > 0 && !whitespace.test(str[end])) end--;
    while (end > 0 && whitespace.test(str[end - 1])) end--;
  }

  end = safeEnd(str, end);
  if (separator !== undefined) end = separatorEnd(str, separator, end);

  return str.slice(0, end) + suffix.slice(0, suffixEnd);
}

module.exports = truncate;
