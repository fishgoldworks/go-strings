'use strict';

// Curated fault-injection, NOT a comprehensive mutation-testing score. Every
// original probe must pass first. Syntax/load failures are not counted as kills.
// All edits occur in a disposable copy, never in the working source directory.
const { replaceMutation } = require('./lib/mutation-source');
const { runProbe, verifyProbe } = require('./lib/mutation-probe');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-mutations-'));
const entries = [];
const add = (id, file, before, after, suite, test) => entries.push({ id, file, before, after, suite, test });
const contracts = 'test/scenarios-contract.test.js';
const regex = 'test/scenarios-regex.test.js';
const editing = 'test/scenarios-editing.test.js';
const unicode = 'test/scenarios-unicode.test.js';
const properties = 'test/scenarios-properties.test.js';

add(
  'fractional indices accepted',
  'src/internal/validation.js',
  'Number.isSafeInteger(value)',
  'Number.isFinite(value)',
  contracts,
  'contracts: contains validates and clamps optional positions'
);
add(
  'arbitrary input coercion',
  'src/internal/validation.js',
  'throw new TypeError(`${name} must be a string`);',
  'return String(value);',
  contracts,
  'contracts: contains rejects spoofed and proxy string inputs without coercion'
);
add(
  'inherited target elements accepted',
  'src/internal/validation.js',
  '!hasOwn(value, i)',
  '!(i in value)',
  contracts,
  'contracts: searchAll fully validates dense own targets and never edits caller arrays'
);
add(
  'ignoreCase flag dropped',
  'src/internal/validation.js',
  "['ignoreCase', 'i']",
  "['ignoreCase', 'm']",
  regex,
  'regex context: case-insensitive Unicode canonical matching'
);
add(
  'unused indices flag retained',
  'src/internal/validation.js',
  "['ignoreCase', 'i']",
  "['hasIndices', 'd'], ['ignoreCase', 'i']",
  'test/regex-indices.test.js',
  'regex indices: regex normalization drops the non-semantic indices flag'
);
add(
  'regex input prefix discarded',
  'src/internal/scan.js',
  'apply(exec, target, [str])',
  'apply(exec, target, [str.slice(fromIndex)])',
  regex,
  'regex context: positive lookbehind retains previous input'
);
add(
  'first regex match short-circuit removed',
  'src/internal/scan.js',
  'visit(match.index, value, match) === false',
  '(visit(match.index, value, match), false)',
  regex,
  'regex matrix: flags (none)'
);
add(
  'Unicode empty-match progression regressed',
  'src/internal/scan.js',
  'advanceIndex(str, cursor, unicode)',
  'advanceIndex(str, cursor, false)',
  'test/scenarios-interop.test.js',
  'termination: commonjs empty literal and zero-width regex operations finish in an isolated process'
);
add(
  'last-regex bound ignored',
  'src/internal/matches.js',
  '}, fromIndex);',
  '}, str.length);',
  regex,
  'regex matrix: flags (none)'
);
add(
  'callback offset incremented',
  'src/internal/edit.js',
  'apply(replacement, str, [match.value, match.index, str])',
  'apply(replacement, str, [match.value, match.index + 1, str])',
  editing,
  'callback lifecycle: replace preserves this, original input, arity and explicit conversion'
);
add(
  'thenable callback results accepted',
  'src/internal/edit.js',
  'isCallable(result.then)',
  'isCallable(result.then) && false',
  editing,
  'callback lifecycle: replace checks thenables without invoking then or returned functions'
);
add(
  'first capture discarded',
  'src/internal/matches.js',
  'raw.slice(1)',
  'raw.slice(2)',
  editing,
  'captures: replace nested ordered captures'
);
add(
  'metadata enabled by default on options objects',
  'src/internal/replacement-options.js',
  'captures === true',
  'captures !== false',
  editing,
  'captures: default and explicit opt-out preserve three arguments even with options'
);
add(
  'shortest rule selected',
  'src/replaceMany.js',
  'b.value.length - a.value.length',
  'a.value.length - b.value.length',
  editing,
  'rules: longest match wins before rule priority; equal spans use the first rule'
);
add(
  'equal-span rule priority reversed',
  'src/replaceMany.js',
  'a.ruleIndex - b.ruleIndex',
  'b.ruleIndex - a.ruleIndex',
  editing,
  'rules: longest match wins before rule priority; equal spans use the first rule'
);
add(
  'nested removal cursor moves backwards',
  'src/internal/edit.js',
  'Math.max(offset, match.index + match.value.length)',
  'match.index + match.value.length',
  editing,
  'removal: union covers crossing, nested and adjacent spans without moving backwards'
);
add(
  'valid edit-boundary matches skipped',
  'src/internal/edit.js',
  'if (match.index < offset)',
  'if (match.index <= offset)',
  editing,
  'rules: consuming matches suppress empty matches at their start and interior, not at their end'
);
add(
  'rules no longer snapshotted',
  'src/replaceMany.js',
  'result[i] = { target: normalizedTarget, replacement: rule.replacement };',
  'result[i] = rule;',
  editing,
  'rules: own target and replacement getters are read once before any callback'
);
add(
  'suffix not included in total budget',
  'src/truncate.js',
  'let end = maxLength - suffixEnd;',
  'let end = maxLength;',
  unicode,
  'Unicode partitions: ASCII'
);
add(
  'surrogate-pair truncation guard removed',
  'src/internal/truncation.js',
  '? end - 1 : end',
  '? end : end',
  unicode,
  'Unicode partitions: supplementary character'
);
add(
  'graphemes counted as code units',
  'src/countGraphemes.js',
  'count++;',
  'count += part.segment.length;',
  unicode,
  'Unicode partitions: emoji ZWJ'
);
add(
  'first separator chosen instead of last',
  'src/internal/truncation.js',
  'result = index;',
  'result = Math.min(result, index);',
  unicode,
  'truncation boundaries: separator chooses the last eligible boundary, not the first'
);
add(
  'prefix removal matches internal occurrences',
  'src/removePrefix.js',
  'str.startsWith(prefix)',
  'str.includes(prefix)',
  properties,
  'boundary removal properties: only the exact outer occurrence is removed, never repeated or internal text'
);
add(
  'leading regex-escape protection removed',
  'src/internal/escape-regexp.js',
  '^[0-9A-Za-z]|',
  '',
  unicode,
  'escape composition: leading a'
);
add(
  'final literal empty boundary omitted',
  'src/internal/scan.js',
  'while (cursor <= toIndex) {\n            const index',
  'while (cursor < toIndex) {\n            const index',
  properties,
  'finite exhaustive literals: input length 0'
);

