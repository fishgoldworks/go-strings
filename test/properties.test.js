'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const S = require('..');

function random(seed) {
  return (max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

    return seed % max;
  };
}

function text(rng, length, alphabet = ['a', 'b', 'c', '2', ' ', '-', '\n', '😀', '\0']) {
  let result = '';

  for (let i = 0; i < length; i++) result += alphabet[rng(alphabet.length)];

  return result;
}

function nativeMatches(str, target, fromIndex = 0) {
  const result = [];

  if (typeof target === 'string') {
    str.slice(fromIndex).replaceAll(target, (value, index) => {
      result.push({ index: index + fromIndex, value });

      return value;
    });
  } else {
    const re = new RegExp(target.source, target.flags.includes('g') ? target.flags : target.flags + 'g');

    re.lastIndex = fromIndex;
    for (const match of str.matchAll(re)) result.push({ index: match.index, value: match[0] });
  }

  return result;
}

function splitAt(str, match) {
  return match === undefined ? undefined : [str.slice(0, match.index), str.slice(match.index + match.value.length)];
}

function replaceOne(str, match, replacement) {
  return match === undefined
    ? str
    : str.slice(0, match.index) + replacement + str.slice(match.index + match.value.length);
}

test('2,000 literal scenarios agree with native operations across all search/edit variants', (t) => {
  const rng = random(0xbadc0de);
  let comparisons = 0;

  for (let i = 0; i < 2000; i++) {
    const str = text(rng, rng(180));
    const target = i % 3 === 0 ? '2' : text(rng, rng(5));
    const fromIndex = i % 17 === 0 ? Number.MAX_SAFE_INTEGER : rng(str.length + 20) - 10;
    const from = Math.max(0, Math.min(fromIndex, str.length));
    const matches = nativeMatches(str, target, from);
    const first = matches[0];
    const lastIndex = str.lastIndexOf(target, fromIndex);
    const last = lastIndex < 0 ? undefined : { index: lastIndex, value: target };
    const replacement = i % 2 === 0 ? 'X$&' : '';
    const checks = [
      [S.searchAll(str, target, fromIndex), matches],
      [S.findAll(str, target, fromIndex), matches.map((m) => m.value)],
      [S.count(str, target, fromIndex), matches.length],
      [S.search(str, target, fromIndex), first],
      [S.findIndex(str, target, fromIndex), first?.index ?? -1],
      [S.find(str, target, fromIndex), first?.value],
      [S.contains(str, target, fromIndex), matches.length > 0],
      [S.indexOf(str, target, fromIndex), str.indexOf(target, fromIndex)],
      [S.lastIndexOf(str, target, fromIndex), lastIndex],
      [S.searchLast(str, target, fromIndex), last],
      [S.findLastIndex(str, target, fromIndex), lastIndex],
      [S.findLast(str, target, fromIndex), last?.value],
      [
        S.replaceAll(str, target, replacement, fromIndex),
        str.slice(0, from) + str.slice(from).replaceAll(target, () => replacement)
      ],
      [S.removeAll(str, target, fromIndex), str.slice(0, from) + str.slice(from).replaceAll(target, '')],
      [S.replace(str, target, replacement, fromIndex), replaceOne(str, first, replacement)],
      [S.remove(str, target, fromIndex), replaceOne(str, first, '')],
      [S.replaceLast(str, target, replacement, fromIndex), replaceOne(str, last, replacement)],
      [S.removeLast(str, target, fromIndex), replaceOne(str, last, '')],
      [S.splitOnce(str, target, fromIndex), splitAt(str, first)],
      [S.splitLast(str, target, fromIndex), splitAt(str, last)],
      [S.removePrefix(str, target), str.startsWith(target) ? str.slice(target.length) : str],
      [S.removeSuffix(str, target), str.endsWith(target) ? str.slice(0, str.length - target.length) : str]
    ];

    for (const [actual, expected] of checks) {
      assert.deepEqual(actual, expected, `literal scenario ${i}: ${JSON.stringify({ str, target, fromIndex })}`);
      comparisons++;
    }
  }

  t.diagnostic(`${comparisons} native-reference comparisons across 2,000 generated literal scenarios`);
});

