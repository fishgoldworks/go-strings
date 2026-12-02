'use strict';

// Deliberately independent of src/: literal matching enumerates candidate positions,
// removal marks code units, replacement chooses winners per position, and truncation
// segments the complete strings instead of copying the library's streaming algorithms.
const assert = require('node:assert/strict');
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const clamp = (value, length) => Math.min(length, Math.max(0, value));

function literalMatches(text, needle, from = 0) {
  const result = [];
  let next = clamp(from, text.length);

  for (let i = 0; i <= text.length; i++) {
    if (i >= next && text.startsWith(needle, i)) {
      result.push({ index: i, value: needle });
      next = i + Math.max(1, needle.length);
    }
  }

  return result;
}

function literalLast(text, needle, bound = text.length) {
  for (let i = clamp(bound, text.length); i >= 0; i--) {
    if (text.startsWith(needle, i)) {
      return { index: i, value: needle };
    }
  }
}

function codePointEnds(text) {
  let offset = 0;

  return [0, ...Array.from(text, (character) => (offset += character.length))];
}

function regexMatches(text, pattern, from = 0) {
  let start = clamp(from, text.length);

  if (pattern.unicode || pattern.unicodeSets) {
    const legal = codePointEnds(text);

    if (!legal.includes(start)) {
      if (pattern.sticky) {
        return [];
      }

      start = legal.find((index) => index >= start);
    }
  }

  const re = new RegExp(pattern.source, pattern.flags.replace(/g/g, '') + 'g');

  re.lastIndex = start;

  return Array.from(text.matchAll(re), (raw) => ({
    index: raw.index,
    value: raw[0],
    captures: raw.slice(1),
    groups: raw.groups
  }));
}

const matches = (text, target, start = 0) =>
  typeof target === 'string' ? literalMatches(text, target, start) : regexMatches(text, target, start);
const spans = (list) => list.map(({ index, value }) => ({ index, value }));
const edit = (text, match, value) =>
  match === undefined ? text : text.slice(0, match.index) + value + text.slice(match.index + match.value.length);
const split = (text, match) =>
  match === undefined ? undefined : [text.slice(0, match.index), text.slice(match.index + match.value.length)];

function removeUnion(text, found) {
  const removed = new Set();

  for (const m of found) for (let i = m.index; i < m.index + m.value.length; i++) removed.add(i);

  return text
    .split('')
    .filter((_, index) => !removed.has(index))
    .join('');
}

function simultaneous(text, candidates, render) {
  const byPosition = new Map();

  for (const m of candidates) {
    const previous = byPosition.get(m.index);

    // Candidates are gathered in target/rule order. Equal lengths retain the first.
    if (!previous || m.value.length > previous.value.length) byPosition.set(m.index, m);
  }

  let output = '';
  const selected = [];

  for (let i = 0; i <= text.length;) {
    const winner = byPosition.get(i);

    if (winner) {
      selected.push(winner);
      output += render(winner);
      if (winner.value.length > 0) {
        i += winner.value.length;
        continue;
      }
    }

    if (i < text.length) output += text[i];
    i++;
  }

  return { output, selected };
}

function assertSearchFamily(S, text, target, from, label = '') {
  const firsts = matches(text, target, from);
  const first = spans(firsts)[0];
  const bound = clamp(from === undefined ? text.length : from, text.length);
  const last =
    typeof target === 'string'
      ? literalLast(text, target, bound)
      : spans(regexMatches(text, target).filter((m) => m.index <= bound)).at(-1);
  const checks = [
    ['contains', [text, target, from], first !== undefined],
    ['search', [text, target, from], first],
    ['find', [text, target, from], first?.value],
    ['findIndex', [text, target, from], first?.index ?? -1],
    ['searchAll', [text, target, from], spans(firsts)],
    ['findAll', [text, target, from], firsts.map((m) => m.value)],
    ['count', [text, target, from], firsts.length],
    ['searchLast', [text, target, from], last],
    ['findLast', [text, target, from], last?.value],
    ['findLastIndex', [text, target, from], last?.index ?? -1],
    ['remove', [text, target, from], edit(text, first, '')],
    ['removeLast', [text, target, from], edit(text, last, '')],
    ['removeAll', [text, target, from], removeUnion(text, firsts)],
    ['replace', [text, target, '<$&>', from], edit(text, first, '<$&>')],
    ['replaceLast', [text, target, '<$&>', from], edit(text, last, '<$&>')],
    ['replaceAll', [text, target, '<$&>', from], simultaneous(text, firsts, () => '<$&>').output],
    ['splitOnce', [text, target, from], split(text, first)],
    ['splitLast', [text, target, from], split(text, last)]
  ];

  if (typeof target === 'string')
    checks.push(
      ['indexOf', [text, target, from], first?.index ?? -1],
      ['lastIndexOf', [text, target, from], last?.index ?? -1]
    );
  for (const [name, args, expected] of checks)
    assert.deepEqual(
      S[name](...args),
      expected,
      `${label} ${name}: ${JSON.stringify({ text, target: String(target), from })}`
    );

  return checks.length;
}

function graphemeEnds(text) {
  return [0, ...Array.from(segmenter.segment(text), (p) => p.index + p.segment.length)];
}

function truncateReference(text, limit, { unit = 'codeUnit', suffix = '', avoidSlicingWord = false, separator } = {}) {
  const sourceEnds = unit === 'grapheme' ? graphemeEnds(text) : codePointEnds(text);
  const tailEnds = unit === 'grapheme' ? graphemeEnds(suffix) : codePointEnds(suffix);
  const measure = (value) => (unit === 'grapheme' ? graphemeEnds(value).length - 1 : value.length);

  if (measure(text) <= limit) {
    return text;
  }

  if (limit === 0) {
    return '';
  }

  const tailEnd = tailEnds.filter((end, i) => (unit === 'grapheme' ? i : end) <= limit).at(-1);
  const tail = suffix.slice(0, tailEnd);
  const budget = limit - measure(tail);
  let end = sourceEnds.filter((pos, i) => (unit === 'grapheme' ? i : pos) <= budget).at(-1);

  if (avoidSlicingWord) {
    end = sourceEnds.filter((pos) => pos <= end && (pos === 0 || /\s/u.test(text[pos]))).at(-1);
    const wholePrefix =
      unit === 'grapheme'
        ? Array.from(segmenter.segment(text.slice(0, end)), (p) => p.segment)
        : text.slice(0, end).split('');

    while (wholePrefix.length && /^\s+$/u.test(wholePrefix.at(-1))) wholePrefix.pop();
    end = wholePrefix.join('').length;
  }

  if (separator !== undefined) {
    const valid = new Set(sourceEnds);
    const eligible = matches(text, separator).filter((m) => m.index <= end && valid.has(m.index));

    end = eligible.at(-1)?.index ?? end;
  }

  return text.slice(0, end) + tail;
}

function random(seed) {
  let state = seed >>> 0;

  return (max) => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;

    return (state >>> 0) % max;
  };
}

function words(alphabet, maxLength) {
  let level = [''];
  const result = [''];

  for (let size = 1; size <= maxLength; size++) {
    level = level.flatMap((prefix) => alphabet.map((c) => prefix + c));
    result.push(...level);
  }

  return result;
}

module.exports = {
  clamp,
  literalMatches,
  literalLast,
  regexMatches,
  matches,
  spans,
  edit,
  split,
  removeUnion,
  simultaneous,
  assertSearchFamily,
  graphemeEnds,
  truncateReference,
  random,
  words
};
