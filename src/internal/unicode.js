'use strict';

function isSurrogatePairAt(str, index) {
  const first = str.charCodeAt(index);
  const second = str.charCodeAt(index + 1);

  return first >= 0xd800 && first <= 0xdbff && second >= 0xdc00 && second <= 0xdfff;
}

function advanceIndex(str, index, unicode) {
  return index + (unicode && isSurrogatePairAt(str, index) ? 2 : 1);
}

module.exports = { isSurrogatePairAt, advanceIndex };
