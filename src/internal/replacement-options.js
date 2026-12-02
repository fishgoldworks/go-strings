'use strict';

const hasOwn = require('./has-own');

const apply = Reflect.apply;
const objectToString = Object.prototype.toString;
const { position } = require('./validation');
const names = new Set(['fromIndex', 'includeCaptures']);

/** Preserve numeric offsets; metadata is enabled only by an explicit own option. */
function replacementOptions(value, length, fallback = 0) {
  if (value === undefined || typeof value === 'number') {
    return { fromIndex: position(value, length, fallback), includeCaptures: false };
  }

  if (value === null || typeof value !== 'object' || apply(objectToString, value, []) !== '[object Object]') {
    throw new TypeError('fromIndex must be a number or replacement options object');
  }

  for (const key of Reflect.ownKeys(value)) {
    if (!names.has(key) && hasOwn(value, key)) throw new TypeError(`Unknown replacement option: ${String(key)}`);
  }

  const fromIndex = hasOwn(value, 'fromIndex') ? value.fromIndex : undefined;
  const captures = hasOwn(value, 'includeCaptures') ? value.includeCaptures : undefined;

  if (captures !== undefined && typeof captures !== 'boolean') throw new TypeError('includeCaptures must be a boolean');

  return { fromIndex: position(fromIndex, length, fallback), includeCaptures: captures === true };
}

module.exports = replacementOptions;
