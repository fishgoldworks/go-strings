'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const S = require('..');
const { assertSearchFamily } = require('./fixtures/scenario-oracles.js');

// d/g/i/m/s/y independently toggle, with mutually exclusive no-Unicode/u/v modes.
// These 192 combinations exhaust the valid subsets of the eight standard flags.
const independent = ['d', 'g', 'i', 'm', 's', 'y'];

for (let bits = 0; bits < 64; bits++) {
  for (const unicode of ['', 'u', 'v']) {
    const flags = independent.filter((_, i) => bits & (1 << i)).join('') + unicode;

    test(`regex matrix: flags ${flags || '(none)'}`, (t) => {
      let comparisons = 0;

      for (const source of ['.', '^a|.$', '(a)?']) {
        for (const text of ['', 'Aa-a', 'a\nb', '😀a', '\ud800x\udc00']) {
          const pattern = new RegExp(source, flags);
          const untouched = {
            valueOf() {
              return assert.fail('lastIndex must not be coerced');
            }
          };

          pattern.lastIndex = untouched;
          Object.freeze(pattern);
          for (const from of [undefined, 0, 1, text.length + 1]) {
            comparisons += assertSearchFamily(S, text, pattern, from, flags);
            assert.equal(pattern.lastIndex, untouched);
          }
        }
      }

      t.diagnostic(`${comparisons} native-iterator result comparisons`);
    });
  }
}

const contextCases = [
  ['beginning anchor cannot be manufactured', 'xxab', /^ab/, 2, undefined],
  ['word boundary cannot be manufactured', 'foobar', /\bbar/, 3, undefined],
  ['negative lookbehind retains previous input', 'ab', /(?<!a)b/, 1, undefined],
  ['positive lookbehind retains previous input', 'ab', /(?<=a)b/, 1, { index: 1, value: 'b' }],
  ['multiline beginning follows a real line break', 'x\nb', /^b/m, 2, { index: 2, value: 'b' }],
  ['lookahead retains input after match', 'ab', /a(?=b)/, 0, { index: 0, value: 'a' }],
  ['case-insensitive Unicode canonical matching', 'Kk', /k/iu, 0, { index: 0, value: 'K' }],
  ['empty target at final boundary', 'abc', /$/, 99, { index: 3, value: '' }],
  ['line end can precede final newline', 'a\n', /$/m, 0, { index: 1, value: '' }],
  ['Unicode property letters', '1한a', /\p{Letter}+/u, 1, { index: 1, value: '한a' }],
  ['Unicode sets intersection', 'abc', /[[a-c]&&[^b]]/v, 1, { index: 2, value: 'c' }],
  ['Unicode sets finite string atom', 'xab', /[\q{ab|cd}]/v, 1, { index: 1, value: 'ab' }],
  ['lookahead can capture outside an empty span', 'ab', /(?=b)/, 1, { index: 1, value: '' }],
  ['sticky lookbehind succeeds at exact cursor', 'ab', /(?<=a)b/y, 1, { index: 1, value: 'b' }]
];

for (const [name, text, pattern, from, expected] of contextCases) {
  test(`regex context: ${name}`, () => {
    assert.deepEqual(S.search(text, pattern, from), expected);
    assertSearchFamily(S, text, pattern, from, name);
  });
}

test('regex state: every new consumer bypasses overridden matcher protocols and frozen state', () => {
  class Pattern extends RegExp {
    get source() {
      return assert.fail('source override');
    }
    get flags() {
      return assert.fail('flags override');
    }
    get unicode() {
      return assert.fail('unicode override');
    }
    get sticky() {
      return assert.fail('sticky override');
    }
    get global() {
      return assert.fail('global override');
    }
    get ignoreCase() {
      return assert.fail('ignoreCase override');
    }
    get hasIndices() {
      return assert.fail('hasIndices override');
    }
    get unicodeSets() {
      return assert.fail('unicodeSets override');
    }
    exec() {
      return assert.fail('exec override');
    }
    [Symbol.match]() {
      return assert.fail('match protocol');
    }
    [Symbol.matchAll]() {
      return assert.fail('matchAll protocol');
    }
    [Symbol.replace]() {
      return assert.fail('replace protocol');
    }
    [Symbol.split]() {
      return assert.fail('split protocol');
    }
  }
  const pattern = new Pattern('(a)', 'dgi');

  pattern.lastIndex = -Infinity;
  Object.freeze(pattern);
  const wrappers = [
    (re) => S.contains('A a', re),
    (re) => S.splitOnce('A a', re),
    (re) => S.splitLast('A a', re),
    (re) => S.replaceMany('A a', [{ target: re, replacement: 'X' }]),
    (re) => S.truncate('A a end', 4, { separator: re })
  ];

  for (const invoke of wrappers) assert.deepEqual(invoke(pattern), invoke(/(a)/dgi));
  assert.equal(pattern.lastIndex, -Infinity);
  const foreign = vm.runInNewContext('/(a)/dgi');

  foreign.lastIndex = 17;
  Object.freeze(foreign);
  for (const invoke of wrappers) assert.deepEqual(invoke(foreign), invoke(/(a)/dgi));
  assert.equal(foreign.lastIndex, 17);
});

test('regex results: returned spans and arrays are fresh and cannot poison later calls', () => {
  const pattern = /a/;
  const first = S.search('aba', pattern);

  first.index = -1;
  first.value = 'bad';
  const all = S.searchAll('aba', [pattern, 'a']);

  all[0].index = 99;
  all.pop();
  assert.deepEqual(S.search('aba', pattern), { index: 0, value: 'a' });
  assert.deepEqual(S.searchAll('aba', [pattern, 'a']), [
    { index: 0, value: 'a' },
    { index: 2, value: 'a' }
  ]);
  const pair = S.splitOnce('a=b=c', '=');

  pair[0] = 'bad';
  assert.deepEqual(S.splitOnce('a=b=c', '='), ['a', 'b=c']);
});
