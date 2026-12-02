'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const cjs = require('..');
const esm = import(pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href);

async function forApis(action) {
  for (const api of [cjs, await esm]) action(api);
}

function throwsExactly(action, expected) {
  let caught = false;

  try {
    action();
  } catch (actual) {
    caught = true;
    assert.equal(actual, expected);
  }

  assert.equal(caught, true, 'the original thrown value must propagate');
}

test('positional values: functions are values and conversion observes earlier effects in argument order', async () => {
  await forApis((api) => {
    for (const name of ['append', 'insert']) {
      const seen = [];
      const later = {
        toString() {
          assert.fail('the first value must update this conversion before it runs');
        }
      };

      function callable() {
        assert.fail('append/insert must stringify a function, not call it as a replacement callback');
      }

      callable[Symbol.toPrimitive] = (hint) => {
        seen.push(`function:${hint}`);

        return 'F';
      };

      const first = {
        [Symbol.toPrimitive](hint) {
          seen.push(`first:${hint}`);
          later.toString = () => {
            seen.push('later');

            return 'B';
          };

          // Nested operations must not change the outer call's accumulated text.
          seen.push(`nested:${api.append('n', 7)}:${api.insert('xy', 1, '/')}`);

          return 'A';
        }
      };
      const values = [first, callable, later, undefined, null, Symbol('x')];
      const result = name === 'append' ? api.append('LR', ...values) : api.insert('LR', 1, ...values);

      assert.equal(result, name === 'append' ? 'LRAFBundefinednullSymbol(x)' : 'LAFBundefinednullSymbol(x)R');
      assert.deepEqual(seen, ['first:string', 'nested:n7:x/y', 'function:string', 'later']);
    }
  });
});

test('positional values: getter and conversion failures stop subsequent values without masking falsy errors', async () => {
  await forApis((api) => {
    for (const name of ['append', 'insert']) {
      for (const stage of ['getter', 'method']) {
        for (const failure of [undefined, null, false, 0, '', NaN, Symbol('failure'), new Error('conversion')]) {
          const seen = [];
          const first = {
            [Symbol.toPrimitive](hint) {
              seen.push(`first:${hint}`);

              return 'A';
            }
          };
          const failing = {
            get [Symbol.toPrimitive]() {
              seen.push('get');
              if (stage === 'getter') throw failure;

              return (hint) => {
                seen.push(`method:${hint}`);
                throw failure;
              };
            }
          };
          const unused = {
            get [Symbol.toPrimitive]() {
              return assert.fail('a later value must not be inspected after conversion failed');
            }
          };

          throwsExactly(
            () =>
              name === 'append'
                ? api.append('ab', first, failing, unused)
                : api.insert('ab', 1, first, failing, unused),
            failure
          );
          assert.deepEqual(
            seen,
            stage === 'getter' ? ['first:string', 'get'] : ['first:string', 'get', 'method:string']
          );
        }
      }
    }
  });
});

test('range defaults: undefined removal ends remain omitted while explicit reversed ends fail before clamping', async () => {
  await forApis((api) => {
    for (const text of ['', 'abc', 'A😀B']) {
      const beyond = text.length + 1;

      assert.equal(api.removeRange(text, beyond), text);
      assert.equal(api.removeRange(text, beyond, undefined), text);
      assert.equal(api.removeRange(text, 0, undefined), '');
      assert.equal(api.removeRange(text, -0, undefined), '');
      assert.equal(api.removeRange(text, beyond, beyond), text);
      assert.throws(() => api.removeRange(text, beyond, text.length), { name: 'RangeError', message: /fromIndex/ });
      assert.throws(() => api.removeRange(text, -1, -2), { name: 'RangeError', message: /fromIndex/ });
      assert.throws(() => api.removeRange(text, 0, null), { name: 'TypeError', message: /toIndex/ });
      let calls = 0;
      const replacement = () => {
        calls++;

        return 'X';
      };

      assert.throws(() => api.replaceRange(text, 0, undefined, replacement), { name: 'TypeError', message: /toIndex/ });
      assert.throws(() => api.replaceRange(text, beyond, text.length, replacement), RangeError);
      assert.equal(calls, 0, 'invalid ranges must fail before replacement effects');
      assert.equal(api.replaceRange(text, beyond, beyond, replacement), text + 'X');
      assert.equal(calls, 1, 'a valid empty range is an insertion, not a missing match');
    }
  });
});

