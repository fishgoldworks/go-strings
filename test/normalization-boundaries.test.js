'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const S = require('..');
const publicCases = require('./fixtures/public-cases.json');
const esm = import(pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href);
const arrayNames = ['searchAll', 'findAll', 'count', 'removeAll', 'replaceAll', 'replaceMany'];
const expected = {
  searchAll: [
    { index: 0, value: 'a' },
    { index: 1, value: 'b' }
  ],
  findAll: ['a', 'b'],
  count: 2,
  removeAll: '',
  replaceAll: 'XX',
  replaceMany: 'XX'
};

async function forApis(action) {
  for (const api of [S, await esm]) action(api);
}

function item(name, target, callback) {
  return name === 'replaceMany' ? { target, replacement: callback } : target;
}

function invoke(api, name, input, values, callback = () => 'X', options) {
  if (name === 'replaceMany') {
    return api[name](input, values, options);
  }

  if (name === 'replaceAll') {
    return api[name](input, values, callback, options);
  }

  return api[name](input, values, options);
}

function throwsExactly(action, failure) {
  let caught = false;

  try {
    action();
  } catch (error) {
    caught = true;
    assert.equal(error, failure);
  }

  assert.equal(caught, true, 'the original thrown value must propagate');
}

test('normalization: genuine strings retain their brand with a null prototype', async () => {
  await forApis((api) => {
    for (const [name, [args, result]] of Object.entries(publicCases)) {
      const input = Object.freeze(Object.setPrototypeOf(new String(args[0]), null));

      assert.deepEqual(api[name](input, ...args.slice(1)), result, name);
    }

    const target = Object.freeze(Object.setPrototypeOf(new String('b'), null));

    assert.equal(api.indexOf('abc', target), 1);
    assert.deepEqual(api.search('abc', target), { index: 1, value: 'b' });
    assert.equal(api.replaceAll('abc', [target], 'X'), 'aXc');
  });
});

test('normalization: prototype-less regexes keep intrinsic matching flags and caller state', async () => {
  await forApis((api) => {
    const pattern = Object.setPrototypeOf(/a/gi, null);
    const state = Object.freeze({ valueOf: () => assert.fail('lastIndex must not be coerced') });

    pattern.lastIndex = state;
    Object.freeze(pattern);
    assert.deepEqual(api.searchAll('A a', pattern), [
      { index: 0, value: 'A' },
      { index: 2, value: 'a' }
    ]);
    assert.equal(api.replaceAll('A a', pattern, 'X'), 'X X');
    assert.equal(pattern.lastIndex, state);
  });
});

test('normalization: dense own arrays do not use caller iteration or transformation methods', async () => {
  await forApis((api) => {
    for (const name of arrayNames) {
      const callback = () => 'X';
      const values = [item(name, 'a', callback), item(name, 'b', callback)];

      for (const key of ['constructor', 'map', 'slice', 'hasOwnProperty', Symbol.iterator]) {
        Object.defineProperty(values, key, { get: () => assert.fail(`unexpected access: ${String(key)}`) });
      }

      // Non-enumerable own indices are still valid dense entries.
      Object.defineProperty(values, '1', { enumerable: false });
      Object.freeze(values);
      assert.deepEqual(invoke(api, name, 'ab', values, callback), expected[name], name);
    }
  });
});

test('normalization: own-entry inspection errors propagate before entry reads or callbacks', async () => {
  await forApis((api) => {
    for (const name of arrayNames) {
      for (const failure of [new Error('descriptor failure'), undefined, null, false, 0, '', Symbol('failure')]) {
        let secondRead = false;
        let calls = 0;
        const callback = () => {
          calls++;

          return 'X';
        };

        const values = new Proxy([item(name, 'a', callback), item(name, 'b', callback)], {
          getOwnPropertyDescriptor(target, key) {
            if (key === '1') throw failure;

            return Reflect.getOwnPropertyDescriptor(target, key);
          },
          get(target, key, receiver) {
            if (key === '1') secondRead = true;

            return Reflect.get(target, key, receiver);
          }
        });

        throwsExactly(() => invoke(api, name, 'ab', values, callback), failure);
        assert.equal(secondRead, false);
        assert.equal(calls, 0);
      }
    }
  });
});

