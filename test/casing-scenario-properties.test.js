'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const { wordProfiles, sentenceProfile } = require('./helpers/casing-contracts.js');

// This oracle is deliberately restricted to unambiguous, two-letter ASCII words.
// It does not make a universal idempotence or invertibility claim for Unicode.
const title = (value) => value[0].toUpperCase() + value.slice(1);

function canonical(profile, words) {
  switch (profile.style) {
    case 'lower':
      return words.join(profile.delimiter);
    case 'upper':
      return words.join(profile.delimiter).toUpperCase();
    case 'title':
      return words.map(title).join(profile.delimiter);
    case 'camel':
      return words[0] + words.slice(1).map(title).join('');
    case 'sentence':
      return title(words[0]) + (words.length > 1 ? ' ' + words.slice(1).join(' ') : '');
    default:
      throw new Error('Unknown test profile');
  }
}

for (const length of [1, 2, 3, 4]) {
  test(`exhaustive bounded property: all ${4 ** length} sequences of ${length} two-letter words, 6 encodings, 9 targets`, () => {
    const pool = ['aa', 'ab', 'ba', 'bb'];

    for (let code = 0; code < 4 ** length; code++) {
      let remainder = code;
      const words = [];

      for (let index = 0; index < length; index++) {
        words.push(pool[remainder % 4]);
        remainder = Math.floor(remainder / 4);
      }

      const sources = [
        [words, 'lower'],
        [words.join(' '), 'lower'],
        [words.join('_'), 'snake'],
        [words.join('-'), 'kebab'],
        [canonical(wordProfiles[0], words), 'camel'],
        [words.map(title).join(''), 'pascal']
      ];

      for (const profile of [...wordProfiles, sentenceProfile]) {
        const expected = canonical(profile, words);

        for (const [input, hint] of sources) {
          // Sentence is string-only. Arrays are separately checked as invalid.
          if (profile === sentenceProfile && Array.isArray(input)) continue;
          const options = profile === sentenceProfile ? { splitWords: true } : undefined;
          const context = JSON.stringify({ profile: profile.name, words, input, hint });

          assert.equal(api[profile.name](input, options), expected, context);
          assert.equal(api.convertCase(input, profile.target, options), expected, context);
          if (profile !== sentenceProfile) assert.equal(api[profile.name](input, hint), expected, context);
        }

        const options = profile === sentenceProfile ? { splitWords: true } : undefined;

        assert.equal(api[profile.name](expected, options), expected, 'idempotence only in this unambiguous domain');
      }
    }
  });
}

// Literal annotated words let the generator check Unicode and lossy normalization
// without computing expectations with production code or another conversion library.
const records = [
  { raw: 'alpha', low: 'alpha', up: 'ALPHA', title: 'Alpha', acronym: false },
  { raw: 'API', low: 'api', up: 'API', title: 'Api', acronym: true },
  { raw: '7', low: '7', up: '7', title: '7', acronym: false },
  { raw: 'e\u0301cole', low: 'e\u0301cole', up: 'E\u0301COLE', title: 'E\u0301cole', acronym: false },
  { raw: "don't", low: 'dont', up: 'DONT', title: 'Dont', acronym: false },
  { raw: 'İstanbul', low: 'i\u0307stanbul', up: 'İSTANBUL', title: 'I\u0307stanbul', acronym: false },
  { raw: '世界', low: '世界', up: '世界', title: '世界', acronym: false },
  { raw: 'ßeta', low: 'ßeta', up: 'SSETA', title: 'SSeta', acronym: false }
];

function normalizedExpected(profile, words, preserve) {
  return words
    .map((word, index) => {
      const acronym = preserve && word.acronym;

      if (profile.style === 'lower') {
        return word.low;
      }

      if (profile.style === 'upper') {
        return word.up;
      }

      if (profile.style === 'camel') {
        return index === 0 ? word.low : acronym ? word.raw : word.title;
      }

      if (profile.style === 'title') {
        return acronym ? word.raw : word.title;
      }

      return acronym ? word.raw : index === 0 ? word.title : word.low;
    })
    .join(profile.delimiter);
}

