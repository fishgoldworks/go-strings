'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const names = ['camelCase', 'pascalCase', 'snakeCase', 'upperSnakeCase', 'kebabCase', 'titleCase', 'titleKebabCase'];
const normal = ['helloWorld', 'HelloWorld', 'hello_world', 'HELLO_WORLD', 'hello-world', 'Hello World', 'Hello-World'];

for (const input of [
  'hello world',
  'HelloWorld',
  'helloWorld',
  'HELLO_WORLD',
  'hello-world',
  'Hello-World',
  'hello  world',
  'hello\tworld',
  'hello\nworld',
  'hello\u2003world',
  'hello\u2009world',
  'hello___world',
  'hello---world',
  'hello _- world'
]) {
  names.forEach((name, i) =>
    test(`${name} normalizes ${JSON.stringify(input)}`, () => assert.equal(api[name](input), normal[i]))
  );
}

const rows = [
  [
    'XMLHttpRequest',
    [
      'xmlHttpRequest',
      'XmlHttpRequest',
      'xml_http_request',
      'XML_HTTP_REQUEST',
      'xml-http-request',
      'Xml Http Request',
      'Xml-Http-Request'
    ]
  ],
  [
    'getHTTPResponse',
    [
      'getHttpResponse',
      'GetHttpResponse',
      'get_http_response',
      'GET_HTTP_RESPONSE',
      'get-http-response',
      'Get Http Response',
      'Get-Http-Response'
    ]
  ],
  [
    'HTTPServerURL',
    [
      'httpServerUrl',
      'HttpServerUrl',
      'http_server_url',
      'HTTP_SERVER_URL',
      'http-server-url',
      'Http Server Url',
      'Http-Server-Url'
    ]
  ],
  [
    'hello_world-again',
    [
      'helloWorldAgain',
      'HelloWorldAgain',
      'hello_world_again',
      'HELLO_WORLD_AGAIN',
      'hello-world-again',
      'Hello World Again',
      'Hello-World-Again'
    ]
  ],
  [
    'version2Value',
    [
      'version2Value',
      'Version2Value',
      'version2_value',
      'VERSION2_VALUE',
      'version2-value',
      'Version2 Value',
      'Version2-Value'
    ]
  ],
  ['foo123bar', ['foo123bar', 'Foo123bar', 'foo123bar', 'FOO123BAR', 'foo123bar', 'Foo123bar', 'Foo123bar']],
  [
    ' hello world ',
    [
      ' helloWorld ',
      ' HelloWorld ',
      ' hello_world ',
      ' HELLO_WORLD ',
      ' hello-world ',
      ' Hello World ',
      ' Hello-World '
    ]
  ],
  [
    '__hello world--',
    [
      '__helloWorld--',
      '__HelloWorld--',
      '__hello_world--',
      '__HELLO_WORLD--',
      '__hello-world--',
      '__Hello World--',
      '__Hello-World--'
    ]
  ],
  [
    'hello, world!',
    [
      'hello, World!',
      'Hello, World!',
      'hello, world!',
      'HELLO, WORLD!',
      'hello, world!',
      'Hello, World!',
      'Hello, World!'
    ]
  ],
  ['déjà vu', ['déjàVu', 'DéjàVu', 'déjà_vu', 'DÉJÀ_VU', 'déjà-vu', 'Déjà Vu', 'Déjà-Vu']],
  ['mañana', ['mañana', 'Mañana', 'mañana', 'MAÑANA', 'mañana', 'Mañana', 'Mañana']],
  [
    'e\u0301cole',
    ['e\u0301cole', 'E\u0301cole', 'e\u0301cole', 'E\u0301COLE', 'e\u0301cole', 'E\u0301cole', 'E\u0301cole']
  ],
  [
    'e\u0301Cole',
    ['e\u0301Cole', 'E\u0301Cole', 'e\u0301_cole', 'E\u0301_COLE', 'e\u0301-cole', 'E\u0301 Cole', 'E\u0301-Cole']
  ],
  ['𐐨Value', ['𐐨Value', '𐐀Value', '𐐨_value', '𐐀_VALUE', '𐐨-value', '𐐀 Value', '𐐀-Value']],
  ["don't stop", ["don'tStop", "Don'tStop", "don't_stop", "DON'T_STOP", "don't-stop", "Don't Stop", "Don't-Stop"]],
  [
    'hello💖world',
    ['hello💖World', 'Hello💖World', 'hello💖world', 'HELLO💖WORLD', 'hello💖world', 'Hello💖World', 'Hello💖World']
  ],
  ['안녕 세계', ['안녕세계', '안녕세계', '안녕_세계', '안녕_세계', '안녕-세계', '안녕 세계', '안녕-세계']]
];

