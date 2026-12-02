'use strict';

/**
 * Frozen object of case-name strings for conversion targets, source hints and detection results.
 * `CASES.NO` is never detected; `CASES.MIXED` is never a conversion target.
 * @example
 * Object.isFrozen(strings.CASES); // => true
 * strings.CASES.SNAKE; // => 'snake'
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
 */
const CASES = Object.freeze({
  /** Lowercase text; a text-conversion target and detection result. Read-only value `"lower"`. */
  LOWER: 'lower',

  /** Lowercase words joined with spaces; a conversion target and source hint, never a detection result. Read-only value `"no"`. */
  NO: 'no',

  /** Uppercase text; a text-conversion target and detection result. Read-only value `"upper"`. */
  UPPER: 'upper',

  /** Lowercase first word followed by capitalised words without joining separators. Read-only value `"camel"`. */
  CAMEL: 'camel',

  /** Capitalised words without joining separators. Read-only value `"pascal"`. */
  PASCAL: 'pascal',

  /** Lowercase words joined with underscores. Read-only value `"snake"`. */
  SNAKE: 'snake',

  /** Uppercase words joined with underscores. Read-only value `"upper_snake"`. */
  UPPER_SNAKE: 'upper_snake',

  /** Lowercase words joined with hyphens. Read-only value `"kebab"`. */
  KEBAB: 'kebab',

  /** Capitalised words joined with spaces. Read-only value `"title"`. */
  TITLE: 'title',

  /** Capitalised words joined with hyphens. Read-only value `"title_kebab"`. */
  TITLE_KEBAB: 'title_kebab',

  /** Sentence-formatted text; a text-conversion target and detection result. Read-only value `"sentence"`. */
  SENTENCE: 'sentence',

  /** Mixed or unclassified casing; a detection result and source hint, never a conversion target. Read-only value `"mixed"`. */
  MIXED: 'mixed'
});

module.exports = CASES;
