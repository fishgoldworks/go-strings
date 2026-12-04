/** String searching, editing, measuring and casing utilities. Search/edit positions use UTF-16 indices. */
declare namespace strings {
  /** Search/edit input type. Casing uses primitive strings and, where supported, string fragments. */
  type StringInput = string | String;
  type SearchTarget = StringInput | RegExp;
  type SearchTargets = SearchTarget | readonly SearchTarget[];
  interface Match {
    index: number;
    value: string;
  }
  type SplitResult = [before: string, after: string];

  /** A metadata snapshot for the selected match, supplied only on explicit opt-in. */
  interface CaptureMetadata {
    readonly captures: readonly (string | undefined)[];

    /** Null-prototype record. Names shared with Object methods can also be group names. */
    readonly groups:
      | {
          readonly [name: string]: string | undefined;
          readonly constructor?: string | undefined;
          readonly hasOwnProperty?: string | undefined;
          readonly isPrototypeOf?: string | undefined;
          readonly propertyIsEnumerable?: string | undefined;
          readonly toLocaleString?: string | undefined;
          readonly toString?: string | undefined;
          readonly valueOf?: string | undefined;
        }
      | undefined;
  }
  interface ReplacementOptions {
    fromIndex?: number | undefined;
    includeCaptures?: boolean | undefined;
  }
  interface CaptureOptions extends ReplacementOptions {
    includeCaptures: true;
  }

  /** Reject known callable `then` alternatives, including optional/indexed properties; unknown/any remain runtime-checked. */
  // Optional-property inference yields unknown for a dictionary. Check its
  // indexed property separately so unknown cannot erase a callable alternative.
  // Inferring the shape preserves covariance of the callback result aliases.
  type SynchronousResult<R> =
    Extract<R extends { then?: infer T } ? T : never, Function> extends never
      ? Extract<
          R extends infer Shape ? ('then' extends keyof Shape ? Shape['then'] : never) : never,
          Function
        > extends never
        ? R
        : never
      : never;
  // The intersection keeps unknown represented as {} | null | undefined, so
  // default rule/value aliases retain a contextual callback signature. It does
  // not exclude additional values; known function types still become never.
  type NonCallable<V> = V extends Function ? never : V & ({} | null | undefined);
  type ReplacementCallback<R = unknown> = (
    this: string,
    match: string,
    index: number,
    input: string
  ) => SynchronousResult<R>;
  type CaptureReplacementCallback<R = unknown> = (
    this: string,
    match: string,
    index: number,
    input: string,
    metadata: CaptureMetadata
  ) => SynchronousResult<R>;
  // Do not intersect R back into its non-callable branch: that can reintroduce
  // callable intersections when a result object has only optional properties.
  type SafeReplacement<R> = ReplacementCallback<R> | NonCallable<R>;
  type SafeCaptureReplacement<R> = CaptureReplacementCallback<R> | NonCallable<R>;
  interface ReplacementRule<R = unknown> {
    target: SearchTarget;
    replacement: SafeReplacement<R>;
  }
  interface CaptureReplacementRule<R = unknown> {
    target: SearchTarget;
    replacement: SafeCaptureReplacement<R>;
  }
  type TruncateOptions = {
    /** Literal suffix within the total limit; default ''. */
    suffix?: StringInput | undefined;

    /** Unit for the entire limit, including the suffix; default 'codeUnit'. */
    unit?: 'codeUnit' | 'grapheme' | undefined;
  } & (
    | {
        separator?: undefined;

        /** Backtrack to whitespace without splitting a grapheme in grapheme mode. Defaults to false. */
        avoidSlicingWord?: boolean | undefined;
      }
    | {
        /** Last eligible delimiter start at or before the content cutoff. */
        separator?: SearchTarget | undefined;
        avoidSlicingWord?: false | undefined;
      }
  );

  /**
   * Appends values to a string after converting each value with `String(value)`.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {...unknown} values Values to append or insert, converted from left to right with
   * `String(value)`. Explicit `undefined` becomes `"undefined"`.
   * @returns {string} The input followed by the converted values; unchanged when no values are
   * supplied.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`.
   * Errors from value conversion propagate unchanged.
   * @example
   * strings.append('build-', 42, '.zip');  // => 'build-42.zip'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#appendstr-values
   */
  function append(str: StringInput, ...values: unknown[]): string;

  /**
   * Determines whether a string contains a literal or regular-expression match at or after a
   * position.
   *
   * Stops at the first eligible match. Arrays are not accepted; regex state is unchanged.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {boolean} `true` if an eligible match exists; otherwise `false`.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.contains('draft-final-draft', 'draft', 1);   // => true
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#containsstr-target-fromindex
   */
  function contains(str: StringInput, target: SearchTarget, fromIndex?: number): boolean;

  /**
   * Counts distinct spans from a non-overlapping scan of each target.
   *
   * Different overlapping spans from separate targets count separately. Identical spans count
   * once. The count can exceed the number of selected replacements.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {number} The number of distinct matched spans; `0` when no matches exist.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.count('cat dog cat', 'cat');   // => 2
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#countstr-targets-fromindex
   */
  function count(str: StringInput, targets: SearchTargets, fromIndex?: number): number;

  /**
   * Returns the first literal or regular-expression match as a substring.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {string | undefined} The matched text, preserving its original casing, or `undefined`
   * when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.find('order #42', /\d+/);  // => '42'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findstr-target-fromindex
   */
  function find(str: StringInput, target: SearchTarget, fromIndex?: number): string | undefined;

  /**
   * Returns the text of each distinct matched span in position order. Equal text at different
   * positions is retained.
   *
   * Each target contributes a non-overlapping scan. Identical spans are deduplicated. Ordering
   * is by start, then longest first.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {string[]} A new array of matched strings; `[]` when no matches exist.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.findAll('2 apples, 12 pears', /\d+/);  // => ['2', '12']
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findallstr-targets-fromindex
   */
  function findAll(str: StringInput, targets: SearchTargets, fromIndex?: number): string[];

