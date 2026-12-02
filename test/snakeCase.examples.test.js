'use strict';

const assert = require('node:assert/strict');
const { suite, test } = require('node:test');
const assertEquals = assert.strictEqual;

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

suite('#toSnakeCase', function () {
  var toSnakeCase = Strings.toSnakeCase;

  test('normal', function () {
    assertEquals(toSnakeCase(''), '');
    assertEquals(toSnakeCase('hello'), 'hello');
    assertEquals(toSnakeCase('Hello World'), 'hello_world');
    assertEquals(toSnakeCase(' Hello, World '), ' hello, world ');
  });
});
