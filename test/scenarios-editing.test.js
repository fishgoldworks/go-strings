'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');
const replacementNames = ['replace', 'replaceAll', 'replaceLast', 'replaceMany', 'replaceRange'];

function invoke(name, text, target, replacement, options) {
  if (name === 'replaceMany') {
    return S.replaceMany(text, [{ target, replacement }], options);
  }

  if (name === 'replaceRange') {
    return S.replaceRange(text, 1, 2, replacement);
  }

  return S[name](text, target, replacement, options);
}

for (const name of replacementNames) {
  test(`callback lifecycle: ${name} preserves this, original input, arity and explicit conversion`, () => {
    const seen = [];
    const result = invoke(name, new String('aba'), 'b', function (match, index, input) {
      seen.push([this, match, index, input, arguments.length]);

      return {
        [Symbol.toPrimitive](hint) {
          assert.equal(hint, 'string');

          return '<$1>';
        }
      };
    });

    assert.equal(result, 'a<$1>a');
    assert.deepEqual(seen, [['aba', 'b', 1, 'aba', 3]]);
  });

  test(`callback lifecycle: ${name} checks thenables without invoking then or returned functions`, () => {
    let thenReads = 0;
    const result = {
      get then() {
        thenReads++;

        return () => assert.fail('must not call then');
      },
      toString() {
        return assert.fail('must reject before coercion');
      }
    };

    assert.throws(() => invoke(name, 'aba', 'b', () => result), { name: 'TypeError', message: /synchronous/ });
    assert.equal(thenReads, 1);
    for (const then of [undefined, null, false, 0, '', {}]) {
      assert.equal(
        invoke(name, 'aba', 'b', () => ({ then, toString: () => 'X' })),
        'aXa'
      );
    }

    const returned = function () {
      return assert.fail('returned function must not be invoked');
    };

    returned.toString = () => 'function-text';
    assert.equal(
      invoke(name, 'aba', 'b', () => returned),
      'afunction-texta'
    );
    const inherited = Object.create({
      then() {
        return assert.fail('inherited then must not execute');
      }
    });

    assert.throws(() => invoke(name, 'aba', 'b', () => inherited), TypeError);
  });

  test(`callback lifecycle: ${name} propagates exact callback, getter and conversion failures`, () => {
    const failures = [new Error('callback'), new TypeError('user code'), 'thrown primitive', null];

    for (const failure of failures) {
      let caught = false;

      try {
        invoke(name, 'aba', 'b', () => {
          throw failure;
        });
      } catch (error) {
        caught = true;
        assert.equal(error, failure);
      }

      assert.equal(caught, true);
    }

    const failure = new Error('coercion failed');

    for (const value of [
      {
        [Symbol.toPrimitive]() {
          throw failure;
        }
      },
      {
        get then() {
          throw failure;
        }
      },
      {
        toString() {
          throw failure;
        }
      }
    ])
      assert.throws(
        () => invoke(name, 'aba', 'b', () => value),
        (error) => error === failure
      );
    assert.throws(() => invoke(name, 'aba', 'b', () => Object.create(null)), TypeError);
  });

  test(`callback lifecycle: ${name} is reentrant with caller-owned regexes`, () => {
    const re = /b/g;

    re.lastIndex = 99;
    assert.equal(
      invoke(name, 'aba', re, function (m, i, input) {
        assert.equal(S.replaceAll(input, re, m.toUpperCase()), 'aBa');
        assert.equal(S.count(input, re), 1);
        assert.equal(S.replaceMany(m, [{ target: /b/, replacement: 'B' }]), 'B');

        return `${m}${i}`;
      }),
      'ab1a'
    );
    assert.equal(re.lastIndex, 99);
  });
}

for (const name of replacementNames.filter((name) => name !== 'replaceRange')) {
  test(`callback lifecycle: ${name} does not evaluate unused replacements`, () => {
    const never = () => assert.fail('unused callback');
    const object = {
      get then() {
        return assert.fail('unused then getter');
      },
      toString: never
    };

    assert.equal(invoke(name, 'abc', 'z', never), 'abc');
    assert.equal(invoke(name, 'abc', 'z', object), 'abc');
    assert.equal(invoke(name, '', 'a', never), '');
  });
}

