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

function expectCollection(api, text, targets, from, expected) {
  assert.deepEqual(api.searchAll(text, targets, from), expected);
  assert.deepEqual(
    api.findAll(text, targets, from),
    expected.map((match) => match.value)
  );
  assert.equal(api.count(text, targets, from), expected.length);
}

test('forward collection: equal-span capture priority is independent of sort stability', async () => {
  await forApis((api) => {
    const original = Array.prototype.sort;
    const reverse = Array.prototype.reverse;
    const apply = Reflect.apply;
    let control;
    let output;
    const seen = [];

    // A lawful unstable sort may reverse comparator ties. Run synchronously and
    // restore before assertions; this models tie freedom, not an older runtime.
    Array.prototype.sort = function (compare) {
      apply(reverse, this, []);

      return apply(original, this, [compare]);
    };

    try {
      control = [{ order: 1 }, { order: 2 }].sort(() => 0).map((item) => item.order);
      output = api.replaceAll(
        'aba aba',
        [/(?<short>a)/, /(?<first>ab)/, /(?<second>a)b/, /(?:ab)/, 'ab'],
        (value, index, input, metadata) => {
          seen.push([value, index, input, metadata.captures, metadata.groups]);

          return `<${value}>`;
        },
        { includeCaptures: true }
      );
    } finally {
      Array.prototype.sort = original;
    }

    assert.deepEqual(control, [2, 1], 'the test must actually reverse comparator ties');
    assert.equal(output, '<ab><a> <ab><a>');
    assert.deepEqual(
      seen.map(([value, index, input, captures]) => [value, index, input, captures]),
      [
        ['ab', 0, 'aba aba', ['ab']],
        ['a', 2, 'aba aba', ['a']],
        ['ab', 4, 'aba aba', ['ab']],
        ['a', 6, 'aba aba', ['a']]
      ]
    );
    assert.deepEqual(Object.keys(seen[0][4]), ['first']);
    assert.deepEqual(Object.keys(seen[1][4]), ['short']);
    assert.equal(Object.getPrototypeOf(seen[0][4]), null);
    assert.notEqual(seen[0][4], seen[2][4]);
  });
});

test('forward collection: literal, Unicode and sticky targets retain independent scan boundaries', async () => {
  await forApis((api) => {
    const targets = ['aa', /aa/g, /a/y, /(?:)/u, '', /ab/g, /(?=a)/u, /a/g];

    for (const target of targets) {
      if (target instanceof RegExp) {
        target.lastIndex = 99;
        Object.freeze(target);
      }
    }

    const expected = [
      { index: 1, value: '' },
      { index: 2, value: 'aa' },
      { index: 2, value: 'a' },
      { index: 2, value: '' },
      { index: 3, value: 'ab' },
      { index: 3, value: 'a' },
      { index: 3, value: '' },
      { index: 4, value: '' },
      { index: 5, value: 'a' },
      { index: 5, value: '' },
      { index: 6, value: '' }
    ];

    expectCollection(api, '😀aaba', targets, 1, expected);
    expectCollection(api, '😀aaba', targets.slice().reverse(), 1, expected);
    expectCollection(api, '😀aaba', targets, 2, expected.slice(1));
    expectCollection(api, '😀aaba', targets, 1, expected);
    for (const target of targets) if (target instanceof RegExp) assert.equal(target.lastIndex, 99);
    // A scalar alternative is resolved by the regex engine, not by the
    // cross-target longest-span policy used above.
    expectCollection(api, 'ab', /a|ab/, 0, [{ index: 0, value: 'a' }]);
    expectCollection(api, 'ab', ['a', 'ab'], 0, [
      { index: 0, value: 'ab' },
      { index: 0, value: 'a' }
    ]);
  });
});

test('forward collection: optional v-mode string atoms preserve zero-width capture progression', async () => {
  await forApis((api) => {
    const pattern = /([\q{ab|😀}])?/dv;
    const expected = [
      { index: 0, value: 'ab' },
      { index: 2, value: '😀' },
      { index: 4, value: '' },
      { index: 5, value: '' }
    ];

    expectCollection(api, 'ab😀x', pattern, 0, expected);
    expectCollection(api, 'ab😀x', pattern, 3, expected.slice(2));
    expectCollection(api, 'ab😀x', /([\q{ab|😀}])?/vy, 3, []);
    const seen = [];
    const result = api.replaceAll(
      'ab😀x',
      pattern,
      (value, index, input, metadata) => {
        seen.push([value, index, metadata.captures]);

        return index;
      },
      { includeCaptures: true }
    );

    assert.equal(result, '024x5');
    assert.deepEqual(seen, [
      ['ab', 0, ['ab']],
      ['😀', 2, ['😀']],
      ['', 4, [undefined]],
      ['', 5, [undefined]]
    ]);
  });
});

test('forward collection: first-result APIs stop native matching after the first eligible result', () => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `
      'use strict';
      const assert = require('node:assert/strict');
      const nativeExec = RegExp.prototype.exec;
      const apply = Reflect.apply;
      let calls = 0;
      let active = false;
      RegExp.prototype.exec = function(input) {
        if (active && (this.source === 'a04a' || this.source === 'missing-a04a')) calls++;
        return apply(nativeExec, this, [input]);
      };
      (async () => {
        const apis = [require(${JSON.stringify(path.resolve(__dirname, '..'))}), await import(${JSON.stringify(esmURL)})];
        const text = 'a04a--a04a';
        for (const api of apis) {
          for (const name of ['contains', 'search', 'find', 'findIndex']) {
            for (const present of [true, false]) {
              calls = 0;
              active = true;
              const result = api[name](text, present ? /a04a/ : /missing-a04a/);
              active = false;
              const expected = {
                contains: present,
                search: present ? {index: 0, value: 'a04a'} : undefined,
                find: present ? 'a04a' : undefined,
                findIndex: present ? 0 : -1
              };
              assert.deepEqual(result, expected[name]);
              assert.equal(calls, 1, name + ' must stop after its first result or failure');
            }
          }
          calls = 0;
          active = true;
          const all = api.searchAll(text, /a04a/);
          active = false;
          assert.equal(all.length, 2);
          assert.ok(calls > 1, 'control: the observer must detect a complete scan');
        }
      })().then(() => {
        RegExp.prototype.exec = nativeExec;
        console.log('FIRST-MATCH-ASSERTIONS-COMPLETE');
      }, error => {
        RegExp.prototype.exec = nativeExec;
        console.error(error);
        process.exitCode = 1;
      });
    `
    ],
    { encoding: 'utf8', timeout: 10000 }
  );

  assert.equal(child.error, undefined, child.error?.message);
  assert.equal(child.status, 0, child.stderr);
  assert.ok(child.stdout.includes('FIRST-MATCH-ASSERTIONS-COMPLETE'), 'child must complete its assertions');
});
