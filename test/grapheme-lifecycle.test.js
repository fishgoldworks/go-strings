'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

// Fresh child processes isolate changes to Intl and the modules' private caches.
// Instrumented segmenters delegate to the real engine; no canned result counts.
function inFreshApis(action) {
  for (const mode of ['commonjs', 'module']) {
    const entry =
      mode === 'commonjs'
        ? require.resolve('..')
        : pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href;
    const load =
      mode === 'commonjs'
        ? `async () => require(${JSON.stringify(entry)})`
        : `async () => (await import(${JSON.stringify(entry)})).default`;
    const code = `const assert = require('node:assert/strict');
      const load = ${load};
      (${action.toString()})(assert, load).then(() => {
        process.stdout.write('GRAPHEME_LIFECYCLE_COMPLETE\\n');
      }).catch((error) => { console.error(error); process.exitCode = 1; });`;
    const child = spawnSync(process.execPath, ['-e', code], {
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: 1024 * 1024
    });

    assert.equal(child.error, undefined, `${mode}: ${child.error?.message}`);
    assert.equal(child.status, 0, `${mode}: ${child.stderr}${child.stdout}`);
    assert.equal(child.stdout, 'GRAPHEME_LIFECYCLE_COMPLETE\n', `${mode}: incomplete child`);
  }
}

test('grapheme lifecycle: missing capability and failed construction can recover without reimporting', () => {
  inFreshApis(async (assert, load) => {
    const nativeIntl = Intl;
    const Native = Intl.Segmenter;

    globalThis.Intl = undefined;
    const api = await load();

    assert.equal(api.countGraphemes(new String('')), 0);
    assert.equal(api.contains('abc', 'b'), true);
    assert.equal(api.truncate('abc', 2), 'ab');
    assert.equal(api.truncate('abc', 3, { unit: 'grapheme' }), 'abc');
    assert.equal(api.truncate('abc', 0, { unit: 'grapheme' }), '');
    for (const text of ['a', 'é']) {
      assert.throws(() => api.countGraphemes(text), { name: 'TypeError', message: /Intl.Segmenter/ });
    }

    globalThis.Intl = nativeIntl;
    let attempted = 0;

    // Thrown values are not limited to Error objects, including falsy values.
    for (const failure of [undefined, false, 0, new Error('construction')]) {
      Intl.Segmenter = function () {
        attempted++;
        throw failure;
      };

      let caught = false;

      try {
        api.countGraphemes('é');
      } catch (actual) {
        caught = true;
        assert.equal(actual, failure);
      }

      assert.equal(caught, true);
    }

    assert.equal(attempted, 4);
    let constructed = 0;

    Intl.Segmenter = function (...args) {
      constructed++;
      assert.deepEqual(args, [undefined, { granularity: 'grapheme' }]);

      return new Native(...args);
    };

    assert.equal(api.countGraphemes('e\u0301'), 1);
    assert.equal(api.truncate('e\u0301xy', 1, { unit: 'grapheme' }), 'e\u0301');
    assert.equal(api.countGraphemes('a\r\nb'), 3);
    assert.equal(constructed, 1, 'a successful instance is shared after recovery');
  });
});

test('grapheme lifecycle: initialization is lazy and ASCII/non-ASCII callers share the successful instance', () => {
  inFreshApis(async (assert, load) => {
    const Native = Intl.Segmenter;
    let constructions = 0;
    const inputs = [];

    Intl.Segmenter = class {
      constructor(...args) {
        constructions++;
        this.real = new Native(...args);
      }
      segment(text) {
        inputs.push(text);

        return this.real.segment(text);
      }
    };
    const api = await load();
    let capabilityReads = 0;
    const Tracker = Intl.Segmenter;

    Object.defineProperty(Intl, 'Segmenter', {
      configurable: true,
      get() {
        capabilityReads++;

        return Tracker;
      }
    });
    for (const invalid of [undefined, null, 0, {}, []]) {
      assert.throws(() => api.countGraphemes(invalid), { name: 'TypeError' });
    }

    assert.equal(api.countGraphemes(''), 0);
    assert.equal(api.truncate('x', 1, { unit: 'grapheme' }), 'x');
    assert.equal(capabilityReads, 0, 'no capability lookup before a valid nonempty count or segmentation');
    assert.equal(constructions, 0);
    assert.equal(api.countGraphemes('\r\n\r\nx'), 3);
    assert.equal(constructions, 1, 'ASCII retains the documented capability requirement');
    assert.deepEqual(inputs, [], 'ASCII does not iterate segments');
    const readsAfterSuccess = capabilityReads;

    assert.equal(api.countGraphemes('🇳🇿x'), 2);
    assert.equal(api.truncate('e\u0301xy', 1, { unit: 'grapheme' }), 'e\u0301');
    assert.equal(api.countGraphemes('é'), 1);
    assert.equal(constructions, 1);
    assert.equal(capabilityReads, readsAfterSuccess, 'cached use does not reread the global constructor');
    assert.deepEqual(
      inputs.filter((text) => text.length > 0),
      ['🇳🇿x', 'e\u0301xy', 'é']
    );
  });
});

test('grapheme lifecycle: each initialization uses the segmenter returned by a single capability lookup', () => {
  inFreshApis(async (assert, load) => {
    const Native = Intl.Segmenter;
    let reads = 0;

    Object.defineProperty(Intl, 'Segmenter', {
      configurable: true,
      get() {
        return ++reads === 1 ? Native : undefined;
      }
    });
    const api = await load();

    assert.equal(api.truncate('abc', 3, { unit: 'grapheme' }), 'abc');
    assert.equal(api.countGraphemes(''), 0);
    assert.equal(reads, 0);
    assert.equal(api.countGraphemes('e\u0301'), 1);
    assert.equal(api.truncate('e\u0301xy', 1, { unit: 'grapheme' }), 'e\u0301');
    assert.equal(reads, 1);
  });
});

