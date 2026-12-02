import S = require('go-strings');
import contains = require('go-strings/contains');
import replaceRange = require('go-strings/replaceRange');
import old = require('go-strings/src/Strings');
import oldContains = require('go-strings/src/contains');
import oldContainsJs = require('go-strings/src/contains.js');
import { search, type Match, type SearchTarget, type TruncateOptions } from 'go-strings';

const bool: boolean = contains('text', /t/g, 0);
const oldBool: boolean = oldContains(new String('abc'), 'b');
const oldBoolJs: boolean = oldContainsJs('abc', /a/);
const target: SearchTarget = new String('b');
const match: Match | undefined = search('abc', target);
const matches: Match[] = S.searchAll('abc', Object.freeze(['a', /b/]));
const choices: ReadonlyArray<SearchTarget> = ['a', new String('b'), /c/];
const count: number = S.count('abc', choices);
const options: TruncateOptions = { unit: 'grapheme', suffix: new String('…') };
const optionalOptions: TruncateOptions = { suffix: undefined, unit: undefined, avoidSlicingWord: undefined };
const short: string = S.truncate('👩🏽‍💻 text', 4, options);
const legacyShort: string = S.truncate('hello world', 8, true);
const dynamicOption: boolean | TruncateOptions = Math.random() ? true : options;

S.truncate('abc', 2, dynamicOption);
const wordMode: boolean = Math.random() > 0.5;

S.truncate('abc', 2, { avoidSlicingWord: wordMode, separator: undefined });
S.truncate('abc', 2, { separator: /,/, avoidSlicingWord: false });
// @ts-expect-error A separator cannot be combined with word preservation.
S.truncate('abc', 2, { separator: ',', avoidSlicingWord: true });
const pair: [string, string] | undefined = S.splitOnce('a=b=c', '=');
const lastPair: [string, string] | undefined = S.splitLast('file.tar.gz', '.');

if (pair) {
  const before: string = pair[0];
  const after: string = pair[1];
}

const replaced: string = replaceRange('abc', 1, 2, function (value, index, input) {
  const a: string = value;
  const b: number = index;
  const c: string = input;
  const d: string = this;
  // @ts-expect-error index is a number, not any
  const wrong: string = index;

  return a + b + c + d;
});

S.replace('abc', /b/, (value, index, input) => {
  const a: string = value;
  const b: number = index;
  const c: string = input;
  // @ts-expect-error match is string, not any
  const wrong: number = value;

  return Symbol(a + b + c);
});
S.replaceAll('abc', choices, (value, index) => value + index);
S.replaceLast('abc', /b/, (value, index) => value + index);
S.replace('abc', /b/, undefined);
S.replace('abc', /b/, { toString: () => 'x' });
const unknownReplacement: unknown = null;

S.replace('abc', /b/, unknownReplacement);
S.append('a', 1, null, undefined, Symbol('x'), {}, () => 'x');
S.insert('abc', 1, undefined);
S.removePrefix('draft-report', new String('draft-'));
S.removeSuffix('report.csv', '.csv');
S.removeRange('abc', 1);
old.splitLast('a.b.c', '.');

// @ts-expect-error input strings are not implicitly coerced
S.contains(42, '4');
// @ts-expect-error scalar target only
S.contains('abc', ['a']);
// @ts-expect-error literal-only indexOf
S.indexOf('abc', /b/);
// @ts-expect-error scalar split target
S.splitOnce('abc', ['b']);
// @ts-expect-error literal-only boundary removal
S.removePrefix('abc', /a/);
// @ts-expect-error explicit range end required
replaceRange('abc', 1);
// @ts-expect-error replacement argument required (explicit undefined is permitted)
replaceRange('abc', 1, 2);
// @ts-expect-error numeric start required
replaceRange('abc', '1', 2, 'X');
// @ts-expect-error supported unit names are a closed set
S.truncate('abc', 2, { unit: 'word' });
// @ts-expect-error suffix is a string
S.truncate('abc', 2, { suffix: 0 });
// @ts-expect-error no silent option typos
S.truncate('abc', 2, { sufix: '…' });
// @ts-expect-error no null option
S.truncate('abc', 2, null);
// @ts-expect-error missing match must be handled
const requiredMatch: Match = search('abc', 'z');
// @ts-expect-error missing delimiter must be handled
const requiredPair: [string, string] = S.splitLast('abc', '.');

