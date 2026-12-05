'use strict';

const { test } = require('node:test');

test('shared README checks cover the template and generated document and reject wording drift', () => {
  const checkReadme = require('./lib/check-library-readme.cjs');
  const root = path.resolve(__dirname, '..');

  checkReadme.checkRepository(root);
  for (const file of ['scripts/README.template.md', 'README.md']) {
    const readme = fs.readFileSync(path.join(root, file), 'utf8');

    checkReadme(readme, file);
    for (const [before, after, diagnostic] of [
      [
        'Licensed under the [MIT licence](LICENSE.md).',
        '[MIT](LICENSE.md). Copyright (c) 2022 Michael Ko.',
        /Licence sentence/
      ],
      ['## Behaviour', '## Behavior', /section heading/],
      ['## Behaviour', '## Behaviour\n\n```javascript\nvoid 0;\n```', /Behaviour must link/],
      ['**[full API documentation]', '**[API reference]', /API summary/],
      ['**[View full API documentation]', '**[Full API documentation]', /opening API link/],
      ['- **Licence:** [MIT](LICENSE.md)', '- **License:** [MIT](LICENSE.md)', /project information/]
    ]) {
      assert.ok(readme.includes(before));
      assert.throws(() => checkReadme(readme.replace(before, after), file), diagnostic);
    }
  }
});

test('named CommonJS documentation imports execute against native ESM too', () => {
  const { runExample } = require('./test-examples.js');
  const directory = require('node:path').resolve(__dirname, '..');

  for (const binding of ['{ camelCase, removePrefix }', '{\n  camelCase,\n  removePrefix\n}']) {
    const example = {
      name: 'combined named import',
      language: 'javascript',
      code: `const ${binding} = require('go-strings');\ncamelCase(removePrefix('APP_USER_PROFILE', 'APP_')); // => 'userProfile'`
    };

    assert.equal(runExample(example, directory, directory, 'esm'), 1);
  }
});

