# Test coverage

Commands in `package.json` own verification composition and thresholds. Runtime tests
use Node's test/assert modules. Fixtures live in `test/fixtures/`: `public-cases.json` covers search/edit functions and
`casing-cases.json` covers casing. `all-cases.js` combines their 45 callable entries;
the root inventory must match those functions plus the separately checked frozen [`CASES`](API.md#cases) object.
Editing-only normalization matrices deliberately keep boxed-string rules separate from casing.

| Suite                                                                                                                                 | Contract partitions                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `scenarios-contract.test.js`, `array-validation.test.js`                                                                              | Branding, proxies and realms, numeric bounds, dense targets/rules/options, validation before early returns or effects    |
| `scenarios-regex.test.js`, `regex-indices.test.js`                                                                                    | Flags and context, sticky/Unicode starts, empty progression, backward bounds, state isolation and unused indices         |
| `scenarios-editing.test.js`, `replacement-contracts.test.js`, `callback-singleton-contracts.test.js`, `replacement-lifecycle.test.js` | Callback arity/receiver/coordinates, coercion/errors/thenables, metadata, snapshots, priorities, overlaps and fast paths |
| `scenarios-unicode.test.js`, `text-utilities.test.js`, `truncate.options.test.js`                                                     | Graphemes, suffixes, whitespace/separators, malformed UTF-16, escaping and absent capabilities                           |
| `scenarios-properties.test.js`, other property suites                                                                                 | Exhaustive bounded literal/range domains and fixed-seed truncation/replacement rules                                     |
| `casing-*.test.js`                                                                                                                    | Letter/word conversion, Unicode, locale and acronym policies, detection, fragment arrays and target-specific validation  |
| `scenarios-interop.test.js`, `public-imports.test.js`, `esm-contract.test.js`                                                         | Aliases, CommonJS/ESM parity, isolated feature absence and termination                                                   |
| `intrinsic-safety.test.js`, `performance-regressions.test.js`                                                                         | Captured built-ins, lazy conversions and deterministic allocation/iteration guards                                       |

API, validation, core and regression suites retain fixed expected cases.
`scenario-oracles.js` imports no production code. Literal search enumerates positions,
removal uses a character mask, replacement selects winners by input position, and
truncation fully segments input/suffix. Regex and grapheme references still share
engine primitives; fixed expected cases complement them. Bounded domains and seeds
are defined in tests and reported on failure.

Mutation checking requires one selected original probe to pass without skips/TODOs,
changes one source fragment in a disposable copy, and requires that same test to fail
with a structured Node `ERR_ASSERTION` cause. The module must load successfully before
each probe. Printed assertion-like text, import failures, missing/duplicate probes,
cancellations and runner-level timeouts do not count. Nontermination probes assert on
their own bounded child processes; escaping probes force the fallback. This is a
curated fault set, not a comprehensive mutation score. It is included in `verify` and
remains independently runnable. `scripts/test-infrastructure.js` exercises the actual
CLI with positive and negative fault fixtures as part of `test:tooling`.

The runtime documentation test checks links, public entries, every constant member/value,
per-entry checked examples, annotation syntax and inventory without spawning example processes.
Public constant JSDoc examples are collected and executed alongside function examples. Every example is still executed in
`test:docs` and against the installed candidate in `test:package`, including completion
markers and per-annotation coverage. This separation avoids charging the entire
multi-example integration run to one 15-second runtime-test file; no runtime test
deadline or example-process timeout has been increased.

Declaration fixtures cover positive inference and expected errors in all configured
resolution modes, including installed consumers. Compiler compatibility runs also compile
the actual documentation examples without rewriting them, using the selected compiler.
A controlled bad-documentation candidate proves that this gate rejects type errors. Exact tarball inventory and byte
comparison prevent local source files from hiding missing/stale payloads. The installed
scenario fixture exercises advanced CJS/ESM behavior after offline installation.

Build tests validate JSDoc type references across public entries and casing helpers in
CommonJS and generated ESM, plus staging, smoke failures, replacement/rollback/cleanup, first builds,
stale output and read-only checks. CI regenerates documentation and ESM and rejects
drift. Chromium loads actual native ESM through offline blob URLs and compares native
escaping. The esbuild integration gate exercises real consumer tree-shaking and is required
by both `verify` and `verify:all`; only the actual browser run is additional in `verify:all`.

Coverage applies to maintained CommonJS, not separate full ESM/browser instrumentation.
Finite tests cannot prove every regex, Unicode version, proxy, callback effect, memory
limit or browser. CI configuration is not evidence that a job ran; record actual
commands and environments with each release review.

## Standalone browser distribution

`npm run build` produces readable/minified UMD files and source maps in `package/dist/`.
`npm run test:artifacts` checks their CommonJS, AMD and browser-global loaders.
Install pinned engines with `npx playwright install chromium firefox webkit`, then run
`npm run test:browser -- --tarball /path/to/package.tgz` for the installed browser matrix.
`verify:all` reuses its exact candidate for Chromium, Firefox and WebKit and executes
the script-tag README example. Existing native-module and other consumer checks remain in place.