const captureCases = [
  ['optional unmatched', 'b', /(a)?b/, 'b', 0, [undefined], undefined],
  ['empty participating capture', 'a', /()a/, 'a', 0, [''], undefined],
  ['nested ordered captures', 'abc', /(a(b))(c)/, 'abc', 0, ['ab', 'b', 'c'], undefined],
  ['quantified capture keeps last value', 'aba', /(a|b)+/, 'aba', 0, ['a'], undefined],
  ['lookbehind capture precedes span', 'ab', /(?<=(a))b/, 'b', 1, ['a'], undefined],
  ['lookahead capture follows span', 'ab', /a(?=(b))/, 'a', 0, ['b'], undefined],
  ['zero-width capture', 'ab', /(?=(ab))/, '', 0, ['ab'], undefined],
  ['backreference', 'a-a', /(?<key>a)-\k<key>/, 'a-a', 0, ['a'], { key: 'a' }],
  ['named optional alternative', 'b', /(?<a>a)|(?<b>b)/, 'b', 0, [undefined, 'b'], { a: undefined, b: 'b' }],
  ['Unicode capture offsets', '😀x', /(😀)(x)/du, '😀x', 0, ['😀', 'x'], undefined],
  ['literal has no captures', 'aba', 'b', 'b', 1, [], undefined],
  [
    'prototype-like group names',
    'ab',
    /(?<constructor>a)(?<toString>b)/,
    'ab',
    0,
    ['a', 'b'],
    { constructor: 'a', toString: 'b' }
  ]
];

for (const name of ['replace', 'replaceAll', 'replaceLast', 'replaceMany']) {
  for (const [label, text, target, value, index, captures, groups] of captureCases) {
    test(`captures: ${name} ${label}`, () => {
      let calls = 0;
      const result = invoke(
        name,
        text,
        target,
        function (m, i, input, metadata) {
          calls++;
          assert.equal(arguments.length, 4);
          assert.equal(this, text);
          assert.deepEqual([m, i, input, metadata.captures], [value, index, text, captures]);
          assert.deepEqual(metadata.groups === undefined ? undefined : { ...metadata.groups }, groups);
          if (metadata.groups !== undefined) assert.equal(Object.getPrototypeOf(metadata.groups), null);
          assert.deepEqual(Object.keys(metadata), ['captures', 'groups']);

          return 'X';
        },
        { includeCaptures: true }
      );

      assert.equal(calls, 1);
      assert.equal(result, text.slice(0, index) + 'X' + text.slice(index + value.length));
    });
  }
}

test('captures: metadata snapshots do not leak mutation across selected matches or later calls', () => {
  const snapshots = [];
  const re = /(?<letter>[ab])/g;

  assert.equal(
    S.replaceAll(
      'ab',
      re,
      (m, i, text, meta) => {
        assert.deepEqual(meta.captures, [m]);
        assert.equal(meta.groups.letter, m);
        snapshots.push(meta);
        meta.captures[0] = 'changed';
        meta.groups.letter = 'changed';

        return m.toUpperCase();
      },
      { includeCaptures: true }
    ),
    'AB'
  );
  assert.notEqual(snapshots[0], snapshots[1]);
  assert.notEqual(snapshots[0].captures, snapshots[1].captures);
  assert.notEqual(snapshots[0].groups, snapshots[1].groups);
  assert.equal(
    S.replace('a', re, (m, i, text, meta) => meta.groups.letter, { includeCaptures: true }),
    'a'
  );
});

test('rules: longest match wins before rule priority; equal spans use the first rule', () => {
  const calls = [];
  const rules = [
    {
      target: /(a)/,
      replacement() {
        return assert.fail('short loser');
      }
    },
    {
      target: /(?<whole>ab)/,
      replacement(m, i, text, meta) {
        calls.push([i, meta.groups.whole]);

        return 'B';
      }
    },
    {
      target: /(ab)/,
      replacement() {
        return assert.fail('equal-span loser');
      }
    },
    {
      target: 'bc',
      replacement() {
        return assert.fail('overlap loser');
      }
    }
  ];

  assert.equal(S.replaceMany('abcab', rules, { includeCaptures: true }), 'BcB');
  assert.deepEqual(calls, [
    [0, 'ab'],
    [3, 'ab']
  ]);
});

