'use strict';

const CASES = require('./CASES');
const validateSourceCase = require('./casing/sourceCase');
// The dispatcher forwards untrusted configuration to the selected converter's
// runtime validator. These internal call types intentionally accept unknown;
// the public overloads in index.d.ts remain target-specific.

/** @typedef {(value: string, options?: unknown) => string} TextConverter */

/** @typedef {(value: string | readonly string[], options?: unknown) => string} WordConverter */
const lowerCase = /** @type {TextConverter} */ (require('./lowerCase'));
const upperCase = /** @type {TextConverter} */ (require('./upperCase'));
const sentenceCase = /** @type {TextConverter} */ (require('./sentenceCase'));
const camelCase = /** @type {WordConverter} */ (require('./camelCase'));
const pascalCase = /** @type {WordConverter} */ (require('./pascalCase'));
const snakeCase = /** @type {WordConverter} */ (require('./snakeCase'));
const upperSnakeCase = /** @type {WordConverter} */ (require('./upperSnakeCase'));
const kebabCase = /** @type {WordConverter} */ (require('./kebabCase'));
const titleCase = /** @type {WordConverter} */ (require('./titleCase'));
const titleKebabCase = /** @type {WordConverter} */ (require('./titleKebabCase'));
const noCase = /** @type {WordConverter} */ (require('./noCase'));

/**
 * Converts text to the requested case.
 * Word targets accept strings or string fragments. `CASES.LOWER`, `CASES.UPPER` and
 * `CASES.SENTENCE` require primitive strings. Options follow the selected converter;
 * `CASES.MIXED` is not a conversion target. Inputs are not mutated.
 * @param {string | readonly string[]} value A primitive string or dense, ordered string
 * fragments. Inputs are not mutated.
 * @param {string} targetCase A conversion target; `CASES.MIXED` is not accepted.
 * @param {string | import('../index').WordOptions | import('../index').AcronymOptions |
 * import('../index').SentenceOptions} [options] The selected converter’s supported options or a
 * legacy source hint.
 * @returns {string} The selected converter’s result, using its input, option and formatting
 * rules.
 * @throws {TypeError} For a non-string target, invalid input or invalid/unsupported options.
 * @throws {RangeError} For an unknown or non-convertible target, unknown source hint, invalid
 * mode or malformed locale tag.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#convertcasevalue-targetcase-options
 * @example
 * strings.convertCase('XMLHttpRequest', 'snake');  // => 'xml_http_request'
 */
function convertCase(value, targetCase, options) {
  if (typeof targetCase !== 'string') throw new TypeError('targetCase must be a case-name string.');
  switch (targetCase) {
    // Source hints are a dispatcher compatibility feature for text targets:
    // validate them only after a valid target has actually been selected.
    // Word converters validate their own hints, avoiding duplicate work and
    // keeping the dispatcher's validation order identical to direct calls.
    case CASES.LOWER:
      if (typeof options === 'string') {
        validateSourceCase(options);

        return lowerCase(/** @type {string} */ (value));
      }

      return lowerCase(/** @type {string} */ (value), options);
    case CASES.UPPER:
      if (typeof options === 'string') {
        validateSourceCase(options);

        return upperCase(/** @type {string} */ (value));
      }

      return upperCase(/** @type {string} */ (value), options);
    case CASES.SENTENCE:
      if (typeof options === 'string') {
        validateSourceCase(options);

        return sentenceCase(/** @type {string} */ (value));
      }

      return sentenceCase(/** @type {string} */ (value), options);
    case CASES.CAMEL:
      return camelCase(value, options);
    case CASES.PASCAL:
      return pascalCase(value, options);
    case CASES.SNAKE:
      return snakeCase(value, options);
    case CASES.UPPER_SNAKE:
      return upperSnakeCase(value, options);
    case CASES.KEBAB:
      return kebabCase(value, options);
    case CASES.TITLE:
      return titleCase(value, options);
    case CASES.TITLE_KEBAB:
      return titleKebabCase(value, options);
    case CASES.NO:
      return noCase(value, options);
    default:
      throw new RangeError('Unknown targetCase or unsupported MIXED target.');
  }
}

module.exports = convertCase;
