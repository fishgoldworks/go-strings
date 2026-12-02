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

suite('#toCamelCase', function () {
  var toCamelCase = Strings.toCamelCase;

  test('normal', function () {
    assertEquals(toCamelCase(''), '');
    assertEquals(toCamelCase('HELLO'), 'hello');
    assertEquals(toCamelCase('HelloWorld'), 'helloWorld');
    assertEquals(toCamelCase('HELLO, WORLD'), 'hello, World');
  });
});