test('rules: selected callbacks see stable snapshots even when caller arrays and options change', () => {
  const options = { includeCaptures: true };
  const later = {
    target: /(b)/,
    replacement(m, i, input, meta) {
      assert.equal(arguments.length, 4);
      assert.deepEqual(meta.captures, ['b']);

      return 'B';
    }
  };
  const rules = [
    {
      target: /(a)/,
      replacement() {
        rules.length = 0;
        later.target = /z/;
        later.replacement = () => assert.fail('changed rule');
        options.includeCaptures = false;
        options.fromIndex = 99;

        return 'A';
      }
    },
    later
  ];

  assert.equal(S.replaceMany('ab', rules, options), 'AB');
});

test('rules: own target and replacement getters are read once before any callback', () => {
  const events = [];
  const rules = [0, 1].map((i) => ({
    get target() {
      events.push(`target${i}`);

      return i === 0 ? 'a' : 'b';
    },
    get replacement() {
      events.push(`replacement${i}`);

      return () => {
        events.push(`callback${i}`);

        return String(i);
      };
    }
  }));

  assert.equal(S.replaceMany('ab', rules), '01');
  assert.deepEqual(events, ['target0', 'replacement0', 'target1', 'replacement1', 'callback0', 'callback1']);
});

test('rules: exceptions stop later callbacks and skipped spans do not coerce values', () => {
  const sentinel = new Error('stop');
  const seen = [];

  assert.throws(
    () =>
      S.replaceMany('abc', [
        {
          target: 'a',
          replacement() {
            seen.push('a');

            return 'A';
          }
        },
        {
          target: 'b',
          replacement() {
            seen.push('b');
            throw sentinel;
          }
        },
        {
          target: 'c',
          replacement() {
            seen.push('c');

            return 'C';
          }
        }
      ]),
    (error) => error === sentinel
  );
  assert.deepEqual(seen, ['a', 'b']);
  const poison = {
    toString() {
      return assert.fail('loser conversion');
    }
  };

  assert.equal(
    S.replaceMany('abc', [
      { target: 'ab', replacement: 'X' },
      { target: 'bc', replacement: poison }
    ]),
    'Xc'
  );
});

test('rules: consuming matches suppress empty matches at their start and interior, not at their end', () => {
  const calls = [];

  assert.equal(
    S.replaceMany('abc', [
      {
        target: '',
        replacement(m, i) {
          calls.push(i);

          return '-';
        }
      },
      { target: 'ab', replacement: 'X' },
      {
        target: /(?:)/u,
        replacement() {
          return assert.fail('duplicate empty match');
        }
      }
    ]),
    'X-c-'
  );
  assert.deepEqual(calls, [2, 3]);
});

test('removal: union covers crossing, nested and adjacent spans without moving backwards', () => {
  assert.equal(S.removeAll('0123456789abcdef', ['234567', '34', '6789ab', 'cd']), '01ef');
  assert.equal(S.replaceAll('0123456789abcdef', ['234567', '34', '6789ab', 'cd'], ''), '0189abef');
});

test('range callbacks: clamped empty ranges insert exactly once at the original boundary', () => {
  for (const [start, end, index] of [
    [-9, -2, 0],
    [9, 10, 3],
    [1, 1, 1]
  ]) {
    let calls = 0;

    assert.equal(
      S.replaceRange('abc', start, end, function (m, i, text) {
        calls++;
        assert.deepEqual([m, i, text, this, arguments.length], ['', index, 'abc', 'abc', 3]);

        return 'X';
      }),
      'abc'.slice(0, index) + 'X' + 'abc'.slice(index)
    );
    assert.equal(calls, 1);
  }
});

test('captures: default and explicit opt-out preserve three arguments even with options', () => {
  for (const name of ['replace', 'replaceAll', 'replaceLast', 'replaceMany']) {
    for (const options of [
      {},
      { fromIndex: 0 },
      { includeCaptures: undefined },
      { includeCaptures: false },
      Object.create({ includeCaptures: true })
    ]) {
      let calls = 0;

      assert.equal(
        invoke(
          name,
          'b',
          /(b)/,
          function () {
            calls++;
            assert.equal(arguments.length, 3);

            return 'B';
          },
          options
        ),
        'B'
      );
      assert.equal(calls, 1);
    }
  }
});