add(
  'ASCII CRLF counted twice',
  'src/countGraphemes.js',
  'count--;',
  'count++;',
  'test/performance-regressions.test.js',
  'performance guards: every ASCII pair agrees with Intl segmentation'
);
add(
  'empty literal removal regains a linear scan',
  'src/internal/stream-edit.js',
  "if (target === '') { return str; }",
  'if (false) { return str; }',
  'test/performance-regressions.test.js',
  'performance: empty literal removal is constant work after validation'
);
add(
  'streamed replacement treats dollar text as a template',
  'src/internal/stream-edit.js',
  'str.slice(offset, index) + text;',
  'str.slice(offset, index) + text.replace(/\\$&/g, value);',
  'test/performance-regressions.test.js',
  'performance guards: scalar string replacement preserves boundary and dollar literal semantics'
);

add(
  'callback.call property accessed',
  'src/internal/edit.js',
  'const apply = Reflect.apply;',
  'const apply = (target, receiver, args) => target.call(receiver, ...args);',
  'test/callback-singleton-contracts.test.js',
  'callback and singleton contracts: commonjs replace invokes throwing accessor callbacks directly'
);
add(
  'singleton targets lose scalar counting path',
  'src/internal/validation.js',
  'return result.length === 1 ? result[0] : result;',
  'return result;',
  'test/callback-singleton-contracts.test.js',
  'callback and singleton contracts: commonjs count singleton targets do not materialize match records'
);

add(
  'nonnumeric target-array length bypasses validation',
  'src/internal/validation.js',
  "new Array(arrayLength(value, 'target.length'))",
  'new Array(value.length)',
  'test/array-validation.test.js',
  'array validation: CommonJS replaceAll rejects nonnumeric array lengths before reading entries'
);
add(
  'nonnumeric rule-array length bypasses validation',
  'src/replaceMany.js',
  "new Array(arrayLength(rules, 'rules.length'))",
  'new Array(rules.length)',
  'test/array-validation.test.js',
  'array validation: CommonJS replaceMany rejects nonnumeric array lengths before reading entries'
);

