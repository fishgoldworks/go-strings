# Migration notes

## From 0.0.1 to 1.0.0

The published 0.0.1 archive cannot be loaded as supplied: its root entry requires
missing `src/Functions`, and `src/Strings.js` requires missing `Types`, `Objects`,
`Arrays` and `Numbers` modules. This guide also covers applications that repaired
those paths locally or copied the older source. It does not assume those private
repairs behaved identically.

- [Install 1.0.0 and switch to supported imports](#install-and-import).
- [Replace helpers outside the current API](#replace-helpers-outside-the-current-api).
- [Check positions, targets and replacement callbacks](#check-positions-targets-and-replacement-callbacks).
- [Check Unicode boundaries and escaped output](#check-unicode-and-escaped-output).

### Install and import

Upgrade to `go-strings@1.0.0`. CommonJS requires Node.js 8.0.0 or later; native ESM
requires 12.17+ within 12.x or 13.7+. Declarations require TypeScript 4.8 or later;
Bundler resolution requires TypeScript 5.0 or later. Grapheme operations require
`Intl.Segmenter` when segmentation is needed.

Use the package root or a focused function import. The old `go-strings/src/Strings`
path remains an alias of the current root API. Internal modules are not public exports.

<!-- prettier-ignore -->
```javascript
const strings = require('go-strings');
const count = require('go-strings/count');

count('one two one', 'one');   // => 2
strings.contains('abc', /b/);  // => true
```

### Replace helpers outside the current API

The current library exposes 45 documented functions and the [`CASES`](docs/API.md#cases) constant. See the [API summary](README.md#api-summary). The old
source contained additional helpers and constants; their presence in that source
does not make them exports of 1.0.0.

| Old source member                                                                                                                                       | Upgrade action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appendAll`, `insertAll`                                                                                                                                | Spread an array into [`append`](docs/API.md#appendstr-values) or [`insert`](docs/API.md#insertstr-index-values). Values now use `String(value)`; pass a scalar directly instead of spreading it.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `findAllIndexes`                                                                                                                                        | Use [`searchAll`](docs/API.md#searchallstr-targets-fromindex) with the current ordering and deduplication rules, for example `searchAll(...).map(match => match.index)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `match`, `split`, `toLowerCase`, `toUpperCase`                                                                                                          | Use the corresponding native string operation where its semantics fit. [`splitOnce`](docs/API.md#splitoncestr-target-fromindex) and [`splitLast`](docs/API.md#splitlaststr-target-fromindex) are alternatives when only one delimiter should be removed.                                                                                                                                                                                                                                                                                                                                                                     |
| `isEmpty`, `isNonEmpty`, `isBlank`, `isNonBlank`, alphabetic/alphanumeric/numeric predicates and their `check*` forms, `matchesPattern`, `checkPattern` | Keep explicit application validation. Choose the accepted character set, numeric syntax and error policy; these validators are not exported.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `capitalize`, `caseOf`, `toCamelCase`, `toPascalCase`, `toSnakeCase`, `toKebabCase`, `toSentenceCase`, `toTitleCase`, `toTitleKebabCase`                | Use [`capitalise`](docs/API.md#capitalisevalue-options), [`caseOf`](docs/API.md#caseofvalue), [`camelCase`](docs/API.md#camelcasevalue-options), [`pascalCase`](docs/API.md#pascalcasevalue-options), [`snakeCase`](docs/API.md#snakecasevalue-options), [`kebabCase`](docs/API.md#kebabcasevalue-options), [`sentenceCase`](docs/API.md#sentencecasevalue-options), [`titleCase`](docs/API.md#titlecasevalue-options) and [`titleKebabCase`](docs/API.md#titlekebabcasevalue-options) from this package. Review their explicit Unicode and word-boundary contracts; these are not silent aliases of the historical helpers. |
| `reverse`, `interpolate`, `random`                                                                                                                      | Keep a separate implementation chosen for the application's character units, interpolation and randomness requirements.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `getCharType`, `getCharTypes`, `CHAR_TYPES`, `CASE_TYPES`, `DEFAULT_CHAR_POOL`, `EMPTY_STRING`                                                          | Keep application-owned constants/classification where needed; use `''` directly for an empty string.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

Private `_...` helpers are not supported imports. No removed helper is silently
aliased to an operation with different behaviour.

<!-- prettier-ignore -->
```javascript
const strings = require('go-strings');
const values = ['b', 'c'];

strings.append('a', ...values);                           // => 'abc'
strings.insert('ad', 1, ...values);                       // => 'abcd'
strings.searchAll('aba', 'a').map(match => match.index);  // => [0, 2]
```

### Check positions, targets and replacement callbacks

Search/edit inputs must be primitive strings or genuine boxed strings. Casing requires primitive strings; word operations also accept dense string-fragment arrays. Positions must be
finite safe integers; they are clamped to the input range. Invalid types throw
`TypeError`, invalid numeric positions throw `RangeError`, and an explicitly
reversed removal/replacement range throws `RangeError`.

Regexes see the full input, retain anchors/lookbehind, and never read or mutate the
caller's `lastIndex`. Backward searches bound match starts; backward regex search
selects the last match of a non-overlapping forward scan. Literal backward search
can select overlapping occurrences. Multi-target searches deduplicate identical
spans; replacement chooses leftmost, longest non-overlapping spans, and removal
deletes their union. Check these rules if a local repair relied on slicing or
different overlap handling.

Replacement text is literal: `$&` and `$1` are not templates. Non-function values
and callback results use `String(value)`, including `null`, `undefined` and symbols.
Callbacks receive original-input coordinates and the input-string receiver. They
must return synchronously; Promise/thenable results throw `TypeError`. Resolve
asynchronous data before calling the library. Request capture metadata explicitly
with `includeCaptures: true`; [`replaceRange`](docs/API.md#replacerangestr-fromindex-toindex-replacement) always uses the three-argument callback.

<!-- prettier-ignore -->
```javascript
const strings = require('go-strings');

strings.replace('abc', 'b', '$&');            // => 'a$&c'
strings.replace('abc', 'b', undefined);       // => 'aundefinedc'
strings.replaceAll('aaa', ['a', 'aa'], 'X');  // => 'XX'
strings.removeRange('abc', 2, 1);             // => throws RangeError
```

### Check Unicode and escaped output

Ordinary indices count UTF-16 code units. Truncation avoids splitting valid surrogate
pairs; grapheme mode and [`countGraphemes`](docs/API.md#countgraphemesstr) use the host's Unicode data. A truncation
suffix is part of the total budget. Word-preserving truncation removes the complete
trailing whitespace run. It cannot be combined with a custom separator.

[`escapeRegExp`](docs/API.md#escaperegexpstr) uses native `RegExp.escape` when available and a local fallback
otherwise. Its spelling differs from the older simple backslash replacer: for
example, an initial ASCII letter and a hyphen may use hexadecimal escapes. Treat
the result as pattern text, and update snapshots that expected the old spelling.

See the [full API reference](docs/API.md) for exact defaults, errors, empty targets,
callback typing and resource limits. The current package includes MIT; the old
published archive's licence statements have not been rewritten.

## From go-cases to go-strings

Use `go-strings@1.0.0` for case conversion, detection and word splitting. The package includes these functions directly and existing `go-strings` imports remain valid.

Change the package specifier in root imports from `go-cases` to `go-strings`. All 15 function names, the frozen [`CASES`](docs/API.md#cases) constant, option types and target-specific dispatcher contracts are retained. The combined package requires TypeScript 4.8 or later, compared with the archived casing library's 3.8.3 minimum. CommonJS still supports Node.js 8.0.0; native ESM requires Node.js 12.17+ within 12.x or 13.7+.

```javascript
import { camelCase, splitWords, CASES, convertCase } from 'go-strings';

camelCase('HTTPStatusCode'); // => 'httpStatusCode'
splitWords('XMLHttpRequest'); // => ['XML', 'Http', 'Request']
convertCase('hello world', CASES.UPPER_SNAKE); // => 'HELLO_WORLD'
```

Focused imports can use `go-strings/camelCase` or the legacy-style `go-strings/src/camelCase`, with optional `.js`. Import the constant from `go-strings/CASES` or `go-strings/src/CASES`; the former `go-cases/src/Cases` path used a different capitalisation. Native ESM output is now available for the casing functions.

For standalone browser scripts, load `dist/go-strings.min.js` and change the browser global from `Cases` to `goStrings`. Neither bundle installs global polyfills.

Casing still rejects boxed strings; word converters still accept dense primitive-string fragments. Search/edit functions keep their existing boxed-string support. Punctuation preservation, normalization, acronym handling, digit boundaries, locale mappings, detection and validation errors are unchanged. [`lowerCase`](docs/API.md#lowercasevalue-options) maps the whole string; [`noCase`](docs/API.md#nocasevalue-options) performs word conversion. Internal helpers remain private.
