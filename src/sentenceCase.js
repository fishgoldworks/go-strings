'use strict';

const { string } = require('./casing/validate');
const { sentence } = require('./casing/casing');
const resolveOptions = require('./casing/options');
const transform = require('./casing/transform');
const { sentenceWord } = require('./casing/render');

/**
 * Converts text to sentence case.
 * By default, the full string is lowercased and its first non-whitespace code point is
 * uppercased. Set `splitWords: true` to split identifiers and capitalise the first word. Word
 * options require that flag; input remains string-only and is not mutated.
 * @param {string} value A primitive string; values are not coerced.
 * @param {import('../index').SentenceOptions} [options] Locale settings, or word settings with
 * `splitWords: true`.
 * @returns {string} The sentence-formatted text. By default, punctuation and padding stay in
 * place and identifiers are not split.
 * @throws {TypeError} For non-string input, invalid options or unsupported option keys or word
 * options without `splitWords: true`.
 * @throws {RangeError} For invalid modes or malformed locale tags.
 * Getter and proxy-trap errors propagate unchanged.
 * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#sentencecasevalue-options
 * @example
 * strings.sentenceCase('  hELLO WORLD');   // => '  Hello world'
 */
function sentenceCase(value, options) {
  const settings = resolveOptions(options, 'sentence');
  const text = string(value);

  return settings.splitWords ? transform(text, settings, sentenceWord, ' ') : sentence(text, settings.locale);
}

module.exports = sentenceCase;
