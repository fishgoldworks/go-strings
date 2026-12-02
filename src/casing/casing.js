'use strict';

/** @param {string} value @param {string[]} [locale] @returns {string} */
function lower(value, locale) {
  return locale === undefined ? value.toLowerCase() : value.toLocaleLowerCase(locale);
}

/** @param {string} value @param {string[]} [locale] @returns {string} */
function upper(value, locale) {
  return locale === undefined ? value.toUpperCase() : value.toLocaleUpperCase(locale);
}

/** Uppercase the first complete code point. Explicit locale mappings include
 * attached combining marks (e.g. Lithuanian removes a redundant dot above).
 * @param {string} value
 * @param {string[]} [locale]
 * @returns {string}
 */
function upperFirst(value, locale) {
  if (value.length === 0) {
    return value;
  }

  const width =
    locale === undefined
      ? /** @type {number} */ (value.codePointAt(0)) > 0xffff
        ? 2
        : 1
      : /** @type {RegExpMatchArray} */ (value.match(/^.[\p{M}]*/su))[0].length;

  return upper(value.slice(0, width), locale) + value.slice(width);
}

/** Lowercase as a whole to preserve contextual mappings such as Greek sigma.
 * @param {string} value
 * @param {string[]} [locale]
 * @returns {string}
 */
function sentence(value, locale) {
  const result = lower(value, locale);
  const index = result.search(/\S/u);

  return index < 0 ? result : result.slice(0, index) + upperFirst(result.slice(index), locale);
}

module.exports = { lower, upper, upperFirst, sentence };
