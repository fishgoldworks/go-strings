'use strict';

const assert = require('assert');
const original = [
  Object.hasOwn,
  Array.prototype.flatMap,
  RegExp.escape,
  typeof Intl === 'undefined' ? undefined : Intl.Segmenter
];
const S = require('go-strings');
const names = Object.keys(S);

['', '/index', '/index.js', '/src/Strings', '/src/Strings.js'].forEach(function (alias) {
  assert.strictEqual(require('go-strings' + alias), S);
});
names.forEach(function (name) {
  [name, name + '.js', 'src/' + name, 'src/' + name + '.js'].forEach(function (alias) {
    assert.strictEqual(require('go-strings/' + alias), S[name]);
  });
});
assert.strictEqual(require('go-strings/package.json').engines.node, '>=8.0.0');
require('./contracts.js')(S)
  .then(function () {
    assert.deepStrictEqual(
      [Object.hasOwn, Array.prototype.flatMap, RegExp.escape, typeof Intl === 'undefined' ? undefined : Intl.Segmenter],
      original
    );
    console.log(process.version + ': CommonJS root and legacy subpaths consumer contracts passed');
  })
  .catch(function (error) {
    console.error(error);
    process.exitCode = 1;
  });
