'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

function collect(directory) {
  const examples = [];
  const documents = ['README.md', 'docs/API.md'];

  if (fs.existsSync(path.join(directory, 'MIGRATION.md'))) documents.push('MIGRATION.md');
  for (const file of documents) {
    const text = fs.readFileSync(path.join(directory, file), 'utf8');

    for (const [index, match] of [
      ...text.matchAll(/\x60\x60\x60(javascript|typescript)\r?\n([\s\S]*?)\x60\x60\x60/g)
    ].entries()) {
      examples.push({ name: file + ' example ' + (index + 1), language: match[1], code: match[2] });
    }
  }

  for (const name of Object.keys(require(path.join(directory, 'index.js')))) {
    const source = fs.readFileSync(path.join(directory, 'src', name + '.js'), 'utf8');

    for (const [, block] of source.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
      const clean = block.replace(/^[ \t]*\* ?/gm, '');

      for (const [, code] of clean.matchAll(/@example\s*\n([\s\S]*?)(?=\n@\w|$)/g)) {
        examples.push({ name: 'src/' + name + '.js JSDoc', language: 'javascript', code: code.trim(), jsdoc: true });
      }
    }
  }

  return examples;
}

function instrument(code) {
  const ast = ts.createSourceFile('example.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS),
    statements = [],
    comments = new Map();

  assert.equal(ast.parseDiagnostics.length, 0, 'Invalid example syntax.');
  function visit(node) {
    // The parser supplies trivia boundaries; marker text in literals is not a comment.
    for (const comment of [
      ...(ts.getLeadingCommentRanges(code, node.pos) || []),
      ...(ts.getTrailingCommentRanges(code, node.end) || [])
    ]) {
      if (comment.kind === ts.SyntaxKind.SingleLineCommentTrivia) comments.set(comment.pos, comment);
    }

    if (ts.isExpressionStatement(node) || ts.isVariableStatement(node) || ts.isReturnStatement(node))
      statements.push(node);
    ts.forEachChild(node, visit);
  }

  visit(ast);
  const edits = [];
  const insert = (pos, text) => edits.push({ pos, text });
  const wrap = (start, end, before, after) => {
    insert(start, before);
    insert(end, after);
  };

  const used = new Set();
  let errorAssertions = 0;

  for (const comment of [...comments.values()].sort((a, b) => a.pos - b.pos)) {
    const annotation = /^\/\/ => ([^\r\n]+)$/.exec(code.slice(comment.pos, comment.end));

    if (!annotation) continue;
    const statement = statements
      .filter((node) => {
        if (node.end > comment.pos) {
          return false;
        }

        const scanner = ts.createScanner(
          ts.ScriptTarget.Latest,
          true,
          ts.LanguageVariant.Standard,
          code,
          undefined,
          node.end
        );

        scanner.scan();

        return scanner.getTokenPos() >= comment.pos;
      })
      .sort((a, b) => b.end - a.end || a.pos - b.pos)[0];

    assert.ok(statement, 'No statement for result: ' + annotation[1]);
    assert.ok(!used.has(statement), 'Repeated annotation for one statement.');
    const id = used.size;

    used.add(statement);
    const expected = annotation[1].trim();
    const start = statement.getStart(ast),
      end = statement.end;

    if (expected.startsWith('throws ')) {
      assert.match(expected, /^throws [A-Za-z]+Error$/);
      errorAssertions++;
      wrap(start, end, '__throws(() => { ', ' }, ' + JSON.stringify(expected.slice(7)) + ', ' + id + ');');
    } else {
      const check = ts.createSourceFile(
        'expected.ts',
        'const result = (' + expected + ');',
        ts.ScriptTarget.Latest,
        true
      );

      assert.equal(check.parseDiagnostics.length, 0, 'Invalid expected result: ' + expected);
      if (ts.isVariableStatement(statement)) {
        assert.equal(statement.declarationList.declarations.length, 1);
        const binding = statement.declarationList.declarations[0].name.getText(ast);
        const assertion = '\n__equal(' + binding + ', (' + expected + '), ' + id + ');';
        const parent = statement.parent;

        // Keep unbraced var declarations and their checks in the same branch/body.
        if (
          ts.isSourceFile(parent) ||
          ts.isBlock(parent) ||
          ts.isModuleBlock(parent) ||
          ts.isCaseOrDefaultClause(parent)
        )
          insert(end, assertion);
        else wrap(start, end, '{ ', assertion + '\n}');
      } else if (statement.expression) {
        const expression = statement.expression;
        const logging = ts.isExpressionStatement(statement) && /^console\.log\(/.test(expression.getText(ast));

        wrap(
          expression.getStart(ast),
          expression.end,
          logging ? '__log(() => ' : '__equal((',
          (logging ? ', (' : '), (') + expected + '), ' + id + ')'
        );
      } else {
        // A bare return still returns undefined; do not move a check past it.
        insert(end - (code[end - 1] === ';' ? 1 : 0), ' __equal(undefined, (' + expected + '), ' + id + ')');
      }
    }
  }

  let output = code;

  // Insertions preserve original spans, so outer annotations cannot erase inner checks.
  for (const edit of edits.sort((a, b) => b.pos - a.pos))
    output = output.slice(0, edit.pos) + edit.text + output.slice(edit.pos);

  return { code: output, assertions: used.size, errorAssertions };
}

function runExample(example, directory = root, consumerDirectory = directory, format) {
  const marked = instrument(example.code);
  let code = marked.code;

  if (example.language === 'typescript')
    code = ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
    }).outputText;
  if (format === 'esm')
    code = code.replace(
      /const (\w+|\{[^}]+\}) = require\((['"])(go-strings(?:\/[^'"]+)?)\2\);/g,
      'import $1 from "$3";'
    );
  const esm = format === 'esm' || /^\s*import\b/m.test(code);
  const prelude = esm
    ? 'import __assert from "node:assert/strict";\n'
    : 'const __assert = require("node:assert/strict");\n';
  const globals = example.jsdoc
    ? esm
      ? 'import strings from "go-strings";\n'
      : 'const strings = require("go-strings");\n'
    : '';
  const runtime = [
    'const __checks = new Set();',
    'function __equal(actual, expected, id) { __assert.deepStrictEqual(actual, expected); __checks.add(id); return actual; }',
    'function __throws(fn, name, id) { __assert.throws(fn, error => error.name === name); __checks.add(id); }',
    'function __log(fn, expected, id) {',
    '  const original = console.log, logs = [];',
    '  console.log = (...args) => logs.push(args);',
    '  try { fn(); } finally { console.log = original; }',
    '  __assert.equal(logs.length, 1); __assert.equal(logs[0].length, 1); __equal(logs[0][0], expected, id);',
    '}'
  ].join('\n');
  const marker = 'go-strings documentation example completed';
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=' + (esm ? 'module' : 'commonjs'),
      '-e',
      prelude +
        runtime +
        '\n' +
        globals +
        code +
        '\n__assert.equal(__checks.size, ' +
        marked.assertions +
        ');' +
        '\nprocess.stdout.write(' +
        JSON.stringify(marker + '\n') +
        ');'
    ],
    {
      cwd: consumerDirectory === root ? path.join(root, 'package') : consumerDirectory,
      encoding: 'utf8',
      timeout: 10000
    }
  );

  if (result.error) throw result.error;
  assert.equal(result.status, 0, example.name + '\n' + result.stderr);
  assert.ok(
    result.stdout.split(/\r?\n/).includes(marker),
    example.name + ' exited without its completion marker; assertions may not have finished'
  );

  return marked.assertions;
}

