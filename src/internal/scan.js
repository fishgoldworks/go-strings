'use strict';

const { isSurrogatePairAt, advanceIndex } = require('./unicode');
const { regexFlags } = require('./validation');
const apply = Reflect.apply;
const exec = RegExp.prototype.exec;
const unicodeGet = flagGetter('u');
const unicodeSetsGet = flagGetter('v');
const stickyGet = flagGetter('y');

function flagGetter(name) {
  // Focused imports can load validation long before this module. Reuse its
  // snapshot so normalization and scanning cannot disagree about retained flags.
  const entry = regexFlags.find(([, flag]) => flag === name);

  return entry === undefined ? undefined : entry[0];
}

function flag(target, get) {
  return get !== undefined && apply(get, target, []);
}

/**
 * Visit non-overlapping matches against the full input. Inputs are normalized by
 * validation.js. Returning false from visit stops scanning. toIndex bounds match
 * START positions, not their ends. The return value is the number of visits.
 */
function scan(str, target, fromIndex, visit, toIndex = str.length) {
  let cursor = fromIndex;
  let count = 0;

  if (typeof target === 'string') {
    const step = target.length || 1;

    if (target.length === 0 && visit === undefined) {
      return toIndex - cursor + 1;
    }

    while (cursor <= toIndex) {
      const index = str.indexOf(target, cursor);

      if (index < 0 || index > toIndex) break;
      count++;
      if (visit !== undefined && visit(index, target) === false) break;
      // Bound the loop explicitly: indexOf('', n) otherwise keeps clamping
      // back to input.length even after n advances beyond the final boundary.
      cursor = index + step;
    }

    return count;
  }

  // Normalization retains intrinsic flag getters. Scanning must use the same
  // retained capabilities if prototype members are removed after import.
  const unicode = flag(target, unicodeGet) || flag(target, unicodeSetsGet);

  if (unicode && cursor > 0 && isSurrogatePairAt(str, cursor - 1)) {
    // Native Unicode exec can rewind lastIndex from a trailing surrogate.
    // Never return a match before the caller's requested start position.
    if (flag(target, stickyGet)) {
      return 0;
    }

    cursor++;
  }

  while (cursor <= toIndex) {
    target.lastIndex = cursor;
    const match = apply(exec, target, [str]);

    if (match === null || match.index > toIndex) break;
    const value = match[0];

    count++;
    if (visit !== undefined && visit(match.index, value, match) === false) break;
    cursor = match.index + value.length;
    if (value.length === 0) cursor = advanceIndex(str, cursor, unicode);
  }

  return count;
}

module.exports = scan;
