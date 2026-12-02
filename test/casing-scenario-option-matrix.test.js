'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('..');
const { wordProfiles, sentenceProfile, matrixExpected } = require('./helpers/casing-contracts.js');

const locales = [
  ['default', undefined, 'default'],
  ['en', 'en', 'default'],
  ['tr', 'tr', 'turkic'],
  ['az', 'az', 'turkic'],
  ['tr-first', ['tr', 'en'], 'turkic'],
  ['en-first', ['en', 'tr'], 'default']
];

// Cartesian coverage of every meaningful combination, not a pairwise sample.
// Literal token/spelling fixtures (not the library) determine expected results.
for (const profile of [...wordProfiles, sentenceProfile]) {
  for (const mode of ['preserve', 'normalize']) {
    for (const splitCase of [false, true]) {
      for (const splitNumbers of [false, true]) {
        for (const preserveAcronyms of profile.acronym ? [false, true] : [false]) {
          for (const [label, locale, localeGroup] of locales) {
            const options = { mode, splitCase, splitNumbers };

            if (profile.acronym) options.preserveAcronyms = preserveAcronyms;
            if (profile === sentenceProfile) options.splitWords = true;
            if (locale !== undefined) options.locale = Array.isArray(locale) ? Object.freeze([...locale]) : locale;
            Object.freeze(options);
            test(`matrix ${profile.name}: ${mode} caps=${splitCase} digits=${splitNumbers} acronyms=${preserveAcronyms} locale=${label}`, () => {
              const expected = matrixExpected(profile, options, localeGroup);
              const input = '  istanbul2APIResponse.URL!  ';

              assert.equal(api[profile.name](input, options), expected);
              assert.equal(api[profile.name]('', options), '');
              assert.equal(api.convertCase('', profile.target, options), '');
              assert.equal(
                api.convertCase(input, profile.target, options),
                expected,
                'dispatcher must not drop or alter flags'
              );
              if (profile !== sentenceProfile) {
                const fragments = Object.freeze(['  ', 'istanbul2APIResponse', '.', 'URL', '!  ']);

                assert.equal(api[profile.name](fragments, options), expected);
                assert.equal(api[profile.name]([], options), '');
                assert.equal(api[profile.name](['', ''], options), '');
                assert.equal(api.convertCase(fragments, profile.target, options), expected);
              }
            });
          }
        }
      }
    }
  }
}
