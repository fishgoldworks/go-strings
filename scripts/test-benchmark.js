'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const workloads = require('../benchmarks/workloads');
const strings = require('../index');

test('casing measurements cover representative families with fixed expected results', () => {
  const expected = new Map([
    ['casing/camel-identifiers', 'getHttpResponse'],
    ['casing/snake-acronyms', 'xml_http_request'],
    ['casing/kebab-normalize', 'customer-email-address'],
    ['casing/title-acronyms', 'HTTP Server Response'],
    ['casing/split-unicode', ['Éclair', 'HTTP', 'Status', '東京', '42', 'Server']],
    ['casing/sentence-words', 'Hello world'],
    ['casing/locale-turkish', 'İSTANBUL İZMİR'],
    ['casing/camel-fragments', 'customerHTTPStatus'],
    ['casing/detect-snake', 'snake'],
    ['casing/dispatch-upper-snake', 'CUSTOMER_HTTP_STATUS'],
    ['casing/long-ascii', Array(1024).fill('http_server_42_response').join('_')],
    ['casing/long-unicode', Array(512).fill('éclair_http_東京_42_server').join('_')]
  ]);
  const selected = new Map([...workloads(strings)].filter(([name]) => name.startsWith('casing/')));

  assert.deepEqual([...selected.keys()], [...expected.keys()], 'Keep each merged casing family selectable');
  for (const [name, result] of expected) {
    assert.deepEqual(selected.get(name)(), result, name);
    assert.deepEqual(selected.get(name)(), result, name + ' repeated call');
  }
});
