'use strict';

const assert = require('assert');
const cases = require('./all-cases');

module.exports = function contracts(S) {
  assert.strictEqual(S.camelCase(S.removePrefix('APP_USER_PROFILE', 'APP_')), 'userProfile');
  assert.strictEqual(S.kebabCase('ÉclairHTTPStatus'), 'éclair-http-status');
  assert.deepStrictEqual(S.splitWords('XMLHttpRequest'), ['XML', 'Http', 'Request']);
  assert.strictEqual(S.convertCase('HTTPStatus', S.CASES.UPPER_SNAKE), 'HTTP_STATUS');
  assert.strictEqual(Object.isFrozen(S.CASES), true);
  assert.throws(function () {
    S.camelCase(new String('hello'));
  }, TypeError);

  assert.deepStrictEqual(Object.keys(S).sort(), Object.keys(cases).concat('CASES').sort());
  Object.keys(cases).forEach(function (name) {
    const example = cases[name];

    if (name === 'countGraphemes' && (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function')) {
      assert.throws(function () {
        S[name].apply(null, example[0]);
      }, /Intl.Segmenter/);
    } else assert.deepStrictEqual(S[name].apply(null, example[0]), example[1]);
  });
  assert.strictEqual(S.count(new String('aba'), /a/), 2);
  assert.throws(function () {
    S.count({}, 'a');
  }, TypeError);
  assert.throws(function () {
    S.count('a', Array(1));
  }, TypeError);
  assert.throws(function () {
    S.replaceMany('a', Array(1));
  }, TypeError);
  const inherited = Object.create({ target: 'a', replacement: 'b' });

  assert.throws(function () {
    S.replaceMany('a', [inherited]);
  }, TypeError);
  assert.strictEqual(S.replaceAll('aba', ['a', 'b'], '$&'), '$&$&$&');
  assert.strictEqual(S.removeAll('abc', ['ab', 'bc']), '');
  assert.strictEqual(S.replaceAll('abc', ['ab', 'bc'], ''), 'c');
  assert.strictEqual(S.replaceAll('abc', '', '-'), '-a-b-c-');
  assert.deepStrictEqual(S.searchAll('😀x', /(?:)/u, 1), [
    { index: 2, value: '' },
    { index: 3, value: '' }
  ]);
  assert.deepStrictEqual(S.searchAll('😀x', /(?:)/uy, 1), []);
  assert.strictEqual(S.search('ab', /^b/, 1), undefined);
  const regex = /(a)/g;

  regex.lastIndex = 9;
  Object.freeze(regex);
  const calls = [];

  assert.strictEqual(
    S.replaceAll(
      'aba',
      regex,
      function (value, index, input, metadata) {
        calls.push([this, index, input, arguments.length, metadata.captures, metadata.groups]);

        return value.toUpperCase();
      },
      { includeCaptures: true }
    ),
    'AbA'
  );
  assert.deepStrictEqual(calls, [
    ['aba', 0, 'aba', 4, ['a'], undefined],
    ['aba', 2, 'aba', 4, ['a'], undefined]
  ]);
  assert.strictEqual(regex.lastIndex, 9);
  const patterns = [/(a)/, /a()/, /(?:a)/, /(a)/, /a()/, /(?:a)/, /(a)/, /a()/, /(?:a)/, /(a)/, /a()/, /(?:a)/];

  assert.strictEqual(
    S.replaceAll(
      'a'.repeat(15),
      patterns,
      function (v, i, s, meta) {
        return meta.captures[0];
      },
      { includeCaptures: true }
    ),
    'a'.repeat(15)
  );
  const guarded = new Proxy(
    function (value, index, input) {
      assert.strictEqual(this, input);
      assert.strictEqual(arguments.length, 3);

      return value.toUpperCase();
    },
    {
      get: function () {
        throw Error('callback properties accessed');
      }
    }
  );

  assert.strictEqual(S.replaceMany('aba', [{ target: 'a', replacement: guarded }]), 'AbA');
  assert.strictEqual(S.replaceRange('aba', 0, 1, guarded), 'Aba');
  assert.strictEqual(S.escapeRegExp('C++ (beginner)'), '\\x43\\+\\+\\x20\\(beginner\\)');
  assert.strictEqual(S.escapeRegExp('\ud800-'), '\\ud800\\x2d');
  assert.strictEqual(S.truncate('😀abc', 1), '');
  assert.strictEqual(S.truncate('Hello world', 8, { suffix: '…' }), 'Hello w…');
  assert.strictEqual(S.countGraphemes(''), 0);
  assert.strictEqual(S.truncate('abc', 3, { unit: 'grapheme' }), 'abc');
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    assert.strictEqual(S.countGraphemes('e\u0301👩🏽‍💻\r\n🇳🇿'), 4);
    assert.strictEqual(S.truncate('👩🏽‍💻 developer', 2, { unit: 'grapheme', suffix: '…' }), '👩🏽‍💻…');
  } else {
    assert.throws(function () {
      S.countGraphemes('abc');
    }, /Intl.Segmenter/);
    assert.throws(function () {
      S.truncate('abc', 2, { unit: 'grapheme' });
    }, /Intl.Segmenter/);
  }

  const unhandled = [];

  function onUnhandled(reason) {
    unhandled.push(reason);
  }

  process.on('unhandledRejection', onUnhandled);
  assert.throws(function () {
    S.replace('a', 'a', function () {
      return Promise.reject(Error('expected rejected callback'));
    });
  }, /synchronous/);
  assert.throws(function () {
    S.replaceAll('a', 'a', function () {
      return {
        then: function () {
          throw Error('then invoked');
        }
      };
    });
  }, /synchronous/);

  return new Promise(function (resolve, reject) {
    setTimeout(function () {
      process.removeListener('unhandledRejection', onUnhandled);
      try {
        assert.deepStrictEqual(unhandled, []);
        resolve();
      } catch (error) {
        reject(error);
      }
    }, 25);
  });
};
