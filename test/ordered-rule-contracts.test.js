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

test('ordered rules: rule and capture priority does not depend on sort stability', async () => {
  await forApis((api) => {
    const sort = Array.prototype.sort;
    const reverse = Array.prototype.reverse;
    const apply = Reflect.apply;
    const seen = [];
    let control;
    let output;
    const patterns = [/(a)/g, /(?<winner>ab)/g, /a(b)/g, '', /(?:)/g];

    for (const pattern of patterns) {
      if (typeof pattern !== 'string') {
        pattern.lastIndex = 41;
        Object.freeze(pattern);
      }
    }

    const lose = () => assert.fail('a shorter or later equal-span rule must not execute');
    const rules = patterns.map((target, rule) => ({
      target,
      replacement:
        rule === 1 || rule === 3
          ? function (match, index, input, metadata) {
              seen.push([rule, match, index, this, input, metadata]);

              return rule === 1 ? `[${index}]` : '|';
            }
          : lose
    }));

    // Model a lawful sort that reverses comparator ties. Restore before assertions.
    Array.prototype.sort = function (compare) {
      apply(reverse, this, []);

      return apply(sort, this, [compare]);
    };

    try {
      control = [{ id: 0 }, { id: 1 }].sort(() => 0).map((value) => value.id);
      output = api.replaceMany('ab ab', rules, { includeCaptures: true });
    } finally {
      Array.prototype.sort = sort;
    }

    assert.deepEqual(control, [1, 0]);
    assert.equal(output, '[0]| [3]|');
    const observed = seen.map(([rule, match, index, receiver, input, meta]) => [
      rule,
      match,
      index,
      receiver,
      input,
      meta.captures,
      meta.groups && { ...meta.groups }
    ]);

    assert.deepEqual(observed, [
      [1, 'ab', 0, 'ab ab', 'ab ab', ['ab'], { winner: 'ab' }],
      [3, '', 2, 'ab ab', 'ab ab', [], undefined],
      [1, 'ab', 3, 'ab ab', 'ab ab', ['ab'], { winner: 'ab' }],
      [3, '', 5, 'ab ab', 'ab ab', [], undefined]
    ]);
    assert.notEqual(seen[0][5], seen[2][5]);
    assert.notEqual(seen[0][5].groups, seen[2][5].groups);
    for (const pattern of patterns) if (typeof pattern !== 'string') assert.equal(pattern.lastIndex, 41);
  });
});

test('ordered rules: rule-key and field errors stop validation before options or replacement effects', async () => {
  await forApis((api) => {
    for (const stage of ['keys', 'target', 'replacement']) {
      for (const failure of [new Error('rule failure'), undefined, null, false, 0, '', Symbol('rule failure')]) {
        const seen = [];
        const fields = {
          get target() {
            seen.push('target');
            if (stage === 'target') throw failure;

            return 'b';
          },
          get replacement() {
            seen.push('replacement');
            if (stage === 'replacement') throw failure;

            return 'Y';
          }
        };
        const invalid = new Proxy(fields, {
          ownKeys(value) {
            seen.push('keys');
            if (stage === 'keys') throw failure;

            return Reflect.ownKeys(value);
          }
        });
        const first = { target: 'a', replacement: () => assert.fail('partial rules must not execute') };
        const options = {
          get fromIndex() {
            return assert.fail('options read after failed rules');
          }
        };

        throwsExactly(() => api.replaceMany('ab', [first, invalid], options), failure);
        const steps = ['keys', 'target', 'replacement'];

        assert.deepEqual(seen, steps.slice(0, steps.indexOf(stage) + 1));
      }
    }

    const seen = [];
    const valid = new Proxy(
      Object.defineProperties(
        {},
        {
          target: {
            get() {
              seen.push('target');

              return 'b';
            }
          },
          replacement: {
            get() {
              seen.push('replacement');

              return 'Y';
            }
          }
        }
      ),
      {
        ownKeys(value) {
          seen.push('keys');

          return Reflect.ownKeys(value);
        }
      }
    );
    const options = {
      get fromIndex() {
        seen.push('options');

        return 0;
      }
    };
    const first = {
      target: 'a',
      replacement() {
        seen.push('callback');

        return 'X';
      }
    };

    assert.equal(api.replaceMany('ab', [first, valid], options), 'XY');
    assert.deepEqual(seen, ['keys', 'target', 'replacement', 'options', 'callback']);
  });
});

test('replacement options: unknown keys require an own-property descriptor', async () => {
  await forApis((api) => {
    const edit = [
      (options) => api.replace('ab', 'b', 'X', options),
      (options) => api.replaceAll('ab', ['b'], 'X', options),
      (options) => api.replaceLast('ab', 'b', 'X', options),
      (options) => api.replaceMany('ab', [{ target: 'b', replacement: 'X' }], options)
    ];

    for (const key of ['extra', Symbol('extra')]) {
      const options = { fromIndex: 1 };
      const proxy = new Proxy(options, {
        ownKeys: () => ['fromIndex', key]
      });

      for (const replace of edit) {
        assert.equal(replace(options), 'aX');
        assert.throws(() => replace(Object.defineProperty({ ...options }, key, { value: true })), {
          name: 'TypeError',
          message: /Unknown replacement option/
        });
        assert.equal(replace(proxy), 'aX');
      }
    }
  });
});