// Independent review: callback types must not escape through a value overload.
// @ts-expect-error incompatible explicit match annotation
S.replace('abc', 'b', (value: number) => value.toFixed(2));
// @ts-expect-error incompatible explicit index annotation
S.replaceAll('abc', 'b', (value: string, index: string) => index.toUpperCase());
// @ts-expect-error incompatible callback in last replacement
S.replaceLast('abc', 'b', (value: Date) => value.getFullYear());
// @ts-expect-error incompatible range callback
S.replaceRange('abc', 1, 2, (value: Date) => value.getFullYear());
// @ts-expect-error async replacement is not supported
S.replace('abc', 'b', async () => 'X');
// @ts-expect-error async all replacement is not supported
S.replaceAll('abc', 'b', async () => 'X');
// @ts-expect-error promise-or-string callback is not synchronously safe
S.replaceLast('abc', 'b', () => (Math.random() ? Promise.resolve('X') : 'X'));
// @ts-expect-error thenable callback result is not supported
S.replaceRange('abc', 1, 2, () => ({ then() {} }));
S.replace('abc', 'b', () => () => 'function result');
S.replace('abc', 'b', Promise.resolve('non-callback values remain stringified'));
S.replaceAll(
  'a=1',
  /(\w)=(\d)/,
  (m, i, input, meta) => {
    const captures: readonly (string | undefined)[] = meta.captures;
    const named: string | undefined = meta.groups?.name;

    return captures.join(':');
  },
  { includeCaptures: true, fromIndex: 0 }
);
S.replaceLast('ab', /(b)/, (m, i, input, meta) => meta.captures[0], { includeCaptures: true });
S.replace(
  'a',
  /(a)/,
  // @ts-expect-error four required arguments require explicit capture opt-in
  (m: string, i: number, s: string, meta: import('go-strings').CaptureMetadata) => meta.captures[0]
);
// @ts-expect-error async capture callback is not allowed
S.replaceAll('a', /(a)/, async (m, i, input, meta) => meta.captures[0], { includeCaptures: true });
// @ts-expect-error unknown options rejected
S.replaceAll('a', 'a', 'X', { includeCapture: true });
S.replaceMany('draft final', [
  { target: 'draft', replacement: 'final' },
  { target: 'final', replacement: 'published' }
]);
S.replaceMany('abc', [
  { target: 'a', replacement: (m, i, input) => m + i + input },
  { target: /b/, replacement: 2 }
]);
S.replaceMany('a', [{ target: /(a)/, replacement: (m, i, s, meta) => meta.captures[0] }], { includeCaptures: true });
const ruleArray = [
  { target: 'a', replacement: 'X' },
  { target: /b/, replacement: (v: string) => v.toUpperCase() }
];

S.replaceMany('ab', ruleArray);
const frozenRules = [{ target: 'a', replacement: 'X' }] as const;

S.replaceMany('ab', frozenRules);
// @ts-expect-error incompatible rule callback
S.replaceMany('a', [{ target: 'a', replacement: (m: number) => m.toFixed(2) }]);
// @ts-expect-error async rule callback
S.replaceMany('a', [{ target: 'a', replacement: async () => 'X' }]);
// @ts-expect-error rule requires replacement even for an empty input
S.replaceMany('', [{ target: 'a' }]);
// @ts-expect-error scalar target required for each rule
S.replaceMany('a', [{ target: ['a'], replacement: 'X' }]);
// @ts-expect-error no silently ignored rule keys
S.replaceMany('a', [{ target: 'a', replacement: 'X', other: true }]);
const escaped: string = S.escapeRegExp(new String('C++'));
const graphemeCount: number = S.countGraphemes('👩🏽‍💻');

S.truncate('cat, dog, mouse', 12, { separator: ', ', suffix: '…' });
S.truncate('cat, dog, mouse', 12, { separator: /, /, suffix: '…' });
// @ts-expect-error separator is scalar
S.truncate('a', 1, { separator: [] });
// @ts-expect-error no implicit coercion for grapheme input
S.countGraphemes(1);
// @ts-expect-error escaping requires input text, not a regex
S.escapeRegExp(/a/);

S.replaceMany('ab', [
  { target: 'a', replacement: (v) => v.length },
  { target: 'b', replacement: (v) => new Date() }
]);
S.replaceMany('ab', [
  { target: 'a', replacement: 'X' },
  // @ts-expect-error async rule cannot hide in a mixed rules list
  { target: 'b', replacement: async (v) => v }
]);
S.replaceMany('ab', [
  { target: 'a', replacement: 'X' },
  // @ts-expect-error explicit incompatible callback cannot hide in mixed rules
  { target: 'b', replacement: (v: number) => v }
]);
// @ts-expect-error thenable result rejected for captures too
S.replaceLast('ab', /(b)/, (m, i, s, meta) => ({ then() {} }), { includeCaptures: true });
const callbackUnionResult = (m: string) => (Math.random() ? m : Promise.resolve(m));

// @ts-expect-error known union of sync and async results is not safe
S.replaceMany('a', [{ target: 'a', replacement: callbackUnionResult }]);

// Expanded unique-scenario declaration contracts (also exercised after npm install).
const scenarioRuleList: readonly S.ReplacementRule<string>[] = Object.freeze([
  { target: /a/, replacement: (value: string) => value.toUpperCase() }
]);

