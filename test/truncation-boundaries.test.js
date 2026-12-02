'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Fault-sensitivity runs can select a format in a disposable copy. Ordinary tests use both.
async function forApis(action) {
  const selected = process.env.GO_STRINGS_TRUNCATION_FORMAT;

  if (selected === undefined || selected === 'commonjs') action(require('..'));
  if (selected === undefined || selected === 'esm') {
    const url = pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href;

    action(await import(url));
  }

  assert.ok(selected === undefined || selected === 'commonjs' || selected === 'esm', 'unknown test format');
}

test('truncation boundaries: pairing lone surrogates at the suffix join cannot exceed the grapheme limit', async () => {
  await forApis((api) => {
    const suffix = '\udc01\u0301';

    assert.equal(api.countGraphemes('\u0600\udb40' + suffix), 3);
    assert.equal(api.truncate('\u0600\udb40abc', 2, { unit: 'grapheme', suffix }), suffix);
    assert.equal(api.truncate('x\u0600\udb40abc', 3, { unit: 'grapheme', suffix }), 'x' + suffix);
    assert.equal(api.truncate('\ud83dabc', 2, { unit: 'grapheme', suffix: '\ude00' }), '😀');
  });
});

test('truncation boundaries: separator eligibility uses the post-suffix budget and full input', async () => {
  await forApis((api) => {
    for (const unit of ['codeUnit', 'grapheme']) {
      // A delimiter later than the CONTENT budget must not enlarge the result.
      assert.equal(api.truncate('a,b,c,d', 5, { unit, suffix: '…!', separator: ',' }), 'a,b…!');
      assert.equal(api.truncate('head::tail', 6, { unit, suffix: '...', separator: '::' }), 'hea...');
      // A delimiter start at the cutoff is eligible even when the rest extends beyond it.
      assert.equal(api.truncate('a::tail', 2, { unit, suffix: '.', separator: '::' }), 'a.');
      assert.equal(
        api.truncate('xABCDz-tail', 3, {
          unit,
          suffix: '.',
          separator: /(?<=x)ABCD(?=z)/
        }),
        'x.'
      );
      assert.equal(api.truncate('xABCtail', 4, { unit, separator: /ABC$/ }), 'xABC');
      // Sticky means the initial contiguous run, not a restart at later delimiters.
      assert.equal(api.truncate('aa-aa-tail', 6, { unit, suffix: '.', separator: /a/y }), 'a.');
      assert.equal(api.truncate('aa-aa-tail', 6, { unit, suffix: '.', separator: /a/g }), 'aa-a.');
      assert.equal(api.truncate('abc', 2, { unit, suffix: '...', separator: '' }), '..');
    }
  });
});

test('truncation boundaries: overlapping literal separators use the rightmost eligible start', async () => {
  await forApis((api) => {
    for (const unit of ['codeUnit', 'grapheme']) {
      assert.equal(api.truncate('x:::tail', 4, { unit, suffix: '.', separator: /::/ }), 'x.');
      assert.equal(api.truncate('x:::tail', 4, { unit, suffix: '.', separator: '::' }), 'x:.');
    }
  });
});

test('truncation boundaries: overlapping literal separators still respect grapheme boundaries', async () => {
  await forApis((api) => {
    const options = { unit: 'grapheme', suffix: '.', separator: '::' };

    // The prepended character forms one cluster with the first colon.
    assert.equal(api.truncate('x\u0600:::tail', 4, options), 'x\u0600:.');
    // The middle regional indicator of each run can be inside a flag cluster.
    assert.equal(api.truncate('🇦🇦🇦🇦🇦tail', 5, { ...options, separator: '🇦🇦' }), '🇦🇦.');
  });
});

test('truncation options: unknown keys require an own-property descriptor', async () => {
  await forApis((api) => {
    for (const key of ['extra', Symbol('extra')]) {
      const options = Object.assign(Object.create({ [key]: true }), { suffix: '.' });
      const unknown = Object.defineProperty({ suffix: '.' }, key, {
        get: () => assert.fail('an unknown option value must never be read')
      });
      const proxy = new Proxy(options, { ownKeys: () => ['suffix', key] });

      assert.equal(api.truncate('whole', 3, options), 'wh.');
      assert.throws(() => api.truncate('', 0, unknown), { name: 'TypeError', message: /Unknown truncate option/ });
      assert.equal(api.truncate('whole', 3, proxy), 'wh.');
    }
  });
});

