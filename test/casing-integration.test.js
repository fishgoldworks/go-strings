'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const strings = require('..');

test('editing and casing compose through the same public API', () => {
  const name = strings.removePrefix('APP_USER_PROFILE', 'APP_');

  assert.equal(strings.camelCase(name), 'userProfile');
  assert.equal(strings.snakeCase(name), 'user_profile');
  assert.equal(strings.kebabCase(name), 'user-profile');
  const base = strings.removeSuffix('CustomerProfile.csv', '.csv');

  assert.equal(strings.append(strings.kebabCase(base), '.json'), 'customer-profile.json');
  assert.equal(strings.titleCase(base), 'Customer Profile');
});

test('casing preserves primitive-only inputs and explicit word normalization', () => {
  assert.equal(typeof strings.camelCase, 'function');
  assert.equal(strings.removePrefix(new String('APP_USER_PROFILE'), 'APP_'), 'USER_PROFILE');
  assert.throws(() => strings.camelCase(new String('USER_PROFILE')), TypeError);
  assert.equal(strings.camelCase(' user.email '), ' user.Email ');
  assert.equal(strings.camelCase(' user.email ', { mode: 'normalize' }), 'userEmail');
  assert.equal(strings.camelCase(['user', 'profile']), 'userProfile');
  assert.throws(() => strings.camelCase(['user', , 'profile']), TypeError);
});

test('casing distinguishes letter mappings, word conversions and runtime dispatch', () => {
  assert.equal(typeof strings.lowerCase, 'function');
  assert.equal(strings.lowerCase('HTTPStatusCode'), 'httpstatuscode');
  assert.equal(strings.noCase('HTTPStatusCode'), 'http status code');
  assert.deepEqual(strings.splitWords('XMLHttpRequest'), ['XML', 'Http', 'Request']);
  assert.equal(strings.convertCase('HTTPStatusCode', strings.CASES.UPPER_SNAKE), 'HTTP_STATUS_CODE');
  assert.equal(strings.caseOf('user_profile'), strings.CASES.SNAKE);
  assert.equal(Object.isFrozen(strings.CASES), true);
});
