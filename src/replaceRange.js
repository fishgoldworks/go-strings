'use strict';

const { string, integer, clamp } = require('./internal/validation');
const { replaceMatch } = require('./internal/edit');

/**
 * Replaces a range of a string using UTF-16 positions, or inserts once when the range is empty.
 *
 * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
 * input as `this`; their results use `String(value)`. The selected range is replaced once,
 * including an empty insertion range. Errors propagate and earlier callback side effects are not
 * rolled back.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {number} fromIndex Required finite safe-integer UTF-16 start, inclusive.
 * @param {number} toIndex Finite safe-integer UTF-16 end, exclusive. Explicit reversed endpoints
 * are rejected before clamping.
 * @param {unknown} replacement A non-function value converted with `String(value)`, or a
 * synchronous `(match, index, input)` callback. Capture metadata is not supported.
 * @returns {string} The input with the clamped range replaced by the converted value or callback
 * result.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for a missing required index or a nonnumeric index. Also thrown if a callback returns a Promise
 * or other object/function with a callable `then`.
 * @throws {RangeError} If an index is not a finite safe integer, or explicit `fromIndex > toIndex`
 * before clamping.
 * @example
 * strings.replaceRange('Hello @Mic!', 6, 10, '@Michael');  // => 'Hello @Michael!'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacerangestr-fromindex-toindex-replacement
 */
function replaceRange(str, fromIndex, toIndex, replacement) {
  str = string(str);
  fromIndex = integer(fromIndex, 'fromIndex');
  toIndex = integer(toIndex, 'toIndex');
  if (fromIndex > toIndex) throw new RangeError('fromIndex must not exceed toIndex');
  fromIndex = clamp(fromIndex, str.length);
  toIndex = clamp(toIndex, str.length);

  return replaceMatch(str, { index: fromIndex, value: str.slice(fromIndex, toIndex) }, replacement);
}

module.exports = replaceRange;
