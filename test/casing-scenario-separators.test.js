'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const { wordProfiles, sentenceProfile } = require('./helpers/casing-contracts.js');
const whitespacePoints = [
  9,
  10,
  11,
  12,
  13,
  32,
  0xa0,
  0x1680,
  ...Array.from({ length: 11 }, (_, i) => 0x2000 + i),
  0x2028,
  0x2029,
  0x202f,
  0x205f,
  0x3000,
  0xfeff
];
const separators = [
  ...whitespacePoints.map((point) => [String.fromCodePoint(point), true]),
  ['_', true],
  ['--', true],
  ['__ -\t_\n', true],
  ['.', false],
  ['/', false],
  ['\\', false],
  [':', false],
  [', ', false],
  [' ( ) ', false],
  ['—', false],
  ['‐', false],
  ['−', false],
  ['\u200b', false],
  ['\u0085', false],
  ['\u180e', false],
  ['\x00', false],
  ['\ud800', false],
  ['\udfff', false],
  ['😀', false],
  ['👩‍💻', false],
  [" ' ", false],
  [' ‘ ', false],
  ['!?_', false],
  ['\r\n,\t', false]
];
const spellings = {
  lower: ['alpha', 'beta'],
  upper: ['ALPHA', 'BETA'],
  camel: ['alpha', 'Beta'],
  title: ['Alpha', 'Beta'],
  sentence: ['Alpha', 'beta']
};

for (const profile of [...wordProfiles, sentenceProfile]) {
  for (const [separator, replace] of separators) {
    test(`separator ${profile.name} ${JSON.stringify(separator)}`, () => {
      const [first, last] = spellings[profile.style];
      const base = profile === sentenceProfile ? { splitWords: true } : {};
      const source = separator + 'alpha' + separator + 'beta' + separator;
      const preserved = separator + first + (replace ? profile.delimiter : separator) + last + separator;
      const normalized = first + profile.delimiter + last;

      assert.equal(api[profile.name](source, { ...base, mode: 'preserve' }), preserved);
      assert.equal(api[profile.name](source, { ...base, mode: 'normalize' }), normalized);
      assert.equal(api[profile.name](separator, { ...base, mode: 'preserve' }), separator);
      assert.equal(api[profile.name](separator, { ...base, mode: 'normalize' }), '');
      assert.deepEqual(api.splitWords(source), ['alpha', 'beta']);
      if (profile !== sentenceProfile) {
        assert.equal(api[profile.name]([separator, 'alpha', separator, '', 'beta', separator]), preserved);
      }
    });
  }
}

for (const profile of wordProfiles) {
  test(`internal apostrophes ${profile.name}: preserve spelling or remove without inserting boundaries`, () => {
    const pairs = {
      lower: ["o'neill", 'l’été'],
      upper: ["O'NEILL", 'L’ÉTÉ'],
      camel: ["o'neill", 'L’été'],
      title: ["O'neill", 'L’été']
    };
    const [first, second] = pairs[profile.style];

    assert.equal(api[profile.name]("O'Neill l’été"), first + profile.delimiter + second);
    assert.equal(
      api[profile.name]("O'Neill l’été", { mode: 'normalize' }),
      first.replace("'", '') + profile.delimiter + second.replace('’', '')
    );
  });
}