S.replaceMany('a', scenarioRuleList);
const scenarioCaptureList: readonly S.CaptureReplacementRule<string>[] = [
  {
    target: /(a)/,
    replacement: (value, index, input, meta) => meta.captures[0] ?? value
  }
];

S.replaceMany('a', scenarioCaptureList, { includeCaptures: true });
const scenarioCaptureOptions = { includeCaptures: true, fromIndex: undefined } as const;

S.replace(
  'a',
  /(a)/,
  function (value, index, input, metadata) {
    const receiver: string = this;
    const capture: string | undefined = metadata.captures[10];

    // @ts-expect-error metadata captures are readonly snapshots in the public types
    metadata.captures.push('changed');
    // @ts-expect-error metadata captures cannot be reassigned
    metadata.captures = [];
    if (metadata.groups !== undefined) {
      const group: string | undefined = metadata.groups['missing'];

      // @ts-expect-error group dictionary is readonly
      metadata.groups['changed'] = 'x';
    }

    return receiver + (capture ?? value);
  },
  scenarioCaptureOptions
);
S.replaceMany('a', [
  { target: 'a', replacement: undefined },
  { target: /b/, replacement: Symbol('symbol') },
  { target: 'c', replacement: 123n },
  { target: 'd', replacement: { then: 0, toString: () => 'd' } }
]);
const scenarioMetadataCallback = (m: string, i: number, input: string, c: S.CaptureMetadata) => c.captures[0];

// @ts-expect-error explicit false must not allow required fourth callback argument
S.replaceAll('a', /(a)/, scenarioMetadataCallback, { includeCaptures: false });
// @ts-expect-error ordinary numeric position must not allow required fourth argument
S.replaceLast('a', /(a)/, scenarioMetadataCallback, 0);
// @ts-expect-error range callbacks never receive metadata
S.replaceRange('a', 0, 1, scenarioMetadataCallback);
// @ts-expect-error rule callbacks need explicit capture opt-in too
S.replaceMany('a', [{ target: /(a)/, replacement: scenarioMetadataCallback }]);
const scenarioWrongThis = function (this: number, value: string) {
  return value;
};

// @ts-expect-error callbacks receive the original string as their this context
S.replace('a', 'a', scenarioWrongThis);
// @ts-expect-error callbacks receive the original input as a string
S.replaceMany('a', [{ target: 'a', replacement: (m: string, i: number, input: boolean) => input }]);
// @ts-expect-error capture metadata has its own structured type
S.replace('a', /(a)/, (m: string, i: number, input: string, metadata: number) => metadata, { includeCaptures: true });
// @ts-expect-error Promise-like return from a declared callback is not synchronous
S.replaceRange('a', 0, 1, (m: string): PromiseLike<string> => Promise.resolve(m));
const scenarioAsyncFunction = Object.assign(() => 'x', { then() {} });

// @ts-expect-error callable thenable result is also forbidden
S.replaceAll('a', 'a', () => scenarioAsyncFunction);
// @ts-expect-error a metadata callback must still be synchronous
S.replaceMany('a', [{ target: /(a)/, replacement: async (m, i, s, meta) => meta.captures[0] }], {
  includeCaptures: true
});
// @ts-expect-error scalar-only target for backward splitting
S.splitLast('a', [/a/]);
// @ts-expect-error boundary trimming is literal-only
S.removeSuffix('a', /a/);
// @ts-expect-error nested target lists are invalid
S.count('a', [['a']]);
// @ts-expect-error missing match is not a required string
const scenarioRequiredFound: string = S.findLast('a', 'z');
// @ts-expect-error output position is numeric
const scenarioStringIndex: string = S.findIndex('a', 'a');

