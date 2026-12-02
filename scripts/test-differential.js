'use strict';

// Reproducible differential checks against an independently preserved version.
// This complements (not replaces) the fixed-oracle and regression unit tests.
const assert = require('node:assert/strict');
const path = require('node:path');
const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const baseline = option('--baseline');

assert.ok(baseline, 'Usage: node scripts/test-differential.js --baseline <previous-library-directory>');
const B = require(path.resolve(baseline));
const A = require(path.resolve(option('--candidate', path.join(__dirname, '..'))));
let seed = 0xa37b920;

function random(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

  return seed % n;
}

const pieces = ['', 'a', 'b', ',', '\r', '\n', '\x00', '\x7f', 'é', '\u0301', '😀', '\uD800', '\uDC00', '👩🏽‍💻'];

function text(max) {
  let s = '';

  for (let n = random(max + 1); n > 0; n--) s += pieces[random(pieces.length)];

  return s;
}

const patterns = [
  '',
  'a',
  /a/g,
  /[ab]/iy,
  /(?:)/gu,
  /(?<v>a)?/g,
  /(?=b)/g,
  /(?<=a)b/g,
  /^a/gm,
  /$/gm,
  /[\r\n]+/g,
  /[\uD800-\uDFFF]/gu,
  /\p{Letter}+/gu,
  /😀/gu
];

function observe(fn) {
  try {
    return { value: fn() };
  } catch (error) {
    return { error: [error.name, error.message] };
  }
}

let comparisons = 0;

function compare(name, parameters, invoke = (S, p) => S[name](...p)) {
  const before = observe(() => invoke(B, parameters));
  const after = observe(() => invoke(A, parameters));

  assert.deepEqual(after, before, `${name}: ${require('node:util').inspect(parameters)}`);
  comparisons++;
}

for (let i = 0; i < 4000; i++) {
  const s = text(16);
  const t = random(2) ? patterns[random(patterns.length)] : text(3);
  const start = [undefined, -10, -0, 0, 1, 2, s.length - 1, s.length, s.length + 4][random(9)];
  const many = random(3) === 0 ? [t, 'a', /b?/g, t] : t;

  for (const name of [
    'contains',
    'search',
    'find',
    'findIndex',
    'searchLast',
    'findLast',
    'findLastIndex',
    'splitOnce',
    'splitLast'
  ])
    compare(name, [s, t, start]);
  for (const name of ['count', 'searchAll', 'findAll', 'removeAll']) compare(name, [s, many, start]);
  for (const name of ['remove', 'removeLast']) compare(name, [s, t, start]);
  for (const name of ['replace', 'replaceAll', 'replaceLast']) {
    compare(name, [s, name === 'replaceAll' ? many : t, ['', '$&', '$1', 'x', '😀'][random(5)], start]);
    compare(name, [s, name === 'replaceAll' ? many : t, start], (S, [str, target, fromIndex]) => {
      const trace = [];
      const value = S[name](
        str,
        target,
        function (match, index, input, metadata) {
          trace.push({ match, index, input, thisValue: this, argc: arguments.length, metadata });

          return index + ':' + match;
        },
        { fromIndex, includeCaptures: i % 2 === 0 }
      );

      return { value, trace };
    });
  }

  compare('replaceMany', [s, t, start], (S, [str, target, fromIndex]) => {
    const trace = [];
    const rules = [
      {
        target,
        replacement(match, index, input, metadata) {
          trace.push([match, index, metadata]);

          return 'X';
        }
      },
      { target: 'a', replacement: '$&' },
      { target: /(?:)/gu, replacement: '-' }
    ];

    return { value: S.replaceMany(str, rules, { fromIndex, includeCaptures: true }), trace };
  });
  compare('countGraphemes', [s]);
  compare('escapeRegExp', [s]);
  compare('truncate', [s, random(s.length + 3), { suffix: text(3), unit: random(2) ? 'grapheme' : 'codeUnit' }]);
  compare('truncate', [
    s,
    random(s.length + 3),
    { suffix: '…', separator: t, unit: random(2) ? 'grapheme' : 'codeUnit' }
  ]);
}

console.log(JSON.stringify({ seed: '0x0A37B920', inputCases: 4000, comparisons, result: 'passed' }, null, 2));
