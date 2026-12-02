'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const { wordProfiles, textProfiles } = require('./helpers/casing-contracts.js');
const wordNames = [...wordProfiles.map((profile) => profile.name), 'splitWords'];
const names = [...wordNames, ...textProfiles.map((profile) => profile.name), 'caseOf'];
const invalidValues = [
  ['undefined', () => undefined],
  ['null', () => null],
  ['false', () => false],
  ['zero', () => 0],
  ['negative zero', () => -0],
  ['NaN', () => NaN],
  ['infinity', () => Infinity],
  ['negative infinity', () => -Infinity],
  ['bigint', () => 1n],
  ['symbol', () => Symbol('input')],
  ['boxed string', () => new String('hello')],
  ['boxed number', () => new Number(1)],
  ['boxed boolean', () => new Boolean(false)],
  ['plain object', () => ({})],
  ['null-prototype object', () => Object.create(null)],
  ['array-like', () => ({ 0: 'hello', length: 1 })],
  ['typed array', () => new Uint8Array([65, 66])],
  ['ArrayBuffer', () => new ArrayBuffer(2)],
  ['DataView', () => new DataView(new ArrayBuffer(2))],
  ['date', () => new Date(0)],
  ['regexp', () => /hello/u],
  ['Map', () => new Map([['x', 'hello']])],
  ['Set', () => new Set(['hello'])],
  ['Promise', () => Promise.resolve('hello')],
  ['function', () => function hello() {}],
  ['async function', () => async () => 'hello'],
  [
    'generator',
    () =>
      (function* () {
        yield 'hello';
      })()
  ]
];

for (const name of names) {
  test(`input types ${name}: rejects every non-string scalar category without coercion`, () => {
    for (const [label, create] of invalidValues) {
      assert.throws(() => api[name](create()), TypeError, `${name}: ${label}`);
    }

    const hostile = {
      [Symbol.toPrimitive]() {
        return assert.fail('must not coerce to primitive');
      },
      toString() {
        return assert.fail('must not stringify input');
      },
      valueOf() {
        return assert.fail('must not call valueOf');
      }
    };

    assert.throws(() => api[name](hostile), TypeError);
  });
  if (!wordNames.includes(name)) {
    test(`string-only ${name}: empty, frozen and cross-realm arrays remain invalid`, () => {
      for (const input of [[], ['hello'], Object.freeze(['hello']), require('node:vm').runInNewContext('["hello"]')]) {
        assert.throws(() => api[name](input), TypeError);
      }
    });
  }
}

for (const name of wordNames) {
  test(`array validation ${name}: invalid elements at start, middle and end never disappear`, () => {
    for (const [label, create] of [
      ...invalidValues,
      ['nested array', () => ['nested']],
      ['empty nested array', () => []]
    ]) {
      for (const position of [0, 1, 2]) {
        const input = ['alpha', 'beta', 'gamma'];

        input[position] = create();
        assert.throws(() => api[name](input), TypeError, `${label} at ${position}`);
      }
    }

    for (const position of [0, 1, 2]) {
      const input = ['alpha', 'beta', 'gamma'];

      delete input[position];
      assert.throws(() => api[name](input), TypeError, `hole at ${position}`);
      Object.setPrototypeOf(input, Object.create(Array.prototype, { [position]: { value: 'inherited' } }));
      assert.throws(() => api[name](input), TypeError, 'an inherited element must not fill a hole');
    }
  });
}

const profiles = [
  ...wordProfiles.map((profile) => ({
    ...profile,
    base: {},
    allowed: ['mode', 'splitCase', 'splitNumbers', 'locale', ...(profile.acronym ? ['preserveAcronyms'] : [])]
  })),
  { name: 'splitWords', target: null, base: {}, allowed: ['splitCase', 'splitNumbers'] },
  ...textProfiles
    .filter((profile) => profile.name !== 'sentenceCase')
    .map((profile) => ({ ...profile, base: {}, allowed: ['locale'] })),
  {
    name: 'sentenceCase',
    target: 'sentence',
    base: { splitWords: true },
    allowed: ['mode', 'splitCase', 'splitNumbers', 'locale', 'preserveAcronyms', 'splitWords']
  }
];
const allKeys = ['mode', 'splitCase', 'splitNumbers', 'locale', 'preserveAcronyms', 'splitWords'];
const invalidContainers = [
  null,
  false,
  0,
  -0,
  NaN,
  Infinity,
  1n,
  Symbol('options'),
  [],
  new String('title'),
  new Number(1),
  new Date(0),
  /x/,
  new Map(),
  new Set(),
  new Uint8Array(1),
  () => {}
];