// Final independent review: configurations may select a literal OR a callback.
declare const reviewTextOrCallback: string | S.ReplacementCallback<string>;
declare const reviewNumericOrCallback: number | S.ReplacementCallback<string>;
declare const reviewUndefinedOrCallback: undefined | S.ReplacementCallback<void>;
declare const reviewObjectOrCallback: { toString(): string } | S.ReplacementCallback<Date>;
declare const reviewPromiseLiteralOrCallback: Promise<string> | S.ReplacementCallback<string>;
S.replace('a', 'a', reviewTextOrCallback);
S.replaceAll('a', 'a', reviewTextOrCallback);
S.replaceLast('a', 'a', reviewTextOrCallback);
S.replaceRange('a', 0, 1, reviewTextOrCallback);
S.replace('a', 'a', reviewNumericOrCallback);
S.replaceAll('a', 'a', reviewNumericOrCallback);
S.replaceLast('a', 'a', reviewObjectOrCallback);
S.replaceRange('a', 0, 1, reviewUndefinedOrCallback);
S.replace('a', 'a', reviewPromiseLiteralOrCallback);
declare const reviewCapturedOrLiteral: number | S.CaptureReplacementCallback<string>;
S.replace('a', /(a)/, reviewCapturedOrLiteral, { includeCaptures: true });
S.replaceAll('a', /(a)/, reviewCapturedOrLiteral, { includeCaptures: true });
S.replaceLast('a', /(a)/, reviewCapturedOrLiteral, { includeCaptures: true });
S.replace<string>('a', 'a', 'X');
S.replace<string>('a', 'a', (m) => m.toUpperCase());
S.replaceAll<string>('a', 'a', 'X', { includeCaptures: true });
S.replaceRange<number>('a', 0, 1, 3);
S.replaceLast<string>('a', /a/, (m) => m, { includeCaptures: true });
declare const reviewInvalidParameter: string | ((m: number) => string);
// @ts-expect-error literal branch must not hide incompatible callback parameters
S.replace('a', 'a', reviewInvalidParameter);
// @ts-expect-error invalid callbacks remain rejected in all-match unions
S.replaceAll('a', 'a', reviewInvalidParameter);
// @ts-expect-error invalid callbacks remain rejected in last-match unions
S.replaceLast('a', 'a', reviewInvalidParameter);
// @ts-expect-error invalid callbacks remain rejected in range unions
S.replaceRange('a', 0, 1, reviewInvalidParameter);
declare const reviewAsyncUnion: string | ((m: string) => Promise<string>);
// @ts-expect-error literals cannot hide async callbacks
S.replace('a', 'a', reviewAsyncUnion);
// @ts-expect-error literals cannot hide async callbacks
S.replaceAll('a', 'a', reviewAsyncUnion);
// @ts-expect-error literals cannot hide async callbacks
S.replaceLast('a', 'a', reviewAsyncUnion);
// @ts-expect-error literals cannot hide async callbacks
S.replaceRange('a', 0, 1, reviewAsyncUnion);
// @ts-expect-error captured callback union needs guaranteed capture opt-in
S.replace('a', /a/, reviewCapturedOrLiteral);
// @ts-expect-error false opt-in is not sufficient for a required fourth parameter
S.replaceAll('a', /a/, reviewCapturedOrLiteral, { includeCaptures: false });
declare const reviewDynamicOptions: S.ReplacementOptions;
// @ts-expect-error boolean opt-in may be false at runtime
S.replaceLast('a', /a/, reviewCapturedOrLiteral, reviewDynamicOptions);
declare const reviewAsyncCapture: number | ((m: string, i: number, s: string, c: S.CaptureMetadata) => Promise<string>);
// @ts-expect-error capture unions must reject async callbacks too
S.replace('a', /a/, reviewAsyncCapture, { includeCaptures: true });
// @ts-expect-error capture unions must reject async callbacks too
S.replaceAll('a', /a/, reviewAsyncCapture, { includeCaptures: true });
// @ts-expect-error capture unions must reject async callbacks too
S.replaceLast('a', /a/, reviewAsyncCapture, { includeCaptures: true });

// Second review: unparameterized rule aliases must preserve callback context.
const contextualRules: S.ReplacementRule[] = [
  {
    target: 'draft',
    replacement: function (match, index, input) {
      const text: string = match;
      const position: number = index;
      const source: string = input;
      const receiver: string = this;
      // @ts-expect-error context is string, not any
      const wrongMatch: number = match;
      // @ts-expect-error context is number, not any
      const wrongIndex: string = index;

      return text + position + source + receiver;
    }
  }
];

S.replaceMany('draft', contextualRules);
const contextualCaptureRules: readonly S.CaptureReplacementRule[] = [
  {
    target: /(draft)/,
    replacement: function (match, index, input, metadata) {
      const value: string = match;
      const position: number = index;
      const source: string = input;
      const receiver: string = this;
      const captures: readonly (string | undefined)[] = metadata.captures;
      // @ts-expect-error metadata is not any
      const wrongMetadata: string = metadata;

      // @ts-expect-error captures are readonly in the public contract
      metadata.captures.push('extra');

      return captures[0] ?? value + position + source + receiver;
    }
  }
];

S.replaceMany('draft', contextualCaptureRules, { includeCaptures: true });
const contextualSafeUnknown: S.SafeReplacement<unknown> = (match, index, input) => {
  // @ts-expect-error context is string, not any
  const wrong: number = input;

  return match + index + input;
};

const contextualCaptureUnknown: S.SafeCaptureReplacement<unknown> = (match, index, input, metadata) => {
  // @ts-expect-error context is number, not any
  const wrong: string = index;

  return metadata.groups?.name ?? match + input;
};

