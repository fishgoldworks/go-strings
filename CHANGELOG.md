# Changelog

## Unreleased

Changes for 1.0.0, compared with the published 0.0.1 package. See
[Migration notes](MIGRATION.md) before upgrading a locally repaired or vendored copy.

### Breaking changes

- Consolidated 30 string-searching/editing functions and 15 casing functions, plus
  the frozen [`CASES`](docs/API.md#cases) object. Broader validation, random-string and character-classification
  helpers from the old source are not exported. The migration guide lists replacements
  and areas requiring application-specific code.
- Required Node.js 8.0.0 or later for CommonJS. Native ESM requires 12.17+ on
  the 12.x line, or 13.7+. Added declarations requiring TypeScript 4.8 or later.
- Enforced explicit string, target, position and option contracts. Rejected
  asynchronous replacement callbacks; replacement values use `String(value)`.
- Defined full-input regex matching, empty-match progression, overlap priorities
  and safe truncation boundaries. [`escapeRegExp`](docs/API.md#escaperegexpstr) follows native `RegExp.escape`
  output or its local fallback, which differs from the old escape spelling.

### Added

- Merged Unicode-aware case conversion, detection and word splitting from `go-cases`,
  preserving options, input validation and old-runtime Unicode fallbacks. The package
  includes [third-party notices](THIRD-PARTY-NOTICES.md) for the generated fallbacks.

- Added [`replaceRange`](docs/API.md#replacerangestr-fromindex-toindex-replacement), [`splitOnce`](docs/API.md#splitoncestr-target-fromindex), [`splitLast`](docs/API.md#splitlaststr-target-fromindex), [`removePrefix`](docs/API.md#removeprefixstr-prefix), [`removeSuffix`](docs/API.md#removesuffixstr-suffix),
  [`countGraphemes`](docs/API.md#countgraphemesstr) and ordered-rule [`replaceMany`](docs/API.md#replacemanystr-rules-positionoroptions).
- Added suffix, grapheme and separator options for truncation, and optional
  capture metadata for pattern replacement callbacks.
- Added native ESM, focused function imports, TypeScript declarations and
  standalone readable/minified UMD bundles with source maps.

### Fixed

- Repaired the package entry point and removed missing helper-module references
  that prevented the published package from loading.
- Corrected regex bounds, state preservation, empty matches, multi-target edits,
  callback receivers and per-match object conversion, including browser host values.

### Documentation

- Documented every public function, supported imports, current validation rules,
  runtime requirements and browser usage with executable examples.
- Replaced internal-draft migration notes with guidance against the published package.

### Maintenance

- Distributed the current library under MIT; the historical 0.0.1 archive retains
  its original licence files and metadata.
- Kept the runtime dependency-free and verified generated output, installed
  consumers, browser bundles, declarations and build recovery.

## 0.0.1 — 2022-08-03

### Added

- Published the initial npm package. The date above is in New Zealand time
  (registry timestamp: 2022-08-02T23:42:15.755Z).

The archive's root entry references absent `src/Functions`, and its included
`src/Strings.js` references helper modules that were not packaged. It includes
neither TypeScript declarations nor a standalone browser bundle.
