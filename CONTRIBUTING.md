# Contributing

Use the primary contributor version pinned in [`.nvmrc`](.nvmrc). CI also checks Node.js 22.16.0.

Use Node.js 22.16.0 or newer and run `npm ci` before full verification. CommonJS consumers need Node.js 8.0.0 or newer; native ESM support starts at Node.js 12.17+ in the 12.x line and 13.7+. The configured CI matrix is not evidence that those hosts have run for this candidate. The TypeScript version pinned in `package.json` is used for declaration checks and ESM declaration generation. The main test suite and coverage validate documentation structure and annotation syntax, so they still require the pinned TypeScript development dependency. Executable documentation examples run in `test:docs` and installed-package verification, not inside the runtime suite's per-file deadline. The installed library itself has no runtime dependencies.

| Command                  | Responsibility                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`          | Generate documentation; stage, validate and replace the complete consumer package                                             |
| `npm run docs`           | Regenerate README and full API reference from templates, package metadata and public exports                                  |
| `npm test`               | Runtime, regression, structural documentation and property tests                                                              |
| `npm run test:docs`      | Read-only freshness of both documents, navigation, generator tests and executable examples                                    |
| `npm run test:tooling`   | Browser transport, runtime argument handling, mutation/benchmark runners and coverage inventory controls                      |
| `npm run test:release`   | Candidate routing, packing and lifecycle failure controls                                                                     |
| `npm run test:types`     | Strict positive/negative consumers in NodeNext, Node16, CommonJS/Node10 and ESNext/Bundler modes                              |
| `npm run test:build`     | Filesystem failure, rollback, cleanup and successful build checks                                                             |
| `npm run test:artifacts` | Exact generated-file freshness and real ESM loader/behaviour checks                                                           |
| `npm run test:package`   | Real tarball inventory, offline installation, byte integrity, imports and installed declarations                              |
| `npm run test:mutations` | Curated faults in disposable copies; one baseline probe must pass; module-load failures and non-assertion errors are rejected |
| `npm run coverage`       | Same runtime suite with the configured production coverage thresholds                                                         |
| `npm run verify`         | Complete standard non-browser gate, including build and mutation checks                                                       |
| `npm run verify:all`     | Standard gate plus Chromium/Firefox/WebKit bundles and native Chromium integration                                            |

`npm run pack:package` builds and packs `package/` into `artifacts/`. Packing validates a fresh staged archive before replacing the previous candidate; dry runs, malformed output and npm failures fail without reusing the old archive. `verify` builds and packs one candidate, then passes it to installed-package and real tree-shaking checks; `verify:all` also runs the browser checks against an installation of that same tarball. Pass `--tarball <path>` after the npm argument separator to verify an existing candidate against its built output. CI can also set `GO_STRINGS_TARBALL`. If both selectors are present, they must resolve to the same path. The verifier checks the archive's digest around the installed checks and reports the verified SHA-256. The source manifest is private; root packing and publication hooks fail with guidance and are exercised in disposable fixtures. The generated manifest contains no development dependencies or lifecycle scripts. A passing suite or full branch coverage is not a proof over every input. Maintainer guidance and test-domain details are in [the source repository](https://github.com/fishgoldworks/go-strings/tree/master/docs).

## Browser and bundler checks

Install the pinned Playwright engines with `npx playwright install chromium firefox webkit`;
on Linux use `npx playwright install --with-deps chromium firefox webkit`. Missing
engines fail `verify:all`. `test:browser` runs meaningful contracts, local/iframe host
values and the packaged README script example against both readable and minified
bundles in Chromium, Firefox and WebKit. CommonJS/AMD/global loader and source-map
checks are also included. The exact-version CDN prefix is mapped to the candidate's
local bytes, and external requests are blocked; this does not prove CDN publication.

The additional native ESM checks use Playwright Chromium by default; set `CHROMIUM_PATH` to select another executable with native `RegExp.escape` for the independent escaping oracle. The runner uses local DevTools and offline native ESM blobs, remapping import specifiers without changing algorithms. It checks public aliases, optional-capability absence and exact escaping output. The DevTools runner bounds startup and connection waits, rejects pending requests on disconnection, closes targets after failed attachment/evaluation, and waits for child-process closure before profile cleanup. Teardown is idempotent; a process that cannot be reaped is an explicit failure. The browser sandbox stays enabled unless an isolated root container explicitly sets `CHROMIUM_NO_SANDBOX=1`.

`npm run test:tree-shaking` performs a real esbuild integration check for root/direct imports, unused-helper exclusion and executable browser-targeted output. The esbuild version in [the package manifest](package.json) is a pinned development dependency installed by `npm ci`. Both standard gates check an installation of the exact candidate tarball; `--package /path/to/installed/go-strings` selects an existing installation for a focused check. Missing tooling or a missing selected package fails. `npm run test:differential -- --baseline /path/to/previous/go-strings` requires an independently preserved compatible baseline and is also a separate check.

The npm package contains runtime modules, declarations, metadata, README, full API reference, changelog and licence. Other maintainer documentation, tests, fixtures, scripts and benchmarks stay in the source repository.

## Local tarball installation

Run `npm ci` and `npm run pack:package` from the repository. Verify the candidate with `npm run verify:all -- --tarball /path/to/go-strings-VERSION.tgz`. Install it in a separate consumer with `npm install /path/to/go-strings-VERSION.tgz`, replacing VERSION with the configured package version.

CI records the packed tarball's SHA-256, checks it again before uploading, and compares the downloaded archive with that digest before either consumer matrix installs it.

On Windows, the two build tests that create file symlinks require Developer Mode or the **Create symbolic links** privilege. Without it, they report explicit skips; the remaining build checks still run. Run those cases on a capable host before claiming complete filesystem validation. Keep review logs and transient evidence outside the library. Record current release status in the shared `Libs/library-status.md` tracker. Maintained source, tests, tooling and documentation remain checked.

## Older-runtime verification

`npm run test:runtime -- --node /path/to/node --tarball /path/to/go-strings-VERSION.tgz` installs the supplied tarball offline and exercises root and all legacy CommonJS subpaths plus compiled TypeScript. Add `--esm` for native default/named and direct ESM imports. Missing supplied tarballs fail. Reuse one tarball across runtime versions; the runner reports its SHA-256 and requires completion markers after asynchronous checks. With no arguments it checks both formats on the current Node. CI passes one built tarball to its Node 8.0.0, 8.17, 10, 12.17, 13.7, 14, 16 and current consumer jobs. The runtime contract fixtures use syntax available in Node 8; modern tooling stays separate. CI configuration is the intended compatibility matrix, not evidence that every listed host was executed in a local review; record the exact host versions that actually ran.

`package/` is complete and ignored. Install or link this built directory, or install its tarball; the private repository root is for development. Root function wrappers, expanded export maps and declaration mappings are generated from the public CommonJS inventory.

## Performance

`npm run benchmark` runs warmed workloads with correctness checks outside timed loops. Supply `--baseline /path/to/previous/go-strings` for comparisons and `--output /temporary/path/benchmark.json` to keep measurements outside the checkout. Results include environment details and samples; they are observations, not universal speed guarantees. See [Performance](docs/performance.md) for methodology and limitations.

## Documentation and format ownership

Edit `scripts/README.template.md` for overview prose and `scripts/API.template.md` for detailed entries, then run `npm run docs`. Maintain runtime code in `src/`, fixtures in `test/fixtures/`, benchmark workloads in `benchmarks/` and tooling in `scripts/`.

When changing the pinned Unicode fallback tooling, refresh `THIRD-PARTY-NOTICES.md` from `scripts/compile-casing-runtime.js` and rebuild. The build checks that the source notice matches the notice shipped with the fallback data.

Keep the maintained `scripts/lib/check-library-readme.cjs` copy identical to `Projects/Instructions/check-library-readme.cjs` when refreshing shared guidance. `test:docs` checks the source repository, template and generated README. `test:package` checks the README and ownership metadata installed from the candidate, alongside the library's inventory, import, licence, declaration and executable-example checks.

Task recipes belong in Common tasks immediately after Usage. Maintain one Task/API navigation row per recipe and link API names to their detailed reference entries. Behaviour explains the rules and links to the recipes. API group links are generated from the same headings as the summary tables.

The former `docs/development.md` guide remains a compatibility page with its original section anchors. Its links lead to this guide, preserving existing contributor bookmarks while keeping the procedures here. Contributor and agent guides stay in the source repository. Packaged READMEs link to the repository copy of this guide.

CommonJS, native ESM and standalone UMD remain the supported formats. TypeScript owns declarations and consumer checks. Pinned esbuild builds both browser bundles and validates consumer tree-shaking; identifier/whitespace minification deliberately leaves syntax folding disabled to preserve HTMLDDA and observable property-access behaviour. Playwright runs the three-engine bundle matrix; the additional native ESM/escaping gate uses Node's built-in WebSocket with Chromium. Keep these distinct checks when changing tooling.

## Build recovery

`npm run build` stages and validates the complete consumer tree before replacing `package/`. If replacement fails, it restores the previous distribution; failures during restoration or cleanup report the retained backup path. Preserve that backup while resolving the filesystem error, then rerun the build. `npm run test:artifacts` verifies the generated inventory, file contents and loader behaviour. Freshness checks reject symbolic links (including a linked package root) instead of following them or relying on file counts. The staged smoke process must reach its completion marker as well as exit successfully before the previous distribution is replaced.

`npm run test:package` performs that read-only freshness check before packing or installing its candidate; a stale source/distribution pair cannot validate itself merely by agreeing with an old tarball. Run `npm run build` to refresh `package/`. Building does not refresh `artifacts/`; use `npm run pack:package` to create a tarball from the current build, and verify that exact candidate before distribution.

Public source comments and `index.d.ts` comments describe the same call contracts. Generated ESM source/declarations receive these tooltips during the build. Do not edit generated `package/` files directly.

## Coverage inventory

`npm run coverage` uses the ordinary runtime suite with native TAP coverage and the existing 100% line, branch and function thresholds. After a successful run, `scripts/coverage-inventory.js` compares the reported files with `index.js` and every maintained JavaScript module under `src/`. Missing reports or unmeasured modules fail the command. Nested `temp` and `.tmp` experiment directories remain excluded. The normal tooling gate exercises unloaded-module rejection and valid nested-module controls through the real CLI.

## Retained tooling layout

Existing runner regression files remain beside their owners under `scripts/`. Several fixtures copy those owners into isolated checkouts or intercept their module boundaries. Keeping those fixtures together preserves their tested paths and avoids a broad relocation while reviewing verification behaviour. `test:tooling` and `test:release` select these suites explicitly, and both run in the normal verification gate. Runtime discovery selects only top-level `test/*.test.js` files, so tooling suites remain separate. New coverage regressions live under `test/tooling/`. Scripts and tooling tests stay outside the consumer package allowlist.

The existing `scripts/pack.js` and `scripts/guard-publish.js` retain their established CLI paths and isolated lifecycle fixtures. Their shared responsibilities are exposed through `pack:package`, `prepack` and `prepublishOnly`, with failure controls in `test:release`. Browser fixtures remain with the browser contract and driver helpers they share under `scripts/`; `test:browser` selects them explicitly. These scoped layout exceptions preserve useful verification with the current owners and do not alter the consumer package.

## Executable style checks

`npm run lint` enforces recommended JavaScript and TypeScript rules with zero warnings; `npm run format:check` checks handwritten code, declarations, fixtures, maintained nested JSON, YAML, Markdown and CI. Generated package output and historical Markdown are excluded. Sparse arrays, unused inferred-type fixture bindings and callback `this` aliases are intentional test cases. The editing declarations intentionally accept boxed `String` values, exclude `Function` values, and use `{}` to describe non-nullish replacement inputs; casing accepts primitive strings and, for word conversions, dense string fragments. Scoped rule exceptions preserve those contracts. The ASCII detector and segment-count loop have local documented exceptions. The contributor engine remains unchanged; installed consumers retain Node.js 8.0.0 support.

The pinned upstream `eslint-plugin-jsdoc` and `@stylistic/eslint-plugin` enforce a blank line before each documented unit and between setup, completed blocks and final returns. Conditional returns use braced blocks. Keep related declarations and assertions together, and separate independent test cases and operations during review.

`npm run format` runs Prettier, then the complete lint configuration with automatic fixes restricted to the two selected spacing rules, then a read-only Prettier check. The formatter is rooted at the checkout and accepts no arguments. It reports remaining errors and warnings and fails when any remain. Use `npm run lint:fix` for broader fixes. The narrow rule adapter preserves next-line directive targets and refuses line-changing fixes inside counted coverage spans. The externally maintained README checker keeps its exact canonical bytes and correctness lint, with only these local readability rules excluded.

`test/tooling/readability.test.mjs` checks JavaScript/TypeScript/declaration scopes, trailing comments, directive attachment, excluded generated files, unrelated fixable errors and stability across two formatting cycles. Dedicated API test filenames retain the exact source stem, such as `lowerCase.examples.test.js` and `truncate.options.test.js`; shared scenario suites keep descriptive names. The retained tooling-layout exception above continues to protect existing isolated-runner fixtures.

## Verification failure reporting

The standard gate includes `test:tooling` and `test:release`; these deterministic transport/runner tests do not require a browser or esbuild. Actual Chromium and bundler execution are separate integration checks and cannot be replaced by the controlled peers in those tests.

Documentation example subprocesses must exit successfully **and** emit their completion marker after the displayed-result assertions. An early `process.exit(0)` is not a passing example. This check, like the build smoke marker, detects accidental incomplete execution; it is not a sandbox for hostile example code.

The 15-second main-test deadline remains unchanged. The main documentation test checks API coverage, local links, annotation syntax, and example inventory without spawning example processes. Full example execution remains mandatory in `test:docs` and `test:package`; neither gate is replaced by the structural check. Record any cancellation and environment; do not treat a timeout override as proof that the unmodified gate passed.

## Result annotations in examples

Document expected values with a real `// => expression` line comment after an
expression, a single-binding variable statement, or a return statement. String,
template, regex and block-comment text containing that marker is not an annotation.
The checker preserves return values, evaluates the original expression once per
execution, and composes nested annotations without discarding inner checks.

Use local Prettier ignore markers on example fences to preserve the shared
column for related result annotations. Use an ignore range when the browser
example marker and its fence need to stay together.

Every annotation must execute at least once before the example's completion marker.
Repeated execution checks every result, but counts as one covered annotation; it
cannot compensate for an unexecuted annotation elsewhere. Keep asynchronous examples
out of this synchronous result-annotation format. `// => throws TypeError` (or another
named error class) explicitly catches and checks the documented failure so later
examples can continue. This instrumentation validates trusted project examples, not
hostile code. Node and browser example runners enforce the same per-annotation rule.

## Consumer TypeScript compatibility

The consumer minimum is TypeScript 4.8 (verified with 4.8.4). Keep the pinned development compiler for builds and the complete modern module checks. `node scripts/test-types-compat.js --compiler /path/to/typescript/lib/tsc.js --package /path/to/built-or-installed-package` reuses the existing inference and rejected-call fixtures with strict declaration checking, then compiles the unmodified documented TypeScript examples with that same compiler. The type gate includes a deliberately ill-typed documentation candidate to verify rejection. Older compilers use `.ts` fixture copies and equivalent type-import syntax; the runner independently requires every negative assertion to produce a diagnostic. Pre-4.9 compilers use a generic identity constraint for `satisfies` fixtures, preserving the inferred result and contextual parameter types. `npm run test:types` also checks emitted consumers and option-specific controls. The TypeScript CI job tests the exact packed consumer with TypeScript 4.8.4, the Bundler minimum 5.0.2, and the pinned 5.8.3 compiler.

## Local experiments

Keep local experiments in directories named `temp` or `.tmp` at any depth, including
`src/temp/`. Git, formatting, linting and source coverage exclude these directories;
runtime tests discover only maintained top-level `test/*.test.js` files. The build
uses explicit source directories and the public export inventory, so unused nested
experiments are not copied or packaged. Do not import experiments from maintained
source. Builds and cleanup preserve these directories.