S.replace('a', 'a', contextualSafeUnknown);
S.replaceAll('a', /(?<name>a)/, contextualCaptureUnknown, { includeCaptures: true });
// These aliases still accept all unknown values: do not constrain legitimate literal conversion.
declare const contextualUnknownValue: unknown;
const contextualUnknownRules: S.ReplacementRule[] = [
  { target: 'a', replacement: contextualUnknownValue },
  { target: 'b', replacement: null },
  { target: 'c', replacement: undefined },
  { target: 'd', replacement: Symbol('value') },
  { target: 'e', replacement: 123n },
  { target: 'f', replacement: Object.create(null) }
];

S.replaceMany('abc', contextualUnknownRules);
const contextualUnknownCaptureRule: S.CaptureReplacementRule = { target: 'a', replacement: contextualUnknownValue };

S.replaceMany('abc', [contextualUnknownCaptureRule], { includeCaptures: true });
// `satisfies` retains the actual callback result types for checking at the call site.
const contextualConfigured = [
  { target: /draft/, replacement: (match) => match.toUpperCase() }
] satisfies S.ReplacementRule[];

S.replaceMany('draft', contextualConfigured);
const contextualCaptureConfigured = [
  { target: /(draft)/, replacement: (match, index, input, metadata) => metadata.captures[0] }
] satisfies S.CaptureReplacementRule[];

S.replaceMany('draft', contextualCaptureConfigured, { includeCaptures: true });
// @ts-expect-error capture requirement survives the satisfies configuration
S.replaceMany('draft', contextualCaptureConfigured);
const contextualAsyncConfigured = [{ target: 'a', replacement: async (match) => match }] satisfies S.ReplacementRule[];

// @ts-expect-error inferred Promise return survives the satisfies configuration
S.replaceMany('a', contextualAsyncConfigured);
const contextualAsyncCaptureConfigured = [
  { target: /(a)/, replacement: async (match, index, input, metadata) => metadata.captures[0] }
] satisfies S.CaptureReplacementRule[];

// @ts-expect-error known async capture callback remains disallowed
S.replaceMany('a', contextualAsyncCaptureConfigured, { includeCaptures: true });

// Retain known then-property information and accept safe callback alternatives.
type TypeEqual<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type AssertType<T extends true> = T;
type SynchronousOptionalThen = { then?: () => void };
type SynchronousMixedThen = { then: (() => void) | null };
type SynchronousOptionalRejected = AssertType<TypeEqual<S.SynchronousResult<SynchronousOptionalThen>, never>>;
type SynchronousMixedRejected = AssertType<TypeEqual<S.SynchronousResult<SynchronousMixedThen>, never>>;
type SynchronousUnionRejected = AssertType<TypeEqual<S.SynchronousResult<string | SynchronousOptionalThen>, never>>;
type SynchronousUnknownPreserved = AssertType<TypeEqual<S.SynchronousResult<unknown>, unknown>>;
type SynchronousVoidPreserved = AssertType<TypeEqual<S.SynchronousResult<void>, void>>;
type SynchronousNeverPreserved = AssertType<TypeEqual<S.SynchronousResult<never>, never>>;
type SynchronousPlainPreserved = AssertType<TypeEqual<S.SynchronousResult<{ value: string }>, { value: string }>>;
type SynchronousNonCallablePreserved = AssertType<
  TypeEqual<S.SynchronousResult<{ then?: string | null }>, { then?: string | null }>
>;

declare const synchronousOptionalCallback: () => SynchronousOptionalThen;
declare const synchronousMixedCallback: () => SynchronousMixedThen;
// @ts-expect-error a known optional callable then must be ruled out before returning the object
S.replace('a', 'a', synchronousOptionalCallback);
// @ts-expect-error a callable alternative in a then-property union is not safely synchronous
S.replaceAll('a', 'a', synchronousMixedCallback);
// @ts-expect-error last replacements enforce the same optional-then contract
S.replaceLast('a', 'a', synchronousOptionalCallback);
// @ts-expect-error range replacements also reject callable alternatives
S.replaceRange('a', 0, 1, synchronousMixedCallback);
// @ts-expect-error rules must not erase optional-then information
S.replaceMany('a', [{ target: 'a', replacement: synchronousOptionalCallback }]);
// @ts-expect-error metadata opt-in does not allow a callable then-property alternative
S.replaceAll('a', /(a)/, (m, i, input, metadata): SynchronousMixedThen => ({ then() {} }), { includeCaptures: true });
S.replaceMany('a', [
  { target: 'a', replacement: 'x' },
  // @ts-expect-error mixed rule collections must preserve their known callback-result alternatives
  { target: /a/, replacement: synchronousMixedCallback }
]);

