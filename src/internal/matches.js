'use strict';

const scan = require('./scan');

function record(index, value, raw, includeCaptures) {
  const match = { index, value };

  if (includeCaptures) {
    match.metadata = { captures: raw === undefined ? [] : raw.slice(1), groups: raw == null ? undefined : raw.groups };
  }

  return match;
}

function firstMatch(str, target, fromIndex, includeCaptures = false) {
  if (typeof target === 'string') {
    const index = str.indexOf(target, fromIndex);

    return index < 0 ? undefined : record(index, target, undefined, includeCaptures);
  }

  let result;

  scan(str, target, fromIndex, (index, value, raw) => {
    result = record(index, value, raw, includeCaptures);

    return false;
  });

  return result;
}

function lastMatch(str, target, fromIndex, includeCaptures = false) {
  if (typeof target === 'string') {
    const index = str.lastIndexOf(target, fromIndex);

    return index < 0 ? undefined : record(index, target, undefined, includeCaptures);
  }

  let lastIndex = -1;
  let lastValue;
  let lastRaw;

  // Keep only the last eligible match, not an array of the entire history.
  scan(
    str,
    target,
    0,
    (index, value, raw) => {
      lastIndex = index;
      lastValue = value;
      if (includeCaptures) lastRaw = raw;
    },
    fromIndex
  );

  return lastIndex < 0 ? undefined : record(lastIndex, lastValue, lastRaw, includeCaptures);
}

function allMatches(str, target, fromIndex, includeCaptures = false) {
  const matches = [];
  const collect = (index, value, raw) => {
    matches.push(record(index, value, raw, includeCaptures));
  };

  if (!Array.isArray(target)) {
    scan(str, target, fromIndex, collect);

    return matches;
  }

  for (const item of target) scan(str, item, fromIndex, collect);
  if (target.length < 2 || matches.length < 2) {
    return matches;
  }

  // Older engines have unstable Array.sort; equal spans must keep the first target's captures.
  const order = new Map(matches.map((match, index) => [match, index]));

  matches.sort((a, b) => a.index - b.index || b.value.length - a.value.length || order.get(a) - order.get(b));
  let size = 0;

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const previous = matches[size - 1];

    // Equal positions and lengths describe the same span in the same input.
    if (previous === undefined || previous.index !== match.index || previous.value.length !== match.value.length) {
      matches[size++] = match;
    }
  }

  matches.length = size;

  return matches;
}

module.exports = { firstMatch, lastMatch, allMatches, record };