const patterns = [
  /a/,
  /a/g,
  /a/i,
  /a/y,
  /a/gy,
  /a+/,
  /a*/,
  /a*?/,
  /a|b/,
  /ab|b/,
  /[abc]/,
  /(?:)/,
  /(?:)/g,
  /(?:)/u,
  /(?:)/v,
  /(?:)/y,
  /(?:)/uy,
  /(?:)/vy,
  /^a/,
  /^a/m,
  /^/,
  /$/g,
  /$/m,
  /^|$/m,
  /\b/,
  /\B/,
  /(?=a)/,
  /(?<=a)b/,
  /(?<!a)b/,
  /(?=😀)/u,
  /a(?=b)/,
  /./,
  /./s,
  /./u,
  /./v,
  /./uy,
  /./vy,
  /[\p{Letter}&&[^a]]/v,
  /(?<word>[ab]+)/d,
  /\s+/,
  /a.*b/s,
  /[\q{ab|c}]/v
];

test('2,520 regex scenarios agree with native full-input matching and replacement', (t) => {
  const rng = random(0xdeadbeef);
  let comparisons = 0;

  for (let i = 0; i < 60; i++) {
    const str = i === 0 ? '' : text(rng, rng(65));

    for (const pattern of patterns) {
      pattern.lastIndex = i % 3 === 0 ? 999 : 2;
      const originalIndex = pattern.lastIndex;
      const matches = nativeMatches(str, pattern);
      const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
      const checks = [
        [S.searchAll(str, pattern), matches],
        [S.findAll(str, pattern), matches.map((m) => m.value)],
        [S.count(str, pattern), matches.length],
        [S.search(str, pattern), matches[0]],
        [S.findIndex(str, pattern), matches[0]?.index ?? -1],
        [S.searchLast(str, pattern), matches.at(-1)],
        [S.findLastIndex(str, pattern), matches.at(-1)?.index ?? -1],
        [S.replaceAll(str, pattern, 'X$&'), str.replaceAll(global, () => 'X$&')],
        [S.removeAll(str, pattern), str.replaceAll(global, '')],
        [S.replaceLast(str, pattern, 'X'), replaceOne(str, matches.at(-1), 'X')],
        [S.contains(str, pattern), matches.length > 0],
        [S.splitOnce(str, pattern), splitAt(str, matches[0])],
        [S.splitLast(str, pattern), splitAt(str, matches.at(-1))],
        [pattern.lastIndex, originalIndex]
      ];

      for (const [actual, expected] of checks) {
        assert.deepEqual(actual, expected, `regex scenario ${i}, ${pattern}: ${JSON.stringify(str)}`);
        comparisons++;
      }
    }
  }

  t.diagnostic(`${comparisons} native-reference comparisons across ${60 * patterns.length} generated regex scenarios`);
});

test('1,680 regex offset scenarios preserve whole-input context and backward start bounds', (t) => {
  const rng = random(0xcafef00d);
  let comparisons = 0;

  for (let i = 0; i < 40; i++) {
    // ASCII avoids the intentionally stricter split-surrogate starting rule,
    // which is exercised separately with explicit expected results.
    const str = text(rng, rng(50), ['a', 'b', 'c', ' ', '\n']);
    const fromIndex = rng(str.length + 10) - 5;
    const from = Math.max(0, Math.min(fromIndex, str.length));

    for (const pattern of patterns) {
      const matches = nativeMatches(str, pattern, from);
      const last = nativeMatches(str, pattern)
        .filter((m) => m.index <= from)
        .at(-1);

      assert.deepEqual(S.searchAll(str, pattern, fromIndex), matches);
      assert.deepEqual(S.search(str, pattern, fromIndex), matches[0]);
      assert.deepEqual(S.searchLast(str, pattern, fromIndex), last);
      assert.equal(S.contains(str, pattern, fromIndex), matches.length > 0);
      assert.deepEqual(S.splitOnce(str, pattern, fromIndex), splitAt(str, matches[0]));
      assert.deepEqual(S.splitLast(str, pattern, fromIndex), splitAt(str, last));
      comparisons += 6;
    }
  }

  t.diagnostic(`${comparisons} offset-reference comparisons across ${40 * patterns.length} generated regex scenarios`);
});