// Ordinary non-callable values, primitive results, and unknown type erasure remain supported.
S.replace('a', 'a', (): { then?: string | null } => ({ then: null }));
S.replaceAll('a', 'a', (): { then?: never } => ({}));
S.replaceLast('a', 'a', (): void => undefined);
S.replaceRange('a', 0, 1, (): never => {
  throw new Error('callback failure');
});
S.replaceMany('a', [{ target: 'a', replacement: (): unknown => 'x' }]);
declare const synchronousOptionalValue: SynchronousOptionalThen;
S.replaceAll('a', 'a', synchronousOptionalValue);
S.replaceMany('a', [{ target: 'a', replacement: synchronousOptionalValue }]);

// Choosing between synchronous functions with different return types is a valid configuration.
declare const synchronousAlternatives: S.ReplacementCallback<string> | S.ReplacementCallback<number>;
declare const synchronousCaptureAlternatives:
  S.CaptureReplacementCallback<string> | S.CaptureReplacementCallback<number>;
S.replace('a', 'a', synchronousAlternatives);
S.replaceAll('a', 'a', synchronousAlternatives);
S.replaceLast('a', 'a', synchronousAlternatives);
S.replaceRange('a', 0, 1, synchronousAlternatives);
S.replaceMany('a', [{ target: 'a', replacement: synchronousAlternatives }]);
S.replace('a', /a/, synchronousCaptureAlternatives, { includeCaptures: true });
S.replaceAll('a', /a/, synchronousCaptureAlternatives, { includeCaptures: true });
S.replaceLast('a', /a/, synchronousCaptureAlternatives, { includeCaptures: true });
S.replaceMany('a', [{ target: /a/, replacement: synchronousCaptureAlternatives }], { includeCaptures: true });
// Explicit result generics must remain source-compatible.
S.replace<string | number>('a', 'a', synchronousAlternatives);
S.replaceAll<string | number>('a', /a/, synchronousCaptureAlternatives, { includeCaptures: true });
S.replaceRange<string | number>('a', 0, 1, synchronousAlternatives);
declare const asyncCallbackAlternative: ((m: string) => string) | ((m: string) => Promise<string>);
// @ts-expect-error accepting callback unions must not admit one async alternative
S.replace('a', 'a', asyncCallbackAlternative);
// @ts-expect-error all replacements must reject an async alternative
S.replaceAll('a', 'a', asyncCallbackAlternative);
// @ts-expect-error last replacements must reject an async alternative
S.replaceLast('a', 'a', asyncCallbackAlternative);
// @ts-expect-error range replacements must reject an async alternative
S.replaceRange('a', 0, 1, asyncCallbackAlternative);
// @ts-expect-error known required metadata still needs guaranteed capture opt-in
S.replaceAll('a', /a/, synchronousCaptureAlternatives);

// Exact returned signatures: assignment alone would also succeed for accidentally widened `any`.
type PublicApiExpectedReturns = {
  append: string;
  contains: boolean;
  count: number;
  countGraphemes: number;
  escapeRegExp: string;
  find: string | undefined;
  findAll: string[];
  findIndex: number;
  findLast: string | undefined;
  findLastIndex: number;
  indexOf: number;
  insert: string;
  lastIndexOf: number;
  remove: string;
  removeAll: string;
  removeLast: string;
  removeRange: string;
  removePrefix: string;
  removeSuffix: string;
  replace: string;
  replaceAll: string;
  replaceLast: string;
  replaceMany: string;
  replaceRange: string;
  search: S.Match | undefined;
  searchAll: S.Match[];
  searchLast: S.Match | undefined;
  splitOnce: [before: string, after: string] | undefined;
  splitLast: [before: string, after: string] | undefined;
  truncate: string;
  lowerCase: string;
  upperCase: string;
  capitalise: string;
  sentenceCase: string;
  camelCase: string;
  pascalCase: string;
  snakeCase: string;
  upperSnakeCase: string;
  kebabCase: string;
  titleCase: string;
  titleKebabCase: string;
  noCase: string;
  splitWords: string[];
  caseOf: S.DetectedCase | null;
  convertCase: string;
};
type PublicApiActualReturns = { [K in keyof PublicApiExpectedReturns]: ReturnType<(typeof S)[K]> };
type PublicApiReturnsExact = AssertType<TypeEqual<PublicApiActualReturns, PublicApiExpectedReturns>>;
type PublicApiKeysExact = AssertType<TypeEqual<keyof typeof S, keyof PublicApiExpectedReturns | 'CASES'>>;
// Callback-body inference must survive overload changes (not just annotate a correct callback).
S.replaceAll('a', 'a', function (match, index, input) {
  type MatchInferred = AssertType<TypeEqual<typeof match, string>>;
  type IndexInferred = AssertType<TypeEqual<typeof index, number>>;
  type InputInferred = AssertType<TypeEqual<typeof input, string>>;
  const receiver: string = this;

  return receiver + match + index + input;
});
S.replaceAll(
  'a',
  /(a)/,
  function (match, index, input, metadata) {
    type MatchInferred = AssertType<TypeEqual<typeof match, string>>;
    type IndexInferred = AssertType<TypeEqual<typeof index, number>>;
    type InputInferred = AssertType<TypeEqual<typeof input, string>>;
    type MetadataInferred = AssertType<TypeEqual<typeof metadata, S.CaptureMetadata>>;
    const receiver: string = this;

    return receiver + (metadata.captures[0] ?? match) + index + input;
  },
  { includeCaptures: true }
);

