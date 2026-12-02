'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const S = require('..');
const publicCases = require('./fixtures/public-cases.json');
const { clamp } = require('./fixtures/scenario-oracles.js');

// Keep this matrix tied to the export inventory: future functions cannot silently
// escape common input-brand checks by being absent from a hand-maintained list.
for (const [name, [args, expected]] of Object.entries(publicCases)) {
  test(`contracts: ${name} rejects spoofed and proxy string inputs without coercion`, () => {
    let touched = 0;
    const impostor = {
      [Symbol.toStringTag]: 'String',
      [Symbol.toPrimitive]() {
        touched++;

        return args[0];
      },
      toString() {
        touched++;

        return args[0];
      },
      valueOf() {
        touched++;

        return args[0];
      }
    };
    const revoked = Proxy.revocable(new String(args[0]), {});

    revoked.revoke();
    for (const input of [
      undefined,
      null,
      false,
      true,
      -0,
      NaN,
      Infinity,
      1n,
      Symbol('text'),
      [],
      ['abc'],
      {},
      Object.create(String.prototype),
      impostor,
      () => args[0],
      new Proxy(new String(args[0]), {}),
      revoked.proxy
    ]) {
      assert.throws(() => S[name](input, ...args.slice(1)), { name: 'TypeError', message: /str/ });
    }

    assert.equal(touched, 0);
    class Box extends String {
      valueOf() {
        throw new Error('overridden valueOf must not run');
      }
      toString() {
        throw new Error('overridden toString must not run');
      }
    }
    for (const input of [
      new Box(args[0]),
      Object.freeze(new String(args[0])),
      vm.runInNewContext(`new String(${JSON.stringify(args[0])})`)
    ]) {
      assert.deepEqual(S[name](input, ...args.slice(1)), expected);
    }
  });
}

const positional = {
  contains: 2,
  count: 2,
  find: 2,
  findAll: 2,
  findIndex: 2,
  findLast: 2,
  findLastIndex: 2,
  indexOf: 2,
  lastIndexOf: 2,
  search: 2,
  searchAll: 2,
  searchLast: 2,
  remove: 2,
  removeAll: 2,
  removeLast: 2,
  splitOnce: 2,
  splitLast: 2,
  replace: 3,
  replaceAll: 3,
  replaceLast: 3,
  replaceMany: 2
};

for (const [name, slot] of Object.entries(positional)) {
  test(`contracts: ${name} validates and clamps optional positions`, () => {
    const base = publicCases[name][0];
    const invoke = (value) => {
      const args = base.slice();

      args[slot] = value;

      return S[name](...args);
    };

    for (const value of [
      NaN,
      Infinity,
      -Infinity,
      0.5,
      -0.5,
      Number.EPSILON,
      Number.MIN_VALUE,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER - 1
    ]) {
      assert.throws(() => invoke(value), { name: 'RangeError', message: /fromIndex/ });
    }

    for (const value of [null, false, '0', 0n, Symbol('offset'), new Number(0)]) {
      assert.throws(() => invoke(value), { name: 'TypeError', message: /fromIndex/ });
    }

    for (const value of [-0, Number.MIN_SAFE_INTEGER, -1, 0, 1, base[0].length, Number.MAX_SAFE_INTEGER]) {
      assert.deepEqual(invoke(value), invoke(clamp(value, base[0].length)));
    }

    assert.deepEqual(invoke(undefined), S[name](...base));
  });
}

