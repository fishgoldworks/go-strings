'use strict';

// Executed in a real browser by test-browser.js; DOM values cannot be simulated
// by an ordinary Node object (including a Proxy or Symbol.toStringTag spoof).
module.exports = async function browserHostContracts(S, document, check) {
  const frame = document.createElement('iframe');
  const ready = new Promise((resolve) => {
    frame.onload = resolve;
  });

  frame.src = 'about:blank';
  document.body.append(frame);
  await ready;
  try {
    const foreign = frame.contentWindow;

    check(S.count(new foreign.String('aba'), new foreign.RegExp('a', 'g')), 2);
    const regex = new foreign.RegExp('a', 'g');

    regex.lastIndex = 12;
    Object.freeze(regex);
    check(S.replaceAll('aba', regex, 'x'), 'xbx');
    check(regex.lastIndex, 12);
    const invokes = [
      (cb) => S.replace('aa', 'a', cb),
      (cb) => S.replaceAll('aa', /a/, cb, { includeCaptures: true }),
      (cb) => S.replaceLast('aa', 'a', cb),
      (cb) => S.replaceMany('aa', [{ target: 'a', replacement: cb }]),
      (cb) => S.replaceRange('aa', 0, 1, cb)
    ];
    const throwsSync = (action, label) => {
      let caught;

      try {
        action();
      } catch (error) {
        caught = error;
      }

      if (caught?.name !== 'TypeError' || !/synchronous/.test(caught.message)) {
        throw Error('Callable host thenable was not rejected synchronously: ' + label + '; ' + caught);
      }
    };

    for (const [realm, host] of [document.all, foreign.document.all].entries()) {
      check(host === undefined, false);
      check(Reflect.apply(host, undefined, ['missing-go-strings-test-element']), null);
      for (const [api, invoke] of invokes.entries()) {
        let reads = 0,
          conversions = 0,
          calls = 0;
        const thenable = {
          get then() {
            reads++;

            return host;
          },
          toString() {
            conversions++;

            return 'X';
          }
        };

        throwsSync(
          () =>
            invoke(() => {
              calls++;

              return thenable;
            }),
          'callable then realm=' + realm + ' api=' + api
        );
        check([reads, conversions, calls], [1, 0, 1]);
        // A noncallable then member remains an ordinary stringifiable result.
        check(
          invoke(() => ({
            then: {},
            toString() {
              return 'X';
            }
          })),
          invoke('X')
        );
        check(
          invoke(() => undefined),
          invoke('undefined')
        );
        check(
          invoke(() => host),
          invoke(String(host))
        );
      }

      const descriptor = Object.getOwnPropertyDescriptor(host, 'then');
      let hostReads = 0,
        thenCalls = 0;

      Object.defineProperty(host, 'then', {
        configurable: true,
        get() {
          hostReads++;

          return () => {
            thenCalls++;
          };
        }
      });
      try {
        check(typeof host.then, 'function');
        for (const [api, invoke] of invokes.entries()) {
          hostReads = 0;
          throwsSync(() => invoke(() => host), 'host result realm=' + realm + ' api=' + api);
          check([hostReads, thenCalls], [1, 0]);
          // Direct non-function replacement values still use String(value).
          if (typeof host !== 'function') {
            check(invoke(host), invoke(String(host)));
            check(hostReads, 1);
          }
        }
      } finally {
        if (descriptor) Object.defineProperty(host, 'then', descriptor);
        else delete host.then;
      }

      // HTMLDDA's unusual typeof must not make observable object coercion a
      // once-only primitive fast path. Both local and foreign values participate.
      const primitive = Object.getOwnPropertyDescriptor(host, Symbol.toPrimitive);
      let conversions = 0;
      let failure;

      Object.defineProperty(host, Symbol.toPrimitive, {
        configurable: true,
        value(hint) {
          check(hint, 'string');
          conversions++;
          if (conversions === 2 && failure !== undefined) throw failure;

          return String(conversions);
        }
      });
      try {
        // Some engines expose a foreign HTMLAllCollection as a function. That
        // follows the existing callback contract; its returned value still coerces.
        const replacement = typeof host === 'function' ? () => host : host;
        const repeated = [
          (target, value) => S.replaceAll('aa', target, value),
          (target, value) => S.replaceAll('aa', [target], value, { includeCaptures: true }),
          (target, value) => S.replaceAll('aa', [target, 'missing'], value),
          (target, value) => S.replaceMany('aa', [{ target, replacement: value }]),
          (target, value) => S.replaceMany('aa', [{ target, replacement: value }], { includeCaptures: true }),
          (target, value) =>
            S.replaceMany('aa', [
              { target, replacement: value },
              { target: 'missing', replacement: value }
            ])
        ];

        for (const invoke of repeated) {
          for (const target of ['a', /a/]) {
            conversions = 0;
            if (typeof host === 'function') {
              check(invoke(target, host), 'nullnull');
              check(conversions, 0);
            }

            check(invoke(target, replacement), '12');
            check(conversions, 2);
            conversions = 0;
            check(invoke('missing', replacement), 'aa');
            check(conversions, 0);
            check(invoke(target, undefined), 'undefinedundefined');
            check(invoke(target, null), 'nullnull');
            check(conversions, 0);
            conversions = 0;
            failure = new Error('second host conversion');
            let caught;

            try {
              invoke(target, replacement);
            } catch (error) {
              caught = error;
            }

            check(caught === failure, true);
            check(conversions, 2);
            failure = undefined;
          }

          conversions = 0;
          check(invoke('', replacement), '1a2a3');
          check(conversions, 3);
        }
      } finally {
        if (primitive) Object.defineProperty(host, Symbol.toPrimitive, primitive);
        else delete host[Symbol.toPrimitive];
      }
    }

    return {
      foreignValues: 'passed',
      hostThenables: 'passed',
      hostReplacementCoercion: 'passed',
      replacementAPIs: invokes.length
    };
  } finally {
    frame.remove();
  }
};