  /**
   * Returns the position of the first literal or regular-expression match.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {number} The UTF-16 start index, or `-1` when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.findIndex('job-42', /\d/);   // => 4
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findindexstr-target-fromindex
   */
  function findIndex(str: StringInput, target: SearchTarget, fromIndex?: number): number;

  /**
   * Returns the last eligible literal or regular-expression match as a substring.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
   * start, clamped to `[0, str.length]`.
   * @returns {string | undefined} The matched text, preserving its original casing, or `undefined`
   * when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.findLast('version 2, revision 7', /\d+/);  // => '7'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findlaststr-target-fromindex
   */
  function findLast(str: StringInput, target: SearchTarget, fromIndex?: number): string | undefined;

  /**
   * Returns the position of the last eligible literal or regular-expression match.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
   * start, clamped to `[0, str.length]`.
   * @returns {number} The UTF-16 start index, or `-1` when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.findLastIndex('a1b2', /\d/);   // => 3
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#findlastindexstr-target-fromindex
   */
  function findLastIndex(str: StringInput, target: SearchTarget, fromIndex?: number): number;

  /**
   * Returns the position of the first literal match at or after a position.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {StringInput} targetStr The case-sensitive literal text to find; regular expressions are
   * not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {number} The UTF-16 start index, or `-1` when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.indexOf('a/b/c', '/');   // => 1
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#indexofstr-targetstr-fromindex
   */
  function indexOf(str: StringInput, targetStr: StringInput, fromIndex?: number): number;

  /**
   * Inserts values into a string at a clamped UTF-16 position after converting each value with
   * `String(value)`.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {number} index A finite safe-integer UTF-16 position, clamped to `[0, str.length]`.
   * @param {...unknown} values Values to append or insert, converted from left to right with
   * `String(value)`. Explicit `undefined` becomes `"undefined"`.
   * @returns {string} The input with the converted values inserted; unchanged when no values are
   * supplied.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown if
   * `index` is not a number.
   * @throws {RangeError} If `index` is not a finite safe integer.
   * Errors from value conversion propagate unchanged.
   * @example
   * strings.insert('report.csv', 6, '-final');   // => 'report-final.csv'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#insertstr-index-values
   */
  function insert(str: StringInput, index: number, ...values: unknown[]): string;

  /**
   * Returns the position of the rightmost literal match starting at or before a position.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {StringInput} targetStr The case-sensitive literal text to find; regular expressions are
   * not accepted.
   * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
   * start, clamped to `[0, str.length]`.
   * @returns {number} The UTF-16 start index, or `-1` when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.lastIndexOf('a/b/c', '/');   // => 3
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#lastindexofstr-targetstr-fromindex
   */
  function lastIndexOf(str: StringInput, targetStr: StringInput, fromIndex?: number): number;

  /**
   * Removes the first literal or regular-expression match at or after a position.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {string} The input without that match; unchanged for a missing or empty match.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.remove('red blue red', 'red');   // => ' blue red'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removestr-target-fromindex
   */
  function remove(str: StringInput, target: SearchTarget, fromIndex?: number): string;

  /**
   * Removes the union of matched spans from a non-overlapping scan of each target.
   *
   * Matches from separate targets can overlap. Zero-width matches remove no characters.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {string} The input without the union of matched spans; unchanged for missing or empty
   * matches.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.removeAll('01-02-03', '-');  // => '010203'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removeallstr-targets-fromindex
   */
  function removeAll(str: StringInput, targets: SearchTargets, fromIndex?: number): string;

  /**
   * Removes the last eligible literal or regular-expression match.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
   * start, clamped to `[0, str.length]`.
   * @returns {string} The input without that match; unchanged for a missing or empty match.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.removeLast('a/b/c', '/');  // => 'a/bc'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removelaststr-target-fromindex
   */
  function removeLast(str: StringInput, target: SearchTarget, fromIndex?: number): string;

  /**
   * Removes a range of a string using UTF-16 positions, with an exclusive end.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {number} fromIndex Required finite safe-integer UTF-16 start, inclusive.
   * @param {number} [toIndex=str.length] Finite safe-integer UTF-16 end, exclusive. Explicit
   * reversed endpoints are rejected before clamping.
   * @returns {string} The input without the clamped range; unchanged for an empty range.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for a missing required index or a nonnumeric index.
   * @throws {RangeError} If an index is not a finite safe integer, or explicit `fromIndex > toIndex`
   * before clamping.
   * @example
   * strings.removeRange('abcXYZdef', 3, 6);  // => 'abcdef'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removerangestr-fromindex-toindex
   */
  function removeRange(str: StringInput, fromIndex: number, toIndex?: number): string;

  /**
   * Removes one matching literal prefix, using case-sensitive comparison.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {StringInput} prefix The case-sensitive primitive or genuine boxed string at the start of
   * the input. Regular expressions are not accepted.
   * @returns {string} The input without that prefix; unchanged when the prefix is absent or empty.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown if
   * `prefix` is not a primitive or genuine boxed string.
   * @example
   * strings.removePrefix('draft-report', 'draft-');  // => 'report'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removeprefixstr-prefix
   */
  function removePrefix(str: StringInput, prefix: StringInput): string;

  /**
   * Removes one matching literal suffix, using case-sensitive comparison.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {StringInput} suffix The case-sensitive primitive or genuine boxed string at the end of
   * the input. Regular expressions are not accepted.
   * @returns {string} The input without that suffix; unchanged when the suffix is absent or empty.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown if
   * `suffix` is not a primitive or genuine boxed string.
   * @example
   * strings.removeSuffix('report.csv', '.csv');  // => 'report'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#removesuffixstr-suffix
   */
  function removeSuffix(str: StringInput, suffix: StringInput): string;