for (const seed of [0x43afee, 0x5eedc0de, 0x1020304]) {
  test(`seeded annotated Unicode normalization: seed=${seed}, 200 sequences, both acronym policies`, () => {
    let state = seed;
    const next = () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;

      return state >>> 0;
    };

    const separators = ['.', ', ', '__', '---', '👩‍💻', '/', '\t', '\u200b'];

    for (let sample = 0; sample < 200; sample++) {
      const words = Array.from({ length: 1 + (next() % 6) }, () => records[next() % records.length]);
      const pieces = ['!? '];

      words.forEach((word, index) => {
        if (index) pieces.push(separators[next() % separators.length]);
        pieces.push(word.raw);
      });
      pieces.push(' !?');
      const input = pieces.join('');

      assert.deepEqual(
        api.splitWords(input, { splitCase: false }),
        words.map((word) => word.raw),
        `seed=${seed} sample=${sample}`
      );
      for (const profile of [...wordProfiles, sentenceProfile]) {
        for (const preserve of profile.acronym ? [false, true] : [false]) {
          const options = { splitCase: false, mode: 'normalize' };

          if (profile.acronym) options.preserveAcronyms = preserve;
          if (profile === sentenceProfile) options.splitWords = true;
          const expected = normalizedExpected(profile, words, preserve);
          const context = JSON.stringify({ seed, sample, name: profile.name, input, options });

          assert.equal(api[profile.name](input, options), expected, context);
          assert.equal(api.convertCase(input, profile.target, options), expected, context);
          if (profile !== sentenceProfile) assert.equal(api[profile.name](pieces, options), expected, context);
        }
      }
    }
  });
}

test('fragment boundaries are not silently joined into new words or repaired code points', () => {
  assert.deepEqual(api.splitWords(['ab', 'cd']), ['ab', 'cd']);
  assert.deepEqual(api.splitWords('abcd'), ['abcd']);
  assert.equal(api.snakeCase(['ab', 'cd']), 'ab_cd');
  assert.equal(api.snakeCase('abcd'), 'abcd');
  assert.deepEqual(api.splitWords(["don'", 't']), ['don', 't']);
  assert.deepEqual(api.splitWords("don't"), ["don't"]);
  assert.equal(api.snakeCase(['e', '\u0301', 'cole'], { mode: 'normalize' }), 'e_cole');
  assert.equal(api.snakeCase('e\u0301cole', { mode: 'normalize' }), 'e\u0301cole');
  assert.deepEqual(api.splitWords(['\ud801', '\udc28']), []);
  assert.deepEqual(api.splitWords('\ud801\udc28'), ['𐐨']);
});

test('caller changes are respected on later calls; neither inputs nor configuration are cached by identity', () => {
  const input = ['HTTP', 'Value'];
  const options = { preserveAcronyms: true, mode: 'normalize', locale: ['en'] };

  assert.equal(api.titleCase(input, options), 'HTTP Value');
  input[0] = 'istanbul';
  options.locale[0] = 'tr';
  assert.equal(api.titleCase(input, options), 'İstanbul Value');
  options.preserveAcronyms = false;
  input[0] = 'API';
  assert.equal(api.titleCase(input, options), 'Apı Value');
  assert.equal(api.titleCase(['API', 'Value']), 'Api Value');
});

test('long acronym, numeric and combining-mark runs keep exact boundaries without recursion', () => {
  const capitals = 'A'.repeat(25000);
  const digits = '12'.repeat(10000);
  const marks = '\u0301'.repeat(10000);

  assert.deepEqual(api.splitWords(capitals + 'bc'), [capitals.slice(1), 'Abc']);
  assert.deepEqual(api.splitWords('a' + digits + 'b', { splitNumbers: true }), ['a', digits, 'b']);
  assert.deepEqual(api.splitWords('a' + marks + 'B'), ['a' + marks, 'B']);
  const pieces = Array(10000).fill('a2B');

  assert.equal(api.noCase(pieces, { splitNumbers: true }), Array(10000).fill('a 2 b').join(' '));
});

test('legacy source hints retain exact semantics through every word target, including NO', () => {
  const splitResults = {
    camelCase: 'oAuthHttpToken',
    pascalCase: 'OAuthHttpToken',
    snakeCase: 'o_auth_http_token',
    upperSnakeCase: 'O_AUTH_HTTP_TOKEN',
    kebabCase: 'o-auth-http-token',
    titleCase: 'O Auth Http Token',
    titleKebabCase: 'O-Auth-Http-Token',
    noCase: 'o auth http token'
  };
  const intactResults = {
    camelCase: 'oauthhttpToken',
    pascalCase: 'OauthhttpToken',
    snakeCase: 'oauthhttp_token',
    upperSnakeCase: 'OAUTHHTTP_TOKEN',
    kebabCase: 'oauthhttp-token',
    titleCase: 'Oauthhttp Token',
    titleKebabCase: 'Oauthhttp-Token',
    noCase: 'oauthhttp token'
  };

  for (const hint of Object.values(api.CASES)) {
    const expected = ['camel', 'pascal', 'mixed'].includes(hint) ? splitResults : intactResults;

    for (const profile of wordProfiles) {
      for (const input of ['OAuthHTTP Token', ['OAuthHTTP', 'Token']]) {
        assert.equal(api[profile.name](input, hint), expected[profile.name], `${profile.name} ${hint}`);
        assert.equal(api.convertCase(input, profile.target, hint), expected[profile.name]);
      }
    }
  }
});