test('range callbacks: nested editing preserves the selected code units and original coordinates through conversion', async () => {
  await forApis((api) => {
    const text = new String('A😀B');
    const seen = [];
    const result = api.replaceRange(text, 2, 3, function (match, index, input) {
      seen.push([match, index, input, this, arguments.length]);
      assert.equal(api.replaceRange('xy', 1, 1, '!'), 'x!y');

      return {
        [Symbol.toPrimitive](hint) {
          seen.push(hint);
          assert.equal(api.removeRange('mnop', 1, 3), 'mp');

          return '[x!y]';
        }
      };
    });

    assert.deepEqual(seen, [['\ude00', 2, 'A😀B', 'A😀B', 3], 'string']);
    assert.equal(result, 'A\ud83d[x!y]B');
    assert.equal(String(text), 'A😀B');
  });
});

test('split boundaries: return fresh pairs without captures or custom split-protocol execution', async () => {
  await forApis((api) => {
    const cases = [
      ['a=b=c', /(=)(x)?/g, undefined, ['a', 'b=c'], ['a=b', 'c']],
      ['ab-ab', /(?<=(a))(?=(b))/g, undefined, ['a', 'b-ab'], ['ab-a', 'b']],
      ['::tail', /(:)(:)/, undefined, ['', 'tail'], ['', 'tail']],
      ['abc', /()$/, undefined, ['abc', ''], ['abc', '']],
      ['', /()/, undefined, ['', ''], ['', '']],
      ['ab=cd=tail', /(?<=(b))(=)(?=(c))/, 2, ['ab', 'cd=tail'], ['ab', 'cd=tail']],
      ['abc', /(z)()/, undefined, undefined, undefined]
    ];

    for (const [text, pattern, bound, first, last] of cases) {
      pattern.lastIndex = 42;
      pattern[Symbol.split] = () => assert.fail('splitting must use the documented match, not a custom split protocol');
      Object.freeze(pattern);
      for (const [name, expected] of [
        ['splitOnce', first],
        ['splitLast', last]
      ]) {
        const actual = api[name](text, pattern, bound);

        assert.deepEqual(actual, expected);
        if (expected !== undefined) {
          const next = api[name](text, pattern, bound);

          assert.notEqual(actual, next, 'the returned tuple must be caller-owned');
          actual[0] = 'mutated';
          actual.push('extra');
          assert.deepEqual(next, expected);
          assert.deepEqual(api[name](text, pattern, bound), expected);
        }

        assert.equal(pattern.lastIndex, 42);
      }
    }
  });
});

test('exact boundaries: affixes preserve code units without normalization, regex interpretation or repeated removal', async () => {
  await forApis((api) => {
    for (const [name, text, affix, expected] of [
      ['removePrefix', 'e\u0301clair', 'é', 'e\u0301clair'],
      ['removeSuffix', 'café', 'e\u0301', 'café'],
      ['removePrefix', 'e\u0301x', 'e', '\u0301x'],
      ['removeSuffix', 'xe\u0301', '\u0301', 'xe'],
      ['removePrefix', '.*[a].*[a]', '.*[a]', '.*[a]'],
      ['removeSuffix', '.*[a].*[a]', '.*[a]', '.*[a]'],
      ['removePrefix', '\r\n\r\n', '\r\n', '\r\n'],
      ['removeSuffix', '\r\n\r\n', '\r\n', '\r\n'],
      ['removePrefix', '\0x\0x', '\0x', '\0x'],
      ['removeSuffix', '\0x\0x', '\0x', '\0x'],
      ['removePrefix', 'ababa', 'aba', 'ba'],
      ['removeSuffix', 'ababa', 'aba', 'ab']
    ]) {
      assert.equal(api[name](text, affix), expected);
      assert.equal(api[name](new String(text), new String(affix)), expected);
    }
  });
});
