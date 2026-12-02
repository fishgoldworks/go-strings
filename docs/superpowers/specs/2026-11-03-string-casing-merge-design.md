# String casing consolidation

Approved direction: the conversation on 3 November 2026 and the user's instruction to implement it.

`go-strings` becomes the canonical package for string searching, editing, measuring and casing. Expose the existing 15 casing functions and frozen `CASES` object through flat root exports, default imports and typed function subpaths. Keep the casing tokenizer, validation and rendering separate from search/edit internals.

Preserve all existing editing and casing behaviour: primitive-only casing inputs, supported fragment arrays, punctuation preservation, explicit normalization, acronym/digit boundaries, detection ambiguity, locale mappings, option validation and errors. Preserve Node >=8 CommonJS support, native ESM, ES2017 browser bundles and TypeScript >=4.8 consumer support. Add no runtime dependencies. Preserve Unicode fallback compilation and third-party notices.

Alternatives considered: separate `go-string-cases` improves naming but retains two user-facing packages; re-exporting a canonical external casing package retains dependency and release coordination. Consolidating ownership gives the approved single-package API and shared versioning. Existing `go-cases` files remain available under workspace path `[Archived]/go-cases` as a legacy reference with migration guidance; no registry publication, deprecation, deletion or compatibility wrapper is authorized or needed for this local integration.

Verification covers transferred algorithm regressions, composed editing/casing workflows, input contract distinctions, all import formats and aliases, TypeScript target-specific options, old-runtime fallback behaviour, browser bundles and editing-only/casing-only/mixed tree shaking. Build and verify fresh distribution bytes rather than copying retained output.
