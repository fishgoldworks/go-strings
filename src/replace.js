'use strict';

const { string, target: normalizeTarget } = require('./internal/validation');
const { firstMatch } = require('./internal/matches');
const { replaceMatch } = require('./internal/edit');
const replacementOptions = require('./internal/replacement-options');

/**
 * Replaces the first literal or regular-expression match with a literal value or synchronous
 * callback result.
 *
 * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
 * input as `this`; their results use `String(value)`. No callback or conversion runs without a
 * selected match. Errors propagate and earlier callback side effects are not rolled back.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
 * @param {unknown} replacement A non-function value converted with `String(value)`, or a
 * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
 * metadata.
 * @param {number | import('../index.js').ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
 * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
 * @returns {string} The input with that match replaced; unchanged when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
 * or other object/function with a callable `then`. Invalid option records, unknown own keys,
 * nonnumeric positions and nonboolean `includeCaptures` are rejected.
 * @throws {RangeError} If a supplied position is not a finite safe integer.
 * @example
 * strings.replace('2026-09-19', /\d{4}/, 'YEAR');  // => 'YEAR-09-19'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacestr-target-replacement-positionoroptions
 */
function replace(str, target, replacement, positionOrOptions) {
  str = string(str);
  target = normalizeTarget(target);
  const { fromIndex, includeCaptures } = replacementOptions(positionOrOptions, str.length);

  return replaceMatch(str, firstMatch(str, target, fromIndex, includeCaptures), replacement);
}

module.exports = replace;
