'use strict';

const CASES = require('../CASES');

/** @type {Set<string>} */
const knownCases = new Set(Object.values(CASES));

/** The options/dispatcher boundaries already check the value is a string.
 * @param {string} value
 * @returns {void}
 */
function validateSourceCase(value) {
  if (!knownCases.has(value)) {
    throw new RangeError('Unknown fromCase. Use a value from CASES.');
  }
}

module.exports = validateSourceCase;
