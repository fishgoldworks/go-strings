'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const S = require('..');
const indices = (str, target, fromIndex) => S.searchAll(str, target, fromIndex).map((m) => m.index);

for (const flags of ['', 'g', 'u', 'gu', 'v', 'gv', 'y', 'gy', 'uy', 'vy', 'du', 'dv']) {
  test(`empty and consuming regex progression (${flags || 'no flags'})`, () => {
    const unicode = flags.includes('u') || flags.includes('v');
    const expected = unicode ? [0, 2, 3] : [0, 1, 2, 3];
    const empty = new RegExp('(?:)', flags);
    const dot = new RegExp('.', flags);

    assert.deepEqual(indices('😀x', empty), expected);
    assert.deepEqual(S.findAll('😀x', dot), unicode ? ['😀', 'x'] : ['\ud83d', '\ude00', 'x']);
    assert.equal(S.count('😀x', empty), expected.length);
    assert.equal(S.replaceAll('😀x', empty, '-'), unicode ? '-😀-x-' : '-\ud83d-\ude00-x-');
    assert.equal(S.removeAll('😀x', empty), '😀x');
    assert.equal(S.findLastIndex('😀x', empty), 3);
    assert.equal(empty.lastIndex, 0);
  });
}

for (const flags of ['u', 'gu', 'v', 'gv']) {
  test(`fromIndex inside a pair cannot rewind a Unicode search (${flags})`, () => {
    assert.deepEqual(indices('😀x', new RegExp('(?:)', flags), 1), [2, 3]);
    assert.deepEqual(S.search('😀x', new RegExp('.', flags), 1), { index: 2, value: 'x' });
    assert.deepEqual(indices('😀', new RegExp('(?:)', flags), 1), [2]);
    assert.equal(S.search('😀', new RegExp('.', flags), 1), undefined);
    assert.equal(S.replaceAll('😀x', new RegExp('(?:)', flags), '-', 1), '😀-x-');
    assert.equal(S.removeAll('😀x', new RegExp('.', flags), 1), '😀');
  });
}

for (const flags of ['uy', 'guy', 'vy', 'gvy']) {
  test(`sticky Unicode searches fail at a split surrogate, rather than moving the requested start (${flags})`, () => {
    assert.deepEqual(indices('😀x', new RegExp('(?:)', flags), 1), []);
    assert.equal(S.search('😀x', new RegExp('.', flags), 1), undefined);
    assert.equal(S.count('😀x', new RegExp('.', flags), 1), 0);
  });
}

test('sticky regexes stop at gaps; last-sticky searches use the forward run from zero', () => {
  assert.deepEqual(indices('aa-aa', /a/y), [0, 1]);
  assert.deepEqual(indices('aa-aa', /a/y, 2), []);
  assert.deepEqual(indices('aa-aa', /a/y, 3), [3, 4]);
  assert.equal(S.findLastIndex('aa-aa', /a/y), 1);
  assert.equal(S.findLastIndex('-aa', /a/y), -1);
  assert.equal(S.findLastIndex('aa-aa', /a/g), 4);
  assert.equal(S.findLastIndex('aa-aa', /a/y, 0), 0);
  assert.deepEqual(indices('ab', /a|$/y), [0]);
});

test('all standard flags retain their matching meaning', () => {
  assert.deepEqual(S.findAll('Ab aB', /ab/i), ['Ab', 'aB']);
  assert.deepEqual(indices('a\nb', /^./m), [0, 2]);
  assert.deepEqual(S.findAll('\n', /./s), ['\n']);
  assert.deepEqual(S.searchAll('A\na', /a/dgim), [
    { index: 0, value: 'A' },
    { index: 2, value: 'a' }
  ]);
  assert.deepEqual(S.findAll('abcé1', /[\p{Letter}&&[^a]]/v), ['b', 'c', 'é']);
  assert.deepEqual(S.findAll('abc', /[\q{ab|c}]/v), ['ab', 'c']);
  assert.deepEqual(S.findAll('a1b2', /(?<letter>[a-z])(?<digit>\d)/d), ['a1', 'b2']);
});

test('true regexes are accepted across realms and custom exec/flag/source overrides are not invoked', () => {
  const foreign = vm.runInNewContext('/ab/gi');

  foreign.lastIndex = 99;
  assert.deepEqual(S.findAll('AB ab', foreign), ['AB', 'ab']);
  assert.equal(foreign.lastIndex, 99);
  class Pattern extends RegExp {
    get flags() {
      throw new Error('flags override');
    }
    get source() {
      throw new Error('source override');
    }
    get global() {
      throw new Error('global override');
    }
    get ignoreCase() {
      throw new Error('ignoreCase override');
    }
    exec() {
      throw new Error('exec override');
    }
  }
  const pattern = new Pattern('a', 'gi');

  pattern.lastIndex = 1;
  assert.deepEqual(S.findAll('A a', pattern), ['A', 'a']);
  assert.equal(pattern.lastIndex, 1);
  const normal = /a/g;

  normal.exec = () => {
    throw new Error('own exec');
  };

  normal[Symbol.match] = false;
  normal.lastIndex = NaN;
  assert.equal(S.count('aaa', normal), 3);
  assert.ok(Number.isNaN(normal.lastIndex));
});

test('all regex APIs leave lastIndex unchanged on success, failure and callback exceptions', () => {
  const names = [
    'search',
    'searchAll',
    'searchLast',
    'find',
    'findAll',
    'findLast',
    'findIndex',
    'findLastIndex',
    'count',
    'remove',
    'removeAll',
    'removeLast',
    'replace',
    'replaceAll',
    'replaceLast'
  ];

  for (const name of names) {
    for (const str of ['', 'aba']) {
      for (const lastIndex of [-3, 1, 999, NaN, Infinity, { custom: true }]) {
        const pattern = /a/g;

        pattern.lastIndex = lastIndex;
        Object.freeze(pattern);
        S[name](str, pattern, ...(name.startsWith('replace') ? ['X'] : []));
        assert.equal(pattern.lastIndex, lastIndex);
      }
    }
  }

  for (const name of ['replace', 'replaceAll', 'replaceLast']) {
    const pattern = /a/g;

    pattern.lastIndex = 99;
    const error = new Error('replacement failure');

    assert.throws(
      () =>
        S[name]('aba', pattern, () => {
          throw error;
        }),
      (e) => e === error
    );
    assert.equal(pattern.lastIndex, 99);
  }
});

test('zero-width matches after consuming alternatives include each boundary at most once', () => {
  assert.deepEqual(indices('abc', /a*/), [0, 1, 2, 3]);
  assert.deepEqual(indices('ab', /(?:ab|)/), [0, 2]);
  assert.deepEqual(indices('aaa', /a*?/), [0, 1, 2, 3]);
  assert.deepEqual(indices('ab\n', /^|$/m), [0, 2, 3]);
  assert.deepEqual(indices('aba', /(?=a)/), [0, 2]);
  assert.deepEqual(indices('😀\ud800x\udc00', /(?:)/u), [0, 2, 3, 4, 5]);
});
