'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const S = require('..');

for (const name of ['replace', 'replaceAll', 'replaceLast', 'replaceRange']) {
  const args = name === 'replaceRange' ? ['abc', 1, 2] : ['abc', 'b'];

  test(`${name} rejects thenable callback results rather than corrupting text`, () => {
    for (const value of [Promise.resolve('X'), { then() {} }, Object.assign(() => {}, { then() {} })]) {
      assert.throws(() => S[name](...args, () => value), { name: 'TypeError', message: /synchronous|thenable/i });
    }

    assert.equal(
      S[name](...args, () => ({ then: 1, toString: () => 'X' })),
      'aXc'
    );
    assert.equal(
      S[name](...args, () => undefined),
      'aundefinedc'
    );
    assert.equal(
      S[name](...args, () => Symbol('x')),
      'aSymbol(x)c'
    );
    const err = new Error('getter');

    assert.throws(
      () =>
        S[name](...args, () => ({
          get then() {
            throw err;
          }
        })),
      (e) => e === err
    );
  });
}

test('replacements preserve three arguments, literal conversion and no-match lazy behavior', () => {
  assert.equal(
    S.replace('abc', 'b', function (m, i, input) {
      assert.equal(arguments.length, 3);
      assert.equal(this, input);

      return m.toUpperCase();
    }),
    'aBc'
  );
  assert.equal(
    S.replace('abc', 'z', () => {
      throw new Error('unreachable');
    }),
    'abc'
  );
  assert.equal(S.replace('abc', 'b', Promise.resolve('X')), 'a[object Promise]c');
  assert.equal(
    S.replace('abc', 'b', () => null),
    'anullc'
  );
});

test('captures are opt-in and preserve the original callback prefix and context', () => {
  const pattern = /(?<key>\w+)=(?<value>\w+)/g;

  pattern.lastIndex = 100;
  const seen = [];
  const result = S.replaceAll(
    'a=1 b=2',
    pattern,
    function (m, i, input, metadata) {
      assert.equal(arguments.length, 4);
      assert.equal(this, input);
      seen.push([m, i, [...metadata.captures], { ...metadata.groups }]);

      return `${metadata.groups.value}:${metadata.groups.key}`;
    },
    { includeCaptures: true }
  );

  assert.equal(result, '1:a 2:b');
  assert.equal(pattern.lastIndex, 100);
  assert.deepEqual(seen, [
    ['a=1', 0, ['a', '1'], { key: 'a', value: '1' }],
    ['b=2', 4, ['b', '2'], { key: 'b', value: '2' }]
  ]);
  assert.deepEqual(S.search('a=1', pattern), { index: 0, value: 'a=1' });
});

test('first/last replacement captures support offsets, optional groups and literal targets', () => {
  for (const [name, start, expected] of [
    ['replace', 3, 'a=1 2'],
    ['replaceLast', 3, 'a=1 2']
  ]) {
    assert.equal(
      S[name]('a=1 b=2', /\w=(\d)/, (m, i, s, c) => c.captures[0], { fromIndex: start + 1, includeCaptures: true }),
      expected
    );
  }

  assert.equal(
    S.replace(
      'b',
      /(a)?b/,
      (m, i, s, c) => {
        assert.deepEqual(c.captures, [undefined]);
        assert.equal(c.groups, undefined);

        return 'X';
      },
      { includeCaptures: true }
    ),
    'X'
  );
  assert.equal(
    S.replaceLast(
      'aba',
      'a',
      (m, i, s, c) => {
        assert.deepEqual(c, { captures: [], groups: undefined });

        return 'X';
      },
      { includeCaptures: true }
    ),
    'abX'
  );
  assert.equal(
    S.replace(
      'a',
      /(?<__proto__>a)/,
      (m, i, s, c) => {
        assert.equal(Object.getPrototypeOf(c.groups), null);

        return c.groups.__proto__;
      },
      { includeCaptures: true }
    ),
    'a'
  );
  assert.equal(
    S.replaceAll('a', [/(a)/, /a()/], (m, i, s, c) => c.captures[0], { includeCaptures: true }),
    'a'
  );
});

test('replacement options are strict, own-only, validated even without matches', () => {
  for (const name of ['replace', 'replaceAll', 'replaceLast']) {
    for (const value of [
      null,
      [],
      '1',
      new Number(1),
      { includesCaptures: true },
      { includeCaptures: 1 },
      { fromIndex: '1' },
      { fromIndex: 1.1 },
      { [Symbol()]: true }
    ]) {
      assert.throws(() => S[name]('', '', 'X', value));
    }

    assert.equal(S[name]('abc', 'b', 'X', { includeCaptures: false }), 'aXc');
    assert.equal(S[name]('abc', 'b', 'X', { includeCaptures: undefined, fromIndex: undefined }), 'aXc');
    assert.equal(S[name]('abc', 'b', 'X', Object.create({ includeCaptures: 1 })), 'aXc');
    const err = new Error('options getter');

    assert.throws(
      () =>
        S[name]('abc', 'b', 'X', {
          get includeCaptures() {
            throw err;
          }
        }),
      (e) => e === err
    );
  }
});