test('ordered rules: unknown fields require an own-property descriptor', async () => {
  await forApis((api) => {
    for (const key of ['extra', Symbol('extra')]) {
      const rule = { target: 'b', replacement: 'X' };
      const proxy = new Proxy(rule, {
        ownKeys: () => ['target', 'replacement', key]
      });

      assert.equal(api.replaceMany('ab', [rule]), 'aX');
      assert.throws(() => api.replaceMany('ab', [Object.defineProperty({ ...rule }, key, { value: true })]), {
        name: 'TypeError',
        message: /Unknown rule field/
      });
      assert.equal(api.replaceMany('ab', [proxy]), 'aX');
    }
  });
});

test('ordered rules: ownKeys cannot remove a required own field and expose an inherited field', async () => {
  await forApis((api) => {
    for (const deleted of ['target', 'replacement']) {
      for (const input of ['', 'a']) {
        const events = [];
        const prototype = {
          get target() {
            events.push('inherited target');

            return 'a';
          },
          get replacement() {
            events.push('inherited replacement');

            return () => {
              events.push('inherited callback');

              return 'BAD';
            };
          }
        };
        const rule = Object.create(prototype);

        Object.defineProperties(rule, {
          target: { value: 'a', configurable: true },
          replacement: { value: 'GOOD', configurable: true }
        });
        const observed = new Proxy(rule, {
          ownKeys(value) {
            const keys = Reflect.ownKeys(value);

            delete value[deleted];

            return keys;
          }
        });
        const options = {
          get fromIndex() {
            events.push('options');

            return 0;
          }
        };

        assert.throws(() => api.replaceMany(input, [observed], options), TypeError);
        assert.deepEqual(events, [], 'removed own fields must not fall through to the prototype');
      }
    }

    assert.equal(api.replaceMany('a', [{ target: 'a', replacement: undefined }]), 'undefined');
  });
});

test('ordered rules: target getters cannot replace required own replacements with inherited callbacks', async () => {
  await forApis((api) => {
    for (const input of ['', 'a']) {
      const events = [];
      const rule = Object.create({
        get replacement() {
          events.push('inherited replacement');

          return () => {
            events.push('inherited callback');

            return 'BAD';
          };
        }
      });

      Object.defineProperties(rule, {
        target: {
          get() {
            events.push('target');
            delete rule.replacement;

            return 'a';
          }
        },
        replacement: { value: 'GOOD', configurable: true }
      });
      const options = {
        get includeCaptures() {
          events.push('options');

          return true;
        }
      };
      const first = { target: 'a', replacement: () => events.push('earlier callback') };

      assert.throws(() => api.replaceMany(input, [first, rule], options), TypeError);
      assert.deepEqual(events, ['target'], 'validation failure must precede options and all callbacks');
    }

    // A getter may update the later field while retaining an own value.
    const valid = {
      get target() {
        Object.defineProperty(valid, 'replacement', { value: 'UPDATED' });

        return 'a';
      },
      replacement: 'OLD'
    };

    assert.equal(api.replaceMany('a', [valid]), 'UPDATED');
  });
});

test('ordered rules: nested calls and revoked inputs do not invalidate captured rules', async () => {
  await forApis((api) => {
    const events = [];
    const metadata = [];
    const value = {
      text: 'B',
      toString() {
        events.push(['convert', this.text]);

        return this.text;
      }
    };
    const options = { includeCaptures: true };
    const raw = [
      {
        target: /(?<letter>a)/g,
        replacement(match, index, input, meta) {
          assert.equal(this, input);
          assert.equal(arguments.length, 4);
          assert.deepEqual(meta.captures, ['a']);
          assert.equal(meta.groups.letter, 'a');
          events.push(['outer', index]);
          metadata.push(meta);
          if (index === 0) {
            raw[0].replacement = 'i';
            raw[1].replacement = 'j';
            events.push(['inner', api.replaceMany('ab', raw, options)]);
            value.text = 'b'; // Rule-field snapshots intentionally do not deep-clone replacement objects.
            options.includeCaptures = false;
            options.fromIndex = 4;
            for (const item of proxies) item.revoke();
            array.revoke();
            optionProxy.revoke();
            meta.captures[0] = 'changed';
            meta.groups.letter = 'changed';
          }

          return match.toUpperCase();
        }
      },
      { target: /(?<letter>b)/g, replacement: value }
    ];
    const proxies = raw.map((rule) => Proxy.revocable(rule, {}));
    const array = Proxy.revocable(
      proxies.map((item) => item.proxy),
      {}
    );
    const optionProxy = Proxy.revocable(options, {});

    assert.equal(api.replaceMany('abab', array.proxy, optionProxy.proxy), 'AbAb');
    assert.deepEqual(events, [
      ['outer', 0],
      ['inner', 'ij'],
      ['convert', 'b'],
      ['outer', 2],
      ['convert', 'b']
    ]);
    assert.notEqual(metadata[0], metadata[1]);
    assert.notEqual(metadata[0].groups, metadata[1].groups);
    assert.throws(() => Reflect.ownKeys(array.proxy), TypeError);
    assert.throws(() => Reflect.ownKeys(optionProxy.proxy), TypeError);
    for (const item of proxies) assert.throws(() => Reflect.ownKeys(item.proxy), TypeError);
  });
});