test('normalization: entries appended by an accessor stay outside the captured array length', async () => {
  await forApis((api) => {
    for (const name of arrayNames) {
      let reads = 0;
      let calls = 0;
      const callback = () => {
        calls++;

        return 'X';
      };

      const values = [item(name, 'a', callback), item(name, 'b', callback)];

      Object.defineProperty(values, 0, {
        get() {
          reads++;
          values.push(null); // Invalid, but added after the length snapshot.

          return item(name, 'a', callback);
        }
      });
      assert.deepEqual(invoke(api, name, 'ab', values, callback), expected[name], name);
      assert.equal(reads, 1);
      assert.equal(calls, name.startsWith('replace') ? 2 : 0);
      assert.equal(values.length, 3);
    }
  });
});

test('normalization: deletion during validation cannot turn an inherited entry into an own target', async () => {
  await forApis((api) => {
    for (const name of arrayNames) {
      let calls = 0;
      const callback = () => {
        calls++;

        return 'X';
      };

      const values = [item(name, 'a', callback), item(name, 'b', callback)];

      Object.setPrototypeOf(values, { 1: item(name, 'b', callback) });
      Object.defineProperty(values, 0, {
        get() {
          delete values[1];

          return item(name, 'a', callback);
        }
      });
      assert.throws(() => invoke(api, name, 'ab', values, callback), {
        name: 'TypeError',
        message: name === 'replaceMany' ? /rules\[1\] must be present/ : /target\[1\] must be present/
      });
      assert.equal(calls, 0);
    }
  });
});

test('normalization: invalid primary input is rejected before target-array or rule-array access', async () => {
  await forApis((api) => {
    for (const name of arrayNames) {
      const values = new Proxy([], { get: () => assert.fail('array read before input validation') });
      const input = { toString: () => assert.fail('input must not be coerced') };

      assert.throws(() => invoke(api, name, input, values), { name: 'TypeError', message: /str/ });
    }
  });
});

test('normalization: regex snapshots precede later array-entry getters', async () => {
  await forApis((api) => {
    const results = {
      searchAll: [
        { index: 0, value: 'A' },
        { index: 1, value: 'a' },
        { index: 3, value: 'b' }
      ],
      findAll: ['A', 'a', 'b'],
      count: 3,
      removeAll: ' ',
      replaceAll: 'XX X',
      replaceMany: 'XX X'
    };

    for (const name of arrayNames) {
      const pattern = /a/gi;
      const callback = () => 'X';
      const values = [item(name, pattern, callback), item(name, 'b', callback)];

      Object.defineProperty(values, 1, {
        get() {
          // Test-only legacy API lets us change native source/flags after the snapshot.
          pattern.compile('b', 'g');
          pattern.lastIndex = 37;

          return item(name, 'b', callback);
        }
      });
      assert.deepEqual(invoke(api, name, 'Aa b', values, callback), results[name], name);
      assert.equal(pattern.lastIndex, 37);
      assert.equal(api.count('Aa b', pattern), 1, 'a later call must use the now-changed pattern');
    }
  });
});

test('normalization: regex snapshots precede replacement-option getters', async () => {
  await forApis((api) => {
    const results = { replace: 'Xa b', replaceAll: 'XX b', replaceLast: 'AX b', replaceMany: 'XX b' };

    for (const [name, result] of Object.entries(results)) {
      const pattern = /a/gi;
      const options = {
        get includeCaptures() {
          pattern.compile('b', 'g');
          pattern.lastIndex = 37;

          return false;
        }
      };
      const output =
        name === 'replaceMany'
          ? api[name]('Aa b', [{ target: pattern, replacement: 'X' }], options)
          : api[name]('Aa b', pattern, 'X', options);

      assert.equal(output, result, name);
      assert.equal(pattern.lastIndex, 37);
      assert.equal(api.replaceAll('Aa b', pattern, 'X'), 'Aa X');
    }
  });
});

test('normalization: own-entry checks ignore the captured intrinsic mutable call property', async () => {
  // Both module formats load before patching an intrinsic, and restoration is synchronous.
  const apis = [S, await esm];
  const own = Object.prototype.hasOwnProperty;
  const descriptor = Object.getOwnPropertyDescriptor(own, 'call');

  Object.defineProperty(own, 'call', { configurable: true, get: () => assert.fail('mutable call read') });
  try {
    for (const api of apis) {
      assert.equal(api.replaceAll('ab', ['a', 'b'], 'X'), 'XX');
      const rule = Object.assign(Object.create(null), { target: 'a', replacement: 'X' });

      assert.equal(api.replaceMany('ab', [rule]), 'Xb');
      assert.throws(() => api.searchAll('ab', Object.setPrototypeOf(Array(1), { 0: 'a' })), TypeError);
    }
  } finally {
    if (descriptor === undefined) delete own.call;
    else Object.defineProperty(own, 'call', descriptor);
  }
});
