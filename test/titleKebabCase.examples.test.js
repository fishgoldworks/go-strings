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

suite('#toTitleKebabCase', function () {
  var toTitleKebabCase = Strings.toTitleKebabCase;

  test('normal', function () {
    assertEquals(toTitleKebabCase(''), '');
    assertEquals(toTitleKebabCase('hello world'), 'Hello-World');
    assertEquals(toTitleKebabCase('HELLO_WORLD'), 'Hello-World');
  });
});
