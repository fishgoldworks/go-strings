'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const api = require('..');

// Literal expectations, not results computed by the implementation under test.
// Unicode 16 SpecialCasing (Final_Sigma, lt After_Soft_Dotted / More_Above,
// tr/az Before_Dot) supplies the context rules. The library contract supplies
// the first-code-point vs explicit-locale leading-mark-sequence boundary.
// https://www.unicode.org/Public/16.0.0/ucd/SpecialCasing.txt
const lt = Object.freeze({ locale: 'lt' });
const en = Object.freeze({ locale: 'en' });

for (const [label, mark] of [
  ['BMP nonspacing mark', '\u0323'],
  ['supplementary spacing mark', '\u{1d165}'],
  ['supplementary nonspacing mark', '\u{1d17b}']
]) {
  test(`locale capitalise keeps dot-removal context across a ${label}`, () => {
    const input = `i${mark}\u0307MiXeD`;

    assert.equal(api.capitalise(input, lt), `I${mark}MiXeD`);
    assert.equal(api.capitalise(input, en), `I${mark}\u0307MiXeD`);
    assert.equal(api.capitalise(input), `I${mark}\u0307MiXeD`);
    // A whole-string operation must retain the same context, but case the suffix.
    assert.equal(api.upperCase(input, lt), `I${mark}MIXED`);
    assert.equal(api.convertCase(input, api.CASES.UPPER, lt), `I${mark}MIXED`);
  });
}

for (const [label, blocker] of [
  ['above accent (CCC 230)', '\u0301'],
  ['combining grapheme joiner (CCC 0)', '\u034f'],
  ['non-mark join control', '\u200d']
]) {
  test(`Lithuanian dot removal is blocked by an intervening ${label}`, () => {
    const input = `i${blocker}\u0307MiXeD`;

    assert.equal(api.capitalise(input, lt), `I${blocker}\u0307MiXeD`);
    assert.equal(api.upperCase(input, lt), `I${blocker}\u0307MIXED`);
  });
}

test('default capitalise leaves case-bearing attached marks outside the first-code-point edit', () => {
  assert.equal(api.capitalise('α\u0301\u0345MiXeD'), 'Α\u0301\u0345MiXeD');
  // No normalization, including when canonical ordering is deliberately unusual.
  assert.equal(api.capitalise('α\u0345\u0301MiXeD'), 'Α\u0345\u0301MiXeD');
});

test('an explicit locale includes every attached mark, including marks with uppercase mappings', () => {
  assert.equal(api.capitalise('α\u0301\u0345MiXeD', en), 'Α\u0301ΙMiXeD');
  assert.equal(api.capitalise('α\u0345\u0301MiXeD', en), 'ΑΙ\u0301MiXeD');
  // A second base is the end of the editable prefix even if another mark follows it.
  assert.equal(api.capitalise('α\u0345i\u0307MiXeD', en), 'ΑΙi\u0307MiXeD');
});

test('case-bearing leading marks are mapped in place rather than skipped to the next letter', () => {
  assert.equal(api.capitalise('\u0345\u0301hello'), 'Ι\u0301hello');
  assert.equal(api.capitalise('\u0345\u0301hello', en), 'Ι\u0301hello');
  assert.equal(api.sentenceCase(' \u0345\u0301HELLO'), ' Ι\u0301hello');
});

test('locale mark scanning retains lone surrogates and stops before the next base', () => {
  for (const surrogate of ['\ud800', '\udfff']) {
    assert.equal(api.capitalise(`${surrogate}\u0345i\u0307MiXeD`, en), `${surrogate}Ιi\u0307MiXeD`);
    assert.equal(api.capitalise(`${surrogate}\u0345i\u0307MiXeD`), `${surrogate}\u0345i\u0307MiXeD`);
  }
});

test('Greek final sigma sees cased neighbours through case-ignorable marks', () => {
  const input = 'ΑΣ\u0301 ΑΣ\u0301Α Σ\u0301';
  const expected = 'ας\u0301 ασ\u0301α σ\u0301';

  for (const options of [undefined, en, Object.freeze({ locale: 'el' })]) {
    assert.equal(api.lowerCase(input, options), expected);
    assert.equal(api.convertCase(input, api.CASES.LOWER, options), expected);
    assert.equal(api.sentenceCase(input, options), 'Ας\u0301 ασ\u0301α σ\u0301');
  }
});

test('Turkic lowercasing distinguishes transparent marks from above-accent blockers', () => {
  const input = 'I\u0323\u0307 I\u0301\u0307';

  for (const locale of ['tr', 'az']) {
    assert.equal(api.lowerCase(input, { locale }), 'i\u0323 ı\u0301\u0307');
  }

  assert.equal(api.lowerCase(input), 'i\u0323\u0307 i\u0301\u0307');
});

test('Lithuanian lowercase inserts dots without normalizing or reordering existing marks', () => {
  assert.equal(api.lowerCase('I\u0323\u0301 J\u0301', lt), 'i\u0307\u0323\u0301 j\u0307\u0301');
  assert.equal(api.lowerCase('I\u0323\u0301 J\u0301'), 'i\u0323\u0301 j\u0301');
});