for (const profile of profiles) {
  const invoke = (input, options) => api[profile.name](input, options);

  test(`options ${profile.name}: invalid containers are errors even for empty input`, () => {
    for (const options of invalidContainers) {
      assert.throws(() => invoke('', options), TypeError);
      assert.throws(() => invoke('alphaBeta', options), TypeError);
      if (profile.target) assert.throws(() => api.convertCase('', profile.target, options), TypeError);
    }
  });

  test(`options ${profile.name}: unsupported, inherited-name and symbol keys are rejected`, () => {
    const keys = [
      ...allKeys.filter((key) => !profile.allowed.includes(key)),
      'modee',
      '__proto__',
      'constructor',
      'toString',
      Symbol('custom')
    ];

    for (const key of keys) {
      for (const value of [undefined, false, null, true]) {
        const options = Object.create(null);

        Object.assign(options, profile.base);
        Object.defineProperty(options, key, { value, enumerable: false });
        assert.throws(() => invoke('', options), TypeError, `key ${String(key)}`);
        if (profile.target) assert.throws(() => api.convertCase('', profile.target, options), TypeError);
      }

      const options = { ...profile.base };

      Object.defineProperty(options, key, {
        get() {
          return assert.fail('unsupported option value must not be read');
        }
      });
      assert.throws(() => invoke('hello', options), TypeError);
    }
  });

  test(`options ${profile.name}: own undefined values default, inherited flags never execute`, () => {
    const options = { ...profile.base };
    const inherited = {};

    for (const key of profile.allowed) {
      if (!(key in profile.base)) options[key] = undefined;
      Object.defineProperty(inherited, key, {
        get() {
          return assert.fail('inherited configuration must be ignored');
        }
      });
    }

    assert.deepEqual(invoke('XMLHttpRequest', options), invoke('XMLHttpRequest', profile.base));
    assert.deepEqual(
      invoke(
        'XMLHttpRequest',
        Object.defineProperties(Object.create(inherited), Object.getOwnPropertyDescriptors(profile.base))
      ),
      invoke('XMLHttpRequest', profile.base)
    );
  });
  for (const key of profile.allowed.filter((key) => !['locale', 'mode'].includes(key))) {
    test(`boolean validation ${profile.name}.${key}`, () => {
      for (const value of [null, 0, 1, '', 'false', [], {}, new Boolean(true), 0n]) {
        const options = { ...profile.base, [key]: value };

        assert.throws(() => invoke('', options), TypeError);
        if (profile.target) assert.throws(() => api.convertCase('', profile.target, options), TypeError);
      }
    });
  }

  if (profile.allowed.includes('mode')) {
    test(`mode validation ${profile.name}: type errors are distinct from unknown-mode errors`, () => {
      for (const mode of [null, false, 0, [], {}, new String('normalize')]) {
        assert.throws(() => invoke('', { ...profile.base, mode }), TypeError);
      }

      for (const mode of ['', 'Normalize', 'strip', ' preserve ', '__proto__']) {
        assert.throws(() => invoke('', { ...profile.base, mode }), RangeError);
      }
    });
  }

  if (profile.allowed.includes('locale')) {
    test(`locale validation ${profile.name}: empty, sparse, malformed and non-string locales`, () => {
      const inherited = Array(1);

      Object.setPrototypeOf(inherited, Object.create(Array.prototype, { 0: { value: 'tr' } }));
      for (const locale of [
        null,
        false,
        1,
        1n,
        Symbol('locale'),
        {},
        new String('tr'),
        [],
        Array(2),
        ['tr', , 'en'],
        inherited,
        [undefined],
        ['tr', 3],
        [new String('tr')]
      ]) {
        assert.throws(() => invoke('', { ...profile.base, locale }), TypeError);
      }

      for (const locale of ['', 'en_US', 'tr-', 'en--US', ['tr', 'en_US']]) {
        assert.throws(() => invoke('', { ...profile.base, locale }), RangeError);
        if (profile.target)
          assert.throws(() => api.convertCase('', profile.target, { ...profile.base, locale }), RangeError);
      }
    });
  }
}

test('sentence word options require an own true splitWords flag regardless of property order', () => {
  for (const key of ['mode', 'splitCase', 'splitNumbers', 'preserveAcronyms']) {
    const value = key === 'mode' ? 'preserve' : false;

    for (const splitWords of [undefined, false]) {
      assert.throws(() => api.sentenceCase('', { [key]: value, splitWords }), TypeError);
      assert.throws(() => api.sentenceCase('', { splitWords, [key]: value }), TypeError);
      assert.throws(() => api.convertCase('', 'sentence', { splitWords, [key]: value }), TypeError);
    }

    assert.throws(
      () => api.sentenceCase('', Object.assign(Object.create({ splitWords: true }), { [key]: value })),
      TypeError
    );
    assert.equal(
      api.sentenceCase('alphaBeta', { [key]: value, splitWords: true }),
      key === 'splitCase' ? 'Alphabeta' : 'Alpha beta'
    );
  }
});

test('target/source case configuration is exact, not case-folded, trimmed or prototype-indexed', () => {
  for (const target of [...invalidContainers, new String('camel')]) {
    assert.throws(() => api.convertCase('hello', target), TypeError);
  }

  for (const target of [
    '',
    'Mixed',
    'mixed',
    'CAMEL',
    ' camel',
    'camel ',
    '__proto__',
    'constructor',
    'toString',
    'noCase'
  ]) {
    assert.throws(() => api.convertCase('', target), RangeError);
  }

  for (const hint of ['', 'CAMEL', ' camel', 'pascl', '__proto__', 'constructor']) {
    for (const profile of wordProfiles) assert.throws(() => api[profile.name]('', hint), RangeError);
    for (const target of Object.values(api.CASES).filter((target) => target !== 'mixed')) {
      assert.throws(() => api.convertCase('', target, hint), RangeError);
    }
  }
});
