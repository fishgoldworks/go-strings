'use strict';

// Inputs are created once, outside the timed region. Short, sparse, dense and
// non-ASCII cases are retained, including controls which are not optimized.
module.exports = function workloads(S) {
  const short = 'Order #1042: draft — ready to publish.';
  const dense = 'alpha,beta;gamma delta\n'.repeat(512);
  const large = dense.repeat(20);
  const ascii = 'abcdefghijklmnopqrstuvwxyz0123456789_'.repeat(1024);
  const punctuation = 'A+b*c?d(e)[f]{g}|h\\i/j^k$l.m-n =\t\n'.repeat(512);
  const unicode = '👩🏽‍💻 café 한글 \uD800\u2028'.repeat(512);
  const casingAscii = 'HTTPServer42Response '.repeat(1024).trim();
  const casingUnicode = 'ÉclairHTTP 東京42Server '.repeat(512).trim();
  const shortRegex = /draft/gi;
  const denseRegex = /[,;\s]/gu;
  const identity = (v) => v.toUpperCase();
  const objectReplacement = {
    toString() {
      return '$&';
    }
  };
  const rules = [
    { target: /alpha/g, replacement: 'A' },
    { target: /beta/g, replacement: 'B' },
    { target: /gamma/g, replacement: 'G' },
    { target: /delta/g, replacement: 'D' }
  ];
  const cases = [
    ['contains/literal-short', () => S.contains(short, 'draft')],
    ['contains/regex-short', () => S.contains(short, shortRegex)],
    ['search/literal-short', () => S.search(short, 'draft')],
    ['search/regex-short', () => S.search(short, shortRegex)],
    ['count/literal-dense', () => S.count(dense, ',')],
    ['count/regex-dense', () => S.count(dense, denseRegex)],
    ['count/empty', () => S.count(dense, '')],
    ['count/multiple', () => S.count(dense, [',', ';', 'alpha'])],
    ['count/literal-singleton', () => S.count(dense, ['alpha'])],
    ['count/regex-singleton', () => S.count(dense, [/alpha/g])],
    ['removeAll/literal-singleton', () => S.removeAll(dense, ['alpha'])],
    ['replaceAll/literal-singleton', () => S.replaceAll(dense, ['alpha'], '$&')],
    ['findAll/literal-dense', () => S.findAll(dense, 'alpha')],
    ['searchAll/multiple', () => S.searchAll(dense, [',', ';', 'alpha'])],
    ['removeAll/literal-short', () => S.removeAll(short, 'draft')],
    ['removeAll/literal-dense', () => S.removeAll(dense, 'alpha')],
    ['removeAll/regex-dense', () => S.removeAll(dense, denseRegex)],
    ['removeAll/empty', () => S.removeAll(dense, '')],
    ['removeAll/multiple', () => S.removeAll(dense, ['alpha', 'lpha', 'beta'])],
    ['replaceAll/literal-short', () => S.replaceAll(short, 'draft', 'published')],
    ['replaceAll/literal-dense', () => S.replaceAll(dense, 'alpha', '$&')],
    ['replaceAll/regex-dense', () => S.replaceAll(dense, denseRegex, '-')],
    ['replaceAll/empty', () => S.replaceAll(short, '', '-')],
    ['replaceAll/absent', () => S.replaceAll(dense, 'MISSING', '?')],
    ['replaceAll/callback', () => S.replaceAll(dense, /alpha/g, identity)],
    ['replaceAll/object', () => S.replaceAll(dense, 'alpha', objectReplacement)],
    ['replaceAll/multiple', () => S.replaceAll(dense, ['alpha', 'beta'], 'x')],
    ['replaceMany/rules', () => S.replaceMany(dense, rules)],
    ['escapeRegExp/short', () => S.escapeRegExp('C++ (beginner)')],
    ['escapeRegExp/ascii-37Ki', () => S.escapeRegExp(ascii)],
    ['escapeRegExp/punctuation', () => S.escapeRegExp(punctuation)],
    ['escapeRegExp/unicode', () => S.escapeRegExp(unicode)],
    ['removeAll/literal-230Ki', () => S.removeAll(large, 'alpha')],
    ['replaceAll/literal-230Ki', () => S.replaceAll(large, 'alpha', '$&')],
    ['countGraphemes/ascii', () => S.countGraphemes(ascii)],
    ['countGraphemes/unicode', () => S.countGraphemes(unicode)],
    ['truncate/codeUnit', () => S.truncate(dense, 80, { suffix: '…' })],
    ['truncate/grapheme', () => S.truncate(unicode, 80, { unit: 'grapheme', suffix: '…' })],
    ['truncate/separator', () => S.truncate(dense, 80, { separator: /[,;\s]/g, suffix: '…' })],
    ['casing/camel-identifiers', () => S.camelCase('getHTTPResponse')],
    ['casing/snake-acronyms', () => S.snakeCase('XMLHttpRequest')],
    ['casing/kebab-normalize', () => S.kebabCase('  Customer.Email Address! ', { mode: 'normalize' })],
    ['casing/title-acronyms', () => S.titleCase('HTTPServerResponse', { preserveAcronyms: true })],
    ['casing/split-unicode', () => S.splitWords('ÉclairHTTPStatus 東京42Server', { splitNumbers: true })],
    ['casing/sentence-words', () => S.sentenceCase('helloWorld', { splitWords: true })],
    ['casing/locale-turkish', () => S.upperCase('istanbul izmir', { locale: 'tr' })],
    ['casing/camel-fragments', () => S.camelCase(['customer', 'HTTP', 'status'], { preserveAcronyms: true })],
    ['casing/detect-snake', () => S.caseOf('customer_profile')],
    ['casing/dispatch-upper-snake', () => S.convertCase('customerHTTPStatus', S.CASES.UPPER_SNAKE)],
    ['casing/long-ascii', () => S.snakeCase(casingAscii, { mode: 'normalize', splitNumbers: true })],
    ['casing/long-unicode', () => S.snakeCase(casingUnicode, { mode: 'normalize', splitNumbers: true })]
  ];

  return new Map(cases);
};
