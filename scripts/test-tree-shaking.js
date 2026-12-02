'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const args = process.argv.slice(2);

assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--package' && args[1] && !args[1].startsWith('--')),
  'Usage: node scripts/test-tree-shaking.js [--package DIRECTORY]'
);
const root = args.length ? path.resolve(args[1]) : path.resolve(__dirname, '../package');

assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).name, 'go-strings');

/** Consumer integration check using the pinned development bundler. */
async function main() {
  let esbuild;

  try {
    esbuild = require('esbuild');
  } catch {
    throw new Error('Tree-shaking verification requires esbuild. Run npm ci.');
  }

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-bundle-'));

  try {
    const results = [];
    const consumers = [
      {
        entry: 'root',
        imports: "import { contains } from 'go-strings';",
        expression: "contains('abc','b')",
        expected: true,
        subsystem: 'editing'
      },
      {
        entry: 'direct',
        imports: "import contains from 'go-strings/contains';",
        expression: "contains('abc','b')",
        expected: true,
        subsystem: 'editing'
      },
      {
        entry: 'casing-root',
        imports: "import { camelCase } from 'go-strings';",
        expression: "camelCase('HTTPStatusCode')",
        expected: 'httpStatusCode',
        subsystem: 'casing'
      },
      {
        entry: 'casing-direct',
        imports: "import camelCase from 'go-strings/camelCase';",
        expression: "camelCase('HTTPStatusCode')",
        expected: 'httpStatusCode',
        subsystem: 'casing'
      },
      {
        entry: 'mixed-root',
        imports: "import { camelCase, removePrefix } from 'go-strings';",
        expression: "camelCase(removePrefix('APP_USER_PROFILE', 'APP_'))",
        expected: 'userProfile',
        subsystem: 'mixed'
      },
      {
        entry: 'mixed-direct',
        imports: "import camelCase from 'go-strings/camelCase'; import removePrefix from 'go-strings/removePrefix';",
        expression: "camelCase(removePrefix('APP_USER_PROFILE', 'APP_'))",
        expected: 'userProfile',
        subsystem: 'mixed'
      },
      {
        entry: 'default-object',
        imports: "import strings from 'go-strings';",
        expression: "strings.camelCase(strings.removePrefix('APP_USER_PROFILE', 'APP_'))",
        expected: 'userProfile',
        subsystem: 'default'
      }
    ];

    for (const { entry, imports, expression, expected, subsystem } of consumers) {
      const outfile = path.join(temp, entry + '.mjs');
      const built = await esbuild.build({
        absWorkingDir: root,
        stdin: {
          contents: imports + 'export const result=' + expression + ';',
          resolveDir: root,
          sourcefile: 'consumer.js'
        },
        platform: 'browser',
        format: 'esm',
        target: 'es2022',
        bundle: true,
        minify: true,
        treeShaking: true,
        metafile: true,
        outfile,
        write: true,
        logLevel: 'silent'
      });
      const code = fs.readFileSync(outfile, 'utf8');

      assert.doesNotMatch(code, /__commonJS|\brequire\s*\(/, 'bundle must use native ESM, not a CommonJS bridge');
      const output = Object.values(built.metafile.outputs).find((value) => value.entryPoint);
      const retained = Object.entries(output.inputs)
        .filter(([, value]) => value.bytesInOutput > 0)
        .map(([file]) => file);

      if (subsystem === 'editing') {
        assert.ok(retained.some((file) => file.endsWith('/contains.mjs')));
        assert.ok(
          retained.every((file) => !file.includes('/casing/') && !file.endsWith('/CASES.mjs')),
          `Casing retained in editing consumer: ${retained}`
        );
      }

      if (subsystem === 'casing') {
        assert.ok(retained.some((file) => file.endsWith('/camelCase.mjs')));
        assert.ok(
          retained.every((file) => !file.includes('/src/internal/') || file === 'esm/src/internal/has-own.mjs'),
          `Editing retained in casing consumer: ${retained}`
        );
      }

      if (subsystem === 'mixed') {
        for (const name of ['camelCase', 'removePrefix'])
          assert.ok(retained.some((file) => file.endsWith('/' + name + '.mjs')));
      }

      if (subsystem !== 'default') {
        assert.ok(
          retained.every((file) => !/(?:truncate|graphemes|escape-regexp|escapeRegExp|replaceMany)\.mjs$/.test(file)),
          `Unrelated helpers retained: ${retained}`
        );
      }

      assert.equal((await import(pathToFileURL(outfile))).result, expected);
      results.push({ entry, bytes: Buffer.byteLength(code), retainedModules: retained });
    }

    console.log(JSON.stringify({ package: root, bundler: esbuild.version, results }, null, 2));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