test('sentence casing preserves padding after length-changing lowercase mappings', () => {
  const input = '\u2003I\u0323\u0301 MiXeD';

  assert.equal(api.sentenceCase(input, lt), '\u2003I\u0323\u0301 mixed');
  assert.equal(api.convertCase(input, api.CASES.SENTENCE, lt), '\u2003I\u0323\u0301 mixed');
  assert.equal(api.sentenceCase(input, en), '\u2003I\u0323\u0301 mixed');
});

test('sentence helper uses the same default/locale mark boundary as capitalise', () => {
  assert.equal(api.sentenceCase('\tα\u0301\u0345 MiXeD'), '\tΑ\u0301\u0345 mixed');
  assert.equal(api.sentenceCase('\tα\u0301\u0345 MiXeD', en), '\tΑ\u0301Ι mixed');
});

test('scalar sentence whitespace scanning does not expand to other invisible characters', () => {
  const spaces =
    '\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008' +
    '\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff';

  for (const options of [undefined, en]) {
    assert.equal(api.sentenceCase(spaces, options), spaces);
    assert.equal(api.sentenceCase(`${spaces}hELLO`, options), `${spaces}Hello`);
    assert.equal(api.capitalise(`${spaces}hELLO`, options), `${spaces}hELLO`);
    for (const nonspace of ['\u0085', '\u180e', '\u200b']) {
      assert.equal(api.sentenceCase(`${spaces}${nonspace}HELLO`, options), `${spaces}${nonspace}hello`);
    }
  }
});

test('shared casing preserves mark context in neighbouring word/title/sentence consumers', () => {
  const input = 'I\u0323\u0301 REST';

  assert.equal(api.titleCase(input, lt), 'I\u0323\u0301 Rest');
  assert.equal(api.titleKebabCase(input, lt), 'I\u0323\u0301-Rest');
  assert.equal(api.pascalCase(input, lt), 'I\u0323\u0301Rest');
  assert.equal(api.camelCase(input, lt), 'i\u0307\u0323\u0301Rest');
  assert.equal(api.sentenceCase(input, { ...lt, splitWords: true }), 'I\u0323\u0301 rest');
  assert.equal(api.upperSnakeCase('i\u0323\u0307 rest', lt), 'I\u0323_REST');
});

test('default scalar casing remains usable without Intl or locale casing methods', () => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      String.raw`
    const assert = require('node:assert/strict');
    delete globalThis.Intl;
    assert.equal('Intl' in globalThis, false);
    String.prototype.toLocaleLowerCase = undefined;
    String.prototype.toLocaleUpperCase = undefined;
    const api = require('./index.js');
    for (const options of [undefined, {}, { locale: undefined }]) {
      assert.equal(api.lowerCase('Iİ ΟΣ', options), 'ii\u0307 ος');
      assert.equal(api.upperCase('iı ß', options), 'II SS');
      assert.equal(api.capitalise('α\u0345MiXeD', options), 'Α\u0345MiXeD');
      assert.equal(api.sentenceCase('  ΟΣ', options), '  Ος');
    }
    // Explicit locale is deliberately not silently replaced by default casing.
    function assertMissingCanonicalizer() {
      assert.throws(() => api.upperCase('i', { locale: 'tr' }), {
        name: 'TypeError', message: /Intl\.getCanonicalLocales/
      });
    }
    assertMissingCanonicalizer();
    for (const intl of [undefined, null]) {
      globalThis.Intl = intl;
      assertMissingCanonicalizer();
    }
    console.log('default-casing-without-intl: passed');
  `
    ],
    { cwd: require('node:path').resolve(__dirname, '..'), encoding: 'utf8', timeout: 10000 }
  );

  assert.equal(child.error, undefined);
  assert.equal(child.signal, null);
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.match(child.stdout, /^default-casing-without-intl: passed$/m);
});

test('explicit locale uses the live canonicalizer with its receiver and preserves errors', () => {
  const descriptor = Object.getOwnPropertyDescriptor(Intl, 'getCanonicalLocales');
  const failure = new RangeError('canonicalizer failure');
  let reads = 0;

  try {
    delete Intl.getCanonicalLocales;

    assert.equal(api.lowerCase('I'), 'i');
    assert.equal(api.countGraphemes('e\u0301'), 1);
    assert.throws(() => api.lowerCase('I', { locale: 'tr' }), {
      name: 'TypeError',
      message: /Intl\.getCanonicalLocales/
    });

    Object.defineProperty(Intl, 'getCanonicalLocales', {
      configurable: true,
      get() {
        reads++;

        return function (requested) {
          assert.equal(this, Intl);
          assert.deepEqual(requested, ['TR']);

          return descriptor.value.call(this, requested);
        };
      }
    });

    assert.equal(api.lowerCase('I', { locale: undefined }), 'i');
    assert.equal(reads, 0);
    assert.equal(api.lowerCase('I', { locale: 'TR' }), 'ı');
    assert.equal(reads, 1);

    Object.defineProperty(Intl, 'getCanonicalLocales', {
      value() {
        throw failure;
      }
    });

    assert.throws(
      () => api.lowerCase('I', { locale: 'tr' }),
      (error) => error === failure
    );
  } finally {
    Object.defineProperty(Intl, 'getCanonicalLocales', descriptor);
  }

  assert.throws(() => api.lowerCase('I', { locale: 'not_a_locale' }), RangeError);
});
