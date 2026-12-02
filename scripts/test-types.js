'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const names = Object.keys(require('../test/fixtures/all-cases')).concat('CASES');

/** Check the declarations in a source-copy consumer or an actual installed-package consumer. */
function checkTypes(consumer) {
  let compiler;

  try {
    compiler = require.resolve('typescript/bin/tsc');
  } catch {
    throw new Error('TypeScript is required for declaration tests. Run npm ci first.');
  }

  for (const file of ['consumer.cts', 'consumer.mts']) {
    fs.copyFileSync(path.join(root, 'test/types', file), path.join(consumer, file));
  }

  const assertions = [
    'type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;',
    'type Assert<T extends true> = T;'
  ];
  const generated = ["import S = require('go-strings');", ...assertions];
  const generatedEsm = ["import S from 'go-strings';", ...assertions];
  const rootAliases = [
    'go-strings',
    'go-strings/index',
    'go-strings/index.js',
    'go-strings/src/Strings',
    'go-strings/src/Strings.js'
  ];

  rootAliases.forEach((alias, index) => {
    const check = `type rootCheck${index} = Assert<Same<typeof root${index}, typeof S>>;`;

    generated.push(`import root${index} = require('${alias}');`, check);
    generatedEsm.push(`import root${index} from '${alias}';`, check);
  });
  names.forEach((name, index) => {
    generatedEsm.push(
      `import { ${name} as named${index} } from 'go-strings';`,
      `type namedCheck${index} = Assert<Same<typeof named${index}, typeof S.${name}>>;`
    );
    for (const [aliasIndex, alias] of [name, name + '.js', 'src/' + name, 'src/' + name + '.js'].entries()) {
      const id = `f${index}_${aliasIndex}`;

      generated.push(
        `import ${id} = require('go-strings/${alias}');`,
        `type check_${id} = Assert<Same<typeof ${id}, typeof S.${name}>>;`
      );
      generatedEsm.push(
        `import ${id} from 'go-strings/${alias}';`,
        `type check_${id} = Assert<Same<typeof ${id}, typeof S.${name}>>;`,
        `import { ${name} as named_${id} } from 'go-strings/${alias}';`,
        `type namedCheck_${id} = Assert<Same<typeof named_${id}, typeof S.${name}>>;`
      );
    }
  });
  fs.writeFileSync(path.join(consumer, 'all-paths.cts'), generated.join('\n'));
  fs.writeFileSync(path.join(consumer, 'all-paths.mts'), generatedEsm.join('\n'));
  const installed = path.join(consumer, 'node_modules', 'go-strings');
  const documentationFiles = [];

  for (const document of ['README.md', 'docs/API.md']) {
    const content = fs.readFileSync(path.join(installed, document), 'utf8');
    const snippets = [...content.matchAll(/^\x60\x60\x60typescript\r?\n([\s\S]*?)^\x60\x60\x60/gm)].map(
      (match) => match[1]
    );

    assert.ok(snippets.length > 0, document + ' must include a checked TypeScript example');
    for (const snippet of snippets) {
      const file = 'documentation-' + documentationFiles.length + '.mts';

      fs.writeFileSync(path.join(consumer, file), snippet);
      documentationFiles.push(file);
    }
  }

  const modes = [
    ['NodeNext', 'NodeNext', ['consumer.cts', 'consumer.mts', 'all-paths.cts', 'all-paths.mts', ...documentationFiles]],
    ['Node16', 'Node16', ['consumer.cts', 'consumer.mts', 'all-paths.cts', 'all-paths.mts', ...documentationFiles]],
    ['CommonJS', 'Node10', ['consumer.cts', 'all-paths.cts']],
    ['ESNext', 'Bundler', ['consumer.mts', 'all-paths.mts', ...documentationFiles]]
  ];

  for (const [module, moduleResolution, files] of modes) {
    const result = spawnSync(
      process.execPath,
      [
        compiler,
        '--strict',
        '--noEmit',
        '--target',
        'ES2022',
        '--module',
        module,
        '--moduleResolution',
        moduleResolution,
        '--esModuleInterop',
        '--exactOptionalPropertyTypes',
        '--noUncheckedIndexedAccess',
        '--skipLibCheck',
        'false',
        ...files
      ],
      {
        cwd: consumer,
        encoding: 'utf8',
        timeout: 30000,
        maxBuffer: 4 * 1024 * 1024
      }
    );

    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(
      result.status,
      0,
      `${module}/${moduleResolution} declaration tests\n${result.stdout}\n${result.stderr}`
    );
  }

  return {
    compiler: require('typescript/package.json').version,
    modes: modes.map(([module, resolution]) => `${module}/${resolution}`),
    functions: names.length - 1,
    constants: 1,
    checkedImportPaths: names.length * 4,
    checkedRootPaths: rootAliases.length,
    checkedNamedExports: names.length,
    checkedNamedSubpathExports: names.length * 4
  };
}

if (require.main === module) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-types-'));

  try {
    const dest = path.join(temp, 'node_modules/go-strings');

    fs.mkdirSync(dest, { recursive: true });
    fs.cpSync(path.join(root, 'package'), dest, { recursive: true });
    fs.writeFileSync(path.join(temp, 'package.json'), '{"private":true}');
    console.log(JSON.stringify(checkTypes(temp), null, 2));
    require('./test-types-compat')({ directory: dest });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

module.exports = checkTypes;
