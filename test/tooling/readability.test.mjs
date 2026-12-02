import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import * as prettier from 'prettier';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const options = JSON.parse(fs.readFileSync(path.join(root, '.prettierrc.json'), 'utf8'));
const ruleIds = ['jsdoc/lines-before-block', '@stylistic/padding-line-between-statements'];
const sample = [
  'const Level = value => ({ value });',
  '/** First value */',
  'Level.ONE = Level(1); // The preceding member.',
  '/** Second value */',
  'Level.TWO = Level(2);',
  ''
].join('\n');

function checker(fix = false) {
  return new ESLint({
    cwd: root,
    cache: false,
    concurrency: 'off',
    fix: fix ? (message) => ruleIds.includes(message.ruleId) : false
  });
}

async function cycle(source, filename = 'test/readability-fixture.js') {
  const filepath = path.join(root, filename);
  const normalized = await prettier.format(source, { ...options, filepath });
  const [result] = await checker(true).lintText(normalized, { filePath: filepath });

  assert.equal(result.errorCount, 0, JSON.stringify(result.messages));
  assert.equal(result.warningCount, 0, JSON.stringify(result.messages));
  const output = result.output || normalized;

  assert.equal(await prettier.format(output, { ...options, filepath }), output);

  return output;
}

test('real lint configuration enforces documented-unit spacing including trailing comments', async () => {
  const [result] = await checker().lintText(sample, { filePath: path.join(root, 'test/readability-fixture.js') });

  assert.ok(
    result.messages.some((message) => message.ruleId === ruleIds[0]),
    JSON.stringify(result.messages)
  );
  const output = await cycle(sample);

  assert.match(output, /preceding member\.\n\n\/\*\* Second value \*\/\nLevel.TWO/);
  assert.equal(await cycle(output), output);
});

for (const extension of ['js', 'cjs', 'mjs', 'ts', 'cts', 'mts', 'd.ts']) {
  test('real lint and stable formatting cover .' + extension, async () => {
    const filename = 'test/readability-fixture.' + extension;
    const config = await checker().calculateConfigForFile(path.join(root, filename));

    for (const id of ruleIds) assert.equal(config.rules[id]?.[0], 2, id);
    const source =
      extension === 'd.ts'
        ? 'export interface Entry {\n/** Name */\nname: string;\n/** Value */\nvalue: unknown;\n}\n'
        : sample;
    const output = await cycle(source, filename);

    assert.equal(await cycle(output, filename), output);
  });
}

test('related declarations and assertions stay together while final returns are separated', async () => {
  const output = await cycle(
    "const assert = require('node:assert');\nconst actual = 1;\nconst expected = 1;\nassert.equal(actual, expected);\nassert.equal(expected, actual);\nfunction get() { const result = {}; result.ready = true; return result; }\nvoid get;\n"
  );

  assert.match(output, /const actual = 1;\nconst expected = 1;\n\nassert/);
  assert.match(output, /assert.equal\(actual, expected\);\nassert.equal\(expected, actual\);/);
  assert.match(output, /result.ready = true;\n\n\s+return result;/);
});

test('spacing fixes preserve a trailing next-line directive and its target', async () => {
  const output = await cycle('const local = 1; // eslint-disable-next-line no-undef\nunknownValue();\nvoid local;\n');

  assert.match(output, /const local = 1;\n\n\/\/ eslint-disable-next-line no-undef\nunknownValue/);
  const typed = await cycle(
    'const score = 1; // @ts-expect-error deliberately incompatible\nconst title: string = score;\nvoid title;\n',
    'test/readability-fixture.ts'
  );

  assert.match(typed, /@ts-expect-error deliberately incompatible\nconst title/);
});

test('spacing refuses line-changing fixes within counted coverage spans', async () => {
  const source = '/* node:coverage ignore next 3 */\nconst first = 1;\nconst second = 2;\nvoid [first, second];\n';
  const [result] = await checker(true).lintText(source, { filePath: path.join(root, 'test/readability-fixture.js') });

  assert.ok(
    result.messages.some((message) => message.ruleId === ruleIds[1]),
    JSON.stringify(result.messages)
  );
  assert.equal(result.output, undefined);
});

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-readability-'));
  const modules = path.join(directory, 'node_modules');

  t.after(() => {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    assert.ok(path.basename(directory).startsWith('go-strings-readability-'));

    if (fs.existsSync(modules)) {
      fs.unlinkSync(modules);
    }

    fs.rmSync(directory, { recursive: true, force: true });
  });

  fs.mkdirSync(path.join(directory, 'scripts'));
  for (const file of ['eslint.config.mjs', '.prettierrc.json', '.prettierignore', '.gitignore']) {
    fs.copyFileSync(path.join(root, file), path.join(directory, file));
  }

  for (const file of ['format.mjs', 'readability.mjs']) {
    fs.copyFileSync(path.join(root, 'scripts', file), path.join(directory, 'scripts', file));
  }

  fs.symlinkSync(path.join(root, 'node_modules'), modules, process.platform === 'win32' ? 'junction' : 'dir');

  return directory;
}

function runFormat(directory, args = []) {
  const env = { ...process.env };

  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, [path.join(directory, 'scripts/format.mjs'), ...args], {
    cwd: root,
    env,
    encoding: 'utf8',
    timeout: 30000
  });

  assert.ifError(result.error);

  return result;
}

test('actual formatting CLI anchors its root, respects exclusions and is stable on its second cycle', (t) => {
  const directory = fixture(t);

  fs.writeFileSync(path.join(directory, 'sample.js'), sample);
  fs.mkdirSync(path.join(directory, 'package'));
  fs.writeFileSync(path.join(directory, 'package/generated.js'), 'intentionally invalid(;');
  const first = runFormat(directory);

  assert.equal(first.status, 0, first.stdout + first.stderr);
  const output = fs.readFileSync(path.join(directory, 'sample.js'), 'utf8');

  assert.match(output, /preceding member\.\n\n\/\*\* Second value/);
  const second = runFormat(directory);

  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.equal(fs.readFileSync(path.join(directory, 'sample.js'), 'utf8'), output);
  assert.equal(fs.readFileSync(path.join(directory, 'package/generated.js'), 'utf8'), 'intentionally invalid(;');
  assert.equal(runFormat(directory, ['--unexpected']).status, 1);
});

test('actual formatting CLI reports unrelated fixable errors and preserves their source', (t) => {
  const directory = fixture(t);
  const config = path.join(directory, 'eslint.config.mjs');

  fs.writeFileSync(
    config,
    fs.readFileSync(config, 'utf8').replace(/\];\s*$/, ", { rules: { 'prefer-const': 'error' } }];\n")
  );
  fs.writeFileSync(path.join(directory, 'sample.js'), 'let total = 1;\nconsole.log(total);\n');
  const result = runFormat(directory);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /prefer-const/);
  assert.match(fs.readFileSync(path.join(directory, 'sample.js'), 'utf8'), /^let total/);
});
