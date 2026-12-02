'use strict';

const hasOwn = require('./has-own');

const apply = Reflect.apply;
const objectToString = Object.prototype.toString;
const { string, target } = require('./validation');
const { isSurrogatePairAt } = require('./unicode');
const { boundaries } = require('./graphemes');
const scan = require('./scan');
const optionNames = new Set(['suffix', 'avoidSlicingWord', 'unit', 'separator']);

function options(value) {
  if (value === undefined || typeof value === 'boolean') {
    return { suffix: '', avoidSlicingWord: value === true, unit: 'codeUnit' };
  }

  if (value === null || typeof value !== 'object' || apply(objectToString, value, []) !== '[object Object]') {
    throw new TypeError('avoidSlicingWord must be a boolean or a truncate options object');
  }

  for (const key of Reflect.ownKeys(value)) {
    if (!optionNames.has(key) && hasOwn(value, key)) throw new TypeError(`Unknown truncate option: ${String(key)}`);
  }

  // Only own options participate; inherited fields must not change defaults.
  const get = (name) => (hasOwn(value, name) ? value[name] : undefined);
  const suffixValue = get('suffix');
  const wordValue = get('avoidSlicingWord');
  const unitValue = get('unit');
  const suffix = suffixValue === undefined ? '' : string(suffixValue, 'suffix');
  const avoidSlicingWord = wordValue === undefined ? false : wordValue;
  const unit = unitValue === undefined ? 'codeUnit' : unitValue;

  if (typeof avoidSlicingWord !== 'boolean') throw new TypeError('avoidSlicingWord must be a boolean');
  if (typeof unit !== 'string') throw new TypeError('unit must be a string');
  if (unit !== 'codeUnit' && unit !== 'grapheme') throw new RangeError('unit must be codeUnit or grapheme');
  const separatorValue = get('separator');
  const separator = separatorValue === undefined ? undefined : target(separatorValue, 'separator');

  if (separator !== undefined && avoidSlicingWord)
    throw new TypeError('separator and avoidSlicingWord cannot be combined');

  return { suffix, avoidSlicingWord, unit, separator };
}

function safeEnd(str, end) {
  return end > 0 && isSurrogatePairAt(str, end - 1) ? end - 1 : end;
}

function literalSeparatorEnd(str, separator, end, graphemeEnds) {
  let cutoff = end;
  let boundary = graphemeEnds === undefined ? 0 : graphemeEnds.indexOf(end);

  while (true) {
    const index = str.lastIndexOf(separator, cutoff);

    if (index < 0) {
      return end;
    }

    if (graphemeEnds === undefined) {
      cutoff = safeEnd(str, index);
    } else {
      // Skip the entire ineligible part of the cluster in the next search.
      while (graphemeEnds[boundary] > index) boundary--;
      cutoff = graphemeEnds[boundary];
    }

    if (cutoff === index) {
      return index;
    }
  }
}

/** Find a complete component boundary against the full input; otherwise keep the safe cutoff. */
function separatorEnd(str, separator, end, graphemeEnds) {
  if (typeof separator === 'string') {
    return literalSeparatorEnd(str, separator, end, graphemeEnds);
  }

  let result = end;
  const allowed = graphemeEnds === undefined ? undefined : new Set(graphemeEnds);

  scan(
    str,
    separator,
    0,
    (index) => {
      if (allowed === undefined ? safeEnd(str, index) === index : allowed.has(index)) result = index;
    },
    end
  );

  return result;
}

module.exports = { options, safeEnd, boundaries, separatorEnd };