function independentSpans(str, targets, from) {
  const spans = new Map();

  for (const target of targets) {
    for (const match of nativeMatches(str, target, from)) {
      spans.set(`${match.index}:${match.value.length}`, match);
    }
  }

  return [...spans.values()].sort((a, b) => a.index - b.index || b.value.length - a.value.length);
}

function maskRemoval(str, matches) {
  const deleted = new Array(str.length).fill(false);

  for (const match of matches) {
    for (let i = match.index; i < match.index + match.value.length; i++) deleted[i] = true;
  }

  let result = '';

  for (let i = 0; i < str.length; i++) if (!deleted[i]) result += str[i];

  return result;
}

function positionReplacement(str, matches, replacement) {
  // A deliberately simple, independent per-position oracle, not a span builder.
  let result = '';
  let index = 0;

  while (index <= str.length) {
    let length = -1;

    for (const match of matches) {
      if (match.index === index) length = Math.max(length, match.value.length);
    }

    if (length >= 0) {
      result += replacement;
      if (length > 0) {
        index += length;
        continue;
      }
    }

    if (index === str.length) break;
    result += str[index++];
  }

  return result;
}

test('2,000 multi-target scenarios obey independent deduplication, interval-union and editing oracles', (t) => {
  const rng = random(0x12345678);
  let comparisons = 0;
  const choices = ['', 'a', 'b', 'ab', 'ba', 'abc', '2', /[ab]+/, /(?=a)/, /(?:)/u, '😀'];

  for (let i = 0; i < 2000; i++) {
    const str = text(rng, rng(65));
    const targets = Array.from({ length: rng(6) }, () => choices[rng(choices.length)]);
    const fromIndex = rng(str.length + 10) - 5;
    let from = Math.max(0, Math.min(fromIndex, str.length));

    // Native reference can rewind a Unicode regex from the interior of a pair.
    // Test multi-target ordering independently using a safe code-point boundary.
    if (from > 0 && /[\uD800-\uDBFF]/.test(str[from - 1]) && /[\uDC00-\uDFFF]/.test(str[from] || '')) from++;
    const matches = independentSpans(str, targets, from);
    const checks = [
      [S.searchAll(str, targets, from), matches],
      [S.findAll(str, targets, from), matches.map((m) => m.value)],
      [S.count(str, targets, from), matches.length],
      [S.removeAll(str, targets, from), maskRemoval(str, matches)],
      [S.replaceAll(str, targets, 'X$&', from), positionReplacement(str, matches, 'X$&')],
      [S.removeAll(str, [...targets].reverse(), from), maskRemoval(str, matches)],
      [S.replaceAll(str, [...targets].reverse(), 'X$&', from), positionReplacement(str, matches, 'X$&')]
    ];

    for (const [actual, expected] of checks) {
      assert.deepEqual(actual, expected, `multi-target scenario ${i}`);
      comparisons++;
    }

    assert.ok(S.removeAll(str, targets, from).length <= str.length);
    for (const match of matches) {
      assert.ok(Number.isInteger(match.index) && match.index >= from);
      assert.ok(match.index + match.value.length <= str.length);
      assert.equal(str.slice(match.index, match.index + match.value.length), match.value);
    }
  }

  t.diagnostic(
    `${comparisons} oracle comparisons plus span/removal invariants across 2,000 generated multi-target scenarios`
  );
});

test('1,000 generated truncations preserve prefix, length and well-formed surrogate invariants', () => {
  const rng = random(0xfacecafe);

  for (let i = 0; i < 1000; i++) {
    const str = text(rng, rng(100));
    const limit = rng(str.length + 4);

    for (const avoidSlicingWord of [false, true]) {
      const result = S.truncate(str, limit, avoidSlicingWord);

      assert.ok(result.length <= limit);
      assert.ok(str.startsWith(result));
      assert.ok(result.isWellFormed());
    }
  }
});
