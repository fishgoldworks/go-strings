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

suite('#toUpperCase', function () {
  var toUpperCase = Strings.toUpperCase;

  test('normal', function () {
    assertEquals(toUpperCase(''), '');
    assertEquals(toUpperCase('aB'), 'AB');
    assertEquals(toUpperCase('hello, world!'), 'HELLO, WORLD!');
  });
});