test('TypeScript documentation resolves stable, legacy and root alias exports', () => {
  const { checkTypes } = require('./test-examples.js');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-doc-aliases-'));

  try {
    fs.cpSync(path.resolve(__dirname, '../package'), directory, { recursive: true });
    const code = [
      "import camelCase from 'go-strings/camelCase';",
      "import snakeCase from 'go-strings/src/snakeCase.js';",
      "import CASES from 'go-strings/CASES';",
      "import strings from 'go-strings/src/Strings';",
      "import root from 'go-strings/index.js';",
      "const result: string = strings.convertCase(camelCase(snakeCase('HTTPStatus')), CASES.KEBAB);",
      'const same: typeof strings = root;',
      'void [result, same];'
    ].join('\n');

    for (const file of ['README.md', 'docs/API.md']) {
      fs.writeFileSync(path.join(directory, file), '```typescript\n' + code + '\n```\n');
    }

    assert.doesNotThrow(() => checkTypes(directory));
  } finally {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const render = require('./docs.js');
const q = String.fromCharCode(96),
  fence = q.repeat(3);
const reference =
  '# Fixture API\n\n## Contents\n\n{{TOC}}\n\n## Examples\n\n### `example(value)`\n\nReturns a value.\n\n**Parameters**\n\n| Parameter | Type | Description |\n| --- | --- | --- |\n| ' +
  q +
  'value' +
  q +
  ' | ' +
  q +
  'number' +
  q +
  ' | Value. |\n\n**Returns:** ' +
  q +
  'number' +
  q +
  ' — The value.\n\n**Examples**\n\n' +
  fence +
  'javascript\nexample(1); // => 1\n' +
  fence +
  '\n';

test('constant references require accurate member values and checked examples', () => {
  const api = { CASES: Object.freeze({ LOWER: 'lower', MIXED: 'mixed' }) };
  const documented = [
    '# Reference',
    '## Constants',
    '### `CASES`',
    '',
    'Frozen case names.',
    '',
    '**Value:** Readonly case names.',
    '',
    '| <a name="cases-lower"></a>`CASES.LOWER` | `\'lower\'` | Lowercase | `hello world` |',
    '| <a name="cases-mixed"></a>`CASES.MIXED` | `\'mixed\'` | Mixed case (detection) | `hello_World` |',
    '',
    '**Examples**',
    '',
    '```javascript',
    "const { CASES } = require('go-strings');",
    "CASES.LOWER; // => 'lower'",
    '```',
    ''
  ].join('\n');

  assert.equal(
    render.summary(documented, api),
    [
      '### Constants',
      '',
      '| API | Description |',
      '| --- | --- |',
      '| [`CASES`](docs/API.md#cases) | Frozen case names. |',
      '',
      '**Members**',
      '',
      '| Member | Description | Example |',
      '| --- | --- | --- |',
      '| [`CASES.LOWER`](docs/API.md#cases-lower) | Lowercase | `hello world` |',
      '| [`CASES.MIXED`](docs/API.md#cases-mixed) | Mixed case (detection) | `hello_World` |'
    ].join('\n')
  );
  assert.throws(() => render.summary(documented.replace(/^\| .*?`CASES.LOWER`.*\n/m, ''), api), /constant member/i);
  assert.throws(
    () => render.summary(documented.replace('<a name="cases-lower"></a>', ''), api),
    /constant member anchor/i
  );
  assert.throws(() => render.summary(documented.replace("`'lower'`", "`'wrong'`"), api), /constant value/i);
  assert.throws(() => render.summary(documented.replace('`hello world`', ''), api), /constant member example/i);
  assert.throws(() => render.summary(documented.replace("// => 'lower'", ''), api), /checked example/i);
});

test('function references require at least one executable displayed result', () => {
  assert.throws(() => render.summary(reference.replace('// => 1', ''), { example: () => 1 }), /checked example/i);
});

test('public constant JSDoc examples are collected and executed in both module formats', () => {
  const examples = require('./test-examples.js');
  const directory = path.resolve(__dirname, '..');
  const example = examples.collect(directory).find((item) => item.name === 'src/CASES.js JSDoc');

  assert.ok(example, 'The CASES source examples must be collected');
  assert.equal(examples.runExample(example, directory, directory), 2);
  assert.equal(examples.runExample(example, directory, directory, 'esm'), 2);
});

test('browser download links and script tags select the exact package version', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-cdn-docs-'));

  try {
    const root = path.resolve(__dirname, '..');

    for (const file of ['README.md', 'docs/API.md', 'CHANGELOG.md', 'LICENSE.md', 'package.json']) {
      const destination = path.join(directory, file);

      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(path.join(root, file), destination);
    }

    const metadata = require('../package.json');

    fs.writeFileSync(path.join(directory, 'THIRD-PARTY-NOTICES.md'), require('./compile-casing-runtime').notices());
    const prefix = 'https://cdn.jsdelivr.net/npm/' + metadata.name + '@' + metadata.version + '/';
    const file = path.join(directory, 'README.md');
    const original = fs.readFileSync(file, 'utf8');

    assert.doesNotThrow(() => render.validateLinks(directory));
    for (const altered of [
      original.replace(prefix, prefix.replace(metadata.version, '0.0.0')),
      original.replace('[Readable bundle]', '[Missing download]'),
      original.replace('src="' + prefix, 'src="https://example.invalid/'),
      original.replaceAll(prefix, prefix.replace(metadata.name, 'another-package'))
    ]) {
      assert.notEqual(altered, original, 'The negative fixture must change the README');
      fs.writeFileSync(file, altered);
      assert.throws(() => render.validateLinks(directory), /browser|bundle|CDN|script/i);
    }
  } finally {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('both documents are generated and checked without writes, including cross-document anchors', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-docs-test-'));

  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    for (const name of ['docs.js', 'package-layout.js'])
      fs.copyFileSync(path.join(__dirname, name), path.join(root, 'scripts', name));
    fs.writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'fixture',
        version: '8.2.1',
        license: 'MIT',
        engines: { node: '>=22' },
        devDependencies: { typescript: '5.8.3' }
      })
    );
    fs.writeFileSync(path.join(root, 'index.js'), 'exports.example=value=>value;');
    fs.writeFileSync(path.join(root, 'scripts/API.template.md'), reference);
    fs.writeFileSync(
      path.join(root, 'scripts/README.template.md'),
      '# Fixture\n\n{{VERSION}} {{NODE_ENGINE}} {{NODE_MIN_VERSION}} {{API_COUNT}}\n\n## Contents\n\n{{TOC}}\n\n## API summary\n\n{{API_SUMMARY}}\n\n## Usage\n\nKeep authored prose.\n'
    );
    const run = (...args) => spawnSync(process.execPath, ['scripts/docs.js', ...args], { cwd: root, encoding: 'utf8' });
    const generated = run();

    assert.equal(generated.status, 0, generated.stderr);
    const file = path.join(root, 'README.md'),
      expected = fs.readFileSync(file, 'utf8');

    assert.match(expected, /8\.2\.1 >=8\.0\.0 8\.0\.0 1/);
    assert.match(expected, /docs\/API\.md#examplevalue/);
    assert.match(expected, /\[Usage\]\(#usage\)/);
    assert.match(expected, /Keep authored prose/);
    assert.doesNotMatch(expected, /\[Contents\]\(#contents\)/);
    assert.equal(run('--check').status, 0);
    for (const relative of ['README.md', 'docs/API.md']) {
      const full = path.join(root, relative),
        original = fs.readFileSync(full, 'utf8');

      fs.appendFileSync(full, 'stale\n');
      const stale = fs.readFileSync(full, 'utf8');
      const check = run('--check');

      assert.notEqual(check.status, 0);
      assert.match(check.stderr, /stale/);
      assert.equal(fs.readFileSync(full, 'utf8'), stale);
      fs.writeFileSync(full, original);
    }

    const apiTemplate = path.join(root, 'scripts/API.template.md');

    fs.appendFileSync(apiTemplate, '\n[Broken heading](../README.md#missing)\n');
    assert.notEqual(run().status, 0, 'Missing cross-document anchors must fail');
    assert.notEqual(run('--unknown').status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('link checking covers shipped changelog links and requires the notices on disk', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-consumer-links-'));

  try {
    fs.mkdirSync(path.join(directory, 'docs'));
    fs.writeFileSync(
      path.join(directory, 'README.md'),
      '# Go Strings\n\n[Notices](THIRD-PARTY-NOTICES.md)\n\n- [`CASES.LOWER`](docs/API.md#cases-lower)\n'
    );
    const api = [
      '# API',
      '',
      '## Example',
      '',
      '| Member | Value |',
      '| --- | --- |',
      '| <a name="cases-lower"></a>`CASES.LOWER` | `\'lower\'` |',
      ''
    ].join('\n');

    fs.writeFileSync(path.join(directory, 'docs/API.md'), api);
    const changelog = path.join(directory, 'CHANGELOG.md');

    fs.writeFileSync(changelog, '[Example](docs/API.md#example)\n');

    assert.throws(() => render.validateLinks(directory), /THIRD-PARTY-NOTICES\.md/);
    fs.writeFileSync(path.join(directory, 'THIRD-PARTY-NOTICES.md'), '# Third-party notices\n');
    assert.doesNotThrow(() => render.validateLinks(directory));
    assert.throws(
      () => render.validateLinks(directory, { 'docs/API.md': api.replace('<a name="cases-lower"></a>', '') }),
      /documentation anchor: docs\/API\.md#cases-lower/
    );
    fs.writeFileSync(changelog, '[Example](docs/API.md#missing)\n');
    assert.throws(() => render.validateLinks(directory), /documentation anchor: docs\/API\.md#missing/);
    fs.writeFileSync(changelog, '[Migration](MIGRATION.md)\n');
    assert.throws(() => render.validateLinks(directory), /CHANGELOG\.md -> MIGRATION\.md/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('API coverage requires complete entries, not just summary rows', () => {
  const api = { example: () => 1 };
  const current = reference.replace('{{TOC}}', '');

  assert.match(render.summary(current, api), /examplevalue/);
  assert.throws(() => render.summary(current, { ...api, missing: () => 0 }), /Document public API/);
  assert.throws(() => render.summary(current.replace('**Parameters**', 'Parameters'), api), /parameters/);
  assert.throws(() => render.summary(current.replace('**Returns:**', 'Returns:'), api), /return contract/);
  assert.throws(() => render.summary(current.replace('**Examples**', 'Examples'), api), /examples/);
  assert.throws(() => render.summary(current + '\n### `example(value)`\n\nDuplicate.\n', api), /Duplicate/);
});

test('headings ignore fenced examples and disambiguate repeated names', () => {
  assert.deepEqual(
    render
      .headings('# Test\n\n## Same\n' + fence + 'javascript\n## Hidden\n' + fence + '\n## Same')
      .map((h) => h.anchor),
    ['test', 'same', 'same-1']
  );
});

test('documented result instrumentation checks values, errors and multiline calls in both formats', () => {
  const { runExample, instrument, browserPrograms } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');
  const example = {
    name: 'instrumentation probe',
    language: 'javascript',
    code: [
      "const strings = require('go-strings');",
      'strings.count(',
      "  'one one', 'one'",
      '); // => 2',
      "strings.contains('abc', 1); // => throws TypeError",
      "const result = strings.search('ab', /b/); // => { index: 1, value: 'b' }"
    ].join('\n')
  };

  assert.equal(instrument(example.code).assertions, 3);
  for (const format of [undefined, 'esm']) {
    assert.equal(runExample(example, root, root, format), 3);
    assert.throws(
      () => runExample({ ...example, code: example.code.replace('// => 2', '// => 99') }, root, root, format),
      /instrumentation probe/
    );
    assert.throws(
      () =>
        runExample(
          { ...example, code: example.code.replace('throws TypeError', 'throws RangeError') },
          root,
          root,
          format
        ),
      /instrumentation probe/
    );
  }

  assert.ok(
    browserPrograms(root).some(
      (program) => program.assertions > 0 && program.code.includes('await load("/esm/index.mjs")')
    ),
    'The native browser example resolves the packaged entry and has checked results'
  );
});

test('documentation child processes must finish assertions, not just exit successfully', () => {
  const { runExample } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');

  for (const format of [undefined, 'esm']) {
    const example = { name: 'early exit probe', language: 'javascript', code: 'process.exit(0);\n1; // => 2' };

    assert.throws(() => runExample(example, root, root, format), /completion marker/);
    assert.equal(runExample({ ...example, code: '1; // => 1' }, root, root, format), 1);
    assert.throws(() => runExample({ ...example, code: '1; // => 2' }, root, root, format), /early exit probe/);
  }
});

// These probes must keep the annotated program's control flow and value identity intact.
test('result assertions preserve return values, bare returns and single evaluation', () => {
  const { runExample } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');

  for (const format of [undefined, 'esm']) {
    const example = {
      name: 'return preservation probe',
      language: 'javascript',
      code: [
        'let calls = 0;',
        'const original = { value: 42 };',
        'function result() {',
        '  try { return (calls++, original); // => { value: 42 }',
        '  } finally { calls++; }',
        '}',
        'result() === original; // => true',
        'calls; // => 2',
        'function empty() { return; // => undefined',
        '}',
        'empty(); // => undefined'
      ].join('\n')
    };
    const incorrect = {
      ...example,
      name: 'incorrect return expectation',
      code: 'function result() { return 42; // => 42\n}\nresult(); // => undefined'
    };

    assert.throws(() => runExample(incorrect, root, root, format), /incorrect return expectation/);
    assert.equal(runExample(example, root, root, format), 5);
    assert.equal(
      runExample(
        {
          ...example,
          language: 'typescript',
          code: example.code.replace('const original =', 'const original: { value: number } =')
        },
        root,
        root,
        format
      ),
      5
    );
  }
});

test('nested result annotations compose without replacing already-instrumented children', () => {
  const { runExample } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');

  for (const format of [undefined, 'esm']) {
    const example = {
      name: 'nested annotation probe',
      language: 'javascript',
      code: [
        'const actual = (() => {',
        '  const inner = 42; // => 42',
        '  return inner; // => 42',
        '})(); // => 42',
        'actual; // => 42',
        'console.log((() => { return 7; // => 7',
        '})()); // => 7'
      ].join('\n')
    };

    assert.equal(runExample(example, root, root, format), 6);
    assert.throws(
      () =>
        runExample(
          { ...example, code: example.code.replace('actual; // => 42', 'actual; // => 99') },
          root,
          root,
          format
        ),
      /nested annotation probe/
    );
  }
});

test('only real result comments are interpreted, not marker text inside literals or block comments', () => {
  const { runExample, instrument } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');
  const example = {
    name: 'literal result marker probe',
    language: 'javascript',
    code: [
      "const plain = '// => literal';",
      "plain; // => '// => literal'",
      'const template = `first\n// => not a check\n${2}`;',
      "template; // => 'first\\n// => not a check\\n2'",
      'const pattern = /[// =>]/;',
      "pattern.test('/'); // => true",
      '/* // => not a check */',
      '2; /* ordinary prose */ // => 2'
    ].join('\n')
  };

  assert.equal(instrument(example.code).assertions, 4);
  assert.equal(
    instrument("const data = '// => throws TypeError';\ndata; // => '// => throws TypeError'").errorAssertions,
    0
  );
  assert.equal(instrument('thrower(); // => throws TypeError').errorAssertions, 1);
  for (const format of [undefined, 'esm']) assert.equal(runExample(example, root, root, format), 4);
  assert.throws(() => instrument('// => 2\n1;'), /No statement for result/);
});

test('annotated variable statements keep their unbraced control-flow position', () => {
  const { runExample } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');

  for (const format of [undefined, 'esm']) {
    const example = {
      name: 'conditional declaration probe',
      language: 'javascript',
      code: [
        'if (true) var value = 3; // => 3',
        "else throw new Error('unexpected else');",
        'value; // => 3',
        'const fail = () => { throw new RangeError("expected"); };',
        'if (true) fail(); // => throws RangeError',
        "else throw new Error('unexpected else');"
      ].join('\n')
    };

    assert.equal(runExample(example, root, root, format), 3);
  }
});

test('each documented result must execute even when another annotation executes repeatedly', () => {
  const { runExample } = require('./test-examples.js');
  const root = path.resolve(__dirname, '..');

  for (const format of [undefined, 'esm']) {
    const example = {
      name: 'unvisited annotation probe',
      language: 'javascript',
      code: ['function unused() { 1; // => 999', '}', 'for (let i = 0; i < 2; i++) { 1; // => 1', '}'].join('\n')
    };

    assert.throws(() => runExample(example, root, root, format), /unvisited annotation probe/);
    const repeated = {
      ...example,
      code: [
        'for (let i = 0; i < 2; i++) {',
        '  1; // => 1',
        '  (() => { throw new TypeError(); })(); // => throws TypeError',
        "  console.log('a'); // => 'a'",
        '}'
      ].join('\n')
    };

    assert.equal(runExample(repeated, root, root, format), 3);
  }
});
