# Design

The [full API reference](API.md) owns the complete public contract; declarations
provide its TypeScript interface and the [README](../README.md) gives the overview
and starting examples. This guide explains internal invariants to preserve when
changing the implementation. The [contributor guide](../CONTRIBUTING.md) owns current workflows.

| Area                                                       | Responsibility and invariants                                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/internal/validation.js`                               | Normalise genuine strings and regexes through captured intrinsics. Validate own dense array entries and observed lengths before allocations/entry reads. Do not invoke custom regex protocols or mutate caller state.                                         |
| `src/internal/scan.js`, `matches.js`                       | Scan full input; advance empty matches safely in Unicode modes. Literal last-search permits overlaps; regex last-search retains the final non-overlapping forward match within the bound. Preserve sticky semantics. Do not retain the non-semantic `d` flag. |
| `src/internal/edit.js`, `stream-edit.js`                   | Select original-input spans; replacements use leftmost-longest non-overlap, removals use interval unions. Stream only when it preserves side effects. Callback/object replacements retain eager match snapshots and per-match conversion.                     |
| `src/replaceMany.js`                                       | Snapshot validated rules before callbacks; equal spans use the earlier rule. Losing callbacks never run and replacements are never rescanned. Zero/singleton fast paths preserve validation and callback contracts.                                           |
| `src/internal/replacement-options.js`                      | Preserve default three-argument callbacks and add metadata only on explicit capture opt-in. Captured `Reflect.apply` avoids unrelated callback property access.                                                                                               |
| `src/internal/truncation.js`, `unicode.js`, `graphemes.js` | Include suffix in the budget, protect surrogate pairs and selected grapheme boundaries, and never cut at unsafe separator boundaries. Segmentation is lazy and capability-checked. The ASCII fast path treats CRLF as one cluster.                            |
| `src/internal/escape-regexp.js`                            | Implement the fallback independently of native availability. Prefer native `RegExp.escape` when available. Preserve lone-surrogate and composition safety.                                                                                                    |

Callback-produced thenables are rejected without invoking arbitrary `then` methods.
Native Promises receive best-effort observation that discards both outcomes without
forwarding fulfillment payloads into another Promise. Deliberately modified
constructor/species behaviour may prevent native chaining. Started asynchronous work
and already-performed callback side effects cannot be cancelled or rolled back.

CommonJS source and `index.d.ts` are authoritative. `scripts/build.js` generates
the complete `package/` tree, including native ESM and legacy function wrappers, validates it in a fresh process, then replaces the prior distribution.
Generation failures preserve the old directory; failed replacement restores it.
If restoration fails, the error identifies a sibling backup to restore manually.
Do not delete a reported backup before recovering it. Cleanup errors preserve the
original failure. Build failure tests inject filesystem faults in disposable copies.

CommonJS and ESM are distinct module instances. Imports do not patch globals or start
external work; lazy local caches remain internal. Type declarations alias shared
contracts instead of defining a second API.

Package verification packs with lifecycle hooks disabled, installs into a clean
offline consumer, compares every installed byte with its source, then checks imports,
behaviour and declarations. The allowlist excludes development material.

Revisit coupled behaviour when changing scanners, coercion order, callbacks, types,
exports, generation or supported engines. Regression tests and fresh checks establish
the current state. See [test coverage](test-coverage.md) and [performance](performance.md).

## Casing subsystem

Public casing functions live alongside editing functions in `src/`; private word scanning, rendering, options and validation live in `src/casing/`. These modules preserve their original primitive-string/fragment contracts independently of search/edit validation. [`CASES`](API.md#cases) is frozen; the root namespace remains extensible.

`scripts/compile-casing-runtime.js` preserves native Unicode regexes when supported and generates Unicode 16 property/dotAll fallbacks for older hosts. The CommonJS, native ESM and UMD distributions use this compiler and retain third-party notices. Do not replace it with plain file copying. Named/direct consumer bundle checks independently exercise editing, casing and mixed workflows; default-object bundle size is measured separately.
