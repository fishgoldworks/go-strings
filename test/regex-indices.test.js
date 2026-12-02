'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const validate = require('../src/internal/validation');
const S = require('..');

test('regex indices: regex normalization drops the non-semantic indices flag', () => {
  const normalized = validate.target(/a/d);

  assert.equal(normalized.global, true);
  assert.equal(normalized.hasIndices, false);
  assert.equal(normalized.source, 'a');
});

test('regex indices: d-flag patterns preserve public matching and capture behavior', () => {
  assert.deepEqual(S.searchAll('a1 a2', /a(\d)/d), S.searchAll('a1 a2', /a(\d)/));
  const withIndices = S.replaceAll(
    'a1 a2',
    /a(\d)/d,
    (match, index, input, metadata) => `${metadata.captures[0]}@${index}`,
    { includeCaptures: true }
  );
  const withoutIndices = S.replaceAll(
    'a1 a2',
    /a(\d)/,
    (match, index, input, metadata) => `${metadata.captures[0]}@${index}`,
    { includeCaptures: true }
  );

  assert.equal(withIndices, withoutIndices);
});
