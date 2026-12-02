'use strict';

// Invoke the callable itself, not an overridable property such as callback.call.
const apply = Reflect.apply;
const promiseThen = Promise.prototype.then;
const ignoreSettlement = () => undefined;

function isCallable(value) {
  // HTMLAllCollection is callable despite typeof document.all === 'undefined'.
  return typeof value === 'function' || (typeof value === 'undefined' && value !== undefined);
}

function markNativePromiseHandled(value) {
  try {
    // Discard both outcomes. Forwarding a fulfilled object would resolve the
    // observer Promise with it again, re-reading its then property and possibly
    // executing user code or creating a fresh unhandled rejection.
    apply(promiseThen, value, [ignoreSettlement, ignoreSettlement]);
  } catch (_error) {
    /* Arbitrary thenables are rejected without invoking their then method. */
  }
}

function replacementText(str, replacement, match) {
  if (typeof replacement !== 'function') {
    return String(replacement);
  }

  const result =
    match.metadata === undefined
      ? apply(replacement, str, [match.value, match.index, str])
      : apply(replacement, str, [match.value, match.index, str, match.metadata]);

  if (
    result !== null &&
    (typeof result === 'object' ||
      typeof result === 'function' ||
      (typeof result === 'undefined' && result !== undefined)) &&
    isCallable(result.then)
  ) {
    // Async callbacks often return an already-rejected native Promise. Since the
    // synchronous API cannot return that Promise to the caller, mark native
    // promises handled before throwing our contract error. The intrinsic brand
    // check does not invoke arbitrary thenable objects.
    markNativePromiseHandled(result);
    throw new TypeError('Replacement callbacks must be synchronous; thenable results are not supported');
  }

  return String(result);
}

function replaceMatch(str, match, replacement) {
  if (match === undefined) {
    return str;
  }

  return (
    str.slice(0, match.index) + replacementText(str, replacement, match) + str.slice(match.index + match.value.length)
  );
}

function replaceMatches(str, matches, replacement, rules) {
  if (matches.length === 0) {
    return str;
  }

  let result = '';
  let offset = 0;

  for (const match of matches) {
    // allMatches orders ties longest-first. Skip spans already consumed by a
    // previous replacement; empty matches at an unconsumed boundary insert.
    if (match.index < offset) continue;
    const selected = rules === undefined ? replacement : rules[match.ruleIndex].replacement;

    result += str.slice(offset, match.index) + replacementText(str, selected, match);
    offset = match.index + match.value.length;
  }

  return result + str.slice(offset);
}

function removeMatches(str, matches) {
  let result = '';
  let offset = 0;

  for (const match of matches) {
    if (match.value.length === 0) continue;
    if (match.index > offset) result += str.slice(offset, match.index);
    // This is an interval union: nested ranges cannot move the cursor back.
    offset = Math.max(offset, match.index + match.value.length);
  }

  if (offset === 0) {
    return str;
  }

  return result + str.slice(offset);
}

module.exports = { replaceMatch, replaceMatches, removeMatches };
