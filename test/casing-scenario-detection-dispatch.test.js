'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');

// Literal contract fixtures; do not derive classifications from private tokenizers.
for (const [position, before, after] of [
  ['first tail', '', 'ValueURL'],
  ['middle tail', 'Valid', 'ValueURL'],
  ['last tail', 'ValidValue', '']
]) {
  test(`joined detection rejects a mixed-case ${position} despite valid surrounding pieces`, () => {
    for (const [prefix, validCase] of [
      ['read', 'camel'],
      ['Read', 'pascal'],
      ['READ', 'pascal']
    ]) {
      for (const invalidPiece of ["O'Neill", 'O’Neill', 'A\u0345B']) {
        const value = prefix + before + invalidPiece + after;

        assert.equal(api.caseOf(value), 'mixed', JSON.stringify(value));
        assert.equal(api.caseOf('(__' + value + '__!)'), 'mixed');
      }

      assert.equal(api.caseOf(prefix + before + 'Valid' + after), validCase);
      assert.equal(api.caseOf(prefix + before + 'HTTP' + after), validCase);
    }
  });
}

test('a mixed-case first piece cannot be rescued by valid joined suffixes', () => {
  for (const first of ["O'Neill", 'O’Neill', "AB'Cd", 'A\u0345B']) {
    for (const tail of ['Value', 'ValueURL', 'ValueHTTPResponse']) {
      assert.equal(api.caseOf(first + tail), 'mixed', JSON.stringify(first + tail));
      assert.equal(api.caseOf('Read' + tail), 'pascal');
      assert.equal(api.caseOf('read' + tail), 'camel');
    }
  }
});

test('titlecase digraphs participate in joined prefix and tail recognition', () => {
  for (const [value, expected] of [
    ['ǅHello', 'pascal'],
    ['getǅuroTest', 'camel'],
    ['ǅuroHTTPValue', 'pascal'],
    ['getHTTPǅuroValue', 'camel'],
    ['ǅ', 'title'],
    ['ǅ-ǅuro', 'title_kebab'],
    ['ǅ_ǅuro', 'mixed']
  ])
    assert.equal(api.caseOf(value), expected, value);
});

test('cased combining marks affect detection only when attached to a recognized word', () => {
  // U+0345 has the Unicode Lowercase property, although its category is Mn.
  for (const [value, expected] of [
    ['\u0345', null],
    ['\u0345_123', null],
    ['1\u0345', 'lower'],
    ['A\u0345', 'title'],
    ['AB\u0345', 'mixed'],
    ['A\u0345 b', 'sentence'],
    ['A\u0345-B', 'title_kebab'],
    ['A\u0345_B', 'mixed'],
    ['a_1\u0345', 'snake'],
    ['A_1\u0345', 'mixed'],
    ['1\u0345_A', 'mixed'],
    ['readA\u0345', 'camel'],
    ['A\u0301', 'upper'],
    ['1\u0301', null]
  ])
    assert.equal(api.caseOf(value), expected, JSON.stringify(value));
});

test('uncased words remain structural words rather than disappearing before joined detection', () => {
  for (const value of ['readHTTP', 'ReadHTTP', 'ǅuroHTTP']) {
    assert.equal(api.caseOf(value), value === 'readHTTP' ? 'camel' : 'pascal');
    for (const uncased of ['123', '世界', '𠀀']) {
      assert.equal(api.caseOf(`${value} ${uncased}`), 'mixed');
      assert.equal(api.caseOf(`${uncased} ${value}`), 'mixed');
      assert.equal(api.caseOf(`${uncased}.${value}.${uncased}`), 'mixed');
    }
  }

  assert.equal(api.caseOf('123 Hello world 世界'), 'sentence');
  assert.equal(api.caseOf('123 Hello World 世界'), 'title');
});

const targets = [
  ['lower', 'lowerCase', 'i'],
  ['upper', 'upperCase', 'İ'],
  ['sentence', 'sentenceCase', 'İ'],
  ['camel', 'camelCase', 'i'],
  ['pascal', 'pascalCase', 'İ'],
  ['snake', 'snakeCase', 'i'],
  ['upper_snake', 'upperSnakeCase', 'İ'],
  ['kebab', 'kebabCase', 'i'],
  ['title', 'titleCase', 'İ'],
  ['title_kebab', 'titleKebabCase', 'İ'],
  ['no', 'noCase', 'i']
];

function capture(invoke) {
  try {
    return { threw: false, value: invoke() };
  } catch (value) {
    return { threw: true, value };
  }
}

