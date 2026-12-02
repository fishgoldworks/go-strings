'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');

const converters = [
  'camelCase',
  'pascalCase',
  'snakeCase',
  'upperSnakeCase',
  'kebabCase',
  'titleCase',
  'titleKebabCase'
];

for (const name of converters) {
  test(`${name}: empty options preserve all existing defaults`, () => {
    for (const value of ['', ' hello, WORLD! ', 'XMLHttpRequest', "don't Panic", ['OAuth', 'Token']]) {
      assert.equal(api[name](value, {}), api[name](value));
    }
  });

  test(`${name}: source hints map to explicit splitCase options`, () => {
    for (const hint of Object.values(api.CASES)) {
      const splitCase = ['camel', 'pascal', 'mixed'].includes(hint);

      assert.equal(api[name]('OAuthHTTP2Token', hint), api[name]('OAuthHTTP2Token', { splitCase }));
    }
  });

  test(`${name}: options and frozen fragments are not mutated`, () => {
    const value = Object.freeze(['OAuth', '', 'Token']);
    const options = Object.freeze({ splitCase: false, mode: 'normalize' });

    api[name](value, options);
    assert.deepEqual(value, ['OAuth', '', 'Token']);
    assert.deepEqual(options, { splitCase: false, mode: 'normalize' });
  });
}

for (const [name, value, options, expected] of [
  ['camelCase', 'user.email', { mode: 'normalize' }, 'userEmail'],
  ['kebabCase', '  Customer.Email Address!  ', { mode: 'normalize' }, 'customer-email-address'],
  ['snakeCase', 'Request (HTTP) Status', { mode: 'normalize' }, 'request_http_status'],
  ['snakeCase', 'user😀—email', { mode: 'normalize' }, 'user_email'],
  ['snakeCase', ' -_😀!? ', { mode: 'normalize' }, ''],
  ['titleCase', '...hello_world!!!', { mode: 'normalize' }, 'Hello World'],
  ['camelCase', "don't panic", { mode: 'normalize' }, 'dontPanic'],
  ['kebabCase', 'l’été à Paris', { mode: 'normalize' }, 'lété-à-paris'],
  ['snakeCase', ['OAuth', 'Token'], { splitCase: false }, 'oauth_token'],
  ['snakeCase', 'version2Value', { splitNumbers: true }, 'version_2_value'],
  ['snakeCase', 'sha256Hash', { splitNumbers: true }, 'sha_256_hash'],
  ['snakeCase', 'foo2bar', { splitNumbers: true }, 'foo_2_bar'],
  ['snakeCase', '版本2名称', { splitNumbers: true }, '版本_2_名称'],
  ['snakeCase', 'a１２b', { splitNumbers: true }, 'a_１２_b'],
  ['snakeCase', 'e\u03012b', { splitNumbers: true }, 'e\u0301_2_b'],
  ['snakeCase', 'version2Value', { splitCase: false, splitNumbers: true }, 'version_2_value'],
  ['snakeCase', 'OAuthHTTP2Token', { splitCase: false }, 'oauthhttp2token'],
  ['camelCase', 'user.email', { mode: 'preserve' }, 'user.Email'],
  ['snakeCase', ' hello_world! ', { mode: 'preserve' }, ' hello_world! ']
]) {
  test(`${name} ${JSON.stringify(value)} ${JSON.stringify(options)}`, () => {
    assert.equal(api[name](value, options), expected);
  });
}

for (const options of [null, 2, true, [], new Date(), new String('title'), () => {}]) {
  test(`invalid options container ${String(options)}`, () =>
    assert.throws(() => api.snakeCase('', options), TypeError));
}

for (const options of [{ mode: 'strip' }, { mode: '' }]) {
  test(`invalid mode ${JSON.stringify(options)}`, () => assert.throws(() => api.snakeCase('', options), RangeError));
}

for (const options of [
  { mode: 1 },
  { splitCase: 0 },
  { splitNumbers: 'yes' },
  { mod: 'normalize' },
  { locale: null },
  { locale: [] },
  { locale: ['tr', 1] },
  { [Symbol('option')]: 1 }
]) {
  test(`invalid option fields ${Reflect.ownKeys(options).map(String).join(',')}`, () =>
    assert.throws(() => api.snakeCase('', options), TypeError));
}

test('option values are read once and inherited settings ignored', () => {
  let reads = 0;
  const options = {
    get splitCase() {
      reads++;

      return false;
    }
  };

  assert.equal(api.snakeCase('OAuth', options), 'oauth');
  assert.equal(reads, 1);
  const inherited = Object.create({ mode: 'normalize' });

  assert.equal(api.snakeCase('user.email', inherited), 'user.email');
});

test('null-prototype and cross-realm options work', () => {
  const options = Object.assign(Object.create(null), { mode: 'normalize' });

  assert.equal(api.camelCase('user.email', options), 'userEmail');
  const foreign = require('node:vm').runInNewContext('({mode: "normalize"})');

  assert.equal(api.camelCase('user.email', foreign), 'userEmail');
});

test('undefined fields use defaults without treating them as real options', () => {
  assert.equal(
    api.snakeCase('XMLHttpRequest', { mode: undefined, splitCase: undefined, locale: undefined }),
    'xml_http_request'
  );
  assert.equal(api.sentenceCase('HelloWorld', { splitWords: undefined, splitCase: undefined }), 'Helloworld');
});

test('sparse locale arrays are rejected, not silently defaulted', () => {
  assert.throws(() => api.titleCase('', { locale: Array(1) }), TypeError);
});

test('caller getter errors propagate and configuration is read only once', () => {
  const error = new Error('caller configuration');

  assert.throws(
    () =>
      api.snakeCase('', {
        get mode() {
          throw error;
        }
      }),
    (value) => value === error
  );
  let reads = 0;
  const locale = [];

  Object.defineProperty(locale, 0, {
    get() {
      reads++;

      return 'tr';
    }
  });
  assert.equal(api.lowerCase('I', { locale }), 'ı');
  assert.equal(reads, 1);
});

test('unknown options remain errors even when their value is undefined', () => {
  assert.throws(() => api.camelCase('', { unknowable: undefined }), TypeError);
  assert.throws(() => api.camelCase('', Object.create(null, { hidden: { value: true } })), TypeError);
});
