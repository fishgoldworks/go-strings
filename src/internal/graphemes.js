'use strict';

let segmenter;

/** Lazy initialization keeps ordinary string operations independent of Intl.Segmenter. */
function getSegmenter() {
  if (segmenter === undefined) {
    const Segmenter = typeof Intl === 'undefined' ? undefined : Intl.Segmenter;

    if (typeof Segmenter !== 'function') {
      throw new TypeError('Grapheme operations require Intl.Segmenter in this runtime');
    }

    segmenter = new Segmenter(undefined, { granularity: 'grapheme' });
  }

  return segmenter;
}

function segments(str) {
  return getSegmenter().segment(str);
}

/** Retain at most limit endpoints, rather than segmenting the complete input eagerly. */
function boundaries(str, limit) {
  const result = [0];

  for (const part of segments(str)) {
    result.push(part.index + part.segment.length);
    if (result.length - 1 === limit) break;
  }

  return result;
}

module.exports = { segments, boundaries, getSegmenter };
