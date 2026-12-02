'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

// Each process gets fresh native dispatch and private fallback state. A format
// selector is used only by the disposable fault controls; normal runs use both.
function inFreshApis(action) {
  const selected = process.env.GO_STRINGS_ESCAPE_FORMAT;

  assert.ok(selected === undefined || selected === 'commonjs' || selected === 'esm', 'unknown format');
  for (const format of selected ? [selected] : ['commonjs', 'esm']) {
    const load =
      format === 'commonjs'
        ? `async () => require(${JSON.stringify(require.resolve('..'))})`
        : `async () => (await import(${JSON.stringify(pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href)})).default`;
    const code = `const assert = require('node:assert/strict');
      const load = ${load};
      (${action.toString()})(assert, load).then(() => {
        process.stdout.write('ESCAPE_BOUNDARIES_COMPLETE\\n');
      }).catch(error => { console.error(error); process.exitCode = 1; });`;
    // Node 22.16 on Windows aborts when an argv entry contains astral text.
    // UTF-8 stdin preserves the exact test source without that argv conversion.
    const child = spawnSync(process.execPath, ['--input-type=commonjs', '-'], {
      input: code,
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: 1024 * 1024
    });

    assert.equal(child.error, undefined, `${format}: ${child.error?.message}`);
    assert.equal(child.status, 0, `${format}: ${child.stderr}${child.stdout}`);
    assert.equal(child.stdout, 'ESCAPE_BOUNDARIES_COMPLETE\n', `${format}: incomplete child`);
  }
}

test('escape boundaries: native dispatch validates first and preserves exact native failures', () => {
  inFreshApis(async (assert, load) => {
    const failures = [undefined, null, false, 0, '', new Error('native failure')];
    let failure,
      shouldThrow = false,
      calls = 0;
    const native = function (value) {
      assert.equal(typeof value, 'string');
      calls++;
      if (shouldThrow) throw failure;

      return 'native:' + value;
    };

    Object.defineProperty(native, 'call', {
      get() {
        return assert.fail('native.call must not be read');
      }
    });
    RegExp.escape = native;
    const descriptor = Object.getOwnPropertyDescriptor(RegExp, 'escape');
    const api = await load();
    const impostor = {
      [Symbol.toPrimitive]() {
        assert.fail('invalid input coerced');
      }
    };

    for (const value of [undefined, null, false, 1, Symbol('x'), [], /x/, impostor]) {
      assert.throws(() => api.escapeRegExp(value), TypeError);
    }

    assert.equal(calls, 0, 'invalid input must not enter native code');
    const boxed = new String('a-z');

    for (const key of ['toString', 'valueOf', Symbol.toPrimitive, 'replace']) {
      Object.defineProperty(boxed, key, {
        get() {
          return assert.fail('boxed input hooks must not be read');
        }
      });
    }

    assert.equal(api.escapeRegExp(boxed), 'native:a-z');
    assert.equal(api.escapeRegExp(Object.setPrototypeOf(new String(''), null)), 'native:');
    assert.equal(calls, 2);
    shouldThrow = true;
    for (failure of failures) {
      let caught = false;

      try {
        api.escapeRegExp('valid');
      } catch (actual) {
        caught = true;
        assert.equal(actual, failure);
      }

      assert.equal(caught, true, 'a failed native call must not silently use fallback');
    }

    assert.equal(calls, 2 + failures.length);
    shouldThrow = false;
    assert.equal(api.escapeRegExp('later'), 'native:later');
    assert.deepEqual(Object.getOwnPropertyDescriptor(RegExp, 'escape'), descriptor);
  });
});

test('escape boundaries: forced fallback keeps exact contextual spelling across successive calls', () => {
  inFreshApis(async (assert, load) => {
    Object.defineProperty(RegExp, 'escape', { value: undefined, configurable: false, writable: false });
    const descriptor = Object.getOwnPropertyDescriptor(RegExp, 'escape');
    const api = await load();
    const cases = [
      ['A0_z', '\\x410_z'],
      ['\nA0', '\\nA0'],
      ['éA0', 'éA0'],
      ['\0A0\x08\x7f\u0085\u180e\u200b', '\0A0\x08\x7f\u0085\u180e\u200b'],
      ['\u1680\u2000\u200a\u202f\u205f\u3000\ufeff', '\\u1680\\u2000\\u200a\\u202f\\u205f\\u3000\\ufeff'],
      ['\ud800\ud800\udc00\udc00A', '\\ud800\ud800\udc00\\udc00A'],
      ['\udfff-\udbff\udfff\ud800', '\\udfff\\x2d\udbff\udfff\\ud800'],
      ['𐀀😀\u2028\u2029Z', '𐀀😀\\u2028\\u2029Z'],
      ['\\x41$&$1$$', '\\\\x41\\$\\x26\\$1\\$\\$'],
      ['', ''],
      ['_unchanged_é中', '_unchanged_é中']
    ];

    // Alternate matches/no-matches and reverse the order to expose leaked lastIndex.
    for (const ordered of [cases, cases.slice().reverse(), cases]) {
      for (const [input, expected] of ordered) {
        assert.equal(api.escapeRegExp(input), expected, JSON.stringify(input));
      }
    }

    assert.deepEqual(Object.getOwnPropertyDescriptor(RegExp, 'escape'), descriptor);
  });
});

test('escape boundaries: independently escaped fragments stay literal in complete patterns and sets', () => {
  inFreshApis(async (assert, load) => {
    RegExp.escape = undefined;
    const api = await load();

    for (const chunks of [
      ['\\', '1'],
      ['\0', '7'],
      ['\ud800', '\udc00'],
      ['\ud800', 'A', '\udc00'],
      ['[', 'x', ']'],
      ['\r', '\n'],
      ['A', '0'],
      ['/', '\u2028', '\u2029'],
      ['e', '\u0301'],
      ['$', '&', '$1'],
      ['', 'a', ''],
      ['&&', '--', '!!']
    ]) {
      const text = chunks.join('');
      const escaped = chunks.map((chunk) => api.escapeRegExp(chunk)).join('');

      for (const flags of ['', 'u', 'v']) {
        const pattern = new RegExp(`^(?:${escaped})$`, flags);

        assert.equal(pattern.exec(text)?.[0], text);
        assert.equal(pattern.test(text + '!'), false);
        assert.equal(pattern.test('!' + text), false);
        // Exercise actual JavaScript regex-literal syntax, not only RegExp(string).
        const literal = (0, eval)(`/^(?:${escaped})$/${flags}`);

        assert.equal(literal.exec(text)?.[0], text);
      }
    }

    for (const flags of ['', 'u', 'v']) {
      const afterNull = new RegExp(`^\\0${api.escapeRegExp('7A')}$`, flags);

      assert.equal(afterNull.exec('\0' + '7A')?.[0], '\0' + '7A');
      assert.equal(afterNull.test('?A'), false);
    }

    const alphabet = '&&!!##$$%%**++,,..::;;<<==>>??@@^^``~~||--\\/[]{}()_az';
    const escaped = api.escapeRegExp(alphabet);
    const set = new RegExp(`^[${escaped}]$`, 'v');
    const negativeSet = new RegExp(`^[^${escaped}]$`, 'v');

    for (let code = 0; code < 128; code++) {
      const character = String.fromCharCode(code);

      assert.equal(set.test(character), alphabet.includes(character), `positive set U+${code.toString(16)}`);
      assert.equal(negativeSet.test(character), !alphabet.includes(character), `negative set U+${code.toString(16)}`);
    }
  });
});
