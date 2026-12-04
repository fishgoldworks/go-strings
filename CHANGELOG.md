# Changelog

## 1.0.0

First official release.

- Search, count, split and edit literal and regular-expression matches. Edit
  explicit ranges and apply [ordered replacement rules](docs/API.md#replacemanystr-rules-positionoroptions)
  with optional capture metadata for callbacks.
- Convert and detect Unicode-aware casing, split words and use the frozen
  [`CASES`](docs/API.md#cases) object. The distribution includes Unicode property
  fallbacks for older runtimes.
- Truncate text with a suffix and optional word or separator boundaries, count
  [grapheme clusters](docs/API.md#countgraphemesstr), and
  [escape literal text for regular expressions](docs/API.md#escaperegexpstr).
- Import from the root or individual functions using CommonJS or native ES
  modules. CommonJS supports Node.js 8.0.0 and later. Native ESM supports Node.js
  12.17+ in the 12.x line or 13.7+. Declarations support TypeScript 4.8 and later.
- Load readable or minified UMD bundles through the `goStrings` browser global.
  Both bundles include source maps.
- Use the library under the MIT licence with no runtime dependencies. See the
  [third-party notices](THIRD-PARTY-NOTICES.md) for the generated fallbacks.
