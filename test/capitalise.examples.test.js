'use strict';

const assert = require('node:assert/strict');
const { suite, test } = require('node:test');
const assertEquals = assert.strictEqual;
const assertError = (fn, value) => assert.throws(() => fn(value), TypeError);

const api = require('../index');
const Strings = {
  capitalize: api.capitalise,
  caseOf: api.caseOf,
  toCamelCase: api.camelCase,
  toKebabCase: api.kebabCase,
  toLowerCase: api.lowerCase,
  toPascalCase: api.pascalCase,
  toSentenceCase: api.sentenceCase,
  toSnakeCase: api.snakeCase,
  toTitleCase: api.titleCase,
  toTitleKebabCase: api.titleKebabCase,
  toUpperCase: api.upperCase
};

suite('#capitalize', function () {
  var capitalize = Strings.capitalize;

  test('normal', function () {
    assertEquals(capitalize(''), '');
    assertEquals(capitalize('abc'), 'Abc');
    assertEquals(capitalize('hello, world'), 'Hello, world');
    assertEquals(capitalize(' hello, world'), ' hello, world');
    assertEquals(capitalize('HELLO, WORLD'), 'HELLO, WORLD');
  });

  test('exception', function () {
    assertError(capitalize, null);
    assertError(capitalize, 1);
  });
});
