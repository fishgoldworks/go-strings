'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const cjs = require('..');
const esmURL = pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href;
const esm = import(esmURL);

async function forApis(action) {
  for (const api of [cjs, await esm]) action(api);
}

// Fixed expectations originate in each case, not in another go-strings function.
// Last-edit/split callers are included only to check propagation of the selected span.
function expectLast(api, text, target, bound, expected) {
  assert.deepEqual(api.searchLast(text, target, bound), expected);
  assert.equal(api.findLast(text, target, bound), expected?.value);
  assert.equal(api.findLastIndex(text, target, bound), expected?.index ?? -1);
  if (typeof target === 'string') assert.equal(api.lastIndexOf(text, target, bound), expected?.index ?? -1);
  const before = expected === undefined ? '' : text.slice(0, expected.index);
  const after = expected === undefined ? '' : text.slice(expected.index + expected.value.length);

  assert.equal(api.removeLast(text, target, bound), expected === undefined ? text : before + after);
  assert.equal(api.replaceLast(text, target, '<$&>', bound), expected === undefined ? text : before + '<$&>' + after);
  assert.deepEqual(api.splitLast(text, target, bound), expected === undefined ? undefined : [before, after]);
}

test('backward bounds: split-surrogate upper bounds keep earlier complete Unicode matches eligible', async () => {
  await forApis((api) => {
    for (const flags of ['u', 'uy', 'v', 'vy', 'dgu', 'dgv']) {
      const dot = new RegExp('.', flags);
      const empty = new RegExp('(?:)', flags);
      const state = { valueOf: () => assert.fail('caller lastIndex must not be converted') };

      dot.lastIndex = state;
      empty.lastIndex = state;
      Object.freeze(dot);
      Object.freeze(empty);
      for (const bound of [Number.MIN_SAFE_INTEGER, -1, -0, 0, 1]) {
        expectLast(api, '😀x', dot, bound, { index: 0, value: '😀' });
        expectLast(api, '😀x', empty, bound, { index: 0, value: '' });
      }

      expectLast(api, '😀x', dot, 2, { index: 2, value: 'x' });
      expectLast(api, '😀x', empty, 2, { index: 2, value: '' });
      for (const bound of [undefined, 3, 4, Number.MAX_SAFE_INTEGER]) {
        expectLast(api, '😀x', dot, bound, { index: 2, value: 'x' });
        expectLast(api, '😀x', empty, bound, { index: 3, value: '' });
      }

      assert.equal(dot.lastIndex, state);
      assert.equal(empty.lastIndex, state);
    }

    expectLast(api, '😀x', '', 1, { index: 1, value: '' });
    expectLast(api, '😀x', '\ude00', 1, { index: 1, value: '\ude00' });
    expectLast(api, '😀x', /./, 1, { index: 1, value: '\ude00' });
    expectLast(api, '😀x', /x/u, 1, undefined);
    expectLast(api, '', /(?:)/uy, 1, { index: 0, value: '' });
    expectLast(api, '', /./u, 1, undefined);
    // The documentation's lower-bound rule is specific to FORWARD calls.
    assert.deepEqual(api.search('😀x', /./u, 1), { index: 2, value: 'x' });
    assert.equal(api.search('😀x', /./uy, 1), undefined);
  });
});

test('backward bounds: lookaround sees the full suffix and sticky scans do not restart at the bound', async () => {
  await forApis((api) => {
    for (const [text, target, bound, expected] of [
      ['xABCDz', /ABCD(?=z)/, 1, { index: 1, value: 'ABCD' }],
      ['xABCDz', /(?<=x)ABCD(?=z)/, 2, { index: 1, value: 'ABCD' }],
      ['ab', /a$/, 0, undefined],
      ['a\nb', /^b/m, 2, { index: 2, value: 'b' }],
      ['a\nb', /$/m, 1, { index: 1, value: '' }],
      ['aa-aa', /a/y, 4, { index: 1, value: 'a' }],
      ['-aa', /a/y, 2, undefined],
      ['aa-aa', /a/g, 4, { index: 4, value: 'a' }],
      ['ab😀x', /([\q{ab|😀}])?/vy, 3, { index: 2, value: '😀' }],
      ['aba', /a|aba/, 1, { index: 0, value: 'a' }],
      ['aba', /aba|a/, 1, { index: 0, value: 'aba' }],
      ['ababa', 'aba', 2, { index: 2, value: 'aba' }],
      ['ababa', /aba/, 2, { index: 0, value: 'aba' }]
    ]) {
      expectLast(api, text, target, bound, expected);
    }
  });
});

