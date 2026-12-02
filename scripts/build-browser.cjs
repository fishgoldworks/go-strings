'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const compile = require('./compile-casing-runtime');
const filenames = ['go-strings.js', 'go-strings.min.js'];

function generateBrowserBundles(directory = path.resolve(__dirname, '..'), sources) {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const license = fs.readFileSync(path.join(directory, 'LICENSE.md'), 'utf8').replace(/\r\n/g, '\n').trim();
  const notice =
    '/*! ' + metadata.name + ' v' + metadata.version + '\n\n' + license + '\n\n' + compile.notices() + '\n*/';
  const wrapper =
    '(function (root, factory) {\n' +
    "  if (typeof module === 'object' && module !== null && module.exports) module.exports = factory();\n" +
    "  else if (typeof define === 'function' && define.amd) define([], factory);\n" +
    '  else root.goStrings = factory();\n' +
    "})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {\n" +
    '  var module = { exports: {} };\n  var exports = module.exports;';
  const outputs = new Map();
  // Bundle the exact compiled CommonJS sources that will be shipped. esbuild's
  // synchronous API cannot run plugins; staging also keeps source-map contents
  // identical to the distributed files and leaves editable source untouched.
  const stagingRoot = path.resolve(directory, 'temp');

  fs.mkdirSync(stagingRoot, { recursive: true });
  const staged = fs.mkdtempSync(path.join(stagingRoot, 'browser-build-'));

  try {
    if (!sources) throw new Error('Browser generation requires the compiled package source map');
    for (const [file, content] of sources) {
      if (!file.endsWith('.js') || file.startsWith('dist/')) continue;
      const target = path.join(staged, file);

      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }

    for (const filename of filenames) {
      const result = buildSync({
        absWorkingDir: staged,
        entryPoints: ['index.js'],
        outfile: path.join(staged, 'dist', filename),
        bundle: true,
        write: false,
        format: 'cjs',
        platform: 'browser',
        target: 'es2017',
        keepNames: true,
        // Avoid syntax folding that can change HTMLDDA or observable property access.
        minifyIdentifiers: filename.endsWith('.min.js'),
        minifyWhitespace: filename.endsWith('.min.js'),
        minifySyntax: false,
        sourcemap: true,
        sourcesContent: true,
        legalComments: 'inline',
        banner: { js: notice + '\n' + wrapper },
        footer: { js: 'return module.exports;\n});' }
      });

      for (const output of result.outputFiles) outputs.set('dist/' + path.basename(output.path), output.text);
      const context = vm.createContext({});

      vm.runInContext(outputs.get('dist/' + filename), context, { timeout: 10000 });
    }

    return outputs;
  } finally {
    assert.equal(path.dirname(staged), stagingRoot, 'Unexpected browser staging directory');
    fs.rmSync(staged, { recursive: true, force: true });
  }
}

module.exports = { filenames, generateBrowserBundles };
