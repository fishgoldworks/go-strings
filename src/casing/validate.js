'use strict';

/** @param {unknown} value @returns {string} */
function string(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Expected a primitive string.');
  }

  return value;
}

/** Read once: proxy arrays may implement length with arbitrary caller code.
 * Reject non-array lengths instead of coercing, truncating or iterating forever.
 * @param {readonly unknown[]} value
 * @returns {number}
 */
function arrayLength(value) {
  const length = value.length;

  if (!Number.isInteger(length) || length < 0 || length > 0xffffffff) {
    throw new TypeError('Expected a valid array length.');
  }

  return length;
}

module.exports = { string, arrayLength };