test('truncation boundaries: unsafe later separators do not erase earlier eligible choices', async () => {
  await forApis((api) => {
    for (const [text, limit, unit, unsafe] of [
      ['a:😀Xlong', 6, 'codeUnit', '\ude00'],
      ['a:e\u0301Xlong', 5, 'grapheme', '\u0301'],
      ['a:\r\nXlong', 5, 'grapheme', '\n']
    ]) {
      const endBeforeX = text.indexOf('X');

      for (const zeroWidth of [false, true]) {
        const source = zeroWidth ? `(?=:|${unsafe})` : `:|${unsafe}`;
        const earlier = new RegExp(source, 'g');

        earlier.lastIndex = 99;
        Object.freeze(earlier);
        assert.equal(api.truncate(text, limit, { unit, suffix: '…', separator: earlier }), 'a…');
        assert.equal(earlier.lastIndex, 99);
        const later = new RegExp(zeroWidth ? `(?=:|${unsafe}|X)` : `:|${unsafe}|X`, 'g');

        assert.equal(
          api.truncate(text, limit, { unit, suffix: '…', separator: later }),
          text.slice(0, endBeforeX) + '…'
        );
        // When EVERY delimiter is unsafe, use the safe hard cutoff, not an empty result.
        const onlyUnsafe = new RegExp(zeroWidth ? `(?=${unsafe})` : unsafe);

        assert.equal(
          api.truncate(text, limit, { unit, suffix: '…', separator: onlyUnsafe }),
          text.slice(0, endBeforeX + 1) + '…'
        );
      }
    }
  });
});

test('truncation boundaries: word cleanup removes only complete whitespace clusters', async () => {
  await forApis((api) => {
    assert.equal(
      api.truncate('a \u0301 bmore', 4, {
        unit: 'grapheme',
        suffix: '…',
        avoidSlicingWord: true
      }),
      'a \u0301…'
    );
    // U+0600 attaches to the following space. Removing only that space would cut its cluster.
    assert.equal(
      api.truncate('\u0600  more', 2, {
        unit: 'grapheme',
        avoidSlicingWord: true
      }),
      '\u0600 '
    );
    assert.equal(
      api.truncate('a\r\n bmore', 4, {
        unit: 'grapheme',
        suffix: '…',
        avoidSlicingWord: true
      }),
      'a…'
    );
    for (const unit of ['codeUnit', 'grapheme']) {
      assert.equal(api.truncate('a\u00a0\t\nmore', 5, { unit, suffix: '…', avoidSlicingWord: true }), 'a…');
      assert.equal(api.truncate('one-two.more', 5, { unit, suffix: '…', avoidSlicingWord: true }), '…');
      assert.equal(api.truncate('abc', 3, { unit, suffix: 'too long', avoidSlicingWord: true }), 'abc');
    }
  });
});

test('truncation boundaries: safe suffix slices are literal and do not backfill after joining', async () => {
  await forApis((api) => {
    assert.equal(api.truncate('abcdef', 1, { suffix: '😀x' }), 'a');
    assert.equal(api.truncate('abcdef', 2, { suffix: '😀x' }), '😀');
    assert.equal(api.truncate('😀abcd', 2, { suffix: 'x' }), 'x');
    // Prefix and suffix can combine into fewer clusters; the function need not fill the limit.
    assert.equal(api.truncate('abxxxx', 3, { unit: 'grapheme', suffix: '\u0301!' }), 'a\u0301!');
    assert.equal(api.truncate('🇦xxxx', 2, { unit: 'grapheme', suffix: '🇳🇿' }), '🇦🇳🇿');
    assert.equal(api.truncate('\rxxxx', 2, { unit: 'grapheme', suffix: '\n' }), '\r\n');
    assert.equal(api.truncate('ᄀxxxx', 2, { unit: 'grapheme', suffix: 'ᅡ' }), '가');
    // Already-malformed inputs are not repaired; literal concatenation can form a pair.
    assert.equal(api.truncate('\ud83dabc', 2, { suffix: '\ude00' }), '😀');
    const suffix = new String('e\u0301!');

    suffix.toString = () => assert.fail('must read the genuine boxed string payload');
    assert.equal(api.truncate('abcdef', 1, { unit: 'grapheme', suffix }), 'e\u0301');
  });
});
