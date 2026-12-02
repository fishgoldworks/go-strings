'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const acorn = require('acorn');
const root = path.resolve(__dirname, '..');

test('distributed local imports use exact filename casing on every platform', () => {
  const directory = path.join(root, 'package');
  const files = fs
    .readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  const inventory = new Set(files);

  for (const file of files.filter((file) => /\.(?:js|mjs)$/.test(file) && !file.startsWith('dist/'))) {
    const source = fs.readFileSync(path.join(directory, file), 'utf8');

    for (const [, specifier] of source.matchAll(/(?:require\(|from )['"](\.[^'"]+)['"]/g)) {
      let target = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));

      if (!/\.(?:js|mjs)$/.test(target)) target += '.js';
      assert.ok(inventory.has(target), `${file} imports missing or differently-cased ${target}`);
    }
  }
});

test('generated casing modules support hosts without Unicode property regexes or dotAll', () => {
  const directory = path.join(root, 'package');
  const context = vm.createContext({});

  vm.runInContext(
    `
    const NativeRegExp = RegExp;
    this.RegExp = function (pattern, flags) {
      if (/\\\\[pP]\\{/.test(pattern) || (flags && flags.indexOf('s') >= 0)) throw new SyntaxError('Unsupported regex');
      return new NativeRegExp(pattern, flags);
    };
    this.RegExp.prototype = NativeRegExp.prototype;
  `,
    context
  );
  const cache = new Map();

  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) {
      return cache.get(file).exports;
    }

    const source = fs.readFileSync(file, 'utf8');

    acorn.parse(source, { ecmaVersion: 2017 });
    const module = { exports: {} };

    cache.set(file, module);
    const require = (name) => load(path.resolve(path.dirname(file), name + '.js'));

    vm.runInContext('(function(require,module,exports){' + source + '\n})', context)(require, module, module.exports);

    return module.exports;
  }

  const api = load(path.join(directory, 'index.js'));

  assert.equal(typeof api.camelCase, 'function');
  assert.equal(api.camelCase('ÉclairHTTPStatus'), 'éclairHttpStatus');
  assert.equal(api.snakeCase('𐐀𐐨Response'), '𐐨𐐨_response');
  assert.equal(api.upperCase('straße'), 'STRASSE');
  assert.equal(api.capitalise('i\u0307stanbul', { locale: 'lt' }), 'Istanbul');
  assert.equal(api.convertCase('HTTPStatus', api.CASES.KEBAB), 'http-status');
});

test('installed casing paths share identity and keep subsystem helpers private', async () => {
  const require = createRequire(path.join(root, 'package/index.js'));
  const commonjs = require('go-strings');
  const { pathToFileURL } = require('node:url');
  const esm = await import(pathToFileURL(path.join(root, 'package/esm/index.mjs')));

  for (const name of ['camelCase', 'snakeCase', 'splitWords', 'convertCase', 'CASES']) {
    assert.equal(commonjs[name], require('go-strings/' + name));
    assert.equal(esm[name], esm.default[name]);
    assert.equal(typeof esm[name], name === 'CASES' ? 'object' : 'function');
  }

  assert.equal(Object.isFrozen(commonjs.CASES), true);
  assert.equal(Object.isFrozen(esm.CASES), true);
  assert.throws(() => require('go-strings/src/casing/tokenize'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
});
