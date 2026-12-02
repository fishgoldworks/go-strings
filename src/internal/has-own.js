'use strict';

const apply = Reflect.apply;
const own = Object.prototype.hasOwnProperty;

/** Own-property checks without requiring Object.hasOwn or consulting receiver methods. */
function hasOwn(value, key) {
  return apply(own, value, [key]);
}

module.exports = hasOwn;
