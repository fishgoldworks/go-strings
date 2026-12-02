'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { validateDocumentation } = require('../scripts/test-doc-examples.js');

test('README and full API reference cover public functions and contain verifiable result/error annotations', (t) => {
  const result = validateDocumentation();

  assert.equal(result.functions, 45);
  assert.equal(result.constants, 1);
  assert.ok(result.examples >= 60);
  assert.ok(result.errorExamples >= 3);
  t.diagnostic(JSON.stringify(result));
});