test('backward captures: metadata belongs to the last eligible span, not an earlier or out-of-bound match', async () => {
  await forApis((api) => {
    const text = 'a=1 b=22 c';
    const pattern = /(?<key>[abc])(?:=(?<value>\d+))?/dgu;

    pattern.lastIndex = 50;
    Object.freeze(pattern);
    const seen = [];

    for (const [bound, expected, captures, groups] of [
      [5, { index: 4, value: 'b=22' }, ['b', '22'], { key: 'b', value: '22' }],
      [9, { index: 9, value: 'c' }, ['c', undefined], { key: 'c', value: undefined }],
      [4, { index: 4, value: 'b=22' }, ['b', '22'], { key: 'b', value: '22' }],
      [0, { index: 0, value: 'a=1' }, ['a', '1'], { key: 'a', value: '1' }]
    ]) {
      let calls = 0;
      const output = api.replaceLast(
        text,
        pattern,
        function (value, index, input, metadata) {
          calls++;
          assert.equal(arguments.length, 4);
          assert.equal(this, text);
          assert.deepEqual({ index, value }, expected);
          assert.equal(input, text);
          assert.deepEqual(metadata.captures, captures);
          assert.deepEqual({ ...metadata.groups }, groups);
          assert.equal(Object.getPrototypeOf(metadata.groups), null);
          for (const previous of seen) {
            assert.notEqual(metadata, previous);
            assert.notEqual(metadata.captures, previous.captures);
            assert.notEqual(metadata.groups, previous.groups);
          }

          seen.push(metadata);
          metadata.captures[0] = 'edited';
          metadata.groups.key = 'edited';

          return '#';
        },
        { fromIndex: bound, includeCaptures: true }
      );

      assert.equal(calls, 1);
      assert.equal(output, text.slice(0, expected.index) + '#' + text.slice(expected.index + expected.value.length));
      assert.equal(pattern.lastIndex, 50);
    }

    const lookahead = /(?=(?<letter>[ab]))/dgu;
    let calls = 0;

    assert.equal(
      api.replaceLast(
        '😀ab',
        lookahead,
        (value, index, input, metadata) => {
          calls++;
          assert.deepEqual([value, index, input, metadata.captures], ['', 2, '😀ab', ['a']]);
          assert.deepEqual({ ...metadata.groups }, { letter: 'a' });

          return '#';
        },
        { fromIndex: 2, includeCaptures: true }
      ),
      '😀#ab'
    );
    assert.equal(calls, 1);
    assert.equal(
      api.replaceLast('😀ab', lookahead, () => assert.fail('no eligible callback'), {
        fromIndex: 1,
        includeCaptures: true
      }),
      '😀ab'
    );
  });
});

test('backward bounds: native scanning stops once no further eligible match is possible', () => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `
    'use strict';
    const assert = require('node:assert/strict');
    const apply = Reflect.apply;
    const original = RegExp.prototype.exec;
    let active = false;
    let calls = 0;
    RegExp.prototype.exec = function (text) {
      if (active && this.source === 'a04b') calls++;
      return apply(original, this, [text]);
    };
    (async () => {
      const apis = [require(${JSON.stringify(path.resolve(__dirname, '..'))}), await import(${JSON.stringify(esmURL)})];
      const text = 'a04b--a04b--a04b';
      for (const api of apis) {
        for (const [bound, expectedIndex, expectedCalls] of [[0, 0, 1], [4, 0, 2], [6, 6, 2]]) {
          const expected = { index: expectedIndex, value: 'a04b' };
          for (const [run, value] of [
            [() => api.searchLast(text, /a04b/, bound), expected],
            [() => api.findLastIndex(text, /a04b/, bound), expectedIndex],
            [() => api.findLast(text, /a04b/, bound), 'a04b'],
            [() => api.removeLast(text, /a04b/, bound), text.slice(0, expectedIndex) + text.slice(expectedIndex + 4)],
            [() => api.replaceLast(text, /a04b/, '#', bound), text.slice(0, expectedIndex) + '#' + text.slice(expectedIndex + 4)],
            [() => api.splitLast(text, /a04b/, bound), [text.slice(0, expectedIndex), text.slice(expectedIndex + 4)]]
          ]) {
            calls = 0;
            active = true;
            let actual;
            try { actual = run(); } finally { active = false; }
            assert.deepEqual(actual, value);
            assert.equal(calls, expectedCalls);
          }
        }
        calls = 0;
        active = true;
        const all = api.searchAll(text, /a04b/);
        active = false;
        assert.equal(all.length, 3);
        assert.equal(calls, 4, 'full-scan control must detect all native executions');
      }
      console.log('BACKWARD-SCAN-COMPLETE');
    })().catch((error) => { console.error(error); process.exitCode = 1; });
  `
    ],
    { encoding: 'utf8', timeout: 5000 }
  );

  assert.equal(child.error, undefined);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.match(child.stdout, /BACKWARD-SCAN-COMPLETE/);
});