for (const [input, expected] of rows) {
  names.forEach((name, i) =>
    test(`${name}: ${JSON.stringify(input)}`, () => assert.equal(api[name](input), expected[i]))
  );
}

for (const name of names) {
  for (const input of ['', [], [''], ['', '']]) {
    test(`${name} accepts empty input ${JSON.stringify(input)}`, () => assert.equal(api[name](input), ''));
  }

  test(`${name} preserves whitespace/punctuation-only input`, () => {
    assert.equal(api[name](' \t\u2009_-!?\ud800❤️'), ' \t\u2009_-!?\ud800❤️');
  });

  test(`${name} accepts frozen fragment arrays without mutation`, () => {
    const value = Object.freeze(['hello', '', 'world']);

    assert.equal(api[name](value), normal[names.indexOf(name)]);
    assert.deepEqual(value, ['hello', '', 'world']);
  });

  test(`${name} handles punctuation and whitespace array fragments`, () => {
    assert.equal(api[name](['hello', ', ', 'world']), api[name]('hello, world'));
    assert.equal(api[name](['hello', '_', '-', '\t', 'world']), normal[names.indexOf(name)]);
  });
  for (const [i, input] of [
    undefined,
    null,
    42,
    {},
    new String('x'),
    ['hello', 42],
    ['hello', null],
    ['hello', undefined],
    Array(2),
    [['nested']],
    ['ok', Symbol('x')]
  ].entries()) {
    test(`${name} rejects invalid input/element ${i}`, () => assert.throws(() => api[name](input), TypeError));
  }

  for (const [i, hint] of [null, 42, { unexpected: true }, [], Symbol('x')].entries()) {
    test(`${name} rejects invalid source/options argument ${i} even for empty input`, () =>
      assert.throws(() => api[name]('', hint), TypeError));
  }

  for (const hint of ['', 'invalid', 'toString', '__proto__']) {
    test(`${name} rejects unknown source hint ${hint}`, () => assert.throws(() => api[name]([], hint), RangeError));
  }
}

test('all supported hints normalize delimiters, including uppercase snake', () => {
  for (const hint of Object.values(api.CASES)) {
    assert.equal(api.kebabCase('HELLO_WORLD', hint), 'hello-world', hint);
  }
});

test('source hints deliberately control ambiguous capitalization boundaries', () => {
  assert.equal(api.kebabCase('iPhone Charger'), 'i-phone-charger');
  assert.equal(api.kebabCase('iPhone Charger', api.CASES.TITLE), 'iphone-charger');
  assert.equal(api.kebabCase('XMLHttpRequest', api.CASES.PASCAL), 'xml-http-request');
  assert.equal(api.kebabCase('XMLHttpRequest', api.CASES.MIXED), 'xml-http-request');
});

test('all conversions handle leading punctuation without miscounting camel words', () => {
  assert.equal(api.camelCase(' (hello world)'), ' (helloWorld)');
  assert.equal(api.camelCase(['', ' ', 'hello', 'world']), ' helloWorld');
});

test('numbers attach to the previous word; a following uppercase character starts a word', () => {
  assert.equal(api.snakeCase('HTTP2Server'), 'http2_server');
  assert.equal(api.snakeCase('abc123def'), 'abc123def');
  assert.equal(api.snakeCase('123Hello'), '123_hello');
  assert.equal(api.snakeCase('hello١World'), 'hello١_world');
});

test('title conversion preserves contextual lowercase mappings', () => {
  assert.equal(api.titleCase('ΟΣ ΚΟΣΜΟΣ'), 'Ος Κοσμος');
});