add(
  'singleton replaceMany falls back to full collect-sort path',
  'src/replaceMany.js',
  'if (rules.length === 1) {',
  'if (false) {',
  'test/replacement-lifecycle.test.js',
  'replacement lifecycle: singleton replaceMany primitive replacement reuses the scalar streaming path'
);
add(
  'rejected callback Promise is left unhandled',
  'src/internal/edit.js',
  'markNativePromiseHandled(result);',
  'void result;',
  'test/replacement-lifecycle.test.js',
  'replacement lifecycle: rejected Promise callback results do not leak an unhandled rejection'
);

add(
  'primitive replacements lose scalar streaming path',
  'src/internal/stream-edit.js',
  "return value === null || (type !== 'object' && type !== 'function');",
  "return typeof value === 'string';",
  'test/performance-regressions.test.js',
  'performance: scalar primitive replacements avoid intermediate match records'
);

add(
  'boxed-string intrinsic invocation regresses to mutable .call',
  'src/internal/validation.js',
  'const apply = Reflect.apply;',
  'const apply = (target, receiver, args) => target.call(receiver, ...args);',
  'test/intrinsic-safety.test.js',
  'intrinsic safety: boxed-string validation invokes the captured intrinsic independently of its mutable .call property'
);
add(
  'regex exec intrinsic invocation regresses to mutable .call',
  'src/internal/scan.js',
  'const apply = Reflect.apply;',
  'const apply = (target, receiver, args) => target.call(receiver, ...args);',
  'test/intrinsic-safety.test.js',
  'intrinsic safety: regex scanning invokes captured exec independently of its mutable .call property'
);
add(
  'replacement-options intrinsic invocation regresses to mutable .call',
  'src/internal/replacement-options.js',
  'const apply = Reflect.apply;',
  'const apply = (target, receiver, args) => target.call(receiver, ...args);',
  'test/intrinsic-safety.test.js',
  'intrinsic safety: options validation invokes captured Object.prototype.toString independently of its mutable .call property'
);
add(
  'truncate-options intrinsic invocation regresses to mutable .call',
  'src/internal/truncation.js',
  'const apply = Reflect.apply;',
  'const apply = (target, receiver, args) => target.call(receiver, ...args);',
  'test/intrinsic-safety.test.js',
  'intrinsic safety: options validation invokes captured Object.prototype.toString independently of its mutable .call property'
);

try {
  for (const file of ['index.js', 'package.json']) fs.copyFileSync(path.join(root, file), path.join(temp, file));
  for (const directory of ['src', 'package', 'test'])
    fs.cpSync(path.join(root, directory), path.join(temp, directory), { recursive: true });
  fs.writeFileSync(path.join(temp, 'force-escape-fallback.cjs'), 'RegExp.escape = undefined;\n');
  const baselineProbes = new Set();
  const results = [];

  for (const item of entries) {
    const key = item.suite + ':' + item.test;

    if (!baselineProbes.has(key)) {
      const result = runProbe(temp, item);

      verifyProbe(result, item, false);
      baselineProbes.add(key);
    }

    const destination = path.join(temp, item.file);
    const original = fs.readFileSync(destination, 'utf8');

    fs.writeFileSync(destination, replaceMutation(original, item.before, item.after, item.id));
    let result;

    try {
      const syntax = spawnSync(process.execPath, ['--check', item.file], {
        cwd: temp,
        encoding: 'utf8',
        timeout: 3000
      });

      assert.equal(syntax.status, 0, `Invalid mutation syntax: ${item.id}\n${syntax.stderr}`);
      result = runProbe(temp, item);
    } finally {
      fs.writeFileSync(destination, original);
    }

    verifyProbe(result, item, true);
    results.push({ fault: item.id, detectedBy: item.test, result: 'assertion failure' });
  }

  console.log(
    JSON.stringify(
      {
        scope: `${entries.length} deliberately selected runtime faults; not an exhaustive mutation score`,
        originalProbesPassed: baselineProbes.size,
        injectedFaults: entries.length,
        detected: results.length,
        temporaryCopiesOnly: true,
        results
      },
      null,
      2
    )
  );
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