test('invalid targets fail without evaluating configuration, input accessors or target coercion', () => {
  const reads = [];
  const trapped = new Proxy(
    {},
    {
      get() {
        reads.push('get');
        throw new Error('unexpected get');
      },
      ownKeys() {
        reads.push('ownKeys');
        throw new Error('unexpected ownKeys');
      },
      getOwnPropertyDescriptor() {
        reads.push('descriptor');
        throw new Error('unexpected descriptor');
      }
    }
  );
  const { proxy: revoked, revoke } = Proxy.revocable([], {});

  revoke();
  const invalidTargets = [
    [undefined, TypeError],
    [null, TypeError],
    [0, TypeError],
    [false, TypeError],
    [Symbol('camel'), TypeError],
    [new String('camel'), TypeError],
    [trapped, TypeError],
    [revoked, TypeError],
    ['mixed', RangeError],
    ['', RangeError],
    ['CAMEL', RangeError],
    [' camel ', RangeError],
    ['__proto__', RangeError],
    ['constructor', RangeError]
  ];

  for (const [target, ErrorType] of invalidTargets) {
    for (const options of [trapped, revoked, 'invalid-source-hint']) {
      const result = capture(() => api.convertCase(revoked, target, options));

      assert.equal(result.threw, true);
      assert.ok(result.value instanceof ErrorType);
      assert.match(result.value.message, /targetCase/);
      assert.deepEqual(reads, []);
    }
  }
});

test('every target forwards non-enumerable locale access once and preserves nested-call isolation', () => {
  for (const [target, name, expected] of targets) {
    const observations = [];

    for (const invoke of [(options) => api[name]('i', options), (options) => api.convertCase('i', target, options)]) {
      const reads = [];
      const locales = Object.freeze(['tr']);
      const options = Object.create(null, {
        locale: {
          get() {
            reads.push('locale');
            assert.equal(api.caseOf('getHTTPResponse'), 'camel');
            assert.equal(api.convertCase('getHTTPResponse', 'snake'), 'get_http_response');

            return locales;
          }
        }
      });

      Object.freeze(options);
      assert.equal(invoke(options), expected, target);
      assert.deepEqual(reads, ['locale']);
      assert.deepEqual(locales, ['tr']);
      observations.push(reads);
    }

    assert.deepEqual(observations[0], observations[1]);
  }
});

test('every target preserves exact caller-thrown values instead of replacing or swallowing them', () => {
  for (const [target, name] of targets) {
    for (const thrown of [
      undefined,
      null,
      0,
      'caller',
      Symbol('caller'),
      Object.freeze({ caller: true }),
      new Error('caller')
    ]) {
      for (const invoke of [
        (options) => api[name](null, options),
        (options) => api.convertCase(null, target, options)
      ]) {
        const events = [];
        const options = new Proxy(
          {},
          {
            ownKeys() {
              events.push('ownKeys');
              throw thrown;
            }
          }
        );
        const result = capture(() => invoke(options));

        assert.equal(result.threw, true, target);
        assert.equal(result.value, thrown, target);
        assert.deepEqual(events, ['ownKeys']);
      }
    }
  }
});

test('text targets validate every legacy hint but preserve text-only conversion semantics', () => {
  for (const [target, expected] of [
    ['lower', 'helloworld'],
    ['upper', 'HELLOWORLD'],
    ['sentence', 'Helloworld']
  ]) {
    for (const hint of Object.values(api.CASES)) {
      assert.equal(api.convertCase('HelloWorld', target, hint), expected, `${target}/${hint}`);
      assert.equal(api.convertCase('', target, hint), '');
      assert.throws(() => api.convertCase([], target, hint), TypeError);
    }

    assert.throws(() => api.convertCase([], target, 'not-a-source'), {
      name: 'RangeError',
      message: 'Unknown fromCase. Use a value from CASES.'
    });
  }
});

test('word dispatch preserves input access order and original fragment getter failures', () => {
  const expected = {
    camel: 'helloWorld',
    pascal: 'HelloWorld',
    snake: 'hello_world',
    upper_snake: 'HELLO_WORLD',
    kebab: 'hello-world',
    title: 'Hello World',
    title_kebab: 'Hello-World',
    no: 'hello world'
  };

  for (const [target, name] of targets.slice(3)) {
    for (const invoke of [
      (input, options) => api[name](input, options),
      (input, options) => api.convertCase(input, target, options)
    ]) {
      const events = [];
      const input = [];

      Object.defineProperty(input, '0', {
        get() {
          events.push('first');

          return 'hello';
        }
      });
      Object.defineProperty(input, '1', {
        configurable: true,
        get() {
          events.push('second');

          return 'World';
        }
      });
      const options = {
        get splitCase() {
          events.push('option');

          return true;
        }
      };

      assert.equal(invoke(input, options), expected[target]);
      assert.deepEqual(events, ['option', 'first', 'second']);
      events.length = 0;
      const sentinel = Object.freeze({ fragment: true });

      Object.defineProperty(input, '1', {
        get() {
          events.push('second');
          throw sentinel;
        }
      });
      const outcome = capture(() => invoke(input, options));

      assert.equal(outcome.threw, true);
      assert.equal(outcome.value, sentinel);
      assert.deepEqual(events, ['option', 'first', 'second']);
      assert.equal(api.convertCase('helloWorld', target), expected[target]);
    }
  }
});
