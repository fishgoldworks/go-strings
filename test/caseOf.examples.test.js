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

suite('#caseOf', function () {
  var caseOf = Strings.caseOf;

  test('normal', function () {
    assertEquals(caseOf(''), null);
    assertEquals(caseOf('abc'), 'lower');
    assertEquals(caseOf('ABC'), 'upper');
    assertEquals(caseOf('hello world'), 'lower');
    assertEquals(caseOf('HELLO WORLD'), 'upper');
    assertEquals(caseOf('Hello World'), 'title');
    assertEquals(caseOf('Hello world'), 'sentence');
    assertEquals(caseOf('helloWorld'), 'camel');
    assertEquals(caseOf('hello_world'), 'snake');
    assertEquals(caseOf('hello-world'), 'kebab');

    assertEquals(caseOf('abcdefghijklmnopqrstuvwxyz'), 'lower');
    assertEquals(caseOf('ABCDEFGHIJKLMNOPQRSTUVWXYZ'), 'upper');
    assertEquals(caseOf('hello world bye now'), 'lower');
    assertEquals(caseOf('HELLO WORLD BYE NOW'), 'upper');
    assertEquals(caseOf('Hello World Bye Now'), 'title');
    assertEquals(caseOf('Hello world bye now'), 'sentence');
    assertEquals(caseOf('helloWorldByeNow'), 'camel');
    assertEquals(caseOf('hello_world_bye_now'), 'snake');
    assertEquals(caseOf('hello-world-bye-now'), 'kebab');

    assertEquals(caseOf('hello, world!'), 'lower');
    assertEquals(caseOf('HELLO, WORLD!'), 'upper');
    assertEquals(caseOf('Hello, World!'), 'title');
    assertEquals(caseOf('Hello, world!'), 'sentence');

    assertEquals(caseOf('hello123, world!'), 'lower');
    assertEquals(caseOf('HELLO123, WORLD!'), 'upper');
    assertEquals(caseOf('Hello123, World!'), 'title');
    assertEquals(caseOf('Hello123, world!'), 'sentence');
  });
});
