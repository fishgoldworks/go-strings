'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const S = require('..');
const esmUrl = pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href;
const names = ['searchAll', 'findAll', 'count', 'removeAll', 'replaceAll', 'replaceMany'];
const invalidNumbers = [-1, -0.5, 0.5, NaN, Infinity, -Infinity, 0x100000000, Number.MAX_SAFE_INTEGER, 2 ** 53];

function execute(api, name, input, targets, callback, options) {
  if (name === 'replaceMany') {
    return api[name](input, targets, options);
  }

  if (name === 'replaceAll') {
    return api[name](input, targets, callback, options);
  }

  return api[name](input, targets, options);
}

function entries(name, callback) {
  return name === 'replaceMany'
    ? [
        { target: 'a', replacement: callback },
        { target: null, replacement: callback }
      ]
    : ['a', null];
}

function observedArray(values, length, events) {
  return new Proxy(values, {
    get(target, key, receiver) {
      events.push(['get', String(key)]);

      return key === 'length' ? length : Reflect.get(target, key, receiver);
    },
    getOwnPropertyDescriptor(target, key) {
      events.push(['own', String(key)]);

      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
}

for (const format of ['CommonJS', 'ESM']) {
  const getApi = async () => (format === 'CommonJS' ? S : import(esmUrl));

  for (const name of names) {
    test(`array validation: ${format} ${name} rejects nonnumeric array lengths before reading entries`, async () => {
      const api = await getApi();
      const uncoercible = {
        [Symbol.toPrimitive]() {
          assert.fail('must not coerce length');
        }
      };

      for (const length of [
        '2',
        '',
        undefined,
        null,
        true,
        false,
        2n,
        Symbol('length'),
        new Number(2),
        uncoercible,
        () => 2
      ]) {
        for (const input of ['ab', '']) {
          let calls = 0;
          const callback = () => {
            calls++;

            return 'X';
          };

          const events = [];
          const values = observedArray(entries(name, callback), length, events);

          assert.throws(() => execute(api, name, input, values, callback), {
            name: 'TypeError',
            message: name === 'replaceMany' ? /rules\.length/ : /target\.length/
          });
          assert.equal(calls, 0);
          assert.deepEqual(events, [['get', 'length']]);
        }
      }
    });

    test(`array validation: ${format} ${name} rejects out-of-range array lengths without allocation or entry access`, async () => {
      const api = await getApi();

      for (const length of invalidNumbers) {
        const events = [];
        const callback = () => assert.fail('invalid length must prevent callback');
        const values = observedArray(entries(name, callback), length, events);

        assert.throws(() => execute(api, name, 'ab', values, callback), {
          name: 'RangeError',
          message: name === 'replaceMany' ? /rules\.length/ : /target\.length/
        });
        assert.deepEqual(events, [['get', 'length']]);
      }
    });

    test(`array validation: ${format} ${name} snapshots valid proxy length once and validates every entry`, async () => {
      const api = await getApi();

      for (const size of [0, -0, 1, 2]) {
        const trace = [];
        const callback = (m, i) => {
          trace.push([m, i]);

          return '!';
        };

        const items =
          name === 'replaceMany'
            ? [
                { target: 'a', replacement: callback },
                { target: 'b', replacement: callback }
              ].slice(0, size)
            : ['a', 'b'].slice(0, size);
        let reads = 0;
        const proxied = new Proxy(items, {
          get(target, key, receiver) {
            if (key === 'length') {
              reads++;
              assert.equal(reads, 1);

              return size;
            }

            return Reflect.get(target, key, receiver);
          }
        });
        const expected = execute(api, name, 'aba', items, callback);
        const expectedTrace = [...trace];

        trace.length = 0;
        assert.deepEqual(execute(api, name, 'aba', proxied, callback), expected);
        assert.deepEqual(trace, expectedTrace);
        assert.equal(reads, 1);
      }

      let calls = 0;
      const callback = () => {
        calls++;

        return 'X';
      };

      const events = [];
      const invalidSecond = observedArray(entries(name, callback), 2, events);

      assert.throws(() => execute(api, name, 'ab', invalidSecond, callback), TypeError);
      assert.equal(calls, 0);
      assert.equal(events.filter(([kind, key]) => kind === 'get' && key === 'length').length, 1);
      assert.ok(events.some(([kind, key]) => kind === 'get' && key === '1'));
    });
  }

  test(`array validation: ${format} length getter errors propagate unchanged and block option access`, async () => {
    const api = await getApi();
    const failure = new Error('array length getter failed');

    for (const name of names) {
      const values = new Proxy([], {
        get(target, key) {
          assert.equal(key, 'length');
          throw failure;
        }
      });
      const options = new Proxy(
        {},
        {
          ownKeys() {
            assert.fail('options read before array length');
          }
        }
      );

      assert.throws(
        () => execute(api, name, 'a', values, () => assert.fail('callback'), options),
        (e) => e === failure
      );
    }
  });

  test(`array validation: ${format} maximum native array length is valid but holes are rejected immediately`, async () => {
    const api = await getApi();

    for (const name of names) {
      const values = observedArray([], 0xffffffff, []);

      assert.throws(() => execute(api, name, '', values, () => assert.fail('callback')), {
        name: 'TypeError',
        message: name === 'replaceMany' ? /rules\[0\] must be present/ : /target\[0\] must be present/
      });
    }
  });
}