// Explicit result types remain a stable escape hatch for mixed literal/callback configurations.
declare const synchronousMixedAlternatives: number | ((match: string) => string) | ((match: string) => number);
S.replace<string | number>('a', 'a', synchronousMixedAlternatives);
S.replaceAll<string | number>('a', 'a', synchronousMixedAlternatives);
S.replaceLast<string | number>('a', 'a', synchronousMixedAlternatives);
S.replaceRange<string | number>('a', 0, 1, synchronousMixedAlternatives);
function synchronousForwardCallback<R>(callback: S.ReplacementCallback<R>): string {
  return S.replaceAll('a', 'a', callback);
}

function synchronousForwardCapture<R>(callback: S.CaptureReplacementCallback<R>): string {
  return S.replaceAll('a', /(a)/, callback, { includeCaptures: true });
}

// Generic constraints must retain known asynchronous result information.
function genericPromiseResult<T extends Promise<string>>(callback: () => T): string {
  // @ts-expect-error a generic Promise subtype is still asynchronous
  return S.replaceAll('a', 'a', callback);
}

function genericRequiredThen<T extends { then(): void }>(callback: () => T): string {
  // @ts-expect-error a generic callable-then result is asynchronous
  return S.replace('a', 'a', callback);
}

function genericOptionalThen<T extends { then?: () => void }>(callback: () => T): string {
  // @ts-expect-error a generic optional callable then is not safely synchronous
  return S.replaceLast('a', 'a', callback);
}

function genericUnionThen<T extends { then: (() => void) | null }>(callback: () => T): string {
  // @ts-expect-error a generic then-property union retains its callable alternative
  return S.replaceRange('a', 0, 1, callback);
}

function genericPromiseRules<T extends Promise<string>>(callback: () => T): string {
  // @ts-expect-error generic asynchronous callbacks cannot escape through rule inference
  return S.replaceMany('a', [{ target: 'a', replacement: callback }]);
}

function genericPromiseCaptures<T extends Promise<string>>(callback: () => T): string {
  // @ts-expect-error capture opt-in preserves generic asynchronous result rejection
  return S.replaceAll('a', /(a)/, callback, { includeCaptures: true });
}

function genericSynchronousString<T extends string>(callback: S.ReplacementCallback<T>): string {
  return S.replaceAll('a', 'a', callback);
}

function genericSynchronousThen<T extends { then?: string | null }>(callback: S.ReplacementCallback<T>): string {
  return S.replaceAll('a', 'a', callback);
}

// index signatures retain known callable then-property alternatives.
type IndexedThenCallableDictionary = Record<string, () => void>;
type IndexedThenMixedDictionary = Readonly<Record<string, (() => void) | string | undefined>>;
type IndexedThenPatternDictionary = Record<`the${string}`, (() => void) | null>;
type IndexedThenDictionaryRejected = AssertType<TypeEqual<S.SynchronousResult<IndexedThenCallableDictionary>, never>>;
type IndexedThenMixedDictionaryRejected = AssertType<TypeEqual<S.SynchronousResult<IndexedThenMixedDictionary>, never>>;
type IndexedThenPatternDictionaryRejected = AssertType<
  TypeEqual<S.SynchronousResult<IndexedThenPatternDictionary>, never>
>;
type IndexedThenPlainDictionary = AssertType<
  TypeEqual<S.SynchronousResult<Record<string, string>>, Record<string, string>>
>;
type IndexedThenUnknownDictionary = AssertType<
  TypeEqual<S.SynchronousResult<Record<string, unknown>>, Record<string, unknown>>
