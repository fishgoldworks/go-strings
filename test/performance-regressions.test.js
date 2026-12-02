'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');
const fallback = require('../src/internal/escape-regexp');

// Deterministic work budgets, not timing thresholds. Hooks are synchronous and
// restored before assertions; each Node test file runs in its own process.
function observeRecords(fn) {
  const original = Array.prototype.push;
  let records = 0;

  Array.prototype.push = function (...items) {
    for (const item of items) {
      if (item && typeof item === 'object' && typeof item.index === 'number' && typeof item.value === 'string')
        records++;
    }

    return original.apply(this, items);
  };

  let output;

  try {
    output = fn();
  } finally {
    Array.prototype.push = original;
  }

  return { output, records };
}

for (const target of ['alpha', /alpha/g]) {
  test(`performance: scalar ${typeof target} removal avoids intermediate match records`, () => {
    const input = 'alpha-beta-'.repeat(128);
    const { output, records } = observeRecords(() => S.removeAll(input, target));

    assert.equal(output, '-beta-'.repeat(128));
    assert.equal(records, 0);
  });

  test(`performance: scalar ${typeof target} string replacement avoids intermediate match records`, () => {
    const input = 'alpha-beta-'.repeat(128);
    const { output, records } = observeRecords(() => S.replaceAll(input, target, '$&'));

    assert.equal(output, '$&-beta-'.repeat(128));
    assert.equal(records, 0);
  });
}

test('performance: empty literal removal is constant work after validation', () => {
  const input = 'unchanged'.repeat(1024);
  const original = String.prototype.indexOf;
  let searches = 0;

  String.prototype.indexOf = function (...args) {
    searches++;

    return original.apply(this, args);
  };

  let output, records;

  try {
    ({ output, records } = observeRecords(() => S.removeAll(input, '')));
  } finally {
    String.prototype.indexOf = original;
  }

  assert.equal(searches, 0);
  assert.equal(output, input);
  assert.equal(records, 0);
  assert.throws(() => S.removeAll(input, '', 0.25), RangeError);
});

test('performance: ASCII counting does not iterate Intl segments', () => {
  const original = Intl.Segmenter.prototype.segment;
  let calls = 0;

  Intl.Segmenter.prototype.segment = function (input) {
    calls++;

    return original.call(this, input);
  };

  let count;

  try {
    count = S.countGraphemes('ascii\r\ntext\n'.repeat(100));
  } finally {
    Intl.Segmenter.prototype.segment = original;
  }

  assert.equal(count, 1100);
  assert.equal(calls, 0);
});

test('performance: fallback escaping copies unchanged runs without a string iterator', () => {
  const original = String.prototype[Symbol.iterator];
  let iterations = 0;

  String.prototype[Symbol.iterator] = function () {
    const iterator = original.call(this);

    return {
      [Symbol.iterator]() {
        return this;
      },
      next() {
        iterations++;

        return iterator.next();
      }
    };
  };

  let escaped;

  try {
    escaped = fallback('a' + '_abc'.repeat(1024));
  } finally {
    String.prototype[Symbol.iterator] = original;
  }

  assert.equal(escaped, '\\x61' + '_abc'.repeat(1024));
  assert.equal(iterations, 0);
});

test('performance guards: every ASCII pair agrees with Intl segmentation', () => {
  const oracle = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

  for (let a = 0; a < 128; a++)
    for (let b = 0; b < 128; b++) {
      const input = String.fromCharCode(a, b);

      assert.equal(S.countGraphemes(input), [...oracle.segment(input)].length, `${a},${b}`);
    }
});

test('performance guards: mixed controls and non-ASCII suffixes use correct boundaries', () => {
  const oracle = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

  for (const input of [
    '',
    '\r',
    '\n',
    '\r\n',
    '\r\r\n',
    '\n\r\n',
    '\r\n\r',
    '\x00\x7F',
    'a'.repeat(2048) + '\u0301',
    'a'.repeat(2048) + '👩🏽‍💻',
    '\r\né',
    'x\r\n'.repeat(256)
  ]) {
    assert.equal(S.countGraphemes(input), [...oracle.segment(input)].length);
  }
});

test('performance guards: scalar string replacement preserves boundary and dollar literal semantics', () => {
  for (const target of ['', 'a', /a?/gu, /(?=a)/g, /a/y, /(?<=b)a/g, /$/g]) {
    for (const from of [-1, 0, 1, 2, 5, 99])
      for (const replacement of ['', '$&', '$1', '😀']) {
        const input = 'aba😀';
        const trace = S.searchAll(input, target, from);
        let offset = 0;
        let expected = '';

        for (const match of trace) {
          expected += input.slice(offset, match.index) + replacement;
          offset = match.index + match.value.length;
        }

        expected += input.slice(offset);
        assert.equal(S.replaceAll(input, target, replacement, from), expected);
        assert.equal(S.removeAll(input, target, from), S.replaceAll(input, target, '', from));
      }
  }
});

test('performance guards: effectful replacements are not eagerly coerced or cached', () => {
  let calls = 0;
  const object = {
    toString() {
      return String(++calls);
    }
  };

  assert.equal(S.replaceAll('aaa', 'a', object), '123');
  assert.equal(S.replaceAll('bbb', 'a', object), 'bbb');
  assert.equal(calls, 3);
  const trace = [];

  assert.equal(
    S.replaceAll('aba', /a/g, function (value, index, input) {
      trace.push([value, index, input, arguments.length, this]);

      return S.replaceAll(value, 'a', 'x');
    }),
    'xbx'
  );
  assert.deepEqual(trace, [
    ['a', 0, 'aba', 3, 'aba'],
    ['a', 2, 'aba', 3, 'aba']
  ]);
});

test('performance guards: callback and coercion mutations cannot affect pre-scanned literal matches', () => {
  const original = String.prototype.indexOf;

  for (const kind of ['callback', 'object']) {
    let result;
    let calls = 0;

    function replace() {
      calls++;
      String.prototype.indexOf = () => -1;

      return 'x';
    }

    try {
      result = S.replaceAll('aaa', 'a', kind === 'callback' ? replace : { toString: replace });
    } finally {
      String.prototype.indexOf = original;
    }

    assert.equal(result, 'xxx');
    assert.equal(calls, 3);
  }
});

test('performance guards: frozen patterns keep their lastIndex across all-match fast paths', () => {
  const regex = /(?<a>a)|$/gu;

  regex.lastIndex = 77;
  Object.freeze(regex);
  assert.equal(S.replaceAll('a😀a', regex, '$1'), '$1😀$1$1');
  assert.equal(S.removeAll('a😀a', regex), '😀');
  assert.equal(regex.lastIndex, 77);
});

test('performance: scalar primitive replacements avoid intermediate match records', () => {
  const input = 'alpha-beta-'.repeat(128);

  for (const target of ['alpha', /alpha/g]) {
    for (const replacement of [123, false, null, undefined, 123n, Symbol('x')]) {
      const expectedText = String(replacement);
      const { output, records } = observeRecords(() => S.replaceAll(input, target, replacement));

      assert.equal(output, (expectedText + '-beta-').repeat(128));
      assert.equal(records, 0, `${String(target)} / ${String(replacement)}`);
    }
  }
});

test('performance: singleton replaceMany primitive replacement reuses the scalar streaming path', () => {
  const input = 'alpha-beta-'.repeat(128);

  for (const target of ['alpha', /alpha/g]) {
    const { output, records } = observeRecords(() => S.replaceMany(input, [{ target, replacement: 123 }]));

    assert.equal(output, '123-beta-'.repeat(128));
    assert.equal(records, 0, String(target));
  }
});
