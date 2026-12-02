'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const cases = [
  [
    'camelCase',
    'camel',
    '  customer.API2 URL!  ',
    { mode: 'normalize', splitNumbers: true, preserveAcronyms: true },
    'customerAPI2URL'
  ],
  [
    'pascalCase',
    'pascal',
    '  customer.API2 URL!  ',
    { mode: 'normalize', splitNumbers: true, preserveAcronyms: true },
    'CustomerAPI2URL'
  ],
  [
    'snakeCase',
    'snake',
    '  version2HTTP.Value! ',
    { mode: 'normalize', splitCase: false, splitNumbers: true },
    'version_2_http_value'
  ],
  [
    'titleCase',
    'title',
    '  istanbul.API2 kayıt!  ',
    { mode: 'normalize', splitNumbers: true, preserveAcronyms: true, locale: 'tr' },
    'İstanbul API 2 Kayıt'
  ],
  [
    'titleKebabCase',
    'title_kebab',
    ' l’été API2 istanbul! ',
    { mode: 'normalize', splitNumbers: true, preserveAcronyms: true, locale: 'tr' },
    'Lété-API-2-İstanbul'
  ],
  ['noCase', 'no', '  I2HTTP.Value!  ', { mode: 'normalize', splitNumbers: true, locale: 'tr' }, 'ı 2 http value'],
  ['upperSnakeCase', 'upper_snake', '  l’été2 à l’est! ', { mode: 'normalize', splitNumbers: true }, 'LÉTÉ_2_À_LEST'],
  [
    'sentenceCase',
    'sentence',
    '"customer.API2.Value!"',
    { splitWords: true, mode: 'normalize', splitNumbers: true, preserveAcronyms: true },
    'Customer API 2 value'
  ],
  [
    'sentenceCase',
    'sentence',
    '"customer.API2.Value!"',
    { splitWords: true, splitNumbers: true, preserveAcronyms: true },
    '"Customer.API 2.value!"'
  ],
  ['sentenceCase', 'sentence', '  123HELLO_WORLD! ', { splitWords: true }, '  123 hello world! ']
];

for (const [name, target, input, options, expected] of cases) {
  test(`composed options: ${name} ${JSON.stringify(options)}`, () => {
    for (let repeat = 0; repeat < 3; repeat++) {
      assert.equal(api[name](input, Object.freeze({ ...options })), expected);
      assert.equal(api.convertCase(input, target, options), expected);
    }
  });
}

test('option state does not leak between calls, including failed calls', () => {
  assert.equal(api.titleCase('APIResponse', { preserveAcronyms: true }), 'API Response');
  assert.throws(() => api.titleCase('APIResponse', { preserveAcronyms: 'yes' }), TypeError);
  assert.equal(api.titleCase('APIResponse'), 'Api Response');
  assert.equal(api.noCase('I', { locale: 'tr' }), 'ı');
  assert.equal(api.noCase('I'), 'i');
  assert.equal(api.camelCase('a.b', { mode: 'normalize' }), 'aB');
  assert.equal(api.camelCase('a.b'), 'a.B');
  assert.deepEqual(api.splitWords('a2b', { splitNumbers: true }), ['a', '2', 'b']);
  assert.deepEqual(api.splitWords('a2b'), ['a2b']);
});

test('configuration callback indices are not swallowed; unary wrappers work', () => {
  for (const name of ['lowerCase', 'upperCase', 'capitalise', 'sentenceCase', 'camelCase', 'noCase', 'splitWords']) {
    assert.throws(() => ['HELLO', 'WORLD'].map(api[name]), TypeError);
    assert.deepEqual(
      ['HELLO', 'WORLD'].map((value) => api[name](value)),
      [api[name]('HELLO'), api[name]('WORLD')]
    );
  }
});

test('locale arrays use their first locale and are never mutated', () => {
  const locales = Object.freeze(['en', 'tr']);

  assert.equal(api.upperCase('i', { locale: locales }), 'I');
  assert.equal(api.upperCase('i', { locale: ['tr', 'en'] }), 'İ');
  assert.equal(api.upperCase('i'), 'I');
  assert.deepEqual(locales, ['en', 'tr']);
});

test('defaults do not depend on a Turkish host locale', () => {
  const { spawnSync } = require('node:child_process');
  const result = spawnSync(
    process.execPath,
    [
      '-e',
      `
        const assert = require('node:assert/strict');
        const api = require('.');
        assert.equal(api.upperCase('i'), 'I');
        assert.equal(api.titleCase('istanbul'), 'Istanbul');
        assert.equal(api.lowerCase('I'), 'i');
        assert.equal(api.upperCase('i', {locale:'tr'}), 'İ');
    `
    ],
    {
      cwd: require('node:path').resolve(__dirname, '..'),
      encoding: 'utf8',
      env: { ...process.env, LANG: 'tr_TR.UTF-8', LC_ALL: 'tr_TR.UTF-8' }
    }
  );

  assert.equal(result.status, 0, result.stderr);
});
