'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');

function random(seed) {
  return (max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

    return Math.floor((seed / 0x100000000) * max);
  };
}

function nativeMatches(str, target, fromIndex = 0) {
  const re =
    typeof target === 'string'
      ? new RegExp(S.escapeRegExp(target), 'g')
      : new RegExp(target.source, target.flags.includes('g') ? target.flags : target.flags + 'g');

  re.lastIndex = fromIndex;

  return [...str.matchAll(re)];
}

test('4,000 multi-rule edits and callback identities match a native-iterator oracle', (t) => {
  const rand = random(0x44ab0);
  const alphabet = ['a', 'b', '-', ' ', '0'];
  const patterns = ['', 'a', 'ab', 'ba', '-', /a?/, /(a)(b)?/, /(?=a)/, /^a/, /(b)/y];

  for (let n = 0; n < 4000; n++) {
    const text = Array.from({ length: rand(25) }, () => alphabet[rand(alphabet.length)]).join('');
    const targets = Array.from({ length: rand(6) }, () => patterns[rand(patterns.length)]);
    const from = rand(text.length + 1);
    const candidates = targets.flatMap((target, rule) =>
      nativeMatches(text, target, from).map((m) => ({
        index: m.index,
        value: m[0],
        captures: typeof target === 'string' ? [] : m.slice(1),
        rule
      }))
    );

    candidates.sort((a, b) => a.index - b.index || b.value.length - a.value.length || a.rule - b.rule);
    const seen = new Set(),
      expectedCalls = [];
    let end = 0,
      expected = '';

    for (const c of candidates) {
      const key = `${c.index}:${c.value.length}`;

      if (seen.has(key)) continue;
      seen.add(key);
      if (c.index < end) continue;
      expected += text.slice(end, c.index) + `[${c.rule}:${c.index}:${c.value}]`;
      end = c.index + c.value.length;
      expectedCalls.push([c.rule, c.index, c.value, c.captures]);
    }

    expected += text.slice(end);
    const actualCalls = [];
    const rules = targets.map((target, rule) => ({
      target,
      replacement: (m, i, input, meta) => {
        assert.equal(input, text);
        actualCalls.push([rule, i, m, [...meta.captures]]);

        return `[${rule}:${i}:${m}]`;
      }
    }));

    assert.equal(S.replaceMany(text, rules, { fromIndex: from, includeCaptures: true }), expected);
    assert.deepEqual(actualCalls, expectedCalls);
  }

  t.diagnostic('4000 native-iterator multi-rule output and callback-metadata comparisons');
});

test('4,000 separator truncations match a full-segmentation boundary oracle', (t) => {
  const rand = random(0xabceed);
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const atoms = ['a', ',', ' ', '👩🏽‍💻', 'e\u0301', '😀', '\r\n', 'b'];
  const seps = [',', ', ', ' ', /(?:)/, /\s+/, /\u0301/, /(?<=a),/, '\ude00'];
  const testedOptions = new Set();

  for (let n = 0; n < 4000; n++) {
    const text = Array.from({ length: rand(14) }, () => atoms[rand(atoms.length)]).join('');
    const unit = rand(2) ? 'codeUnit' : 'grapheme',
      limit = rand(13),
      separator = seps[rand(seps.length)];
    const suffix = rand(2) ? '…' : '';
    const parts = [...segmenter.segment(text)];
    const count = unit === 'codeUnit' ? text.length : parts.length;
    let expected = text;

    if (count > limit) {
      const tail = suffix.slice(0, limit),
        budget = limit - tail.length;
      const allowed = unit === 'grapheme' ? new Set([0, ...parts.map((p) => p.index + p.segment.length)]) : undefined;
      let cutoff =
        unit === 'grapheme' ? (budget === 0 ? 0 : parts[budget - 1].index + parts[budget - 1].segment.length) : budget;

      if (
        unit === 'codeUnit' &&
        cutoff > 0 &&
        /^[\ud800-\udbff][\udc00-\udfff]$/.test(text.slice(cutoff - 1, cutoff + 1))
      )
        cutoff--;
      let end = cutoff;

      for (const match of nativeMatches(text, separator)) {
        const i = match.index;

        if (i > cutoff) break;
        const valid = allowed
          ? allowed.has(i)
          : !(i > 0 && /^[\ud800-\udbff][\udc00-\udfff]$/.test(text.slice(i - 1, i + 1)));

        if (valid) end = i;
      }

      expected = limit === 0 ? '' : text.slice(0, end) + tail;
    }

    assert.equal(
      S.truncate(text, limit, { unit, separator, suffix }),
      expected,
      JSON.stringify({ text, limit, unit, separator: String(separator) })
    );
    testedOptions.add(JSON.stringify([unit, suffix, String(separator)]));
  }

  assert.equal(
    testedOptions.size,
    4 * seps.length,
    'Every unit, suffix and separator combination must reach the oracle'
  );
  t.diagnostic('4000 full-segmentation separator-boundary comparisons');
});
