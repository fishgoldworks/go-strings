'use strict';

const assert = require('node:assert/strict');

// This module is copied into the installed consumer, never into the npm payload.
// It uses only the passed PUBLIC package namespace, not source paths or internals.
module.exports = function checkInstalledScenarios(S) {
  assert.equal(S.camelCase(S.removePrefix('APP_USER_PROFILE', 'APP_')), 'userProfile');
  assert.equal(S.kebabCase('ÉclairHTTPStatus'), 'éclair-http-status');
  assert.deepEqual(S.splitWords('XMLHttpRequest'), ['XML', 'Http', 'Request']);
  assert.equal(S.convertCase('HTTPStatus', S.CASES.UPPER_SNAKE), 'HTTP_STATUS');
  assert.equal(Object.isFrozen(S.CASES), true);
  assert.throws(function () {
    S.camelCase(new String('hello'));
  }, TypeError);

  const guarded = new Proxy(
    function (m, i, input) {
      assert.equal(this, input);
      assert.equal(arguments.length, 3);

      return m.toUpperCase();
    },
    {
      get() {
        assert.fail('replacement callback properties must not be read');
      }
    }
  );

  assert.equal(S.replace('a', 'a', guarded), 'A');
  assert.equal(S.replaceAll('aba', ['a'], guarded), 'AbA');
  assert.equal(S.replaceLast('aba', /a/, guarded), 'abA');
  assert.equal(S.replaceRange('aba', 0, 1, guarded), 'Aba');
  assert.equal(S.replaceMany('aba', [{ target: 'a', replacement: guarded }]), 'AbA');
  assert.equal(S.count('aba', ['a']), 2);
  assert.equal(S.removeAll('aba', ['a']), 'b');
  // Malformed proxy lengths must fail before any entry or replacement is used.
  for (const length of ['2', undefined, null, 0.5, -1, 0x100000000]) {
    const expected = typeof length === 'number' ? RangeError : TypeError;
    const invalid = new Proxy([], {
      get(target, key) {
        assert.equal(key, 'length');

        return length;
      }
    });

    assert.throws(() => S.count('a', invalid), expected);
    assert.throws(() => S.replaceAll('a', invalid, guarded), expected);
    assert.throws(() => S.replaceMany('a', invalid), expected);
  }

  const pattern = /(?<key>\w+)=(?<value>\w+)/g;

  pattern.lastIndex = 88;
  Object.freeze(pattern);
  const calls = [];

  assert.equal(
    S.replaceAll(
      'a=1 b=2',
      pattern,
      function (m, i, input, meta) {
        calls.push([i, arguments.length, this]);

        return meta.groups.value + ':' + meta.groups.key;
      },
      { includeCaptures: true }
    ),
    '1:a 2:b'
  );
  assert.deepEqual(calls, [
    [0, 4, 'a=1 b=2'],
    [4, 4, 'a=1 b=2']
  ]);
  assert.equal(pattern.lastIndex, 88);
  assert.equal(
    S.replaceMany('draft final', [
      { target: 'draft', replacement: 'final' },
      { target: 'final', replacement: 'published' }
    ]),
    'final published'
  );
  assert.equal(
    S.replaceMany(
      'ab',
      [
        { target: /(?<x>ab)/, replacement: (m, i, text, meta) => meta.groups.x.toUpperCase() },
        {
          target: 'a',
          replacement() {
            assert.fail('short rule');
          }
        }
      ],
      { includeCaptures: true }
    ),
    'AB'
  );
  for (const operation of [
    () => S.replace('a', 'a', async () => 'X'),
    () => S.replaceAll('a', 'a', () => ({ then() {} })),
    () => S.replaceLast('a', 'a', () => Promise.resolve('X')),
    () => S.replaceMany('a', [{ target: 'a', replacement: () => ({ then() {} }) }]),
    () => S.replaceRange('a', 0, 1, async () => 'X')
  ])
    assert.throws(operation, { name: 'TypeError', message: /synchronous/ });
  assert.equal(S.truncate('👩🏽‍💻, dog, mouse', 7, { unit: 'grapheme', separator: ', ', suffix: '…' }), '👩🏽‍💻, dog…');
  assert.equal(S.countGraphemes('e\u0301👩🏽‍💻\r\n🇳🇿'), 4);
  assert.equal(S.truncate('Hello   world', 9, { suffix: '…', avoidSlicingWord: true }), 'Hello…');
  assert.equal(S.escapeRegExp('C++ (beginner)'), '\\x43\\+\\+\\x20\\(beginner\\)');
  assert.equal(S.escapeRegExp('\ud800-'), '\\ud800\\x2d');
  assert.deepEqual(S.searchAll('😀x', /(?:)/u, 1), [
    { index: 2, value: '' },
    { index: 3, value: '' }
  ]);
  assert.deepEqual(S.searchAll('😀x', /(?:)/uy, 1), []);
  assert.deepEqual(S.search('ab', /(?<=a)b/, 1), { index: 1, value: 'b' });
  assert.equal(S.search('abc', /^b/, 1), undefined);
  assert.equal(S.removeAll('abc', ['ab', 'bc']), '');
  assert.equal(S.replaceAll('abc', ['ab', 'bc'], ''), 'c');
  assert.deepEqual(S.splitLast('aaa', 'aa'), ['a', '']);
  assert.deepEqual(S.splitLast('aaa', /aa/), ['', 'a']);
  assert.throws(() => S.replaceMany('a', [{ target: 'a', replacement: 'X', typo: true }]), TypeError);
  assert.throws(() => S.replace('a', 'a', 'X', { fromIndex: 0.5 }), RangeError);
  assert.throws(() => S.truncate('a', 2, { separator: ',', avoidSlicingWord: true }), TypeError);
};
