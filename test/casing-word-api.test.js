'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');

for (const [value, options, expected] of [
  ['customerHTTPStatus', undefined, ['customer', 'HTTP', 'Status']],
  ['XMLHttpRequest', undefined, ['XML', 'Http', 'Request']],
  [" don't panic! ", undefined, ["don't", 'panic']],
  ['l’été', undefined, ['l’été']],
  ['e\u0301cole_𐐨Value', undefined, ['e\u0301cole', '𐐨', 'Value']],
  ['😀_!!!', undefined, []],
  ['', undefined, []],
  [[], undefined, []],
  [['', ''], undefined, []],
  [['OAuth', 'Token'], { splitCase: false }, ['OAuth', 'Token']],
  [['hello', 'world'], undefined, ['hello', 'world']],
  ['version2Value', { splitNumbers: true }, ['version', '2', 'Value']],
  ['OAuth2Token', { splitCase: false, splitNumbers: true }, ['OAuth', '2', 'Token']]
]) {
  test(`splitWords ${JSON.stringify(value)} ${JSON.stringify(options)}`, () => {
    assert.equal(typeof api.splitWords, 'function');
    assert.deepEqual(api.splitWords(value, options), expected);
  });
}

test('splitWords returns fresh arrays and does not reuse caller input', () => {
  const input = Object.freeze(['hello', 'world']);
  const one = api.splitWords(input);
  const two = api.splitWords(input);

  assert.notEqual(one, input);
  assert.notEqual(one, two);
  one[0] = 'changed';
  assert.equal(two[0], 'hello');
});
for (const [value, options, expected] of [
  ['customerSupportEmail', undefined, 'customer support email'],
  ['HTTPStatusCode', undefined, 'http status code'],
  ['customerSupportEmail', api.CASES.LOWER, 'customersupportemail'],
  ['  customerSupportEmail!  ', undefined, '  customer support email!  '],
  ['  customer.Support!  ', { mode: 'normalize' }, 'customer support'],
  [['OAuth', 'Token'], { splitCase: false }, 'oauth token'],
  ['sha256Hash', { splitNumbers: true }, 'sha 256 hash'],
  [[], undefined, '']
]) {
  test(`noCase ${JSON.stringify(value)}`, () => {
    assert.equal(typeof api.noCase, 'function');
    assert.equal(api.noCase(value, options), expected);
    assert.equal(api.convertCase(value, api.CASES.NO, options), expected);
  });
}

for (const name of ['noCase', 'splitWords']) {
  for (const value of [undefined, null, 2, {}, ['a', null], [undefined], Array(2), new String('abc')]) {
    test(`${name}: rejects invalid input ${String(value)}`, () => {
      assert.equal(typeof api[name], 'function');
      assert.throws(() => api[name](value), TypeError);
    });
  }
}

test('splitWords rejects irrelevant flags and legacy hints', () => {
  for (const options of ['title', { locale: 'tr' }, { mode: 'normalize' }, { preserveAcronyms: true }]) {
    assert.throws(() => api.splitWords('', options), TypeError);
  }
});

test('NO is a target, not a new heuristic detection result', () => {
  assert.equal(api.CASES.NO, 'no');
  assert.equal(api.caseOf('hello world'), api.CASES.LOWER);
  assert.equal(api.snakeCase('HelloWorld', api.CASES.NO), 'helloworld');
});

test('number splitting includes cased numeric Unicode characters', () => {
  assert.deepEqual(api.splitWords('AⅣB', { splitNumbers: true }), ['A', 'Ⅳ', 'B']);
  assert.deepEqual(api.splitWords('xⅱy', { splitNumbers: true }), ['x', 'ⅱ', 'y']);
  assert.deepEqual(api.splitWords('AⅣB'), ['AⅣB']);
});
