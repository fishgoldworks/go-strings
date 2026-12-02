'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');

for (const [name, target] of [
  ['lowerCase', api.CASES.LOWER],
  ['upperCase', api.CASES.UPPER],
  ['sentenceCase', api.CASES.SENTENCE]
]) {
  test(`convertCase ${target} preserves direct validation order`, () => {
    const directError = (() => {
      try {
        api[name]([], { mode: 'normalize' });
      } catch (error) {
        return error;
      }

      assert.fail('Direct converter unexpectedly accepted invalid arguments.');
    })();
    const dispatchedError = (() => {
      try {
        api.convertCase([], target, { mode: 'normalize' });
      } catch (error) {
        return error;
      }

      assert.fail('Dispatcher unexpectedly accepted invalid arguments.');
    })();

    assert.equal(dispatchedError.constructor, directError.constructor);
    assert.equal(dispatchedError.message, directError.message);
  });

  test(`convertCase ${target} does not hide caller option errors behind input validation`, () => {
    const expected = new Error(`${name} option getter`);
    const options = Object.create(null, {
      locale: {
        enumerable: true,
        get() {
          throw expected;
        }
      }
    });

    assert.throws(
      () => api[name]([], options),
      (error) => error === expected
    );
    assert.throws(
      () => api.convertCase([], target, options),
      (error) => error === expected
    );
  });
}
