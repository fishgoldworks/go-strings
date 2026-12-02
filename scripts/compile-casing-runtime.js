'use strict';

// Retain native Unicode semantics where supported; generated Unicode 16 ranges
// provide the equivalent property/dotAll operations on ES2017 hosts.
const acorn = require('acorn');
const rewrite = require('regexpu-core');

function compileRuntime(source) {
  const edits = [];

  function visit(node) {
    if (!node || typeof node !== 'object') {
      return;
    }

    if (node.regex && (/\\[pP]\{/.test(node.regex.pattern) || node.regex.flags.includes('s'))) {
      const { pattern, flags } = node.regex;
      const fallback = rewrite(pattern, flags, { unicodePropertyEscapes: 'transform', dotAllFlag: 'transform' });

      edits.push({
        start: node.start,
        end: node.end,
        text:
          '(function () { try { return new RegExp(' +
          JSON.stringify(pattern) +
          ', ' +
          JSON.stringify(flags) +
          '); } ' +
          'catch (unsupported) { return new RegExp(' +
          JSON.stringify(fallback) +
          ', ' +
          JSON.stringify(flags.replace('s', '')) +
          '); } }())'
      });
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  }

  visit(acorn.parse(source, { ecmaVersion: 2022 }));
  for (const edit of edits.sort((a, b) => b.start - a.start))
    source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
  acorn.parse(source, { ecmaVersion: 2017 });

  return source;
}

module.exports = compileRuntime;

module.exports.notices = function notices() {
  const fs = require('node:fs');
  const path = require('node:path');
  const regexRoot = path.dirname(require.resolve('regexpu-core/package.json'));
  const dataRoot = path.dirname(require.resolve('regenerate-unicode-properties/package.json', { paths: [regexRoot] }));

  return (
    [
      '# Third-party notices',
      'Unicode fallback expressions are generated using regexpu-core and regenerate-unicode-properties.',
      ...[regexRoot, dataRoot].map((directory) =>
        fs.readFileSync(path.join(directory, 'LICENSE-MIT.txt'), 'utf8').trim()
      )
    ].join('\n\n') + '\n'
  );
};