  /**
   * Replaces the first literal or regular-expression match with a literal value or synchronous
   * callback result.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with that match replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`. Invalid option records, unknown own keys,
   * nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.replace('2026-09-19', /\d{4}/, 'YEAR');  // => 'YEAR-09-19'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacestr-target-replacement-positionoroptions
   */
  function replace<R, F extends CaptureReplacementCallback<R> = CaptureReplacementCallback<R>>(
    str: StringInput,
    target: SearchTarget,
    replacement: F & CaptureReplacementCallback<ReturnType<F>>,
    options: CaptureOptions
  ): string;

  /** Same capture-enabled contract; also accepts non-function replacement values. */
  function replace<R, V = R>(
    str: StringInput,
    target: SearchTarget,
    replacement: CaptureReplacementCallback<R> | (V & NonCallable<V>),
    options: CaptureOptions
  ): string;

  /**
   * Replaces the first literal or regular-expression match with a literal value or synchronous
   * callback result.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with that match replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`. Invalid option records, unknown own keys,
   * nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.replace('2026-09-19', /\d{4}/, 'YEAR');  // => 'YEAR-09-19'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacestr-target-replacement-positionoroptions
   */
  function replace<R, F extends ReplacementCallback<R> = ReplacementCallback<R>>(
    str: StringInput,
    target: SearchTarget,
    replacement: F & ReplacementCallback<ReturnType<F>>,
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Replaces the first literal or regular-expression match with a literal value or synchronous
   * callback result.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with that match replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`. Invalid option records, unknown own keys,
   * nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.replace('2026-09-19', /\d{4}/, 'YEAR');  // => 'YEAR-09-19'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacestr-target-replacement-positionoroptions
   */
  function replace<R, V = R>(
    str: StringInput,
    target: SearchTarget,
    replacement: ReplacementCallback<R> | (V & NonCallable<V>),
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Replaces matches from left to right, taking the longest match found at each position and
   * skipping later matches that overlap it.
   *
   * Each target contributes a non-overlapping scan. Regex alternatives and quantifiers follow
   * native JavaScript rules. Matches use original-input positions. Inserted text is not scanned again.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with selected matches replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid. Also thrown if a callback returns a Promise or other
   * object/function with a callable `then`. Invalid option records, unknown own keys, nonnumeric
   * positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.replaceAll('A_B_C', '_', '-');   // => 'A-B-C'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replaceallstr-targets-replacement-positionoroptions
   */
  function replaceAll<R, F extends CaptureReplacementCallback<R> = CaptureReplacementCallback<R>>(
    str: StringInput,
    targets: SearchTargets,
    replacement: F & CaptureReplacementCallback<ReturnType<F>>,
    options: CaptureOptions
  ): string;

  /** Same capture-enabled contract; also accepts non-function replacement values. */
  function replaceAll<R, V = R>(
    str: StringInput,
    targets: SearchTargets,
    replacement: CaptureReplacementCallback<R> | (V & NonCallable<V>),
    options: CaptureOptions
  ): string;

  /**
   * Replaces matches from left to right, taking the longest match found at each position and
   * skipping later matches that overlap it.
   *
   * Each target contributes a non-overlapping scan. Regex alternatives and quantifiers follow
   * native JavaScript rules. Matches use original-input positions. Inserted text is not scanned again.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with selected matches replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid. Also thrown if a callback returns a Promise or other
   * object/function with a callable `then`. Invalid option records, unknown own keys, nonnumeric
   * positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.replaceAll('A_B_C', '_', '-');   // => 'A-B-C'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replaceallstr-targets-replacement-positionoroptions
   */
  function replaceAll<R, F extends ReplacementCallback<R> = ReplacementCallback<R>>(
    str: StringInput,
    targets: SearchTargets,
    replacement: F & ReplacementCallback<ReturnType<F>>,
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Replaces matches from left to right, taking the longest match found at each position and
   * skipping later matches that overlap it.
   *
   * Each target contributes a non-overlapping scan. Regex alternatives and quantifiers follow
   * native JavaScript rules. Matches use original-input positions. Inserted text is not scanned again.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with selected matches replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid. Also thrown if a callback returns a Promise or other
   * object/function with a callable `then`. Invalid option records, unknown own keys, nonnumeric
   * positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.replaceAll('A_B_C', '_', '-');   // => 'A-B-C'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replaceallstr-targets-replacement-positionoroptions
   */
  function replaceAll<R, V = R>(
    str: StringInput,
    targets: SearchTargets,
    replacement: ReplacementCallback<R> | (V & NonCallable<V>),
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Replaces the last eligible literal or regular-expression match with a literal value or
   * synchronous callback result.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = str.length` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with that match replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`. Invalid option records, unknown own keys,
   * nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.replaceLast('draft-final-final', 'final', 'approved');   // => 'draft-final-approved'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacelaststr-target-replacement-positionoroptions
   */
  function replaceLast<R, F extends CaptureReplacementCallback<R> = CaptureReplacementCallback<R>>(
    str: StringInput,
    target: SearchTarget,
    replacement: F & CaptureReplacementCallback<ReturnType<F>>,
    options: CaptureOptions
  ): string;

  /** Same capture-enabled contract; also accepts non-function replacement values. */
  function replaceLast<R, V = R>(
    str: StringInput,
    target: SearchTarget,
    replacement: CaptureReplacementCallback<R> | (V & NonCallable<V>),
    options: CaptureOptions
  ): string;

  /**
   * Replaces the last eligible literal or regular-expression match with a literal value or
   * synchronous callback result.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = str.length` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with that match replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`. Invalid option records, unknown own keys,
   * nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.replaceLast('draft-final-final', 'final', 'approved');   // => 'draft-final-approved'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacelaststr-target-replacement-positionoroptions
   */
  function replaceLast<R, F extends ReplacementCallback<R> = ReplacementCallback<R>>(
    str: StringInput,
    target: SearchTarget,
    replacement: F & ReplacementCallback<ReturnType<F>>,
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Replaces the last eligible literal or regular-expression match with a literal value or
   * synchronous callback result.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous callback. Default arguments: `(match, index, input)`; `includeCaptures: true` adds
   * metadata.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = str.length` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with that match replaced; unchanged when no match exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`. Invalid option records, unknown own keys,
   * nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.replaceLast('draft-final-final', 'final', 'approved');   // => 'draft-final-approved'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacelaststr-target-replacement-positionoroptions
   */
  function replaceLast<R, V = R>(
    str: StringInput,
    target: SearchTarget,
    replacement: ReplacementCallback<R> | (V & NonCallable<V>),
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Replaces a range of a string using UTF-16 positions, or inserts once when the range is empty.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. The selected range is replaced once,
   * including an empty insertion range. Errors propagate and earlier callback side effects are not
   * rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {number} fromIndex Required finite safe-integer UTF-16 start, inclusive.
   * @param {number} toIndex Finite safe-integer UTF-16 end, exclusive. Explicit reversed endpoints
   * are rejected before clamping.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous `(match, index, input)` callback. Capture metadata is not supported.
   * @returns {string} The input with the clamped range replaced by the converted value or callback
   * result.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for a missing required index or a nonnumeric index. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`.
   * @throws {RangeError} If an index is not a finite safe integer, or explicit `fromIndex > toIndex`
   * before clamping.
   * @example
   * strings.replaceRange('Hello @Mic!', 6, 10, '@Michael');  // => 'Hello @Michael!'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacerangestr-fromindex-toindex-replacement
   */
  function replaceRange<R, F extends ReplacementCallback<R> = ReplacementCallback<R>>(
    str: StringInput,
    fromIndex: number,
    toIndex: number,
    replacement: F & ReplacementCallback<ReturnType<F>>
  ): string;

  /**
   * Replaces a range of a string using UTF-16 positions, or inserts once when the range is empty.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. The selected range is replaced once,
   * including an empty insertion range. Errors propagate and earlier callback side effects are not
   * rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {number} fromIndex Required finite safe-integer UTF-16 start, inclusive.
   * @param {number} toIndex Finite safe-integer UTF-16 end, exclusive. Explicit reversed endpoints
   * are rejected before clamping.
   * @param {unknown} replacement A non-function value converted with `String(value)`, or a
   * synchronous `(match, index, input)` callback. Capture metadata is not supported.
   * @returns {string} The input with the clamped range replaced by the converted value or callback
   * result.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for a missing required index or a nonnumeric index. Also thrown if a callback returns a Promise
   * or other object/function with a callable `then`.
   * @throws {RangeError} If an index is not a finite safe integer, or explicit `fromIndex > toIndex`
   * before clamping.
   * @example
   * strings.replaceRange('Hello @Mic!', 6, 10, '@Michael');  // => 'Hello @Michael!'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacerangestr-fromindex-toindex-replacement
   */
  function replaceRange<R, V = R>(
    str: StringInput,
    fromIndex: number,
    toIndex: number,
    replacement: ReplacementCallback<R> | (V & NonCallable<V>)
  ): string;

  /**
   * Applies replacement rules from left to right, taking the longest match found at each position
   * and using the earliest rule for equal spans.
   *
   * Rules are validated and snapshotted before callbacks. Equal spans prefer the first rule; losing
   * callbacks are not called.
   * A required field removed by an earlier getter or proxy trap throws `TypeError`.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {readonly ReplacementRule[] | readonly CaptureReplacementRule[]} rules A dense array of
   * rules with own `target` and `replacement` fields. Targets are scalar literals or genuine
   * regexes. An explicit `undefined` replacement becomes `'undefined'` when selected. Unknown
   * own rule fields are rejected.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with selected matches replaced; unchanged when no rule matches.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for invalid or sparse rules, unsupported targets, or nonnumeric array lengths. Also thrown if a
   * callback returns a Promise or other object/function with a callable `then`. Invalid option
   * records, unknown own keys, nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer, or the numeric
   * rule-array length is outside the native array range.
   * @example
   * const rules = [{ target: 'draft', replacement: 'final' }, { target: 'final', replacement: 'published' }];
   * strings.replaceMany('draft final', rules);   // => 'final published'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacemanystr-rules-positionoroptions
   */
  function replaceMany<R extends readonly unknown[]>(
    str: StringInput,
    rules: { readonly [K in keyof R]: CaptureReplacementRule<R[K]> },
    options: CaptureOptions
  ): string;

  /**
   * Applies replacement rules from left to right, taking the longest match found at each position
   * and using the earliest rule for equal spans.
   *
   * Rules are validated and snapshotted before callbacks. Equal spans prefer the first rule; losing
   * callbacks are not called.
   * A required field removed by an earlier getter or proxy trap throws `TypeError`.
   *
   * Replacement text is literal. Callbacks receive original-input coordinates with the normalised
   * input as `this`; their results use `String(value)`. No callback or conversion runs without a
   * selected match. Errors propagate and earlier callback side effects are not rolled back.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {readonly ReplacementRule[] | readonly CaptureReplacementRule[]} rules A dense array of
   * rules with own `target` and `replacement` fields. Targets are scalar literals or genuine
   * regexes. An explicit `undefined` replacement becomes `'undefined'` when selected. Unknown
   * own rule fields are rejected.
   * @param {number | ReplacementOptions} [positionOrOptions] A position or options record. Defaults:
   * `fromIndex = 0` and `includeCaptures = false`. Unknown own keys are rejected.
   * @returns {string} The input with selected matches replaced; unchanged when no rule matches.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for invalid or sparse rules, unsupported targets, or nonnumeric array lengths. Also thrown if a
   * callback returns a Promise or other object/function with a callable `then`. Invalid option
   * records, unknown own keys, nonnumeric positions and nonboolean `includeCaptures` are rejected.
   * @throws {RangeError} If a supplied position is not a finite safe integer, or the numeric
   * rule-array length is outside the native array range.
   * @example
   * const rules = [{ target: 'draft', replacement: 'final' }, { target: 'final', replacement: 'published' }];
   * strings.replaceMany('draft final', rules);   // => 'final published'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#replacemanystr-rules-positionoroptions
   */
  function replaceMany<R extends readonly unknown[]>(
    str: StringInput,
    rules: { readonly [K in keyof R]: ReplacementRule<R[K]> },
    positionOrOptions?: number | ReplacementOptions
  ): string;

  /**
   * Escapes literal text for inclusion in a regular-expression pattern.
   *
   * Uses native `RegExp.escape` or a local fallback; no global polyfill is installed.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @returns {string} The escaped pattern text, following `RegExp.escape` output.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`.
   * @example
   * strings.escapeRegExp('a-z');   // => '\\x61\\x2dz'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#escaperegexpstr
   */
  function escapeRegExp(str: StringInput): string;

  /**
   * Counts grapheme clusters, such as joined emoji and letters with combining marks.
   *
   * Uses runtime Unicode data, not byte length or terminal width. Empty input does not require
   * `Intl.Segmenter`.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @returns {number} The number of grapheme clusters; `0` for an empty string.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for nonempty input when `Intl.Segmenter` is unavailable.
   * @example
   * strings.countGraphemes('👩🏽‍💻');   // => 1
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#countgraphemesstr
   */
  function countGraphemes(str: StringInput): number;

  /**
   * Returns the first literal or regular-expression match together with its position.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {Match | undefined} A new `{ index, value }` object, or `undefined` when no match
   * exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.search('invoice-2026.txt', /\d+/);   // => { index: 8, value: '2026' }
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#searchstr-target-fromindex
   */
  function search(str: StringInput, target: SearchTarget, fromIndex?: number): Match | undefined;

  /**
   * Returns matches in position order. Each target contributes a non-overlapping scan, and
   * matches at the same span appear once.
   *
   * Matches from separate targets can overlap. Ordering is by start, then longest first.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTargets} targets A literal string, genuine `RegExp`, or dense array of these
   * targets. An empty array selects no matches.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {Match[]} A new array of `{ index, value }` objects; `[]` when no matches exist.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position. Sparse or nested target arrays and
   * nonnumeric array lengths are invalid.
   * @throws {RangeError} If a supplied position is not a finite safe integer. Also thrown for an
   * invalid numeric target-array length.
   * @example
   * strings.searchAll('red, blue, red', /red|blue/);   // => [{ index: 0, value: 'red' }, { index: 5, value: 'blue' }, { index: 11, value: 'red' }]
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#searchallstr-targets-fromindex
   */
  function searchAll(str: StringInput, targets: SearchTargets, fromIndex?: number): Match[];

  /**
   * Returns the last eligible literal or regular-expression match together with its position.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
   * start, clamped to `[0, str.length]`.
   * @returns {Match | undefined} A new `{ index, value }` object, or `undefined` when no match
   * exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.searchLast('file-v2-v3', /v\d/);   // => { index: 8, value: 'v3' }
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#searchlaststr-target-fromindex
   */
  function searchLast(str: StringInput, target: SearchTarget, fromIndex?: number): Match | undefined;

  /**
   * Returns the two parts of a string around the first eligible delimiter, excluding the delimiter.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=0] A finite safe-integer UTF-16 starting position, clamped to `[0,
   * str.length]`.
   * @returns {SplitResult | undefined} A new `[before, after]` pair, or `undefined` when no
   * delimiter exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.splitOnce('token=a=b=c', '=');   // => ['token', 'a=b=c']
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#splitoncestr-target-fromindex
   */
  function splitOnce(str: StringInput, target: SearchTarget, fromIndex?: number): SplitResult | undefined;

  /**
   * Returns the two parts of a string around the last eligible delimiter, excluding the delimiter.
   *
   * Literal targets allow overlapping occurrences. Regex targets use the last eligible match in a
   * non-overlapping forward scan from zero; the bound applies to the match start.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {SearchTarget} target A literal string or genuine `RegExp`; arrays are not accepted.
   * @param {number} [fromIndex=str.length] A finite safe-integer UTF-16 upper bound on the match
   * start, clamped to `[0, str.length]`.
   * @returns {SplitResult | undefined} A new `[before, after]` pair, or `undefined` when no
   * delimiter exists.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for an unsupported target or a nonnumeric position.
   * @throws {RangeError} If a supplied position is not a finite safe integer.
   * @example
   * strings.splitLast('report.final.pdf', '.');  // => ['report.final', 'pdf']
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#splitlaststr-target-fromindex
   */
  function splitLast(str: StringInput, target: SearchTarget, fromIndex?: number): SplitResult | undefined;

  /**
   * Shortens a string to a total length limit, including an optional suffix, without splitting valid
   * surrogate pairs.
   *
   * The suffix counts toward the limit. Code-unit mode is the default; grapheme mode uses
   * `Intl.Segmenter` when segmentation is needed. The legacy boolean controls whitespace-based word
   * preservation.
   *
   * @param {StringInput} str The primitive string or genuine boxed `String` to read. Other values
   * are not coerced.
   * @param {number} maxLength A nonnegative safe-integer total limit, including any suffix.
   * @param {boolean | TruncateOptions} [optionsOrAvoidSlicingWord] An options record or legacy
   * `avoidSlicingWord` boolean. Defaults: `suffix = ""`, `avoidSlicingWord = false`, `unit =
   * "codeUnit"`, no `separator`.
   * @returns {string} The shortened text and suffix within the limit, or the input unchanged when it
   * already fits.
   * @throws {TypeError} If `str` is not a primitive string or genuine boxed `String`. Also thrown
   * for invalid option records, unknown own keys, invalid field types, nonnumeric limits, or combining
   * `separator` with `avoidSlicingWord: true`. Required grapheme segmentation without
   * `Intl.Segmenter` throws `TypeError`.
   * @throws {RangeError} If `maxLength` is negative or not a finite safe integer, or `unit` is an
   * unsupported string.
   * @example
   * strings.truncate('Hello, World', 8);   // => 'Hello, W'
   * @see
   * https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#truncatestr-maxlength-optionsoravoidslicingword
   */
  function truncate(str: StringInput, maxLength: number, optionsOrAvoidSlicingWord?: boolean | TruncateOptions): string;

  /**
   * Frozen object of case-name strings for conversion targets, source hints and detection results.
   * `CASES.NO` is never detected; `CASES.MIXED` is never a conversion target.
   * @example
   * Object.isFrozen(strings.CASES); // => true
   * strings.CASES.SNAKE; // => 'snake'
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
   */
  const CASES: {
    /**
     * Lowercase text; a text-conversion target and detection result. Read-only value `"lower"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly LOWER: 'lower';

    /**
     * Lowercase words joined with spaces; a conversion target and source hint, never a detection
     * result. Read-only value `"no"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly NO: 'no';

    /**
     * Uppercase text; a text-conversion target and detection result. Read-only value `"upper"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly UPPER: 'upper';

    /**
     * Lowercase first word followed by capitalised words without joining separators. Read-only value
     * `"camel"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly CAMEL: 'camel';

    /**
     * Capitalised words without joining separators. Read-only value `"pascal"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly PASCAL: 'pascal';

    /**
     * Lowercase words joined with underscores. Read-only value `"snake"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly SNAKE: 'snake';

    /**
     * Uppercase words joined with underscores. Read-only value `"upper_snake"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly UPPER_SNAKE: 'upper_snake';

    /**
     * Lowercase words joined with hyphens. Read-only value `"kebab"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly KEBAB: 'kebab';

    /**
     * Capitalised words joined with spaces. Read-only value `"title"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly TITLE: 'title';

    /**
     * Capitalised words joined with hyphens. Read-only value `"title_kebab"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly TITLE_KEBAB: 'title_kebab';

    /**
     * Sentence-formatted text; a text-conversion target and detection result. Read-only value
     * `"sentence"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly SENTENCE: 'sentence';

    /**
     * Mixed or unclassified casing; a detection result and source hint, never a conversion target.
     * Read-only value `"mixed"`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#cases
     */
    readonly MIXED: 'mixed';
  };

  /**
   * Any string value in `CASES`.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type CaseName = (typeof CASES)[keyof typeof CASES];

  /**
   * A case-detection name; excludes `'no'`.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type DetectedCase = Exclude<CaseName, 'no'>;

  /**
   * A conversion target; excludes `'mixed'`.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type TargetCase = Exclude<CaseName, 'mixed'>;

  /**
   * A target using word conversion; excludes text-only targets.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type WordCase = Exclude<TargetCase, 'lower' | 'upper' | 'sentence'>;

  /**
   * A target accepting acronym-preservation options: camel, Pascal, title or title kebab.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type AcronymCase = 'camel' | 'pascal' | 'title' | 'title_kebab';

  /**
   * A primitive string or readonly array of strings.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type CaseInput = string | readonly string[];

  /**
   * Explicit locale settings for text casing.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  interface LocaleOptions {
    /**
     * Explicit BCP 47 locale string or nonempty, dense array of strings. Omission or `undefined`
     * uses locale-independent casing. The first locale controls case mapping.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#options-and-boundary-rules
     */
    readonly locale?: string | readonly string[] | undefined;
  }