for (const name of ['searchAll', 'findAll', 'count', 'removeAll', 'replaceAll']) {
  test(`contracts: ${name} fully validates dense own targets and never edits caller arrays`, () => {
    const tail = name === 'replaceAll' ? ['X'] : [];
    const valid = Object.freeze([new String('a'), Object.freeze(/b/gi), '']);
    const before = valid.slice();

    S[name]('ab', valid, ...tail);
    assert.deepEqual(valid, before);
    for (const input of [[], ['a'], vm.runInNewContext('[/a/, "b"]')]) {
      assert.doesNotThrow(() => S[name]('ab', input, ...tail));
    }

    for (const bad of [[['a']], ['a', undefined], ['a', Symbol('x')], Array(2)]) {
      assert.throws(() => S[name]('', bad, ...tail), { name: 'TypeError', message: /target\[/ });
    }

    const holes = Array(1);

    Object.setPrototypeOf(holes, { 0: 'a' });
    assert.throws(() => S[name]('', holes, ...tail), { name: 'TypeError', message: /target\[0\]/ });
    const failure = new Error('own target getter');
    const throwing = Object.defineProperty(['a', 'b'], 1, {
      get() {
        throw failure;
      }
    });

    assert.throws(
      () => S[name]('ab', throwing, ...tail),
      (error) => error === failure
    );
  });
}

for (const name of ['replace', 'replaceAll', 'replaceLast', 'replaceMany']) {
  const invoke = (options, callback = () => 'X') =>
    name === 'replaceMany'
      ? S[name]('abc', [{ target: 'z', replacement: callback }], options)
      : S[name]('abc', 'z', callback, options);

  test(`contracts: ${name} options use own keys and validate before no-match return`, () => {
    let reads = 0;
    const inherited = Object.create({
      get fromIndex() {
        reads++;
        throw Error('inherited');
      },
      get includeCaptures() {
        reads++;
        throw Error('inherited');
      }
    });

    assert.equal(invoke(inherited), 'abc');
    assert.equal(reads, 0);
    assert.equal(invoke(Object.assign(Object.create(null), { fromIndex: 0, includeCaptures: true })), 'abc');
    assert.equal(invoke(Object.freeze({ includeCaptures: false })), 'abc');
    for (const bad of [
      { includeCaptures: null },
      { includeCaptures: new Boolean(true) },
      { fromIndex: NaN },
      { fromIndex: 0.1 }
    ]) {
      assert.throws(() => invoke(bad), { name: 'fromIndex' in bad ? 'RangeError' : 'TypeError' });
    }

    for (const key of ['__proto__', 'constructor', 'includeCapture', Symbol('hidden')]) {
      const options = Object.defineProperty({}, key, { value: true, enumerable: false });

      assert.throws(() => invoke(options), { name: 'TypeError', message: /Unknown replacement option/ });
    }

    for (const key of ['fromIndex', 'includeCaptures']) {
      const failure = new Error(`getter: ${key}`);

      assert.throws(
        () =>
          invoke({
            get [key]() {
              throw failure;
            }
          }),
        (error) => error === failure
      );
    }
  });
}

test('contracts: replaceMany rejects unknown or inherited rule fields without invoking callbacks', () => {
  let calls = 0;
  const first = {
    target: 'a',
    replacement() {
      calls++;

      return 'A';
    }
  };

  for (const key of ['replacment', '__proto__', 'constructor', Symbol('rule')]) {
    const bad = Object.defineProperty({ target: 'a', replacement: 'X' }, key, { value: true });

    assert.throws(() => S.replaceMany('aa', [first, bad]), { name: 'TypeError', message: /Unknown rule field/ });
  }

  const hole = [first, ,];

  Object.setPrototypeOf(hole, { 1: { target: 'a', replacement: 'X' } });
  assert.throws(() => S.replaceMany('aa', hole), { name: 'TypeError', message: /rules\[1\]/ });
  for (const bad of [
    Object.create({ target: 'a', replacement: 'X' }),
    { target: 'a' },
    { replacement: 'X' },
    { target: /a/, replacement: 'X', extra: false },
    { target: new Proxy(/a/, {}), replacement: 'X' }
  ]) {
    assert.throws(() => S.replaceMany('aa', [first, bad]), TypeError);
  }

  assert.equal(calls, 0);
});

test('contracts: required range/index validation precedes value conversion, including no-op calls', () => {
  const value = {
    toString() {
      assert.fail('invalid bounds must not stringify');
    }
  };

  for (const number of [NaN, Infinity, -Infinity, 0.1, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => S.insert('', number, value), RangeError);
    assert.throws(() => S.replaceRange('', number, 0, value), RangeError);
    assert.throws(() => S.replaceRange('', 0, number, value), RangeError);
    assert.throws(() => S.removeRange('', 0, number), RangeError);
    assert.throws(() => S.truncate('', number), RangeError);
  }

  for (const [start, end] of [
    [1, 0],
    [-1, -2],
    [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1]
  ]) {
    assert.throws(() => S.replaceRange('abc', start, end, value), { name: 'RangeError', message: /fromIndex/ });
    assert.throws(() => S.removeRange('abc', start, end), { name: 'RangeError', message: /fromIndex/ });
  }
});
