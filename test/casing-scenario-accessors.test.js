'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const api = require('..');
const { wordProfiles, textProfiles } = require('./helpers/casing-contracts.js');
const wordNames = [...wordProfiles.map((profile) => profile.name), 'splitWords'];
const expected = {
  camelCase: 'xmlHttpRequest',
  pascalCase: 'XmlHttpRequest',
  snakeCase: 'xml_http_request',
  upperSnakeCase: 'XML_HTTP_REQUEST',
  kebabCase: 'xml-http-request',
  titleCase: 'Xml Http Request',
  titleKebabCase: 'Xml-Http-Request',
  noCase: 'xml http request',
  splitWords: ['XML', 'Http', 'Request']
};

for (const name of wordNames) {
  test(`accessors ${name}: read each fragment once, in order, without writes`, () => {
    const reads = [];
    const input = [];

    for (const [index, value] of ['XMLHttp', '', 'Request'].entries()) {
      Object.defineProperty(input, index, {
        get() {
          reads.push(index);
          assert.equal(api.snakeCase('sideHTTPCall'), 'side_http_call');

          return value;
        }
      });
    }

    Object.freeze(input);
    const proxy = new Proxy(input, {
      set() {
        assert.fail('no writes');
      },
      deleteProperty() {
        assert.fail('no deletions');
      },
      defineProperty() {
        assert.fail('no definitions');
      }
    });

    assert.deepEqual(api[name](proxy), expected[name]);
    assert.deepEqual(reads, [0, 1, 2]);
  });

  test(`accessors ${name}: snapshot array length, but do not retain stale later elements`, () => {
    const growing = ['placeholder', 'Request'];

    Object.defineProperty(growing, 0, {
      get() {
        growing.push('ignored');

        return 'XMLHttp';
      }
    });
    assert.deepEqual(api[name](growing), expected[name]);
    const shrinking = ['placeholder', 'Request'];

    Object.defineProperty(shrinking, 0, {
      get() {
        shrinking.length = 1;

        return 'XMLHttp';
      }
    });
    assert.throws(
      () => api[name](shrinking),
      TypeError,
      'a removed later index is a sparse input, not silently skipped'
    );
  });

  test(`accessors ${name}: all thrown user values propagate by identity`, () => {
    for (const error of [new Error('caller'), Object.freeze({ cause: 'caller' }), 'caller', 42, null, undefined]) {
      const input = [];

      Object.defineProperty(input, 0, {
        get() {
          throw error;
        }
      });
      let threw = false;

      try {
        api[name](input);
      } catch (caught) {
        threw = true;
        assert.equal(caught, error);
      }

      assert.equal(threw, true, 'do not swallow even undefined throws');
      assert.deepEqual(api[name](['XMLHttp', 'Request']), expected[name], 'failure must not corrupt next call');
    }
  });

  test(`realm ${name}: accept frozen foreign arrays; do not call overridden array methods`, () => {
    const input = vm.runInNewContext('Object.freeze(["XMLHttp", "Request"])');

    assert.deepEqual(api[name](input), expected[name]);
    const local = ['XMLHttp', 'Request'];

    for (const key of ['map', 'filter', 'join', 'slice']) local[key] = () => assert.fail(`must not call input.${key}`);
    local[Symbol.iterator] = () => assert.fail('must not invoke caller iteration');
    assert.deepEqual(api[name](local), expected[name]);
  });
}

