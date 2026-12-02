'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');

// Literal outcomes exercise every option profile through its public boundary.
// A listed key is not necessarily still an own property when it is processed.
const profiles = [
  {
    name: 'snakeCase',
    target: 'snake',
    trigger: 'mode',
    value: 'normalize',
    input: 'Alpha.Beta',
    expected: 'alpha_beta',
    empty: '',
    unsupported: 'preserveAcronyms'
  },
  {
    name: 'titleCase',
    target: 'title',
    trigger: 'mode',
    value: 'normalize',
    input: 'Alpha.Beta',
    expected: 'Alpha Beta',
    empty: '',
    unsupported: 'splitWords'
  },
  {
    name: 'splitWords',
    trigger: 'splitCase',
    value: false,
    input: 'AlphaBeta',
    expected: ['AlphaBeta'],
    empty: [],
    unsupported: 'mode'
  },
  {
    name: 'upperCase',
    target: 'upper',
    trigger: 'locale',
    value: 'tr',
    input: 'i',
    expected: 'İ',
    empty: '',
    unsupported: 'mode'
  },
  {
    name: 'sentenceCase',
    target: 'sentence',
    trigger: 'splitWords',
    value: true,
    input: 'AlphaBeta',
    expected: 'Alpha beta',
    empty: '',
    unsupported: 'unknown'
  }
];

for (const profile of profiles) {
  const routes = [
    (input, options) => api[profile.name](input, options),
    ...(profile.target ? [(input, options) => api.convertCase(input, profile.target, options)] : [])
  ];
  const keys = [profile.unsupported, 'misspelledOption', Symbol('metadata')];

  test(`option ownership ${profile.name}: deleted unsupported keys are ignored without inherited reads`, () => {
    for (const invoke of routes) {
      for (const key of keys) {
        for (const [input, expected] of [
          [profile.input, profile.expected],
          ['', profile.empty]
        ]) {
          const parent = Object.create(null);

          Object.defineProperty(parent, key, {
            get() {
              return assert.fail('removed own key must not fall through to inherited configuration');
            }
          });
          const options = Object.create(parent);
          let reads = 0;

          Object.defineProperty(options, profile.trigger, {
            get() {
              reads++;
              delete options[key];

              return profile.value;
            }
          });
          Object.defineProperty(options, key, {
            configurable: true,
            get() {
              return assert.fail('deleted option getter must not run');
            }
          });
          assert.deepEqual(invoke(input, options), expected);
          assert.equal(reads, 1);
          assert.equal(Object.hasOwn(options, key), false);
        }
      }
    }
  });

  test(`option ownership ${profile.name}: phantom proxy keys do not become unsupported own options`, () => {
    for (const invoke of routes) {
      for (const key of keys) {
        const descriptors = [];
        const options = new Proxy(
          { [profile.trigger]: profile.value },
          {
            ownKeys(target) {
              return [...Reflect.ownKeys(target), key];
            },
            getOwnPropertyDescriptor(target, property) {
              descriptors.push(property);

              return Reflect.getOwnPropertyDescriptor(target, property);
            },
            get(target, property, receiver) {
              if (property === key) assert.fail('absent configuration must not be read');

              return Reflect.get(target, property, receiver);
            }
          }
        );

        assert.deepEqual(invoke(profile.input, options), profile.expected);
        assert.deepEqual(descriptors, [profile.trigger, key]);
      }
    }
  });

  test(`option ownership ${profile.name}: present unsupported keys still fail without evaluating their values`, () => {
    for (const invoke of routes) {
      for (const key of keys) {
        for (const configurable of [true, false]) {
          let triggerReads = 0;
          const options = {};

          Object.defineProperty(options, profile.trigger, {
            get() {
              triggerReads++;

              return profile.value;
            }
          });
          Object.defineProperty(options, key, {
            configurable,
            get() {
              return assert.fail('unsupported own option getter must not run');
            }
          });
          assert.throws(() => invoke(profile.input, options), TypeError);
          assert.equal(triggerReads, 1);
          assert.deepEqual(invoke(profile.input, { [profile.trigger]: profile.value }), profile.expected);
        }
      }
    }
  });

  test(`option ownership ${profile.name}: an earlier invalid own key cannot be erased by a later getter`, () => {
    for (const invoke of routes) {
      for (const key of keys) {
        const options = {};

        Object.defineProperty(options, key, { configurable: true, value: undefined });
        Object.defineProperty(options, profile.trigger, {
          get() {
            delete options[key];

            return assert.fail('validation must stop at the earlier invalid own key');
          }
        });
        // Ordinary objects list strings before symbols; explicitly preserve the
        // desired order for symbols, as an extensible proxy is allowed to do.
        const ordered = new Proxy(options, {
          ownKeys() {
            return [key, profile.trigger];
          }
        });

        assert.throws(() => invoke(profile.input, ordered), TypeError);
        assert.equal(Object.hasOwn(options, key), true);
      }
    }
  });
}

test('option ownership: descriptor-trap failures propagate before key acceptance is decided', () => {
  for (const key of ['mode', 'unknown', Symbol('unknown')]) {
    for (const sentinel of [new Error('descriptor failure'), undefined, null]) {
      const options = new Proxy(
        {},
        {
          ownKeys() {
            return [key];
          },
          getOwnPropertyDescriptor() {
            throw sentinel;
          }
        }
      );
      let threw = false;

      try {
        api.upperCase('i', options);
      } catch (error) {
        threw = true;
        assert.equal(error, sentinel);
      }

      assert.equal(threw, true);
    }
  }
});
