'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const { wordProfiles, textProfiles } = require('./helpers/casing-contracts.js');
const profiles = [...wordProfiles, ...textProfiles];
const wordNames = [...wordProfiles.map((profile) => profile.name), 'splitWords'];

for (const { name, target } of profiles) {
  for (const dispatched of target ? [false, true] : [false]) {
    const invoke = (input, options) =>
      dispatched ? api.convertCase(input, target, options) : api[name](input, options);
    const label = `${name}${dispatched ? ' through convertCase' : ''}`;

    test(`review ${label}: snapshot locale length once, never fall back to host locale`, () => {
      let lengthReads = 0;
      const locale = new Proxy(['tr'], {
        get(array, key, receiver) {
          if (key === 'length') {
            return ++lengthReads === 1 ? 1 : 0;
          }

          return Reflect.get(array, key, receiver);
        }
      });

      assert.equal(invoke('istanbul', { locale }), invoke('istanbul', { locale: 'tr' }));
      assert.equal(lengthReads, 1);
    });

    test(`review ${label}: a second locale-length read cannot invoke caller code`, () => {
      let lengthReads = 0;
      const unexpected = new Error('second length read');
      const locale = new Proxy(['tr'], {
        get(array, key, receiver) {
          if (key === 'length' && ++lengthReads > 1) throw unexpected;

          return Reflect.get(array, key, receiver);
        }
      });

      assert.equal(invoke('istanbul', { locale }), invoke('istanbul', { locale: 'tr' }));
      assert.equal(lengthReads, 1);
    });

    test(`review ${label}: reject non-array lengths without consuming locale entries`, () => {
      for (const length of [NaN, -1, 0.5, Infinity, -Infinity, 0x100000000, '1', undefined, null, 1n, {}]) {
        let reads = 0;
        const locale = new Proxy(['tr'], {
          get(array, key, receiver) {
            if (key === 'length') {
              return length;
            }

            if (key === '0') reads++;

            return Reflect.get(array, key, receiver);
          }
        });

        assert.throws(() => invoke('istanbul', { locale }), TypeError, `length ${String(length)}`);
        assert.equal(reads, 0, `length ${String(length)} must be rejected before reading index zero`);
      }
    });
  }
}

for (const name of wordNames) {
  test(`review ${name}: reject malformed fragment lengths without coercion or element reads`, () => {
    for (const length of [NaN, -1, 0.5, Infinity, -Infinity, 0x100000000, '1', undefined, null, 1n, {}]) {
      let reads = 0;
      const fragments = new Proxy(['hello'], {
        get(array, key, receiver) {
          if (key === 'length') {
            return length;
          }

          if (key === '0') reads++;

          return Reflect.get(array, key, receiver);
        }
      });

      assert.throws(() => api[name](fragments), TypeError, `length ${String(length)}`);
      assert.equal(reads, 0);
    }
  });

  test(`review ${name}: retain one-read proxy lengths and propagate actual caller errors`, () => {
    let reads = 0;
    const input = new Proxy(['hello', 'world'], {
      get(array, key, receiver) {
        if (key === 'length') {
          reads++;
          assert.equal(reads, 1);
        }

        return Reflect.get(array, key, receiver);
      }
    });

    assert.deepEqual(api[name](input), api[name](['hello', 'world']));
    assert.equal(reads, 1);
    const error = new Error('length accessor');
    const broken = new Proxy([], {
      get() {
        throw error;
      }
    });

    assert.throws(
      () => api[name](broken),
      (caught) => caught === error
    );
  });
}

for (const { name, target } of wordProfiles) {
  test(`review ${name}: deleted own options never fall through to inherited getters`, () => {
    for (const dispatched of [false, true]) {
      const options = Object.create({
        get locale() {
          return assert.fail('inherited locale was read');
        }
      });

      Object.defineProperty(options, 'mode', {
        enumerable: true,
        get() {
          delete options.locale;

          return 'normalize';
        }
      });
      Object.defineProperty(options, 'locale', { value: 'tr', configurable: true });
      const actual = dispatched ? api.convertCase('istanbul', target, options) : api[name]('istanbul', options);

      assert.equal(actual, api[name]('istanbul', { mode: 'normalize' }));
    }
  });

  test(`review ${name}: removed own fields without a prototype are ignored`, () => {
    const options = Object.create(null);

    Object.defineProperty(options, 'mode', {
      enumerable: true,
      get() {
        delete options.locale;

        return 'normalize';
      }
    });
    Object.defineProperty(options, 'locale', { value: 'tr', configurable: true });
    assert.equal(api[name]('istanbul', options), api[name]('istanbul', { mode: 'normalize' }));
  });
}

test('review option descriptor errors propagate without invoking value getters', () => {
  const error = new Error('descriptor trap');
  const options = new Proxy(
    { locale: 'tr' },
    {
      getOwnPropertyDescriptor() {
        throw error;
      }
    }
  );

  assert.throws(
    () => api.upperCase('i', options),
    (caught) => caught === error
  );
});

for (const name of wordNames) {
  test(`review ${name}: accept valid array-length endpoints without coercing them`, () => {
    for (const length of [0, -0]) {
      const input = new Proxy([], {
        get(target, key, receiver) {
          return key === 'length' ? length : Reflect.get(target, key, receiver);
        }
      });

      assert.deepEqual(api[name](input), api[name]([]));
    }

    const firstElement = new Error('maximum valid array length reached index zero');
    const input = new Proxy(['hello'], {
      get(target, key, receiver) {
        if (key === 'length') {
          return 0xffffffff;
        }

        if (key === '0') throw firstElement;

        return Reflect.get(target, key, receiver);
      }
    });

    assert.throws(
      () => api[name](input),
      (error) => error === firstElement
    );
  });
}

test('review locales: maximum valid array length reaches the first accessor and propagates its error', () => {
  const expected = new Error('locale index zero');
  const locale = new Proxy(['tr'], {
    get(target, key, receiver) {
      if (key === 'length') {
        return 0xffffffff;
      }

      if (key === '0') throw expected;

      return Reflect.get(target, key, receiver);
    }
  });

  assert.throws(
    () => api.upperCase('i', { locale }),
    (error) => error === expected
  );
});
