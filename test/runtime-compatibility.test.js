'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('..');

test('equal-span target captures retain input priority beyond unstable-sort thresholds', () => {
  const targets = [/(a)/, /a()/, /(?:a)/, /(a)/, /a()/, /(?:a)/, /(a)/, /a()/, /(?:a)/, /(a)/, /a()/, /(?:a)/];

  assert.equal(
    S.replaceAll('a'.repeat(15), targets, (v, i, s, meta) => meta.captures[0], { includeCaptures: true }),
    'a'.repeat(15)
  );
});
