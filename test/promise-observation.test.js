'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// A child isolates process-level rejection events from node:test and proves that
// the synchronous TypeError is not followed by work or errors from the observer.
function runObservationCase(expectedCases, setup) {
  const root = path.resolve(__dirname, '..');
  const source = `
    'use strict';
    const assert = require('node:assert/strict');
    const vm = require('node:vm');
    const failures = [];
    process.on('unhandledRejection', (error) => failures.push(String(error)));
    const promises = [Promise, vm.runInNewContext('Promise'), class extends Promise {}];
    const invokers = [
      ['replace', (S, callback, options) => S.replace('aa', /a/, callback, options)],
      ['replaceAll', (S, callback, options) => S.replaceAll('aa', /a/, callback, options)],
      ['replaceLast', (S, callback, options) => S.replaceLast('aa', /a/, callback, options)],
      ['replaceMany', (S, callback, options) => S.replaceMany('aa', [{ target: /a/, replacement: callback }], options)],
      ['replaceRange', (S, callback) => S.replaceRange('aa', 0, 1, callback)]
    ];
    const turn = () => new Promise((resolve) => setImmediate(resolve));
    (async () => {
      const formats = [
        require(${JSON.stringify(root)}),
        await import(${JSON.stringify(pathToFileURL(path.join(root, 'package/esm/index.mjs')).href)})
      ];
      let cases = 0;
      ${setup}
      // Drain native reactions/thenable jobs and a full event-loop turn. No
      // milliseconds-based success criterion and no asynchronous background test.
      await turn();
      await turn();
      assert.deepEqual(failures, [], 'observer must not create unhandled rejections');
      process.stdout.write('observation-complete:' + cases + '\\n');
    })().catch((error) => { console.error(error); process.exitCode = 1; });
  `;
  const result = spawnSync(process.execPath, ['-e', source], {
    encoding: 'utf8',
    timeout: 8000
  });

  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + '\n' + result.stderr);
  assert.equal(result.stdout.trim(), 'observation-complete:' + expectedCases, 'child must finish every case');
}

test('Promise observation discards fulfilled payloads instead of re-reading or invoking their then', () => {
  runObservationCase(
    216,
    `
    const reads = [];
    for (const S of formats) for (const P of promises) for (const [name, invoke] of invokers) {
      for (const includeCaptures of name === 'replaceRange' ? [false] : [false, true]) {
        for (const pending of [false, true]) for (const kind of ['getter', 'thenable']) {
          const payload = {};
          let resolve;
          const promise = pending ? new P((done) => { resolve = done; }) : P.resolve(payload);
          let calls = 0;
          assert.throws(() => invoke(S, () => {
            calls++;
            return promise;
          }, { includeCaptures }), { name: 'TypeError', message: /synchronous/ });
          assert.equal(calls, 1, 'stop after the first unsupported result');
          if (pending) resolve(payload);
          // The source Promise is now fulfilled, not rejected. Only forwarding
          // its value into another resolving Promise can touch this new property.
          if (kind === 'getter') Object.defineProperty(payload, 'then', { get() {
            reads.push('getter');
            throw new Error('fulfilled payload getter must not run');
          } });
          else payload.then = () => {
            reads.push('call');
            throw new Error('fulfilled payload then must not run');
          };
          cases++;
        }
      }
    }
    await turn();
    assert.deepEqual(reads, [], 'observer must discard, not assimilate, the fulfillment value');
  `
  );
});

test('Promise observation handles immediate and later rejections without changing the synchronous contract', () => {
  runObservationCase(
    108,
    `
    for (const S of formats) for (const P of promises) for (const [name, invoke] of invokers) {
      for (const includeCaptures of name === 'replaceRange' ? [false] : [false, true]) {
        for (const pending of [false, true]) {
          let reject;
          const promise = pending ? new P((_resolve, fail) => { reject = fail; }) : P.reject('original rejection');
          // Observe via the captured native operation, not this mutable property.
          promise.then = () => assert.fail('overridden then must not execute');
          let calls = 0;
          assert.throws(() => invoke(S, () => {
            calls++;
            return promise;
          }, { includeCaptures }), { name: 'TypeError', message: /synchronous/ });
          assert.equal(calls, 1);
          if (pending) reject('later rejection');
          cases++;
        }
      }
    }
  `
  );
});

test('Promise observation leaves direct replacement values and arbitrary thenables untouched', () => {
  runObservationCase(
    10,
    `
    for (const S of formats) for (const [name, invoke] of invokers) {
      let reads = 0;
      const thenable = {
        get then() {
          reads++;
          return () => assert.fail('an arbitrary then method must not run');
        },
        toString() { return 'X'; }
      };
      assert.throws(() => invoke(S, () => thenable), { name: 'TypeError', message: /synchronous/ });
      assert.equal(reads, 1);
      reads = 0;
      assert.equal(invoke(S, thenable), name === 'replaceAll' || name === 'replaceMany' ? 'XX' : name === 'replaceLast' ? 'aX' : 'Xa');
      assert.equal(reads, 0, 'non-function replacement values use only String conversion');
      cases++;
    }
  `
  );
});
