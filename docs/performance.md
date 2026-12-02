# Performance

`benchmarks/workloads.js` owns workloads for short/dense/missing/empty literal and
regex targets, callbacks and object coercion, multi-target and multi-rule editing,
Unicode escaping, grapheme counting and truncation. Twelve casing workloads cover
identifier/acronym conversion, punctuation normalization, Unicode word/number splitting,
sentence conversion, explicit Turkish locale mapping, fragment arrays, detection and
dispatch, plus long ASCII and Unicode inputs. `scripts/test-benchmark.js` checks their
fixed expected outputs, including repeated calls, independently of timing comparisons.
Workloads retain controls as
well as optimized paths. No timing or speedup is part of the public contract.

`scripts/benchmark.js` compares outputs before timing, warms and calibrates each
implementation, uses fresh workers, alternates baseline/candidate order and reports
sample medians with Node/V8/platform/CPU details and resolved baseline/candidate paths.
The timed consumer reads a string's length and midpoint; for arrays it samples the
last element recursively. It does not traverse every output element, and this is not
a guarantee that every engine materializes every deferred string representation. Shared machines, engine
versions and input selection affect measurements; one ratio is not a universal claim.

```sh
npm run benchmark -- --samples 9 --sample-ms 15 --output /temporary/path/current.json
npm run benchmark -- --baseline /path/to/previous/go-strings --output /temporary/path/comparison.json
npm run test:differential -- --baseline /path/to/previous/go-strings
npm run benchmark -- --filter casing/ --rounds 3 --samples 5 --sample-ms 10 --output /temporary/path/casing.json
```

Use `--filter`, `--offset`, `--limit` and `--rounds` for focused measurements. Without
`--baseline`, both lanes use the current library and ratios indicate noise, not
improvement. The JSON `libraries.sameModule` field identifies that control. A filter
with no matches or an offset beyond the workload set fails without overwriting the
report path; zero measurements cannot be presented as successful evidence. Keep reports in task-owned temporary storage. Differential baselines
must independently preserve the same API contract; comparison against the candidate
itself provides no independent correctness evidence.

A pre-merge editing-only baseline lacks the casing API. Select editing workloads
when comparing it, or provide a baseline that implements the merged API. A casing
run without an independent baseline measures current throughput only.

Scalar and singleton-target primitive edits avoid match-record arrays. Effectful
callbacks and object replacements keep eager matching to preserve ordering. Empty
literal removal is a validated no-op. ASCII grapheme counting handles CRLF exactly;
non-ASCII input uses native segmentation. Escaping prefers the native method and
exercises a separate fallback. No regex compilation cache or global monkey patch
is used, and output strings can still consume substantial memory.

`test/performance-regressions.test.js` and related suites guard allocation/iteration
paths without elapsed-time thresholds. The fixed-seed differential command compares
outputs, errors and callback traces. Tests are not a memory ceiling, regex execution
timeout or proof over arbitrary inputs.

Timing includes calls and the small result consumer, but excludes module loading,
workload preparation, and regex construction performed by the workload factory. Regex
literals written inside a workload callback are constructed during that invocation.
This benchmark does not measure retained memory, peak heap, allocation counts, or
module initialization cost. Resource tests address separate work/iteration properties;
neither resource counts nor this throughput report should be described as heap
measurements. Preserve every selected result and its samples, including neutral and
slower outcomes. A filtered subset is not a whole-library speedup.
