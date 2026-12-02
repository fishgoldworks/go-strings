'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');

function withCallOverride(fn, replacement, action) {
  const descriptor = Object.getOwnPropertyDescriptor(fn, 'call');

  Object.defineProperty(fn, 'call', { configurable: true, writable: true, value: replacement });
  try {
    return action();
  } finally {
    if (descriptor === undefined) delete fn.call;
    else Object.defineProperty(fn, 'call', descriptor);
  }
}

test('intrinsic safety: boxed-string validation invokes the captured intrinsic independently of its mutable .call property', () => {
  withCallOverride(
    String.prototype.valueOf,
    () => 'hijacked',
    () => {
      assert.equal(S.indexOf(new String('abc'), 'b'), 1);
      assert.equal(S.contains('abc', new String('b')), true);
    }
  );
});

test('intrinsic safety: regex normalization invokes captured source and flag getters independently of mutable .call properties', () => {
  const sourceGet = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source').get;
  const ignoreCaseGet = Object.getOwnPropertyDescriptor(RegExp.prototype, 'ignoreCase').get;

  withCallOverride(
    sourceGet,
    () => 'z',
    () => {
      assert.deepEqual(S.search('abc', /b/), { index: 1, value: 'b' });
    }
  );
  withCallOverride(
    ignoreCaseGet,
    () => false,
    () => {
      assert.deepEqual(S.search('A', /a/i), { index: 0, value: 'A' });
    }
  );
});

test('intrinsic safety: regex scanning invokes captured exec independently of its mutable .call property', () => {
  withCallOverride(
    RegExp.prototype.exec,
    () => Object.assign(['hijacked'], { index: 0 }),
    () => {
      assert.deepEqual(S.search('abc', /b/), { index: 1, value: 'b' });
      assert.deepEqual(S.searchAll('ababa', /b/), [
        { index: 1, value: 'b' },
        { index: 3, value: 'b' }
      ]);
    }
  );
});

test('intrinsic safety: options validation invokes captured Object.prototype.toString independently of its mutable .call property', () => {
  withCallOverride(
    Object.prototype.toString,
    () => '[object Date]',
    () => {
      let replaced;
      let truncated;

      assert.doesNotThrow(() => {
        replaced = S.replace('abc', 'b', 'X', {});
      });
      assert.doesNotThrow(() => {
        truncated = S.truncate('hello world', 6, { suffix: '…' });
      });
      assert.equal(replaced, 'aXc');
      assert.equal(truncated, 'hello…');
    }
  );
});

test('casing intrinsic safety: options tag checks ignore a shadowed call property', async () => {
  for (const api of [S, await import('../package/esm/index.mjs')]) {
    withCallOverride(
      Object.prototype.toString,
      () => '[object Date]',
      () => {
        assert.throws(() => api.snakeCase('', []), TypeError);
        assert.equal(api.snakeCase('Alpha.Beta', { mode: 'normalize' }), 'alpha_beta');
        assert.equal(api.convertCase('Alpha.Beta', api.CASES.SNAKE, { mode: 'normalize' }), 'alpha_beta');
      }
    );
  }
});

test('casing intrinsic safety: options ownership ignores a shadowed call property', async () => {
  for (const api of [S, await import('../package/esm/index.mjs')]) {
    const settings = { mode: 'normalize' };
    const options = new Proxy(settings, { ownKeys: () => ['mode', 'extra'] });

    withCallOverride(
      Object.prototype.hasOwnProperty,
      () => true,
      () => {
        assert.throws(() => api.snakeCase('', { extra: undefined }), TypeError);
        assert.equal(api.snakeCase('Alpha.Beta', options), 'alpha_beta');
      }
    );
  }
});

test('casing intrinsic safety: locale ownership ignores a shadowed call property', async () => {
  for (const api of [S, await import('../package/esm/index.mjs')]) {
    const locale = ['tr'];

    locale.length = 2;
    Object.setPrototypeOf(locale, Object.assign(Object.create(Array.prototype), { 1: 'en' }));
    withCallOverride(
      Object.prototype.hasOwnProperty,
      () => true,
      () => {
        assert.equal(api.upperCase('i', { locale: ['tr', 'en'] }), 'İ');
        assert.throws(() => api.upperCase('i', { locale }), { name: 'TypeError', message: /sparse/ });
      }
    );
  }
});

test('casing intrinsic safety: fragment ownership ignores a shadowed call property', async () => {
  for (const api of [S, await import('../package/esm/index.mjs')]) {
    const fragments = ['alpha'];

    fragments.length = 2;
    Object.setPrototypeOf(fragments, Object.assign(Object.create(Array.prototype), { 1: 'beta' }));
    withCallOverride(
      Object.prototype.hasOwnProperty,
      () => true,
      () => {
        assert.deepEqual(api.splitWords(['alpha', 'beta']), ['alpha', 'beta']);
        assert.throws(() => api.splitWords(fragments), { name: 'TypeError', message: /sparse/ });
      }
    );
  }
});
