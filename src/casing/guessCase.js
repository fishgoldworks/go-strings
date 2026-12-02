'use strict';

const CASES = require('../CASES');
const { splitWord } = require('./tokenize');
const LOWER = /\p{Lowercase}/u;
const UPPER = /\p{Uppercase}/u;
const TITLE = /\p{Lt}/u;
const UPPER_OR_TITLE = /[\p{Uppercase}\p{Lt}]/u;

/** Inspect Unicode case properties directly. Round-trip conversion is not a
 * classifier: İ lowercases to two code points, and some mathematical letters
 * have a case property without a JavaScript uppercase/lowercase mapping.
 * @param {string} word
 */
function properties(word) {
  const hasLower = LOWER.test(word);
  const hasUpper = UPPER.test(word);
  const hasTitle = TITLE.test(word);
  const width = /** @type {number} */ (word.codePointAt(0)) > 0xffff ? 2 : 1;

  return {
    cased: hasLower || hasUpper || hasTitle,
    lower: !hasUpper && !hasTitle,
    upper: !hasLower && !hasTitle,
    title: UPPER_OR_TITLE.test(word.slice(0, width)) && !UPPER_OR_TITLE.test(word.slice(width))
  };
}

/** Detect naming structure separately from conversion. All cased words must
 * satisfy a classification before it is returned. Numbers/uncased words do
 * not decide case, but their surrounding separators still affect structure.
 * @param {import('./tokenize').Token[]} tokens
 * @returns {string | null}
 */
function guessCase(tokens) {
  let lastWord = tokens.length - 1;

  while (lastWord >= 0 && !tokens[lastWord].word) lastWord--;
  let wordCount = 0;
  let onlyWord = '';
  let casedCount = 0;
  let allLower = true;
  let allUpper = true;
  let allTitle = true;
  let sentenceCandidate = false;
  let hasNamingSeparator = false;
  let onlyUnderscores = true;
  let onlyHyphens = true;

  // Aggregate classification and separator evidence in one pass. In particular,
  // uncased words count for structure, but not for the casing predicates.
  for (let index = 0; index <= lastWord; index++) {
    const token = tokens[index];

    if (!token.word) {
      if (wordCount > 0) {
        hasNamingSeparator = hasNamingSeparator || /[_-]/u.test(token.text);
        onlyUnderscores = onlyUnderscores && /^_+$/u.test(token.text);
        onlyHyphens = onlyHyphens && /^-+$/u.test(token.text);
      }

      continue;
    }

    wordCount++;
    onlyWord = token.text;
    const state = properties(token.text);

    if (state.cased) {
      allLower = allLower && state.lower;
      allUpper = allUpper && state.upper;
      allTitle = allTitle && state.title;
      sentenceCandidate = casedCount === 0 ? state.title : sentenceCandidate && state.lower;
      casedCount++;
    }
  }

  if (casedCount === 0) {
    return null;
  }

  if (hasNamingSeparator) {
    if (onlyUnderscores) {
      if (allLower) {
        return CASES.SNAKE;
      }

      if (allUpper) {
        return CASES.UPPER_SNAKE;
      }

      return CASES.MIXED;
    }

    if (onlyHyphens) {
      if (allLower) {
        return CASES.KEBAB;
      }

      if (allTitle) {
        return CASES.TITLE_KEBAB;
      }
    }

    return CASES.MIXED;
  }

  if (allLower) {
    return CASES.LOWER;
  }

  if (allUpper) {
    return CASES.UPPER;
  }

  if (wordCount === 1) {
    const pieces = splitWord(onlyWord);

    if (pieces.length > 1) {
      const first = properties(pieces[0]);
      let validTail = true;

      for (let index = 1; index < pieces.length; index++) {
        const part = properties(pieces[index]);

        if (part.cased && !part.title && !part.upper) {
          validTail = false;
          break;
        }
      }

      if (validTail) {
        if (first.lower) {
          return CASES.CAMEL;
        }

        if (first.title || first.upper) {
          return CASES.PASCAL;
        }
      }
    }
  }

  if (allTitle) {
    return CASES.TITLE;
  }

  if (sentenceCandidate) {
    return CASES.SENTENCE;
  }

  return CASES.MIXED;
}

module.exports = guessCase;
