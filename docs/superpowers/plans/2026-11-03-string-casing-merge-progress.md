# Execution ledger — 2026-11-03-string-casing-merge.md

- Baseline: `npm test` passed, 1004 tests, 0 failures.
- Workspace decision: preserve substantial uncommitted implementations in the existing checkouts; no resets, unrelated commits or new checkout from old HEAD.
- Execution decision: implement the approved design directly; no additional product decision is required.
- Source ownership: go-strings is canonical; go-cases remains a frozen migration reference. No registry actions.
- Pre-flight: source exports feed package generation, declarations, documentation and consumer gates. `CASES` adds the first constant to the previous all-function inventory; all inventory checks must account for it explicitly.

- Task 1 RED: composed/input/dispatch integration tests failed for absent casing exports. Transferred editable algorithms and 33 algorithm test files; helper directory isolated as src/casing.
- Task 1 expected-value correction: original source confirms preserved punctuation still allows following word capitalization (user.Email). Corrected the test oracle, retained algorithm unchanged.
- Task 2 RED: old distribution lacks casing exports and subpaths. Build integration now includes Unicode fallback compilation, notices and the separate casing helper directory.

- Tasks 1–3 complete: 15 casing functions plus frozen CASES; 33 transferred algorithm test files; generated native ESM/CJS/UMD, declarations, Unicode 16 fallbacks and notices; complete documentation and migration banner.
- Source suite: 3653/3653 passed; line/branch/function coverage 100%.
- Runtime minimums: same tarball passed actual Node 8.0.0 CommonJS and Node 12.17.0 CommonJS/native ESM consumer contracts, including compiled TypeScript.
- TypeScript minimum: 4.8.4 passed 213 required rejection checks; current 5.8.3 passed 313.
- Fresh reviewer found one documentation-type alias resolution issue. Regression reproduced TS2307, manifest-based export resolution fixed it, targeted regression passed. No other material findings; reviewer confirmed equivalent algorithm ASTs and 32 declaration statements.
- Tree-shaking baseline: editing root/direct 2669 bytes unchanged and no casing modules; casing 104628 bytes, mixed 105257 bytes, default-object 138907 bytes (esbuild 0.25.12, minified, uncompressed). Unicode compatibility ranges account for casing payload.

- Task 4 complete: final retained candidate passed npm run verify:all, including lint, formatting, executable documentation, 100% source coverage, declarations, recovery/artifact checks, clean tarball installation, selected mutation probes, all seven bundle consumers, Chromium/Firefox/WebKit UMD checks and native Chromium ESM/host-capability checks.
- Final archive: artifacts/go-strings-1.0.0.tgz; SHA-256 417f2f7f494502a0fcb01dbf104445dac50b7c55a184c3beab1589cb02697201. Repeated actual Node 8.0.0 and Node 12.17.0 consumer checks against this exact final hash; both passed.
- Legacy README generation freshness passed. Existing uncommitted foundation work preserved. No registry writes, Git commits, branch integration or publication performed.

- User-authorized archival on 3 November 2026: moved the complete go-cases repository to [Archived]/go-cases. Verified all 7,153 files by relative path and size, selected SHA-256 hashes, unchanged Git HEAD and identical tracked/untracked change summaries. Updated the shared library-status entry and local archive links without advancing review stages.

## Post-merge consistency review — 3 November 2026

