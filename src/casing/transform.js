'use strict';

const { tokenize } = require('./tokenize');
const SEPARATORS = /^[\s_-]+$/u;
const APOSTROPHES = /['’]/gu;

/** Render a validated word conversion without guessing the source case.
 * @param {string | readonly string[]} input
 * @param {Readonly<import('./options').Settings>} options
 * @param {(word: string, index: number, options: Readonly<import('./options').Settings>) => string} transformer
 * @param {string} separator
 * @returns {string}
 */
function transform(input, options, transformer, separator) {
  const tokens = tokenize(input, options.splitCase, options.splitNumbers);
  let result = '';
  let wordIndex = 0;

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const previous = tokens[index - 1];

    if (token.word) {
      if (options.mode === 'normalize') {
        if (wordIndex > 0) result += separator;
        result += transformer(token.text.replace(APOSTROPHES, ''), wordIndex++, options);
      } else {
        if (previous && previous.word) result += separator;
        result += transformer(token.text, wordIndex++, options);
      }
    } else if (options.mode === 'preserve') {
      const next = tokens[index + 1];
      const betweenWords = previous && previous.word && next && next.word;

      result += betweenWords && SEPARATORS.test(token.text) ? separator : token.text;
    }
  }

  return result;
}

module.exports = transform;