>;
type IndexedThenOtherFunctionKey = AssertType<TypeEqual<S.SynchronousResult<{ other(): void }>, { other(): void }>>;
declare const indexedThenDictionary: IndexedThenCallableDictionary;
declare const indexedThenMixedDictionary: IndexedThenMixedDictionary;
declare const indexedThenPatternDictionary: IndexedThenPatternDictionary;
// @ts-expect-error the dictionary index signature admits a callable then
S.replace('a', 'a', () => indexedThenDictionary);
// @ts-expect-error optional/mixed index values retain their callable alternative
S.replaceAll('a', 'a', () => indexedThenMixedDictionary);
// @ts-expect-error mapped keys that include then retain their callable alternative
S.replaceLast('a', 'a', () => indexedThenPatternDictionary);
// @ts-expect-error positional callbacks enforce the same synchronous-result contract
S.replaceRange('a', 0, 1, () => indexedThenDictionary);
// @ts-expect-error ordered rules cannot erase an indexed callable then
S.replaceMany('a', [{ target: 'a', replacement: () => indexedThenDictionary }]);
// @ts-expect-error capture opt-in does not make the dictionary synchronous
S.replace('a', /a/, (m, i, input, meta) => indexedThenDictionary, { includeCaptures: true });
// @ts-expect-error capture rules enforce the same indexed-result restriction
S.replaceMany('a', [{ target: /a/, replacement: (m, i, input, meta) => indexedThenMixedDictionary }], {
  includeCaptures: true
});
function indexedThenForwardDictionary<T extends IndexedThenCallableDictionary>(callback: () => T): string {
  // @ts-expect-error a generic callable dictionary still permits a callable then
  return S.replaceAll('a', 'a', callback);
}

// The restriction applies to callback results, not directly stringified dictionaries.
S.replace('a', 'a', indexedThenDictionary);
S.replaceMany('a', [{ target: 'a', replacement: indexedThenDictionary }]);
S.replace('a', 'a', (): Record<string, string> => ({ then: 'text' }));
S.replace('a', 'a', (): Record<string, unknown> => ({ then: 'runtime checked' }));
S.replace('a', 'a', () => ({ other() {} }));
S.replace('a', 'a', (): Record<number, () => void> => ({ 0() {} }));
S.replace('a', 'a', (): Record<symbol, () => void> => ({ [Symbol('other')]() {} }));

// Casing preserves target-specific contracts in the combined package.
const casingFragments: readonly string[] = ['http', 'status'];
const casingOptions: S.WordOptions = { mode: 'normalize', splitNumbers: true };
const casingOutput: string = S.convertCase(casingFragments, S.CASES.UPPER_SNAKE, casingOptions);
const casingWords: string[] = S.splitWords('XMLHttpRequest');
const detectedCase: S.DetectedCase | null = S.caseOf('user_profile');

void [casingOutput, casingWords, detectedCase];
// @ts-expect-error casing accepts primitive strings, not boxed strings
S.camelCase(new String('hello'));
// @ts-expect-error fragments are not accepted for whole-string letter casing
S.lowerCase(casingFragments);
// @ts-expect-error mixed is a detection result, not a conversion target
S.convertCase('hello', S.CASES.MIXED);
// @ts-expect-error acronym preservation is unsupported for snake case
S.snakeCase('hello', { preserveAcronyms: true });
const foreignCasingOptions: S.AcronymOptions = { preserveAcronyms: true };

// @ts-expect-error unsupported flags stay rejected on stored options
S.snakeCase('hello', foreignCasingOptions);
// @ts-expect-error sentence word options require splitWords: true
S.sentenceCase('hello', { mode: 'normalize' });
S.sentenceCase('HTTPStatus', { splitWords: true, preserveAcronyms: true });

const casingConstant: 'camel' = S.CASES.CAMEL;

void casingConstant;
// @ts-expect-error case constants remain readonly
S.CASES.CAMEL = 'pascal';

// Retain helper-type imports accepted by the original casing declarations.
import type { OptionName as CaseOptionKeys, SupportedOptions as CaseOptionConstraint } from 'go-strings';
type CasingOptionKeysMatch = AssertType<TypeEqual<S.OptionName, CaseOptionKeys>>;
type CasingOptionConstraintMatches = AssertType<
  TypeEqual<S.SupportedOptions<S.WordOptions>, CaseOptionConstraint<S.WordOptions>>
>;
const constrainedCaseOptions: CaseOptionConstraint<S.WordOptions> = { mode: 'normalize' };

S.snakeCase('HTTPStatus', constrainedCaseOptions);
// @ts-expect-error the constraint still rejects flags unsupported by snake case
const unsupportedConstrainedOptions: CaseOptionConstraint<S.WordOptions> = { preserveAcronyms: true };

void unsupportedConstrainedOptions;

const readNamedCaptures: S.CaptureReplacementCallback<string> = (match, index, input, metadata) => {
  const groups = metadata.groups;
  const toString: string | undefined = groups?.toString;
  const constructor: string | undefined = groups?.constructor;
  const hasOwnProperty: string | undefined = groups?.hasOwnProperty;
  const other: string | undefined = groups?.['ordinary'];

  // @ts-expect-error a null-prototype group record has no callable Object method
  groups?.toString();
  // @ts-expect-error this property can only be a capture or undefined
  groups?.hasOwnProperty('ordinary');

  return toString ?? constructor ?? hasOwnProperty ?? other ?? match;
};

S.replace('abcd', /(?<toString>a)(?<constructor>b)(?<hasOwnProperty>c)(?<ordinary>d)/, readNamedCaptures, {
  includeCaptures: true
});
