'use strict';

const path = require('node:path');
const metadata = require('../package.json');
const root = path.resolve(__dirname, '..');
const packageRoot = path.join(root, 'package');
const consumerEngines = { node: '>=8.0.0' };
const consumerFiles = [
  'index.js',
  'index.d.ts',
  'README.md',
  'docs/API.md',
  'CHANGELOG.md',
  'MIGRATION.md',
  'LICENSE.md'
];

function consumerManifest(names = Object.keys(require('../index.js'))) {
  const result = {};

  for (const field of [
    'name',
    'description',
    'author',
    'email',
    'version',
    'license',
    'keywords',
    'homepage',
    'repository',
    'dependencies'
  ]) {
    if (metadata[field] !== undefined) result[field] = metadata[field];
  }

  // Consumer bundlers may omit unused modules; importing the library requires no setup.
  result.sideEffects = ['./dist/go-strings.js', './dist/go-strings.min.js'];
  Object.assign(result, {
    type: 'commonjs',
    main: 'index.js',
    module: 'esm/index.mjs',
    types: 'index.d.ts',
    engines: consumerEngines,
    files: [
      '*.js',
      '*.d.ts',
      'src/*.js',
      'src/*.d.ts',
      'src/internal/*.js',
      'src/casing/*.js',
      'THIRD-PARTY-NOTICES.md',
      'esm/**/*.mjs',
      'esm/**/*.d.mts',
      'README.md',
      'docs/API.md',
      'CHANGELOG.md',
      'MIGRATION.md',
      'LICENSE.md'
    ]
  });
  // Node 13.0 understands export arrays but predates conditions; retain a literal CJS fallback.
  const entry = (cjs, esm, types) => [
    {
      import: { types: esm.replace(/\.mjs$/, '.d.mts'), default: esm },
      require: { types, default: cjs },
      default: cjs
    },
    cjs
  ];

  result.exports = {};
  for (const alias of ['.', './index', './index.js'])
    result.exports[alias] = entry('./index.js', './esm/index.mjs', './index.d.ts');
  result.exports['./package.json'] = './package.json';
  for (const alias of ['./src/Strings', './src/Strings.js'])
    result.exports[alias] = entry('./src/Strings.js', './esm/src/Strings.mjs', './src/Strings.d.ts');
  for (const name of names) {
    for (const alias of [name, name + '.js', 'src/' + name, 'src/' + name + '.js'])
      result.exports['./' + alias] = entry(
        './src/' + name + '.js',
        './esm/src/' + name + '.mjs',
        './src/' + name + '.d.ts'
      );
  }

  result.unpkg = result.jsdelivr = './dist/go-strings.min.js';
  result.files.push('dist/');
  for (const file of ['go-strings.js', 'go-strings.js.map', 'go-strings.min.js', 'go-strings.min.js.map'])
    result.exports['./dist/' + file] = './dist/' + file;
  // Order only manifest fields; nested conditions and fallback arrays retain their precedence.
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    if (result[field])
      result[field] = Object.fromEntries(Object.entries(result[field]).sort(([a], [b]) => a.localeCompare(b)));
  }

  const fields = [
    'name',
    'version',
    'description',
    'license',
    'author',
    'contributors',
    'email',
    'keywords',
    'homepage',
    'repository',
    'bugs',
    'funding',
    'type',
    'engines',
    'main',
    'module',
    'browser',
    'types',
    'typesVersions',
    'exports',
    'imports',
    'bin',
    'unpkg',
    'jsdelivr',
    'files',
    'sideEffects',
    'publishConfig',
    'dependencies',
    'optionalDependencies',
    'peerDependencies',
    'peerDependenciesMeta'
  ];

  return Object.fromEntries(
    fields.filter((field) => result[field] !== undefined).map((field) => [field, result[field]])
  );
}

module.exports = { root, packageRoot, consumerFiles, consumerManifest, consumerEngines };
