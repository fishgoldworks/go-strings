'use strict';

const hasOwn = require('./internal/has-own');

const { string, target, arrayLength } = require('./internal/validation');
const scan = require('./internal/scan');
const { record, allMatches } = require('./internal/matches');
const { replaceMatches } = require('./internal/edit');
const replacementOptions = require('./internal/replacement-options');
const { isPrimitiveReplacement, replaceSingle } = require('./internal/stream-edit');

/** Snapshot rule fields before callbacks; replacement objects retain their identity. */
function normalizeRules(rules) {
  if (!Array.isArray(rules)) throw new TypeError('rules must be an array');
  const result = new Array(arrayLength(rules, 'rules.length'));

  for (let i = 0; i < result.length; i++) {
    if (!hasOwn(rules, i)) throw new TypeError(`rules[${i}] must be present`);
    const rule = rules[i];

    if (rule === null || typeof rule !== 'object' || !hasOwn(rule, 'target') || !hasOwn(rule, 'replacement')) {
      throw new TypeError(`rules[${i}] must have own target and replacement fields`);
    }

    for (const key of Reflect.ownKeys(rule)) {
      if (key !== 'target' && key !== 'replacement' && hasOwn(rule, key)) {
        throw new TypeError(`Unknown rule field: ${String(key)}`);
      }
    }

    // Earlier ownKeys/field getters may delete a later required field. Check
    // ownership at each read rather than falling through to an inherited value.
    if (!hasOwn(rule, 'target')) throw new TypeError(`rules[${i}].target must be an own field`);
    const normalizedTarget = target(rule.target, `rules[${i}].target`);

    if (!hasOwn(rule, 'replacement')) throw new TypeError(`rules[${i}].replacement must be an own field`);
    result[i] = { target: normalizedTarget, replacement: rule.replacement };
  }

  return result;
}

/**
 * Applies replacement rules from left to right, taking the longest match found at each position
 * and using the earliest rule for equal spans.
 *
 * Rules are validated and snapshotted before callbacks. Equal spans prefer the first rule; losing
 * callbacks are not called.
 * A required field removed by an earlier getter or proxy trap throws `TypeError`.
 *
 * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
 * input as `this`; their results use `String(value)`. No callback or conversion runs without a
 * selected match. Errors propagate and earlier callback side effects are not rolled back.
 *
 * @param {import('../index.js').StringInput} str The primitive string or genuine boxed `String` to read. Other values
 * are not coerced.
 * @param {readonly import('../index.js').ReplacementRule[] | readonly import('../index.js').CaptureReplacementRule[]} rules A dense array of
 * rules with own `target` and `replacement` fields. Targets are scalar literals or genuine
 * regexes. An explicit `undefined` replacement becomes `'undefined'` when selected. Unknown
 * own rule fields are rejected.
 * @param {number | import('../index.js').ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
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
function replaceMany(str, rules, positionOrOptions) {
  str = string(str);
  rules = normalizeRules(rules);
  const { fromIndex, includeCaptures } = replacementOptions(positionOrOptions, str.length);

  if (rules.length === 0) {
    return str;
  }

  if (rules.length === 1) {
    const rule = rules[0];

    if (isPrimitiveReplacement(rule.replacement)) {
      return replaceSingle(str, rule.target, rule.replacement, fromIndex);
    }

    return replaceMatches(str, allMatches(str, rule.target, fromIndex, includeCaptures), rule.replacement);
  }

  const matches = [];

  for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
    scan(str, rules[ruleIndex].target, fromIndex, (index, value, raw) => {
      const match = record(index, value, raw, includeCaptures);

      match.ruleIndex = ruleIndex;
      matches.push(match);
    });
  }

  matches.sort((a, b) => a.index - b.index || b.value.length - a.value.length || a.ruleIndex - b.ruleIndex);
  let size = 0;

  for (const match of matches) {
    const previous = matches[size - 1];

    if (previous === undefined || previous.index !== match.index || previous.value.length !== match.value.length) {
      matches[size++] = match;
    }
  }

  matches.length = size;

  return replaceMatches(str, matches, undefined, rules);
}

module.exports = replaceMany;
