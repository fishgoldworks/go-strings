'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const commonjs = require('..');
const esmUrl = pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href;

const variants = {
  shadowed: (fn) => Object.assign(fn, { call: undefined }),
  'throwing accessor': (fn) =>
    Object.defineProperty(fn, 'call', {
      get() {
        return assert.fail('callback.call must not be read');
      }
    }),
  'null prototype': (fn) => Object.setPrototypeOf(fn, null),
  'callable proxy': (fn) =>
    new Proxy(fn, {
      get() {
        return assert.fail('callable proxy properties must not be read');
      }
    })
};

function invoke(S, name, callback, capture = false) {
  if (name === 'replaceRange') {
    return S[name]('a', 0, 1, callback);
  }

  const options = { includeCaptures: capture };

  if (name === 'replaceMany') {
    return S[name]('a', [{ target: /(a)/, replacement: callback }], options);
  }

  return S[name]('a', /(a)/, callback, options);
}

for (const format of ['commonjs', 'esm']) {
  for (const name of ['replace', 'replaceAll', 'replaceLast', 'replaceRange', 'replaceMany']) {
    for (const [variant, decorate] of Object.entries(variants)) {
      test(`callback and singleton contracts: ${format} ${name} invokes ${variant} callbacks directly`, async () => {
        const S = format === 'commonjs' ? commonjs : await import(esmUrl);

        for (const capture of name === 'replaceRange' ? [false] : [false, true]) {
          let calls = 0;
          const callback = decorate(function (match, index, input, metadata) {
            calls++;
            assert.equal(this, 'a');
            assert.deepEqual([match, index, input], ['a', 0, 'a']);
            assert.equal(arguments.length, capture ? 4 : 3);
            if (capture) assert.deepEqual(metadata, { captures: ['a'], groups: undefined });
            else assert.equal(metadata, undefined);

            return 'A';
          });

          assert.equal(invoke(S, name, callback, capture), 'A');
          assert.equal(calls, 1);
        }
      });
    }
  }

  test(`callback and singleton contracts: ${format} callable proxy receives exactly the real call and propagates its error`, async () => {
    const S = format === 'commonjs' ? commonjs : await import(esmUrl);
    const failure = new Error('apply trap failure');
    let calls = 0;
    const callback = new Proxy(() => assert.fail('apply trap should intercept'), {
      get() {
        return assert.fail('do not inspect callable properties');
      },
      apply(target, receiver, args) {
        assert.equal(receiver, 'aba');
        assert.deepEqual(args, ['a', 0, 'aba']);
        calls++;
        throw failure;
      }
    });

    assert.throws(
      () => S.replaceAll('aba', /a/g, callback),
      (e) => e === failure
    );
    assert.equal(calls, 1);
  });

  test(`callback and singleton contracts: ${format} callback invocation retains bound, sloppy and cross-realm behavior`, async () => {
    const S = format === 'commonjs' ? commonjs : await import(esmUrl);
    const bound = function (m) {
      assert.equal(this, 'bound');

      return m.toUpperCase();
    }.bind('bound');

    Object.defineProperty(bound, 'call', { value: false });
    assert.equal(S.replaceAll('aa', 'a', bound), 'AA');
    const sloppy = vm.runInNewContext(
      `(function(m,i,s){ if(Object.prototype.toString.call(this)!=='[object String]') throw Error('receiver'); return m.toUpperCase(); })`
    );

    Object.defineProperty(sloppy, 'call', { value: false });
    assert.equal(S.replaceAll('aa', 'a', sloppy), 'AA');
  });

  test(`callback and singleton contracts: ${format} callable identity does not change no-match laziness or thenable validation`, async () => {
    const S = format === 'commonjs' ? commonjs : await import(esmUrl);
    const callback = new Proxy(
      () => ({
        then() {
          return assert.fail('do not invoke then');
        }
      }),
      {
        get() {
          return assert.fail('do not read callback properties');
        }
      }
    );

    assert.equal(S.replaceAll('bbb', /a/g, callback), 'bbb');
    for (const name of ['replace', 'replaceAll', 'replaceLast', 'replaceRange', 'replaceMany']) {
      assert.throws(() => invoke(S, name, callback), { name: 'TypeError', message: /synchronous/ });
    }
  });
}

function observeMatchRecords(run) {
  const push = Array.prototype.push;
  let records = 0;

  Array.prototype.push = function (...items) {
    for (const item of items)
      if (item && typeof item === 'object' && typeof item.index === 'number' && typeof item.value === 'string')
        records++;

    return Reflect.apply(push, this, items);
  };

  let value;

  try {
    value = run();
  } finally {
    Array.prototype.push = push;
  }

  return { value, records };
}

for (const format of ['commonjs', 'esm']) {
  for (const name of ['count', 'removeAll', 'replaceAll']) {
    test(`callback and singleton contracts: ${format} ${name} singleton targets do not materialize match records`, async () => {
      const S = format === 'commonjs' ? commonjs : await import(esmUrl);
      const input = 'alpha-beta-'.repeat(64);

      for (const target of ['alpha', /alpha/g, '']) {
        const replacement = name === 'replaceAll' ? ['!'] : [];
        const expected = S[name](input, target, ...replacement);
        const { value, records } = observeMatchRecords(() => S[name](input, [target], ...replacement));

        assert.deepEqual(value, expected);
        assert.equal(records, 0, `unnecessary intermediate records: ${records}`);
      }
    });
  }

  test(`callback and singleton contracts: ${format} singleton normalization preserves semantics and callback traces`, async () => {
    const S = format === 'commonjs' ? commonjs : await import(esmUrl);

    for (const input of ['', 'aba', 'aaa', 'a😀b\r\na', '\ud800a\udc00']) {
      for (const target of ['', 'a', 'aa', /a?/gu, /(?:)/uy, /(?<=a)b/g, /(?<first>a)|(b)/d]) {
        for (const fromIndex of [-10, 0, 1, input.length, 99]) {
          for (const name of ['count', 'searchAll', 'findAll', 'removeAll']) {
            assert.deepEqual(S[name](input, [target], fromIndex), S[name](input, target, fromIndex));
          }

          for (const includeCaptures of [false, true]) {
            const evaluate = (selected) => {
              const trace = [];
              const value = S.replaceAll(
                input,
                selected,
                function (m, i, original, meta) {
                  trace.push([m, i, original, this, arguments.length, meta]);

                  return i + ':' + m;
                },
                { fromIndex, includeCaptures }
              );

              return { value, trace };
            };

            assert.deepEqual(evaluate([target]), evaluate(target));
          }
        }
      }
    }
  });
}
