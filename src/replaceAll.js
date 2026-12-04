'use strict';

const { string, targets: normalizeTarget } = require('./internal/validation');
const { allMatches } = require('./internal/matches');
const { replaceMatches } = require('./internal/edit');
const { isPrimitiveReplacement, replaceSingle } = require('./internal/stream-edit');
const replacementOptions = require('./internal/replacement-options');

/**
 * Replaces matches from left to right, taking the longest match found at each position and
 * skipping later matches that overlap it.
 *
 * Each target contributes a non-overlapping scan. Regex alternatives and quantifiers follow
 * native JavaScript rules. Matches use original-input positions. Inserted text is not scanned again.
 *
 * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
 * input as `this`; their results use `String(value)`. No callback or conversion runs without a
 * selected match. Errors propagate and earlier callback side effects are not rolled back.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {import('../index.js').SearchTargets} target A literal string, genuine `RegExp`, or dense array of these
 * targets. An empty array selects no matches.
 * @param {unknown} replacement A non-function value converted with `String(value)`, or a
 * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
 * metadata.
 * @param {number | import('../index.js').ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
 * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
 * @returns {string} The input with selected matches replaced; unchanged when no match exists.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
 * nonnumeric array lengths are invalid. Also thrown if a callback returns a Promise or other
 * object/function with a callable `then`. Invalid option records, unknown own keys, nonnumeric
 * positions and nonboolean `includeCaptures` are rejected.
 * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
 * invalid numeric target-array length.
 * @example
 * strings.replaceAll('A_B_C', '_', '-');   // => 'A-B-C'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replaceallstr-targets-replacement-positionoroptions
 */
function replaceAll(str, target, replacement, positionOrOptions) {
  str = string(str);
  target = normalizeTarget(target);
  const { fromIndex, includeCaptures } = replacementOptions(positionOrOptions, str.length);

  if (!Array.isArray(target) && isPrimitiveReplacement(replacement)) {
    return replaceSingle(str, target, replacement, fromIndex);
  }

  return replaceMatches(str, allMatches(str, target, fromIndex, includeCaptures), replacement);
}

module.exports = replaceAll;
