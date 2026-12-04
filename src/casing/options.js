'use strict';

const CASES = require('../CASES');
const hasOwn = require('../internal/has-own');
const validateSourceCase = require('./sourceCase');
const { arrayLength } = require('./validate');
const apply = Reflect.apply;
const objectToString = Object.prototype.toString;

/** @typedef {{ mode: 'preserve' | 'normalize', splitCase: boolean,
 * splitNumbers: boolean, preserveAcronyms: boolean, splitWords: boolean,
 * locale: string[] | undefined }} Settings
 * @typedef {'word' | 'acronym' | 'split' | 'text' | 'sentence'} Profile
 */

/** @type {Readonly<Settings>} */
const DEFAULTS = Object.freeze({
  mode: 'preserve',
  splitCase: true,
  splitNumbers: false,
  preserveAcronyms: false,
  splitWords: false,
  locale: undefined
});
const WORD_KEYS = ['mode', 'splitCase', 'splitNumbers', 'locale'];
const ACRONYM_KEYS = [...WORD_KEYS, 'preserveAcronyms'];
const KEYS = {
  word: new Set(WORD_KEYS),
  acronym: new Set(ACRONYM_KEYS),
  split: new Set(['splitCase', 'splitNumbers']),
  text: new Set(['locale']),
  sentence: new Set([...ACRONYM_KEYS, 'splitWords'])
};

/** Do not let empty/sparse locale arrays fall back to the machine's locale.
 * Snapshot array elements once; native canonicalization handles malformed tags.
 * @param {unknown} value
 * @returns {string[]}
 */
function locales(value) {
  const input = typeof value === 'string' ? [value] : value;

  if (!Array.isArray(input)) {
    throw new TypeError('locale must be a nonempty string or nonempty array of strings.');
  }

  const length = arrayLength(input);

  if (length === 0) {
    throw new TypeError('locale must be a nonempty string or nonempty array of strings.');
  }

  const result = [];

  for (let index = 0; index < length; index++) {
    if (!hasOwn(input, index)) {
      throw new TypeError('locale arrays must not be sparse.');
    }

    const item = input[index];

    if (typeof item !== 'string') throw new TypeError('Each locale must be a string.');
    result.push(item);
  }

  const intl = typeof Intl === 'undefined' ? undefined : Intl;
  const canonicalize = intl == null ? undefined : intl.getCanonicalLocales;

  if (typeof canonicalize !== 'function') {
    throw new TypeError('Explicit locale options require Intl.getCanonicalLocales in this runtime.');
  }

  return apply(canonicalize, intl, [result]);
}

/** Validate configuration, including empty-input calls, without mutating it.
 * Only own option fields count. The container tag check can first read an own or
 * inherited Symbol.toStringTag. Accessors may run user code and their errors propagate.
 * @param {unknown} input
 * @param {Profile} profile
 * @param {boolean} [allowSourceHint]
 * @returns {Readonly<Settings>}
 */
function resolveOptions(input, profile, allowSourceHint = false) {
  if (input === undefined) {
    return DEFAULTS;
  }

  if (allowSourceHint && typeof input === 'string') {
    validateSourceCase(input);

    return {
      mode: DEFAULTS.mode,
      splitCase: input === CASES.CAMEL || input === CASES.PASCAL || input === CASES.MIXED,
      splitNumbers: DEFAULTS.splitNumbers,
      preserveAcronyms: DEFAULTS.preserveAcronyms,
      splitWords: DEFAULTS.splitWords,
      locale: DEFAULTS.locale
    };
  }

  if (input === null || typeof input !== 'object' || apply(objectToString, input, []) !== '[object Object]') {
    throw new TypeError('Expected an options object' + (allowSourceHint ? ' or a source-case string.' : '.'));
  }

  /** @type {Settings} */
  const settings = {
    mode: DEFAULTS.mode,
    splitCase: DEFAULTS.splitCase,
    splitNumbers: DEFAULTS.splitNumbers,
    preserveAcronyms: DEFAULTS.preserveAcronyms,
    splitWords: DEFAULTS.splitWords,
    locale: DEFAULTS.locale
  };
  let hasWordOption = false;
  const options = /** @type {Record<string, unknown>} */ (input);

  for (const key of Reflect.ownKeys(input)) {
    // An earlier getter may delete a key; a proxy may report an absent key.
    // Check ownership before rejecting unsupported keys or reading values.
    if (!hasOwn(input, key)) continue;
    if (typeof key !== 'string' || !KEYS[profile].has(key)) {
      throw new TypeError(`Unsupported option ${String(key)} for ${profile} conversion.`);
    }

    const value = options[key];

    if (value === undefined) continue;
    if (key !== 'locale' && key !== 'splitWords') hasWordOption = true;
    if (key === 'mode') {
      if (typeof value !== 'string') throw new TypeError('mode must be a string.');
      if (value !== 'preserve' && value !== 'normalize') throw new RangeError('mode must be preserve or normalize.');
      settings.mode = value;
    } else if (key === 'locale') {
      settings.locale = locales(value);
    } else {
      if (typeof value !== 'boolean') throw new TypeError(`${key} must be a boolean.`);
      // All remaining supported keys are boolean settings.
      settings[/** @type {'splitCase'|'splitNumbers'|'preserveAcronyms'|'splitWords'} */ (key)] = value;
    }
  }

  if (profile === 'sentence' && hasWordOption && !settings.splitWords) {
    throw new TypeError('Sentence word options require splitWords: true.');
  }

  return settings;
}

module.exports = resolveOptions;
