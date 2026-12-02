'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const S = require('..');

const args = {
  splitOnce: ['abc', 'b'],
  splitLast: ['abc', 'b'],
  append: ['abc', '!'],
  contains: ['abc', 'b'],
  count: ['abc', 'b'],
  find: ['abc', 'b'],
  findAll: ['abc', 'b'],
  findIndex: ['abc', 'b'],
  findLast: ['abc', 'b'],
  findLastIndex: ['abc', 'b'],
  indexOf: ['abc', 'b'],
  insert: ['abc', 1, '!'],
  lastIndexOf: ['abc', 'b'],
  remove: ['abc', 'b'],
  removeAll: ['abc', 'b'],
  removeLast: ['abc', 'b'],
  removeRange: ['abc', 1, 2],
  replace: ['abc', 'b', '!'],
  replaceAll: ['abc', 'b', '!'],
  replaceLast: ['abc', 'b', '!'],
  search: ['abc', 'b'],
  searchAll: ['abc', 'b'],
  searchLast: ['abc', 'b'],
  truncate: ['abc', 2]
};
const allOperations = new Set(['searchAll', 'findAll', 'count', 'removeAll', 'replaceAll']);
const literalOnly = new Set(['indexOf', 'lastIndexOf']);
const nonSearch = new Set(['append', 'insert', 'removeRange', 'truncate']);
const invalidInputs = [
  undefined,
  null,
  0,
  true,
  1n,
  Symbol('s'),
  [],
  {},
  () => {},
  new Number(1),
  { [Symbol.toStringTag]: 'String', toString: () => 'abc' },
  new Proxy(new String('abc'), {})
];

for (const [name, valid] of Object.entries(args)) {
  test(`${name}: rejects non-string inputs without coercing them`, () => {
    for (const input of invalidInputs) {
      assert.throws(() => S[name](input, ...valid.slice(1)), { name: 'TypeError', message: /str/ });
    }

    let called = false;

    assert.throws(
      () =>
        S[name](
          {
            toString() {
              called = true;

              return 'abc';
            }
          },
          ...valid.slice(1)
        ),
      TypeError
    );
    assert.equal(called, false);
  });

  test(`${name}: normalizes real boxed strings, including cross-realm inputs`, () => {
    const expected = S[name](...valid);

    for (const input of [new String('abc'), vm.runInNewContext('new String("abc")')]) {
      Object.defineProperty(input, 'toString', {
        value() {
          throw new Error('must not coerce');
        }
      });
      assert.deepEqual(S[name](input, ...valid.slice(1)), expected);
    }
  });
  if (nonSearch.has(name)) continue;
  test(`${name}: validates the target type and optional index even on empty input`, () => {
    const indexArg = name.startsWith('replace') ? 3 : 2;

    for (const target of [
      undefined,
      null,
      2,
      false,
      1n,
      Symbol('t'),
      {},
      () => {},
      {
        source: 'a',
        flags: 'g',
        exec() {
          throw new Error('not a real regex');
        }
      },
      RegExp.prototype
    ]) {
      const call = valid.slice();

      call[0] = '';
      call[1] = target;
      assert.throws(() => S[name](...call), { name: 'TypeError', message: /target/ });
    }

    for (const index of [
      null,
      '0',
      true,
      1n,
      new Number(1),
      ...(name.startsWith('replace') ? [] : [{}]),
      Symbol('i')
    ]) {
      const call = valid.slice();

      call[0] = '';
      call[indexArg] = index;
      assert.throws(() => S[name](...call), { name: 'TypeError', message: /fromIndex/ });
    }

    for (const index of [0.1, NaN, Infinity, -Infinity, Number.MAX_VALUE, Number.MIN_VALUE]) {
      const call = valid.slice();

      call[0] = '';
      call[indexArg] = index;
      assert.throws(() => S[name](...call), { name: 'RangeError', message: /fromIndex/ });
    }

    const boxedTarget = valid.slice();

    boxedTarget[1] = vm.runInNewContext('new String("b")');
    assert.deepEqual(S[name](...boxedTarget), S[name](...valid));
  });

  test(`${name}: enforces its documented scalar or multi-target scope`, () => {
    const call = valid.slice();

    if (!allOperations.has(name)) {
      for (const target of [[], ['b'], [['b']]]) {
        call[1] = target;
        assert.throws(() => S[name](...call), TypeError);
      }
    } else {
      for (const target of [[['b']], ['b', 1], [null], new Array(1)]) {
        call[1] = target;
        assert.throws(() => S[name](...call), { name: 'TypeError', message: /target\[/ });
      }

      call[1] = [];
      const expected = name === 'count' ? 0 : name === 'searchAll' || name === 'findAll' ? [] : valid[0];

      assert.deepEqual(S[name](...call), expected);
    }

    if (literalOnly.has(name)) {
      call[1] = /b/;
      assert.throws(() => S[name](...call), TypeError);
    }
  });
}

test('required integer arguments and the word-boundary flag are validated before early returns', () => {
  for (const value of [undefined, null, '0', true, 0n]) {
    assert.throws(() => S.insert('', value), TypeError);
    assert.throws(() => S.removeRange('', value), TypeError);
    assert.throws(() => S.truncate('', value), TypeError);
  }

  for (const value of [NaN, 1.5, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => S.insert('', value), RangeError);
    assert.throws(() => S.removeRange('', value), RangeError);
    assert.throws(() => S.removeRange('', 0, value), RangeError);
    assert.throws(() => S.truncate('', value), RangeError);
  }

  for (const value of [null, 0, 'true', new Boolean(true)]) {
    assert.throws(() => S.truncate('', 0, value), { name: 'TypeError', message: /avoidSlicingWord/ });
  }

  assert.throws(() => S.truncate('', -1), RangeError);
  assert.throws(() => S.removeRange('abc', 1, null), { name: 'TypeError', message: /toIndex/ });
  assert.throws(() => S.removeRange('abc', -1, -2), RangeError);
  assert.throws(() => S.removeRange('abc', 9, 8), RangeError);
});

test('target arrays are validated completely before replacement callbacks run', () => {
  let called = false;

  assert.throws(
    () =>
      S.replaceAll('ab', ['a', /b/, null], () => {
        called = true;
      }),
    TypeError
  );
  assert.equal(called, false);
  const failure = new Error('target getter');
  const targets = ['a'];

  Object.defineProperty(targets, 1, {
    get() {
      throw failure;
    }
  });
  assert.throws(
    () => S.count('abc', targets),
    (e) => e === failure
  );
});

test('sparse arrays remain invalid even when an index is inherited', () => {
  const targets = new Array(1);

  Object.setPrototypeOf(targets, { 0: 'a' });
  assert.throws(() => S.searchAll('abc', targets), { name: 'TypeError', message: /target\[0\]/ });
});

test('omitted removal end clamps an out-of-range start to an unchanged string', () => {
  assert.equal(S.removeRange('abc', 99), 'abc');
  assert.equal(S.removeRange('', 99), '');
  assert.equal(S.removeRange('abc', Number.MAX_SAFE_INTEGER), 'abc');
  assert.equal(S.removeRange('abc', -99), '');
});