for (const name of [...wordProfiles.map((profile) => profile.name), ...textProfiles.map((profile) => profile.name)]) {
  test(`locale accessors ${name}: snapshot elements once, allow reentrancy, never mutate`, () => {
    const reads = [];
    const locale = [];

    for (const [index, value] of ['tr', 'en'].entries()) {
      Object.defineProperty(locale, index, {
        get() {
          reads.push(index);
          assert.deepEqual(api.splitWords('a2B', { splitNumbers: true }), ['a', '2', 'B']);

          return value;
        }
      });
    }

    Object.freeze(locale);
    let optionReads = 0;
    const options = Object.freeze({
      get locale() {
        optionReads++;

        return locale;
      }
    });
    const expectedI = ['lowerCase', 'noCase', 'camelCase', 'snakeCase', 'kebabCase'].includes(name) ? 'ı' : 'I';

    assert.equal(api[name]('I', options), expectedI);
    assert.deepEqual(reads, [0, 1]);
    assert.equal(optionReads, 1);
  });

  test(`locale accessors ${name}: caller errors propagate unchanged through options and locale entries`, () => {
    const error = new Error('locale accessor');

    assert.throws(
      () =>
        api[name]('I', {
          get locale() {
            throw error;
          }
        }),
      (caught) => caught === error
    );
    const locale = [];

    Object.defineProperty(locale, 0, {
      get() {
        throw error;
      }
    });
    assert.throws(
      () => api[name]('', { locale }),
      (caught) => caught === error
    );
    assert.equal(
      api[name]('I'),
      ['lowerCase', 'noCase', 'camelCase', 'snakeCase', 'kebabCase'].includes(name) ? 'i' : 'I'
    );
  });

  test(`foreign configuration ${name}: canonicalization never mutates foreign frozen locales`, () => {
    const options = vm.runInNewContext('Object.freeze({locale:Object.freeze(["TR-tr", "en"])})');

    assert.equal(
      api[name]('I', options),
      ['lowerCase', 'noCase', 'camelCase', 'snakeCase', 'kebabCase'].includes(name) ? 'ı' : 'I'
    );
    assert.deepEqual(Array.from(options.locale), ['TR-tr', 'en']);
  });
}

test('word option getters are evaluated once, including non-enumerable options and nested calls', () => {
  const values = { mode: 'normalize', splitCase: false, splitNumbers: true, preserveAcronyms: true, locale: ['tr'] };
  const reads = [];
  const options = Object.create(null);

  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(options, key, {
      get() {
        reads.push(key);
        assert.equal(api.noCase('insideHTTPCall'), 'inside http call');

        return value;
      }
    });
  }

  assert.equal(api.titleCase('istanbul2APIResponse.URL', options), 'İstanbul 2 Apıresponse URL');
  assert.deepEqual(reads, Object.keys(values));
});

test('option proxy trap failures and array proxy failures propagate unchanged', () => {
  const error = new Error('proxy');

  for (const handler of [
    {
      ownKeys() {
        throw error;
      }
    },
    {
      get(target, key) {
        if (key === 'mode') throw error;

        return Reflect.get(target, key);
      }
    }
  ]) {
    assert.throws(
      () => api.camelCase('hello', new Proxy({ mode: 'normalize' }, handler)),
      (caught) => caught === error
    );
  }

  for (const name of wordNames) {
    for (const handler of [
      {
        get(target, key) {
          if (key === '0') throw error;

          return Reflect.get(target, key);
        }
      },
      {
        getOwnPropertyDescriptor() {
          throw error;
        }
      }
    ]) {
      assert.throws(
        () => api[name](new Proxy(['hello'], handler)),
        (caught) => caught === error
      );
    }

    const { proxy, revoke } = Proxy.revocable(['hello'], {});

    revoke();
    assert.throws(() => api[name](proxy), TypeError);
  }
});

test('splitWords allocates a fresh output even for empty results and after caller mutation', () => {
  for (const input of ['', [], [''], [' ', '!'], 'HTTPStatus']) {
    const expected = input === 'HTTPStatus' ? ['HTTP', 'Status'] : [];
    const first = api.splitWords(input);
    const second = api.splitWords(input);

    assert.notEqual(first, second);
    assert.notEqual(first, input);
    first.push('poison');
    assert.deepEqual(second, expected);
    assert.deepEqual(api.splitWords(input), expected);
  }
});
