'use strict';

const hasOwn = require('./has-own');

const apply = Reflect.apply;
const stringValueOf = String.prototype.valueOf;
const regexSource = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source').get;
const regexFlags = [
  ['ignoreCase', 'i'],
  ['multiline', 'm'],
  ['dotAll', 's'],
  ['unicode', 'u'],
  ['unicodeSets', 'v'],
  ['sticky', 'y']
].reduce((flags, [name, flag]) => {
  const descriptor = Object.getOwnPropertyDescriptor(RegExp.prototype, name);

  if (descriptor && typeof descriptor.get === 'function') flags.push([descriptor.get, flag]);

  return flags;
}, []);

function string(value, name = 'str') {
  if (typeof value === 'string') {
    return value;
  }

  if (value !== null && typeof value === 'object') {
    try {
      // Brand-check boxed strings, including those from another realm.
      return apply(stringValueOf, value, []);
    } catch (_error) {
      // Other objects are not implicitly coerced into input strings.
    }
  }

  throw new TypeError(`${name} must be a string`);
}

function integer(value, name) {
  if (typeof value !== 'number') throw new TypeError(`${name} must be a number`);
  if (!Number.isSafeInteger(value)) throw new RangeError(`${name} must be a finite safe integer`);

  return value;
}

/** Read an array/proxy length once; never select Array's single-element overload. */
function arrayLength(value, name) {
  const length = integer(value.length, name);

  if (length < 0 || length > 0xffffffff) throw new RangeError(`${name} must be an unsigned 32-bit integer`);

  return length;
}

function clamp(value, length) {
  return Math.min(Math.max(value, 0), length);
}

function position(value, length, fallback = 0, name = 'fromIndex') {
  return value === undefined ? fallback : clamp(integer(value, name), length);
}

function target(value, name = 'target') {
  if (typeof value === 'string') {
    return value;
  }

  if (value !== null && typeof value === 'object') {
    let source;

    try {
      source = apply(regexSource, value, []);
    } catch (_error) {
      // Not a genuine regular expression; a boxed string may still be valid.
    }

    if (source !== undefined && value !== RegExp.prototype) {
      // Use intrinsic getters, not user-overridden source/flags/exec. A fresh
      // native regex makes caller lastIndex, freezing and subclasses harmless.
      let flags = 'g';

      for (const [get, flag] of regexFlags) {
        if (apply(get, value, [])) flags += flag;
      }

      return new RegExp(source, flags);
    }

    try {
      return apply(stringValueOf, value, []);
    } catch (_error) {
      // Reject arrays, lookalike regexes and other unsupported values.
    }
  }

  throw new TypeError(`${name} must be a string or RegExp`);
}

function targets(value) {
  if (!Array.isArray(value)) {
    return target(value);
  }

  const result = new Array(arrayLength(value, 'target.length'));

  // Validate every own element explicitly; do not skip holes or accept inherited targets.
  for (let i = 0; i < result.length; i++) {
    if (!hasOwn(value, i)) throw new TypeError(`target[${i}] must be present`);
    result[i] = target(value[i], `target[${i}]`);
  }

  // A singleton has the same spans as a scalar. Preserve scalar streaming/counting
  // paths after validating and snapshotting the own element. Empty arrays stay empty.
  return result.length === 1 ? result[0] : result;
}

module.exports = { string, integer, arrayLength, clamp, position, target, targets, regexFlags };
