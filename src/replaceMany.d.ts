/**
 * Applies several replacement rules to the original input, preferring the longest match and then
 * the earliest rule.
 *
 * Rules are validated and snapshotted before callbacks. Equal spans prefer the first rule; losing
 * callbacks are not called.
 *
 * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
 * input as `this`; their results use `String(value)`. No callback or conversion runs without a
 * selected match. Errors propagate and earlier callback side effects are not rolled back.
 *
 * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {readonly ReplacementRule[] | readonly CaptureReplacementRule[]} rules A dense array of
 * rules with own `target` and `replacement` fields. Targets are scalar literals or genuine
 * regexes; unknown own rule fields are rejected.
 * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
 * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
 * @returns {string} The input with selected matches replaced; unchanged when no rule matches.
 * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
 * for invalid or sparse rules, unsupported targets, or nonnumeric array lengths. Also thrown if a
 * callback returns a Promise or other object/function with a callable `then`. Invalid option
 * records, unknown own keys, nonnumeric positions and nonboolean `includeCaptures` are rejected.
 * @throws {RangeError} If a supplied position is not a finite safe integer, or the numeric
 * rule-array length is outside the native array range.
 * @example
 * const rules = [{ target: 'draft', replacement: 'final' }, { target: 'final', replacement: 'published' }];
 * strings.replaceMany('draft final', rules);   // => 'final published'
 * @see
 * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacemanystr-rules-positionoroptions
 */
import strings = require('../index');
export = strings.replaceMany;