test('ordered rules: adding an unmatched rule preserves singleton results and effect traces', async () => {
  await forApis((api) => {
    const cases = [
      [
        'aba',
        'a',
        0,
        [
          [0, 'a', []],
          [2, 'a', []]
        ]
      ],
      [
        'ab a',
        /(a)(b)?/g,
        0,
        [
          [0, 'ab', ['a', 'b']],
          [3, 'a', ['a', undefined]]
        ]
      ],
      [
        '😀a',
        /(?:)/u,
        1,
        [
          [2, '', []],
          [3, '', []]
        ]
      ],
      ['aba', /a/y, 1, []],
      ['', '', 0, [[0, '', []]]],
      ['aaa', 'aa', 1, [[1, 'aa', []]]],
      ['aaa', 'a', 9, []]
    ];
    const values = ['', '$&', 0, false, 7n, Symbol('r'), null, undefined, 'object', 'callback'];

    for (const [input, target, fromIndex, matches] of cases) {
      for (const kind of values) {
        for (const includeCaptures of [false, true]) {
          let previous;

          for (const placement of ['only', 'before', 'after']) {
            const trace = [];
            let conversions = 0;
            let replacement = kind;

            if (kind === 'object') {
              replacement = {
                toString() {
                  trace.push(['convert', ++conversions]);

                  return `#${conversions}`;
                }
              };
            } else if (kind === 'callback') {
              replacement = function (match, index, text, meta) {
                trace.push([match, index, this, text, arguments.length, meta && meta.captures]);
                if (meta) assert.equal(meta.groups, undefined);

                return `<${index}:${match}>`;
              };
            }

            const rule = { target, replacement };
            const unused = { target: '\uffff', replacement: () => assert.fail('unmatched rule executed') };
            const rules = placement === 'only' ? [rule] : placement === 'before' ? [unused, rule] : [rule, unused];
            let expected = '';
            let cursor = 0;

            matches.forEach(([index, match], n) => {
              const text = kind === 'object' ? `#${n + 1}` : kind === 'callback' ? `<${index}:${match}>` : String(kind);

              expected += input.slice(cursor, index) + text;
              cursor = index + match.length;
            });
            expected += input.slice(cursor);
            const actual = api.replaceMany(input, rules, { fromIndex, includeCaptures });

            assert.equal(actual, expected);
            let expectedTrace = [];

            if (kind === 'object') {
              expectedTrace = matches.map((_, n) => ['convert', n + 1]);
            } else if (kind === 'callback') {
              expectedTrace = matches.map(([index, match, captures]) => [
                match,
                index,
                input,
                input,
                includeCaptures ? 4 : 3,
                includeCaptures ? captures : undefined
              ]);
            }

            assert.deepEqual(trace, expectedTrace);
            const result = [actual, trace];

            if (previous !== undefined) assert.deepEqual(result, previous);
            previous = result;
          }
        }
      }
    }
  });
});

test('ordered rules: losing spans do not restart a rule or outrank an earlier start', async () => {
  await forApis((api) => {
    const cases = [
      // The skipped aa at index 1 still consumed its rule's scan; index 2 stays untouched.
      [
        'baaaa',
        ['ba', /aa/],
        'XaY',
        [
          [0, 0, 'ba'],
          [1, 3, 'aa']
        ]
      ],
      ['abcde', ['bcde', 'ab'], 'Ycde', [[1, 0, 'ab']]],
      [
        'ab ab',
        [/a|ab/, 'ab'],
        'Y Y',
        [
          [1, 0, 'ab'],
          [1, 3, 'ab']
        ]
      ],
      [
        'aaa',
        ['', /aa/],
        'YXaX',
        [
          [1, 0, 'aa'],
          [0, 2, ''],
          [0, 3, '']
        ]
      ]
    ];

    for (const [text, targets, expected, expectedCalls] of cases) {
      const calls = [];
      const rules = targets.map((target, rule) => ({
        target,
        replacement(match, index) {
          calls.push([rule, index, match]);

          return rule === 0 ? 'X' : 'Y';
        }
      }));

      assert.equal(api.replaceMany(text, rules), expected);
      assert.deepEqual(calls, expectedCalls);
    }
  });
});