test('replaceMany replaces independent rules against original input only', () => {
  assert.equal(typeof S.replaceMany, 'function');
  assert.equal(
    S.replaceMany('draft final', [
      { target: 'draft', replacement: 'final' },
      { target: 'final', replacement: 'published' }
    ]),
    'final published'
  );
  assert.equal(
    S.replaceMany('Ref #123: $45.00', [
      { target: /#\d+/, replacement: (v) => `ORDER-${v.slice(1)}` },
      { target: /\$\d+\.\d{2}/, replacement: (v) => `${v.slice(1)} USD` }
    ]),
    'Ref ORDER-123: 45.00 USD'
  );
  assert.equal(S.replaceMany('abc', []), 'abc');
});

test('replaceMany uses leftmost-longest then rule order, including duplicate empty spans', () => {
  assert.equal(
    S.replaceMany('abcab', [
      { target: 'a', replacement: 'A' },
      { target: 'ab', replacement: 'B' },
      {
        target: /ab/,
        replacement: () => {
          throw Error('tie loser');
        }
      },
      { target: 'bc', replacement: 'C' }
    ]),
    'BcB'
  );
  assert.equal(
    S.replaceMany('ab', [
      { target: '', replacement: '-' },
      { target: /(?:)/, replacement: '+' }
    ]),
    '-a-b-'
  );
  assert.equal(
    S.replaceMany('abc', [
      { target: 'a', replacement: 'X' },
      { target: '', replacement: '-' }
    ]),
    'X-b-c-'
  );
  assert.equal(S.replaceMany('aaa', [{ target: 'a', replacement: 'X' }], 1), 'aXX');
});

test('replaceMany validates and snapshots all dense rules before callbacks', () => {
  let called = 0;

  for (const rules of [
    null,
    {},
    [null],
    [{ target: 'a' }],
    [{ replacement: 'X' }],
    [{ target: ['a'], replacement: 'X' }],
    [{ target: 'a', replacement: 'X', other: 1 }],
    Array(1),
    [Object.create({ target: 'a', replacement: 'X' })]
  ]) {
    assert.throws(() => S.replaceMany('a', rules), TypeError);
  }

  assert.throws(
    () =>
      S.replaceMany('a', [
        {
          target: 'a',
          replacement: () => {
            called++;

            return 'X';
          }
        },
        { target: 1, replacement: 'Y' }
      ]),
    TypeError
  );
  assert.equal(called, 0);
  const rules = [
    {
      target: 'a',
      replacement: () => {
        rules[1].replacement = 'bad';

        return 'A';
      }
    },
    { target: 'b', replacement: 'B' }
  ];

  assert.equal(S.replaceMany('ab', rules), 'AB');
  assert.equal(S.replaceMany('a', [{ target: 'a', replacement: undefined }]), 'undefined');
  const frozen = Object.freeze([Object.freeze({ target: 'a', replacement: 'A' })]);

  assert.equal(S.replaceMany('aa', frozen), 'AA');
  assert.equal(S.replaceMany('a', vm.runInNewContext('([{target:"a",replacement:"A"}])')), 'A');
});

test('replaceMany shares captures, callback safety, regex isolation and original coordinates', () => {
  const r = /(a)/g;

  r.lastIndex = 2;
  assert.equal(
    S.replaceMany('aba', [{ target: r, replacement: (m, i, s, c) => `${c.captures[0]}${i}` }], {
      includeCaptures: true
    }),
    'a0ba2'
  );
  assert.equal(r.lastIndex, 2);
  assert.throws(() => S.replaceMany('a', [{ target: 'a', replacement: async () => 'X' }]), TypeError);
  assert.equal(
    S.replaceMany('a', [
      {
        target: 'a',
        replacement: function () {
          assert.equal(arguments.length, 3);

          return 'A';
        }
      }
    ]),
    'A'
  );
});

test('optional regex flag descriptors do not prevent package import', () => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `delete RegExp.prototype.unicodeSets; delete RegExp.prototype.hasIndices; const S=require(${JSON.stringify(require.resolve('..'))}); if(!S.contains('abc',/b/))process.exit(2);`
    ],
    { encoding: 'utf8', timeout: 3000 }
  );

  assert.equal(child.status, 0, child.stderr);
});
