'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');

test('append and insert stringify explicit values in argument order; no values are a no-op', () => {
  const values = [12, null, undefined, true, 123n, Symbol('x'), [1, 2], { a: 1 }];
  const expected = values.map(String).join('');

  assert.equal(S.append('!', ...values), '!' + expected);
  assert.equal(S.insert('ab', 1, ...values), 'a' + expected + 'b');
  assert.equal(S.append('abc'), 'abc');
  assert.equal(S.insert('abc', 1), 'abc');
  assert.equal(S.insert('abc', 1, undefined), 'aundefinedbc');
  assert.equal(S.insert('abc', -99, 'X'), 'Xabc');
  assert.equal(S.insert('abc', 99, 'X'), 'abcX');
  const calls = [];
  const value = {
    [Symbol.toPrimitive](hint) {
      calls.push(hint);

      return calls.length;
    }
  };

  assert.equal(S.append('', value, value), '12');
  assert.deepEqual(calls, ['string', 'string']);
});

test('replacement values and callback return values use explicit String conversion', () => {
  for (const name of ['replace', 'replaceAll', 'replaceLast']) {
    for (const value of [null, undefined, 123, 123n, false, Symbol('x'), [1, 2], { a: 1 }]) {
      assert.equal(S[name]('a', 'a', value), String(value));
      assert.equal(
        S[name]('a', 'a', () => value),
        String(value)
      );
    }
  }

  let count = 0;
  const value = {
    toString() {
      return String(++count);
    }
  };

  assert.equal(S.replaceAll('aa', 'a', value), '12');
  assert.equal(S.replaceAll('aa', ['aa', 'a'], value), '3');
});

test('missing matches never invoke callbacks or stringify the replacement', () => {
  for (const name of ['replace', 'replaceAll', 'replaceLast']) {
    assert.equal(
      S[name]('abc', 'z', () => {
        throw new Error('not called');
      }),
      'abc'
    );
    assert.equal(
      S[name]('abc', 'z', {
        toString() {
          throw new Error('not converted');
        }
      }),
      'abc'
    );
  }

  assert.equal(
    S.replaceAll('abc', [], () => {
      throw new Error('empty targets');
    }),
    'abc'
  );
});

test('callbacks run only for selected spans, in input order, with original coordinates', () => {
  const calls = [];
  const result = S.replaceAll('abcdef', ['bc', 'ab', 'de', 'abcd'], (value, index, input) => {
    calls.push([value, index, input]);

    return `<${value}>`;
  });

  assert.equal(result, '<abcd>ef');
  assert.deepEqual(calls, [['abcd', 0, 'abcdef']]);
  assert.equal(
    S.replaceLast('a-a-a', /a/, (value, index) => `${value}${index}`, 3),
    'a-a2-a'
  );
});

test('callbacks cannot change the match set by mutating target arrays or caller regexes', () => {
  const re = /a/g;
  const targets = [re, 'b'];
  const calls = [];

  assert.equal(
    S.replaceAll('ababa', targets, (value, index) => {
      targets.length = 0;
      re.lastIndex = 999;
      calls.push(index);

      return value.toUpperCase();
    }),
    'ABABA'
  );
  assert.deepEqual(calls, [0, 1, 2, 3, 4]);
  // A callback's own intentional write is not undone by the library.
  assert.equal(re.lastIndex, 999);
});

test('callback and conversion failures propagate unchanged', () => {
  const failure = new Error('conversion failed');
  const value = {
    toString() {
      throw failure;
    }
  };

  assert.throws(
    () => S.append('a', value),
    (e) => e === failure
  );
  assert.throws(
    () => S.insert('a', 0, value),
    (e) => e === failure
  );
  for (const name of ['replace', 'replaceAll', 'replaceLast']) {
    assert.throws(
      () => S[name]('a', 'a', value),
      (e) => e === failure
    );
    assert.throws(
      () => S[name]('a', 'a', () => value),
      (e) => e === failure
    );
  }
});

test('empty targets insert at boundaries and removing them changes nothing', () => {
  assert.equal(S.replace('', '', 'X'), 'X');
  assert.equal(S.replaceLast('', '', 'X'), 'X');
  assert.equal(S.replaceLast('abc', '', 'X'), 'abcX');
  assert.equal(S.replaceLast('abc', '', 'X', 1), 'aXbc');
  assert.equal(S.replaceAll('ab', ['', /(?:)/, ''], 'X'), 'XaXbX');
  assert.equal(S.replaceAll('ab', ['', 'a', /a/], 'X'), 'XXbX');
  assert.equal(S.removeAll('ab', ['', /(?:)/]), 'ab');
  assert.equal(S.remove('ab', ''), 'ab');
  assert.equal(S.removeLast('ab', ''), 'ab');
});

test('removal handles repeated and chained overlaps independent of target order', () => {
  assert.equal(S.removeAll('abcdef', ['bc', 'cde', 'ef']), 'a');
  assert.equal(S.removeAll('abcdef', ['ef', 'cde', 'bc']), 'a');
  assert.equal(S.removeAll('abcdef', ['bc', 'bc', /bc/, 'ef']), 'ad');
  assert.equal(S.removeAll('abc', ['ab', 'bc'], 1), 'a');
  assert.equal(S.removeAll('abc', []), 'abc');
  assert.equal(S.removeAll('abc', ['z', /q/]), 'abc');
});

test('truncate keeps the original whitespace-boundary convention and has no implicit ellipsis', () => {
  for (const space of [' ', '\t', '\n', '\r', '\u00a0', '\u2003']) {
    assert.equal(S.truncate(`one${space}two`, 5, true), 'one');
    assert.equal(S.truncate(`one${space}two`, 3, true), 'one');
  }

  assert.equal(S.truncate('one  two', 5, true), 'one');
  assert.equal(S.truncate('abcdefgh', 5), 'abcde');
  assert.equal(S.truncate('abc', 99, true), 'abc');
  assert.equal(S.truncate('abc', 0), '');
  assert.equal(S.truncate('😀x', 0), '');
  assert.equal(S.truncate('a\ud800x', 2), 'a\ud800');
  assert.equal(S.truncate('a\udc00x', 2), 'a\udc00');
  assert.equal(S.truncate('e\u0301x', 1), 'e'); // not grapheme segmentation
});