function runAll(directory = root, consumerDirectory = directory) {
  const examples = collect(directory);
  let assertions = 0;

  for (const example of examples) {
    assertions += runExample(example, directory, consumerDirectory);
    if (example.language === 'javascript' && !/^\s*import\b/m.test(example.code))
      assertions += runExample(example, directory, consumerDirectory, 'esm');
  }

  console.log(
    examples.length +
      ' documentation examples and ' +
      assertions +
      ' displayed-result checks passed across documented imports and native ESM.'
  );

  return {
    blocks: examples.length,
    examples: assertions,
    errorExamples: examples.reduce((n, example) => n + instrument(example.code).errorAssertions, 0)
  };
}

function checkTypes(directory = root, { compiler = require.resolve('typescript/bin/tsc') } = {}) {
  const examples = collect(directory).filter((example) => example.language === 'typescript');
  const installed = directory === root ? path.join(root, 'package') : directory;
  const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'package.json'), 'utf8'));
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-doc-types-'));

  try {
    for (const [index, example] of examples.entries()) {
      const source = example.code.replace(/(['"])go-strings(?:\/([^'"]+))?\1/g, (_, quote, subpath) => {
        const entry = manifest.exports[subpath ? './' + subpath : '.'];

        assert.ok(Array.isArray(entry) && entry[0].import?.default, 'Unsupported documented import: ' + subpath);

        return JSON.stringify(path.join(installed, entry[0].import.default).replace(/\\/g, '/'));
      });

      fs.writeFileSync(path.join(temporary, 'example-' + index + '.mts'), source);
    }

    for (const exact of [false, true]) {
      fs.writeFileSync(
        path.join(temporary, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            strict: true,
            noEmit: true,
            target: 'ES2022',
            module: 'NodeNext',
            moduleResolution: 'NodeNext',
            exactOptionalPropertyTypes: exact,
            skipLibCheck: false
          }
        })
      );
      const result = spawnSync(process.execPath, [compiler, '-p', temporary], {
        encoding: 'utf8',
        timeout: 20000
      });

      if (result.error) throw result.error;
      assert.equal(
        result.status,
        0,
        'Documentation types (exactOptionalPropertyTypes=' + exact + ')\n' + result.stdout + result.stderr
      );
    }
  } finally {
    assert.equal(path.dirname(temporary), os.tmpdir());
    fs.rmSync(temporary, { recursive: true, force: true });
  }

  console.log(examples.length + ' TypeScript examples compile with and without exactOptionalPropertyTypes.');
}

function browserPrograms(directory = root) {
  const programs = [];

  for (const file of ['README.md', 'docs/API.md']) {
    const text = fs.readFileSync(path.join(directory, file), 'utf8');

    for (const [, markup] of text.matchAll(/\x60\x60\x60html\r?\n([\s\S]*?)\x60\x60\x60/g)) {
      for (const [, source] of markup.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)) {
        const checked = instrument(source);
        const code = checked.code.replace(
          /import (\{[^}]+\}) from (['"])([^'"]+)\2;/g,
          (_, binding, quote, specifier) =>
            'const ' + binding + ' = await load(' + JSON.stringify(specifier.replace('/vendor/go-strings', '')) + ');'
        );

        assert.doesNotMatch(code, /\bimport /, 'Handle all browser example imports');
        programs.push({ code, assertions: checked.assertions });
      }
    }
  }

  return programs;
}

module.exports = { collect, instrument, runExample, runAll, checkTypes, browserPrograms };