- Scope: public runtime API, all declarations/helper types, documentation and regression/verification coverage; preserve existing behaviours and accepted type imports.
- Baseline: fresh npm test passed 3653 tests. Independent API/type and consumer-documentation audits performed without changing shared source.
- Runtime/type inventory: 45 functions, frozen 12-member CASES, and 30 exported helper types; all type names are referenced in the API documentation. All 46 CJS/ESM focused/default/root aliases and target-specific casing overload controls passed independent probes.
- Falsified finding: OptionName and SupportedOptions were already importable from archived go-cases. Preserved them, documented them and added positive namespace/named-import compatibility fixtures instead of removing accepted declarations.
- Corrected docs: qualified boxed-string acceptance to search/edit, made the rules example TypeScript 4.8-compatible and marked satisfies as 4.9+, stated the casing migration compiler-floor change, removed stale additive/now locale prose and reduced casing imports to used bindings (including CASES referenced by displayed expectations).
- Documentation validation regressions: missing/wrong constant rows, missing checked results and skipped public-constant JSDoc all failed before fixes and pass afterward. Every function/constant now has a checked reference example; all constant member values must agree with runtime.
- Compiler compatibility regression: a deliberately ill-typed selected-package README incorrectly passed the old runner; it now fails with TS2322. Selected-compiler checks compile exact documentation without fixture syntax rewriting. TypeScript 4.8.4 passed 215 required rejections and all 5 actual TypeScript examples; pinned 5.8.3 passed 316 rejections.
- Focused verification: 3653 runtime tests, all 16 documentation controls and 125 executable blocks / 761 displayed-result checks passed. Full installed-candidate and browser gate pending final result below.
- Extended JSDoc review found four TS2835 errors in generated casing helpers: relative typedef imports omitted .mjs. Broadened the existing JSDoc build regression to those helpers, observed the four failures, updated generation and confirmed the regression passes. No runtime algorithms or existing accepted type imports changed.
- Final post-merge result: npm run verify:all passed against the refreshed 287-file archive, SHA-256 7ba34d173d74d872a1ecda86402604c985d9f8bb34edffc37f7abaebe0e711b9. Source: 3653 tests and 100% lines/branches/functions. All 16 documentation controls, 125 blocks / 761 displayed results, 316 pinned-compiler rejections, 39 selected mutation faults and three browser engines passed. Two existing Windows file-symlink recovery tests remain unavailable because Developer Mode / symlink privilege is absent.
- The exact final archive also passed Node 8.0.0 CommonJS and Node 12.17.0 CommonJS/native ESM consumer contracts. A fresh installation passed TypeScript 4.8.4 with 215 required rejection cases and all 5 unmodified TypeScript examples in both exact-optional modes.
- Shared tracker updated for the merged target: Stage 2 (API/contracts reviewed; implementation, tests and docs ready). Broader/progressive milestones are reopened for the changed package; prior independent subsystem evidence is retained. Manual review, remaining merged-package focused review and required hosted/platform release checks are not claimed complete.

## Stage 3 and Stage 4 continuation — 3 November 2026

- Completed the broad assessment and all applicable focused areas. The cumulative [review ledger](../../../reviews/REVIEW-LEDGER.md) owns findings, source/candidate identity, evidence and limitations. Current milestone: Stage 4, awaiting manual review.
- Fixed development minimatch advisory with a targeted 11.0.4 override; fresh npm audit reports zero advisories. Repaired packing to validate a fresh staged archive before replacing an existing candidate, rejected empty explicit tarball selections, executed root lifecycle guards in disposable required controls and moved the TypeScript CI matrix onto the shared verified archive.
- Added 12 casing benchmark workloads with fixed expected-output regression checks. Independent runtime/effects/optional-capability source review found no confirmed mismatch. A completed Standard security scan found no reportable vulnerability, preserving its original snapshot and recording subsequent tooling changes separately.
- Full local verify:all passed against the unchanged 287-file archive, SHA-256 7ba34d173d74d872a1ecda86402604c985d9f8bb34edffc37f7abaebe0e711b9. Actual Node 8.0.0 / 12.17.0, installed TypeScript 4.8.4 / 5.8.3, additional strict native TypeScript 7.0.2 CLI consumers and all three browser engines passed. A clean dependency-script-disabled npm ci/lint/build reproduced every consumer byte.
- Maintainer docs now qualify boxed-string claims and explain pack/lifecycle/performance checks. No runtime/declaration/API change, commit, push or publication. Stage 5 manual review, hosted release-platform execution and two unavailable Windows file-symlink cases remain separate gates.
