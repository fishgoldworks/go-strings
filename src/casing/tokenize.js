'use strict';

const hasOwn = require('../internal/has-own');
const { arrayLength } = require('./validate');

/** @typedef {{ text: string, word: boolean }} Token */

// Combining marks and join controls stay with their base characters. Internal
// straight/curly apostrophes stay inside a word; other punctuation is preserved.
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c\u200d]*(?:['’][\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c\u200d]*)*/gu;
const MARK = /[\p{M}\u200c\u200d]/u;
const LOWER = /\p{Lowercase}/u;
const UPPER = /[\p{Uppercase}\p{Lt}]/u;
const NUMBER = /\p{N}/u;
const LETTER = /\p{L}/u;
// The fast path must detect every code point outside the complete ASCII range.
// eslint-disable-next-line no-control-regex
const NON_ASCII = /[^\x00-\x7f]/;
// Each match ends immediately before a boundary, so adjacent boundaries are
// retained (e.g. a1BCd -> a1 | B | Cd). Apostrophes naturally interrupt runs.
const ASCII_CAPS = /[a-z0-9](?=[A-Z])|[A-Z](?=[A-Z][a-z])/g;
const ASCII_NUMBERS = /[a-zA-Z](?=[0-9])|[0-9](?=[a-zA-Z])/g;
const ASCII_BOTH = /[a-z0-9](?=[A-Z])|[A-Z](?=[A-Z][a-z])|[a-zA-Z](?=[0-9])|[0-9](?=[a-zA-Z])/g;

/** No user code runs in this scanner. Reset its private cursor on every call.
 * The Unicode state machine below remains authoritative for non-ASCII words.
 * @param {string} value @param {boolean} splitCaps @param {boolean} splitNumbers
 * @returns {string[]}
 */
function splitAscii(value, splitCaps, splitNumbers) {
  const words = [];
  const pattern = splitNumbers ? (splitCaps ? ASCII_BOTH : ASCII_NUMBERS) : ASCII_CAPS;

  pattern.lastIndex = 0;
  let start = 0;
  let match;

  while ((match = pattern.exec(value)) !== null) {
    const end = match.index + 1;

    words.push(value.slice(start, end));
    start = end;
  }

  if (start < value.length) words.push(value.slice(start));

  return words;
}

/** Internal classes: 0 other, 1 lowercase, 2 uppercase, 3 number, 4 mark, 5 uncased letter.
 * @param {string} character
 * @returns {number}
 */
function kindOf(character) {
  const code = character.charCodeAt(0);

  if (code >= 97 && code <= 122) {
    return 1;
  }

  if (code >= 65 && code <= 90) {
    return 2;
  }

  if (code >= 48 && code <= 57) {
    return 3;
  }

  if (code < 128) {
    return 0;
  }

  if (MARK.test(character)) {
    return 4;
  }

  if (LOWER.test(character)) {
    return 1;
  }

  if (UPPER.test(character)) {
    return 2;
  }

  if (NUMBER.test(character)) {
    return 3;
  }

  if (LETTER.test(character)) {
    return 5;
  }

  return 0;
}

/** Split lower-to-upper, number-to-upper and acronym-to-title transitions.
 * Number splitting is opt-in and independent of capitalization splitting.
 * Combining marks never become a boundary.
 * @param {string} value
 * @param {boolean} [splitCaps]
 * @param {boolean} [splitNumbers]
 * @returns {string[]}
 */
function splitWord(value, splitCaps = true, splitNumbers = false) {
  if (!splitCaps && !splitNumbers) {
    return value.length === 0 ? [] : [value];
  }

  if (!NON_ASCII.test(value)) {
    return splitAscii(value, splitCaps, splitNumbers);
  }

  const words = [];
  let start = 0;
  let offset = 0;
  let previous = 0;
  let upperRun = 0;
  let lastUpperOffset = 0;

  for (const character of value) {
    // Some Unicode numbers (e.g. Roman numerals) also have case properties.
    const kind = splitNumbers && NUMBER.test(character) ? 3 : kindOf(character);

    if (kind === 4) {
      offset += character.length;
      continue;
    }

    const numberBoundary =
      splitNumbers &&
      ((kind === 3 && (previous === 1 || previous === 2 || previous === 5)) ||
        (previous === 3 && (kind === 1 || kind === 2 || kind === 5)));

    if (numberBoundary || (splitCaps && kind === 2 && (previous === 1 || previous === 3))) {
      words.push(value.slice(start, offset));
      start = offset;
    } else if (splitCaps && kind === 1 && previous === 2 && upperRun > 1) {
      words.push(value.slice(start, lastUpperOffset));
      start = lastUpperOffset;
    }

    if (kind === 2) {
      upperRun = previous === 2 ? upperRun + 1 : 1;
      lastUpperOffset = offset;
    } else {
      upperRun = 0;
    }

    previous = kind;
    offset += character.length;
  }

  if (start < value.length) words.push(value.slice(start));

  return words;
}

/** Merge adjacent literal separators, including across fragment boundaries.
 * @param {Token[]} tokens
 * @param {string} text
 */
function appendSeparator(tokens, text) {
  const previous = tokens[tokens.length - 1];

  if (previous && !previous.word) previous.text += text;
  else tokens.push({ text, word: false });
}

/** @param {number} code @returns {number} */
function asciiKind(code) {
  if (code >= 97 && code <= 122) {
    return 1;
  }

  if (code >= 65 && code <= 90) {
    return 2;
  }

  if (code >= 48 && code <= 57) {
    return 3;
  }

  return 0;
}

/** Fused ASCII word recognition and boundary splitting. Append directly to the
 * token list: no match records, word arrays, or per-code-point strings.
 * Only the tokenizer dispatches here after checking the complete fragment.
 * @param {Token[]} tokens @param {string} value
 * @param {boolean} splitCaps @param {boolean} splitNumbers
 */
function appendAsciiTokens(tokens, value, splitCaps, splitNumbers) {
  let offset = 0;
  let literalStart = 0;

  while (offset < value.length) {
    if (asciiKind(value.charCodeAt(offset)) === 0) {
      offset++;
      continue;
    }

    if (offset > literalStart) appendSeparator(tokens, value.slice(literalStart, offset));
    let wordStart = offset;
    let previous = 0;
    let uppercaseCount = 0;
    let uppercaseOffset = 0;

    for (; offset < value.length; offset++) {
      const code = value.charCodeAt(offset);
      const kind = asciiKind(code);

      if (kind === 0) {
        // Internal apostrophes are word content, but interrupt case runs.
        if (code === 39 && asciiKind(value.charCodeAt(offset + 1)) !== 0) {
          previous = 0;
          uppercaseCount = 0;
          continue;
        }

        break;
      }

      const numericBoundary = splitNumbers && previous !== 0 && (kind === 3) !== (previous === 3);

      if (numericBoundary || (splitCaps && kind === 2 && (previous === 1 || previous === 3))) {
        tokens.push({ text: value.slice(wordStart, offset), word: true });
        wordStart = offset;
      } else if (splitCaps && kind === 1 && previous === 2 && uppercaseCount > 1) {
        tokens.push({ text: value.slice(wordStart, uppercaseOffset), word: true });
        wordStart = uppercaseOffset;
      }

      if (kind === 2) {
        uppercaseCount = previous === 2 ? uppercaseCount + 1 : 1;
        uppercaseOffset = offset;
      } else {
        uppercaseCount = 0;
      }

      previous = kind;
    }

    tokens.push({ text: value.slice(wordStart, offset), word: true });
    literalStart = offset;
  }

  if (literalStart < value.length) appendSeparator(tokens, value.slice(literalStart));
}

/**
 * @param {unknown} input
 * @param {boolean} splitCaps
 * @param {boolean} [splitNumbers]
 * @returns {Token[]}
 */
function tokenize(input, splitCaps, splitNumbers = false) {
  /** @type {string[]} */
  const fragments = [];

  if (typeof input === 'string') {
    fragments.push(input);
  } else if (Array.isArray(input)) {
    const length = arrayLength(input);

    for (let index = 0; index < length; index++) {
      if (!hasOwn(input, index)) {
        throw new TypeError(`Expected a string at array index ${index}; sparse arrays are not supported.`);
      }

      const fragment = input[index];

      if (typeof fragment !== 'string') {
        throw new TypeError(`Expected a string at array index ${index}.`);
      }

      fragments.push(fragment);
    }
  } else {
    throw new TypeError('Expected a primitive string or an array of strings.');
  }

  /** @type {Token[]} */
  const tokens = [];

  for (const fragment of fragments) {
    if ((splitCaps || splitNumbers) && !NON_ASCII.test(fragment)) {
      appendAsciiTokens(tokens, fragment, splitCaps, splitNumbers);
      continue;
    }

    // Retain the native matcher for non-ASCII and unsplit input. Avoid an
    // extra ASCII-detection scan for long words when no splitting is needed.
    // A local matcher owns its cursor, including across reentrant calls.
    let offset = 0;
    const matcher = new RegExp(WORD.source, WORD.flags);
    let match;

    while ((match = matcher.exec(fragment)) !== null) {
      const index = /** @type {number} */ (match.index);

      if (index > offset) appendSeparator(tokens, fragment.slice(offset, index));
      const words = splitCaps || splitNumbers ? splitWord(match[0], splitCaps, splitNumbers) : [match[0]];

      for (const word of words) tokens.push({ text: word, word: true });
      offset = index + match[0].length;
    }

    if (offset < fragment.length) appendSeparator(tokens, fragment.slice(offset));
  }

  return tokens;
}

module.exports = { tokenize, splitWord };