  /**
   * Capitalisation and number-boundary flags.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  interface SplitOptions {
    /**
     * Whether capitalisation boundaries are split. Defaults to `true`; number splitting is
     * independent.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#options-and-boundary-rules
     */
    readonly splitCase?: boolean | undefined;

    /**
     * Whether letter/number transitions are split in either direction. Defaults to `false`.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#options-and-boundary-rules
     */
    readonly splitNumbers?: boolean | undefined;
  }

  /**
   * Boundary, locale and separator-preservation settings.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  interface WordOptions extends SplitOptions, LocaleOptions {
    /**
     * Separator handling. `'preserve'` retains punctuation and padding; `'normalize'` discards
     * separators and internal apostrophes. Defaults to `'preserve'`; this is not sanitisation.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#options-and-boundary-rules
     */
    readonly mode?: 'preserve' | 'normalize' | undefined;
  }

  /**
   * Word settings plus optional uppercase-acronym preservation.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  interface AcronymOptions extends WordOptions {
    /**
     * Whether already-uppercase tokens with at least two cased characters retain their spelling.
     * Defaults to `false`. Camel case always lowercases the first word.
     * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#options-and-boundary-rules
     */
    readonly preserveAcronyms?: boolean | undefined;
  }

  /**
   * Text settings, or word settings when `splitWords: true`.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#exported-types
   */
  type SentenceOptions =
    | (LocaleOptions & {
        /** Uses text casing when omitted, `false` or `undefined`. Word options with values require `splitWords: true`. */
        readonly splitWords?: false | undefined;

        /** Only `undefined` is accepted in text mode. Set `splitWords: true` to provide a value for `mode`. */
        readonly mode?: undefined;

        /** Only `undefined` is accepted in text mode. Set `splitWords: true` to provide a value for `splitCase`. */
        readonly splitCase?: undefined;

        /** Only `undefined` is accepted in text mode. Set `splitWords: true` to provide a value for `splitNumbers`. */
        readonly splitNumbers?: undefined;

        /** Only `undefined` is accepted in text mode. Set `splitWords: true` to provide a value for `preserveAcronyms`. */
        readonly preserveAcronyms?: undefined;
      })
    | (AcronymOptions & {
        /** Enables word-aware sentence conversion and the supported word options. */
        readonly splitWords: true;
      });

  /** Reject known flags from other conversion profiles even on stored variables.
   * Interfaces remain composable. Runtime validation is still required for unknown
   * or erased keys, casts, property ownership, and untyped input.
   */
  type OptionName = keyof AcronymOptions | 'splitWords';
  // An empty mapped intersection disables weak-type checking for all-optional
  // sentence settings. Preserve T itself when there are no foreign keys to forbid.
  type SupportedOptions<T> = T extends unknown
    ? Exclude<OptionName, keyof T> extends never
      ? T
      : T & { readonly [K in Exclude<OptionName, keyof T>]?: never }
    : never;

  /**
   * Converts the complete string to lowercase without splitting words.
   * Inputs are not mutated. Only primitive strings are accepted; values are not coerced. Omitted
   * locale settings use locale-independent Unicode casing.
   * @param value A primitive string; values are not coerced.
   * @param [options] Explicit locale settings; omission uses locale-independent casing.
   * @returns The lowercase text, preserving its structure. Unicode mappings can change its length.
   * @throws {TypeError} For non-string input, invalid options or unsupported option keys.
   * @throws {RangeError} For malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#lowercasevalue-options
   */
  function lowerCase(value: string, options?: SupportedOptions<LocaleOptions>): string;

  /**
   * Converts the complete string to uppercase without splitting words.
   * Inputs are not mutated. Only primitive strings are accepted; values are not coerced. Omitted
   * locale settings use locale-independent Unicode casing.
   * @param value A primitive string; values are not coerced.
   * @param [options] Explicit locale settings; omission uses locale-independent casing.
   * @returns The uppercase text, preserving its structure. Unicode mappings can change its length.
   * @throws {TypeError} For non-string input, invalid options or unsupported option keys.
   * @throws {RangeError} For malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#uppercasevalue-options
   */
  function upperCase(value: string, options?: SupportedOptions<LocaleOptions>): string;

  /**
   * Uppercases the first Unicode code point. An explicit locale can also affect attached combining
   * marks.
   *
   * Inputs are not mutated. Only primitive strings are accepted; values are not coerced. Omitted
   * locale settings use locale-independent Unicode casing. Leading whitespace, punctuation and
   * symbols are not skipped.
   * @param value A primitive string; values are not coerced.
   * @param [options] Explicit locale settings; omission uses locale-independent casing.
   * @returns The text after the initial uppercase mapping, or `''` for empty input.
   * @throws {TypeError} For non-string input, invalid options or unsupported option keys.
   * @throws {RangeError} For malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#capitalisevalue-options
   */
  function capitalise(value: string, options?: SupportedOptions<LocaleOptions>): string;

  /**
   * Converts text to sentence case.
   * By default, the full string is lowercased and its first non-whitespace code point is
   * uppercased. Set `splitWords: true` to split identifiers and capitalise the first word. Word
   * options require that flag; input remains string-only and is not mutated.
   * @param value A primitive string; values are not coerced.
   * @param [options] Locale settings, or word settings with `splitWords: true`.
   * @returns The sentence-formatted text. By default, punctuation and padding stay in place and
   * identifiers are not split.
   * @throws {TypeError} For non-string input, invalid options or unsupported option keys or word
   * options without `splitWords: true`.
   * @throws {RangeError} For invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#sentencecasevalue-options
   */
  function sentenceCase(value: string, options?: SupportedOptions<SentenceOptions>): string;

  /**
   * Splits text into words, preserving their spelling and order.
   * Separators, padding, punctuation-only fragments and emoji are discarded. Internal apostrophes,
   * attached combining marks and in-word join controls are retained. Only `splitCase` and
   * `splitNumbers` options are accepted; inputs are not mutated.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Boundary flags; `splitCase` defaults to `true` and `splitNumbers` to `false`.
   * @returns A fresh array of words, or an empty array when no words are found. Internal
   * apostrophes are retained.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#splitwordsvalue-options
   */
  function splitWords(value: CaseInput, options?: SupportedOptions<SplitOptions>): string[];

  /**
   * Converts words to lowercase and joins their boundaries with spaces.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The lowercase words joined with spaces, preserving punctuation and outer padding by
   * default.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#nocasevalue-options
   */
  function noCase(value: CaseInput, options?: SupportedOptions<WordOptions> | CaseName): string;

  /**
   * Converts words to camel case, lowercasing the first word and capitalising later words.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The camel-case text, preserving punctuation and outer padding by default. The first
   * word is always lowercased.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#camelcasevalue-options
   */
  function camelCase(value: CaseInput, options?: SupportedOptions<AcronymOptions> | CaseName): string;

  /**
   * Converts words to Pascal case, capitalising each word and removing their joining separators.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The Pascal-case text, preserving punctuation and outer padding by default.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#pascalcasevalue-options
   */
  function pascalCase(value: CaseInput, options?: SupportedOptions<AcronymOptions> | CaseName): string;

  /**
   * Converts words to lowercase and joins their boundaries with underscores.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The lowercase words joined with underscores, preserving punctuation and outer padding
   * by default.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#snakecasevalue-options
   */
  function snakeCase(value: CaseInput, options?: SupportedOptions<WordOptions> | CaseName): string;

  /**
   * Converts words to uppercase and joins their boundaries with underscores.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The uppercase words joined with underscores, preserving punctuation and outer padding
   * by default.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#uppersnakecasevalue-options
   */
  function upperSnakeCase(value: CaseInput, options?: SupportedOptions<WordOptions> | CaseName): string;

  /**
   * Converts words to lowercase and joins their boundaries with hyphens.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The lowercase words joined with hyphens, preserving punctuation and outer padding by
   * default. This is not URL sanitisation.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#kebabcasevalue-options
   */
  function kebabCase(value: CaseInput, options?: SupportedOptions<WordOptions> | CaseName): string;

  /**
   * Converts words to title case, capitalising each word and joining their boundaries with spaces.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The capitalised words joined with spaces. Small words and brand spellings receive no
   * editorial treatment.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#titlecasevalue-options
   */
  function titleCase(value: CaseInput, options?: SupportedOptions<AcronymOptions> | CaseName): string;

  /**
   * Converts words to title kebab case, capitalising each word and joining their boundaries with
   * hyphens.
   * Punctuation and outer padding are preserved by default. Set `mode: 'normalize'` to discard
   * separators before joining words. Inputs are not mutated; configuration is validated even for
   * empty input.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param [options] Supported word options or a legacy source hint. Omission uses the converter
   * defaults.
   * @returns The capitalised words joined with hyphens, preserving punctuation and outer padding
   * by default.
   * @throws {TypeError} For invalid input, sparse/non-string fragments, invalid options or
   * unsupported option keys.
   * @throws {RangeError} For unknown source hints, invalid modes or malformed locale tags.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#titlekebabcasevalue-options
   */
  function titleKebabCase(value: CaseInput, options?: SupportedOptions<AcronymOptions> | CaseName): string;

  /**
   * Detects the case of a string.
   * Detection is a heuristic with documented precedence, not strict identifier validation. It
   * ignores outer punctuation and ignores uncased words when comparing letter case; internal
   * separators still affect the classification.
   * @param value A primitive string; values are not coerced.
   * @returns A `CASES` value other than `CASES.NO`, or `null` when no cased words are found.
   * Ambiguous patterns return `CASES.MIXED`.
   * @throws {TypeError} For non-string input.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#caseofvalue
   */
  function caseOf(value: string): DetectedCase | null;

  /**
   * Converts text to the requested case.
   * This overload accepts strings or string fragments for acronym-capable word targets.
   * Punctuation and padding are preserved by default; acronym preservation is opt-in.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param targetCase An acronym-capable word target: camel, Pascal, title or title kebab.
   * @param [options] The selected converter’s supported options or a legacy source hint.
   * @returns The selected converter’s result, using its input, option and formatting rules.
   * @throws {TypeError} For a non-string target, invalid input or invalid/unsupported options.
   * @throws {RangeError} For an unknown or non-convertible target, unknown source hint, invalid
   * mode or malformed locale tag.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#convertcasevalue-targetcase-options
   */
  function convertCase(
    value: CaseInput,
    targetCase: AcronymCase,
    options?: SupportedOptions<AcronymOptions> | CaseName
  ): string;

  /**
   * Converts text to the requested case.
   * This overload accepts strings or string fragments and word options. Flags unsupported by the
   * selected converter are rejected at runtime.
   * @param value A primitive string or dense, ordered string fragments. Inputs are not mutated.
   * @param targetCase A word-conversion target.
   * @param [options] The selected converter’s supported options or a legacy source hint.
   * @returns The selected converter’s result, using its input, option and formatting rules.
   * @throws {TypeError} For a non-string target, invalid input or invalid/unsupported options.
   * @throws {RangeError} For an unknown or non-convertible target, unknown source hint, invalid
   * mode or malformed locale tag.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#convertcasevalue-targetcase-options
   */
  function convertCase(
    value: CaseInput,
    targetCase: WordCase,
    options?: SupportedOptions<WordOptions> | CaseName
  ): string;

  /**
   * Converts text to the requested case.
   * This overload accepts a primitive string for sentence conversion. Word settings require
   * `splitWords: true`; a valid string source hint is ignored.
   * @param value A primitive string; values are not coerced.
   * @param targetCase The sentence target; input must be a string.
   * @param [options] Sentence settings; word flags require `splitWords: true`. A valid string
   * source hint is ignored.
   * @returns The selected converter’s result, using its input, option and formatting rules.
   * @throws {TypeError} For a non-string target, invalid input or invalid/unsupported options.
   * @throws {RangeError} For an unknown or non-convertible target, unknown source hint, invalid
   * mode or malformed locale tag.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#convertcasevalue-targetcase-options
   */
  function convertCase(
    value: string,
    targetCase: 'sentence',
    options?: SupportedOptions<SentenceOptions> | CaseName
  ): string;

  /**
   * Converts text to the requested case.
   * This overload accepts a primitive string and locale settings for any conversion target. Use a
   * narrower target type for word-specific settings or fragment arrays. A valid source hint is
   * ignored on text targets.
   * @param value A primitive string; values are not coerced.
   * @param targetCase A conversion target; `CASES.MIXED` is not accepted.
   * @param [options] Locale settings or a legacy source hint. Use a narrower target type to supply
   * word-specific options.
   * @returns The selected converter’s result, using its input, option and formatting rules.
   * @throws {TypeError} For a non-string target, invalid input or invalid/unsupported options.
   * @throws {RangeError} For an unknown or non-convertible target, unknown source hint, invalid
   * mode or malformed locale tag.
   * Getter and proxy-trap errors propagate unchanged.
   * @see https://github.com/fishgoldworks/go-strings/blob/master/docs/API.md#convertcasevalue-targetcase-options
   */
  function convertCase(
    value: string,
    targetCase: TargetCase,
    options?: SupportedOptions<LocaleOptions> | CaseName
  ): string;
}
export = strings;
