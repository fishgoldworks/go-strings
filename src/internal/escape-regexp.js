'use strict';

const hasOwn = require('./has-own');

// Unicode mode matches lone surrogates here, but not either half of a valid pair.
// Only the leading ASCII alphanumeric is escaped. Unchanged runs are copied by
// the native replacer instead of classified and concatenated one character at a time.
const escapable = /^[0-9A-Za-z]|[\^$\\.*+?()[\]{}|/,\-=<>#&!%:;@~'"\x60\s\uD800-\uDFFF]/gu;
const syntax = '^$\\.*+?()[]{}|/';
const controls = { '\t': 't', '\n': 'n', '\v': 'v', '\f': 'f', '\r': 'r' };
const asciiEscapes = Array.from({ length: 128 }, (_, code) => {
  const character = String.fromCharCode(code);

  if (syntax.includes(character)) {
    return '\\' + character;
  }

  if (hasOwn(controls, character)) {
    return '\\' + controls[character];
  }

  return '\\x' + code.toString(16).padStart(2, '0');
});

function encode(character) {
  const code = character.charCodeAt(0);

  if (code < 128) {
    return asciiEscapes[code];
  }

  return code <= 0xff ? '\\x' + code.toString(16).padStart(2, '0') : '\\u' + code.toString(16).padStart(4, '0');
}

/** ECMAScript RegExp.escape output for an already normalized string. */
function escapeRegExpFallback(str) {
  return str.replace(escapable, encode);
}

module.exports = escapeRegExpFallback;