test('grapheme lifecycle: bounded prefixes close segment iterators without fetching unused suffixes', () => {
  inFreshApis(async (assert, load) => {
    const Native = Intl.Segmenter;
    const runs = [];
    let maxYields = Infinity;

    Intl.Segmenter = class {
      constructor(...args) {
        this.real = new Native(...args);
      }
      segment(text) {
        const nativeSegments = this.real.segment(text);
        const run = { text, yielded: 0, closed: false };

        runs.push(run);

        return {
          *[Symbol.iterator]() {
            try {
              for (const part of nativeSegments) {
                run.yielded++;
                assert.ok(run.yielded <= maxYields, 'must not fetch an unused segment');
                yield part;
              }
            } finally {
              run.closed = true;
            }
          }
        };
      }
    };
    const api = await load();
    const text = 'e\u0301'.repeat(100) + '👩🏽‍💻';

    maxYields = 2;
    assert.equal(api.truncate(text, 2, { unit: 'grapheme' }), 'e\u0301e\u0301');
    assert.deepEqual(
      runs.filter((run) => run.text.length > 0),
      [{ text, yielded: 2, closed: true }]
    );
    assert.ok(runs.every((run) => run.closed));
    runs.length = 0;
    const suffix = '\r\nx'.repeat(40);

    assert.equal(api.truncate(text, 2, { unit: 'grapheme', suffix }), '\r\nx');
    assert.deepEqual(runs, [
      { text, yielded: 2, closed: true },
      { text: suffix, yielded: 2, closed: true }
    ]);
    runs.length = 0;
    maxYields = Infinity;
    assert.equal(api.countGraphemes('e\u0301👩🏽‍💻'), 2);
    assert.deepEqual(runs, [{ text: 'e\u0301👩🏽‍💻', yielded: 2, closed: true }]);
  });
});

test('grapheme lifecycle: segment creation and iteration failures preserve the error and leave later calls usable', () => {
  inFreshApis(async (assert, load) => {
    const Native = Intl.Segmenter;
    let stage;
    let failure;
    let constructions = 0;

    Intl.Segmenter = class {
      constructor(...args) {
        constructions++;
        this.real = new Native(...args);
      }
      segment(text) {
        if (stage === 'segment') throw failure;
        const nativeSegments = this.real.segment(text);

        return {
          [Symbol.iterator]() {
            if (stage === 'iterator') throw failure;
            const iterator = nativeSegments[Symbol.iterator]();
            let steps = 0;

            return {
              next() {
                if (stage === 'next' && steps++ === 1) throw failure;

                return iterator.next();
              }
            };
          }
        };
      }
    };
    const api = await load();

    for (const kind of ['count', 'truncate']) {
      for (const point of ['segment', 'iterator', 'next']) {
        for (const error of [undefined, null, false, 0, new Error(point)]) {
          stage = point;
          failure = error;
          let caught = false;

          try {
            if (kind === 'count') api.countGraphemes('e\u0301xy');
            else api.truncate('e\u0301xy', 2, { unit: 'grapheme' });
          } catch (actual) {
            caught = true;
            assert.equal(actual, error);
          }

          assert.equal(caught, true, `${kind}/${point}`);
          stage = undefined;
          assert.equal(api.countGraphemes('e\u0301xy'), 3);
          assert.equal(api.truncate('e\u0301xy', 1, { unit: 'grapheme' }), 'e\u0301');
          assert.equal(api.countGraphemes('abc'), 3);
        }
      }
    }

    assert.equal(constructions, 1, 'an iteration failure does not replace an initialized segmenter');
  });
});

test('grapheme boundaries: context-sensitive runs and malformed UTF-16 remain call-local', () => {
  inFreshApis(async (assert, load) => {
    const api = await load();
    const cases = [
      ['\r\n', '\r', '\0', '\n'],
      ['\u0600\u0600A\u0308', '\r\n', 'B'],
      ['\u0308\u0301', 'a', '\u0000', '\u0308'],
      ['ᄀ가ᅡᆨᆨ', 'x', '각', 'ᄀ'],
      ['🇦🇧', '🇨🇩', '🇪'],
      ['👩\u0308\u200d💻', 'x'],
      ['\ud800', '\ud800\udc00', '\udc00', 'e\u0301']
    ];

    for (const clusters of [...cases, ...cases.slice().reverse()]) {
      const text = clusters.join('');

      assert.equal(api.countGraphemes(text), clusters.length, JSON.stringify(clusters));
      for (let limit = 1; limit <= clusters.length; limit++) {
        const prefix = api.truncate(text, limit, { unit: 'grapheme' });

        assert.equal(prefix, clusters.slice(0, limit).join(''), `${JSON.stringify(clusters)} @ ${limit}`);
        assert.equal(api.countGraphemes(prefix), limit);
      }
    }

    // Separate calls do not inherit CR or regional-indicator parity from a previous input.
    for (let i = 0; i < 3; i++) {
      assert.equal(api.countGraphemes('\r'), 1);
      assert.equal(api.countGraphemes('\n'), 1);
      assert.equal(api.countGraphemes('🇦'), 1);
      assert.equal(api.countGraphemes('🇧🇨'), 1);
    }
  });
});
