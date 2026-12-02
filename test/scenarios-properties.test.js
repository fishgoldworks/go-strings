'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');
const O = require('./fixtures/scenario-oracles.js');

// Exhaustive only inside this explicitly finite domain: all a/b inputs of length
// 0..6, a/b targets of length 0..3, and EVERY offset from -1 through input.length+1.
for (let size = 0; size <= 6; size++) {
  test(`finite exhaustive literals: input length ${size}`, (t) => {
    let comparisons = 0;

    for (const text of O.words(['a', 'b'], size).filter((value) => value.length === size)) {
      for (const target of O.words(['a', 'b'], 3)) {
        for (let from = -1; from <= text.length + 1; from++) {
          comparisons += O.assertSearchFamily(S, text, target, from);
        }
      }
    }

    t.diagnostic(`${comparisons} brute-force literal result comparisons`);
  });
}

for (const text of ['', 'a', 'ab', 'abcdef', '😀', 'a😀b', '\ud800x\udc00', 'e\u0301']) {
  test(`finite exhaustive ranges: ${JSON.stringify(text)}`, (t) => {
    let comparisons = 0;
    const values = ['', 'X', undefined, null, 0, Symbol('x')];

    for (let start = -2; start <= text.length + 2; start++) {
      const left = O.clamp(start, text.length);

      for (const value of values) {
        assert.equal(S.insert(text, start, value), text.slice(0, left) + String(value) + text.slice(left));
        comparisons++;
      }

      assert.equal(S.removeRange(text, start), text.slice(0, left));
      comparisons++;
      for (let end = -2; end <= text.length + 2; end++) {
        const right = O.clamp(end, text.length);

        if (start > end) {
          assert.throws(() => S.removeRange(text, start, end), RangeError);
          assert.throws(() => S.replaceRange(text, start, end, 'X'), RangeError);
        } else {
          assert.equal(S.removeRange(text, start, end), text.slice(0, left) + text.slice(right));
          assert.equal(S.replaceRange(text, start, end, 'X'), text.slice(0, left) + 'X' + text.slice(right));
        }

        comparisons += 2;
      }
    }

    t.diagnostic(`${comparisons} bounded range/conversion assertions`);
  });
}

for (const seed of [0x137ace, 0x68bc21, 0xdeface]) {
  for (const unit of ['codeUnit', 'grapheme']) {
    test(`seeded truncation reference: ${seed.toString(16)} ${unit}`, (t) => {
      const rng = O.random(seed);
      const atoms = [
        'a',
        'b',
        ', ',
        ':',
        ' ',
        '\t',
        '\n',
        '\r\n',
        '\u0301',
        '\u0600',
        '😀',
        '👩🏽‍💻',
        'e\u0301',
        '🇳🇿',
        '\ud800',
        '\udc00'
      ];
      const separators = [', ', ':', /\s+/, /(?<=a)b/, /^|$/, /(?:)/u, ' ', '\u0301', /,/y];
      const suffixes = ['', '…', '...', '😀', 'e\u0301', '\r\n', '👩🏽‍💻!', '\udc00', '\ud800', '\u0600'];
      let comparisons = 0;

      for (let n = 0; n < 1600; n++) {
        const text = Array.from({ length: rng(14) }, () => atoms[rng(atoms.length)]).join('');
        const limit = rng(18),
          suffix = suffixes[rng(suffixes.length)],
          mode = rng(3);
        const options = { unit, suffix };

        if (mode === 1) options.avoidSlicingWord = true;
        if (mode === 2) options.separator = separators[rng(separators.length)];
        const label = JSON.stringify({
          seed,
          n,
          text,
          limit,
          options: { ...options, separator: String(options.separator) }
        });
        const actual = S.truncate(text, limit, options);

        assert.equal(actual, O.truncateReference(text, limit, options), label);
        const measured = unit === 'grapheme' ? O.graphemeEnds(actual).length - 1 : actual.length;

        assert.ok(measured <= limit, label);
        comparisons++;
      }

      t.diagnostic(`${comparisons} full-segmentation truncation comparisons plus length invariants`);
    });
  }
}

for (const seed of [0x147beef, 0x519face, 0xdead21]) {
  test(`seeded rules reference: ${seed.toString(16)}`, (t) => {
    const rng = O.random(seed);
    const atoms = ['a', 'b', ' ', '😀', '\n', '\0'];
    const patterns = [
      '',
      'a',
      'ab',
      'ba',
      ' ',
      /a?/,
      /(a)(b)?/,
      /(?<letter>a)/,
      /(?=a)/u,
      /./su,
      /a/y,
      /(?:)/v,
      /^a/m,
      /(?<=a)b/,
      '\ud83d',
      /a|$/
    ];

    for (let n = 0; n < 1600; n++) {
      const text = Array.from({ length: rng(18) }, () => atoms[rng(atoms.length)]).join('');
      const chosen = Array.from({ length: rng(7) }, () => patterns[rng(patterns.length)]);
      const from = rng(text.length + 5) - 2;
      const candidates = chosen.flatMap((target, rule) => O.matches(text, target, from).map((m) => ({ ...m, rule })));
      const render = (m) => `[${m.rule}:${m.index}:${m.value}]`;
      const expected = O.simultaneous(text, candidates, render);
      const calls = [];
      const rules = chosen.map((target, rule) => ({
        target,
        replacement(m, index, input, meta) {
          assert.equal(input, text);
          calls.push([rule, index, m, [...meta.captures], meta.groups]);

          return render({ rule, index, value: m });
        }
      }));
      const label = JSON.stringify({ seed, n, text, from, targets: chosen.map(String) });

      assert.equal(S.replaceMany(text, rules, { fromIndex: from, includeCaptures: true }), expected.output, label);
      assert.deepEqual(
        calls,
        expected.selected.map((m) => [m.rule, m.index, m.value, m.captures ?? [], m.groups]),
        label
      );
      assert.equal(S.removeAll(text, chosen, from), O.removeUnion(text, candidates), label);
      assert.equal(S.replaceAll(text, chosen, '$&', from), O.simultaneous(text, candidates, () => '$&').output, label);
      assert.ok(S.removeAll(text, chosen, from).length <= text.length, label);
    }

    t.diagnostic('6400 independent rule/output/metadata/removal comparisons plus length invariants');
  });
}

test('boundary removal properties: only the exact outer occurrence is removed, never repeated or internal text', (t) => {
  let comparisons = 0;

  for (const text of O.words(['a', 'b'], 5)) {
    for (const boundary of O.words(['a', 'b'], 3)) {
      const prefix = text.startsWith(boundary) ? text.slice(boundary.length) : text;
      const suffix = boundary && text.endsWith(boundary) ? text.slice(0, -boundary.length) : text;

      assert.equal(S.removePrefix(text, boundary), prefix);
      assert.equal(S.removeSuffix(text, boundary), suffix);
      comparisons += 2;
    }
  }

  t.diagnostic(`${comparisons} boundary-only removal comparisons`);
});
