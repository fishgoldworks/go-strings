'use strict';

const scan = require('./scan');

function isPrimitiveReplacement(value) {
  const type = typeof value;

  // HTMLAllCollection reports undefined but its object coercion is observable.
  if (type === 'undefined') {
    return value === undefined;
  }

  return value === null || (type !== 'object' && type !== 'function');
}

/** Single-target removal needs only the last emitted boundary, not match records. */
function removeSingle(str, target, fromIndex) {
  // Input and position validation has already completed, including on this no-op.
  if (target === '') {
    return str;
  }

  let result = '';
  let offset = 0;

  scan(str, target, fromIndex, (index, value) => {
    if (value.length === 0) {
      return;
    }

    result += str.slice(offset, index);
    offset = index + value.length;
  });

  return offset === 0 ? str : result + str.slice(offset);
}

/** Primitive replacements use this path; callbacks and object coercion stay eager. */
function replaceSingle(str, target, replacement, fromIndex) {
  if (replacement === '') {
    return removeSingle(str, target, fromIndex);
  }

  let text = replacement;
  let converted = typeof replacement === 'string';
  let result = '';
  let offset = 0;

  scan(str, target, fromIndex, (index, value) => {
    // Preserve no-match laziness while converting side-effect-free primitives only once.
    if (!converted) {
      text = String(replacement);
      converted = true;
    }

    result += str.slice(offset, index) + text;
    offset = index + value.length;
  });

  return result + str.slice(offset);
}

module.exports = { isPrimitiveReplacement, removeSingle, replaceSingle };
