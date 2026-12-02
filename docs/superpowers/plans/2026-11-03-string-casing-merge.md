# String Casing Merge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Make the existing casing capabilities available from `go-strings` without changing their semantics.

**Architecture:** Flat public functions use a distinct internal casing subsystem. Extend the existing generated CommonJS/ESM/browser package and declarations; compile Unicode fallbacks before distributing casing code.

**Tech Stack:** CommonJS JavaScript, TypeScript declarations, Node test runner, esbuild, acorn and regexpu-core.

**Spec:** `../specs/2026-11-03-string-casing-merge-design.md`

## Global Constraints

- Preserve Node >=8 CommonJS, native ESM, ES2017 browser and TypeScript >=4.8 consumer support.
- Add no runtime dependencies; preserve casing behaviour and existing editing contracts.
- Preserve uncommitted foundation changes in both repositories; do not commit unrelated user work.
- `go-strings` owns ongoing development; retain legacy `go-cases` with migration guidance.

## Review Focus

- Older hosts must parse/import casing and receive equivalent Unicode fallback behaviour.
- Root, default and direct imports must share function/constant identity within each format.
- Boxed strings remain accepted for editing and rejected for casing; fragment-array rules stay intact.
- Invalid target/option combinations remain rejected by runtime and declarations.
- Editing-only consumers must exclude casing; casing-only consumers must exclude editing internals.

### Task 1: Source, declarations and algorithm regressions

**Files:** `index.js`, `index.d.ts`, `src/*.js`, `src/*.d.ts`, `src/casing/*.js`, `test/casing-*.test.js`, `test/helpers/casing-contracts.js`, `test/types/consumer.{cts,mts}`.

**Interfaces:** Existing casing API from editable `../[Archived]/go-cases`; produces the same 15 functions and frozen `CASES` exported alongside the 30 editing functions.

- [x] Add composed-workflow and input-contract regressions; run `node --test test/casing-integration.test.js`, expecting missing casing exports.
- [x] Transfer corrected editable source/declarations and algorithm tests; change paths/documentation ownership only.
- [x] Run the focused tests, then source algorithm tests; expect all assertions to pass.

### Task 2: Distribution and consumer integration

**Files:** `scripts/build.js`, `scripts/build-browser.cjs`, `scripts/compile-casing-runtime.js`, `scripts/package-layout.js`, consumer gate scripts, `test/fixtures/`, `package.json`, `package-lock.json`.

**Interfaces:** Consumes Task 1 exports; produces typed flat subpaths, native ESM, compiled CommonJS and browser bundles with notices.

- [x] Add distribution/runtime and tree-shaking regressions; verify failure before integration.
- [x] Transfer Unicode compilation with pinned development dependencies and notices; teach generation about the casing directory and `CASES` constant.
- [x] Extend consumer fixtures to cover all functions/constants without applying editing-specific normalization rules to casing.
- [x] Build, run declaration/import/bundle gates and editing-only/casing-only/mixed/default-object consumers; expect no unrelated retained modules for named/direct imports.

### Task 3: Documentation and transition

**Files:** `scripts/README.template.md`, `scripts/API.template.md`, generated README/API, `MIGRATION.md`, `CHANGELOG.md`, `docs/design.md`, legacy `go-cases` README template/generated README.

**Interfaces:** Documents the complete Task 1 API and Task 2 import paths.

- [x] Integrate casing reference entries and shared rules; document primitive/boxed distinction and whole-string lowercasing versus word conversion.
- [x] Add mixed-operation examples and migration instructions; mark the old repository as the legacy reference.
- [x] Regenerate documents and run executable documentation checks; expect complete reference coverage and passing examples.

### Task 4: Verification and review

**Files:** Existing verification scripts and focused migration regressions.

**Interfaces:** Consumes the complete merged package; produces verified local distribution and review evidence.

- [x] Run `npm test` and `npm run verify`; investigate every failure and retain the existing 100% coverage gate.
- [x] Run browser verification where available; record concrete environment limitations if any.
- [x] Have one fresh reviewer inspect the integration, address material findings and rerun affected gates.
- [x] Report local deliverables and verification without publishing or changing registry state.
