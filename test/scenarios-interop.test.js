'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const S = require('..');
const cases = require('./fixtures/all-cases');
const O = require('./fixtures/scenario-oracles.js');
const checkAdvanced = require('./fixtures/installed-scenarios.js');

function child(code, mode = 'commonjs', timeout = 4000) {
  const result = spawnSync(process.execPath, [...(mode === 'module' ? ['--input-type=module'] : []), '-e', code], {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    timeout,
    maxBuffer: 1024 * 1024
  });

  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stderr + result.stdout);
}

const cjsEntry = JSON.stringify(require.resolve('..'));
const esmEntry = JSON.stringify(pathToFileURL(path.resolve(__dirname, '../package/esm/index.mjs')).href);
const importer = (mode) =>
  mode === 'module' ? `const {default:S}=await import(${esmEntry});` : `const S=require(${cjsEntry});`;

test('interop: complete public inventory and advanced behavior match in CJS and ESM', async (t) => {
  const esm = await import(esmEntry.slice(1, -1));

  assert.deepEqual(
    Object.keys(esm)
      .filter((key) => key !== 'default')
      .sort(),
    Object.keys(S).sort()
  );
  for (const [name, [args, expected]] of Object.entries(cases)) {
    assert.equal(esm[name], esm.default[name]);
    assert.deepEqual(esm[name](...args), expected);
    assert.throws(() => esm[name](null, ...args.slice(1)), TypeError);
  }

  checkAdvanced(S);
  checkAdvanced(esm.default);
  let comparisons = 0;

  for (const text of ['', 'aba', '😀a', 'x\ny', '\ud800a\udc00']) {
    for (const target of ['', 'a', /a?/, /(?=a)/u, /./suy, /(?<=a)b/, /(?:)/v]) {
      for (const from of [undefined, 0, 1, text.length + 1])
        comparisons += O.assertSearchFamily(esm.default, text, target, from, 'ESM');
    }
  }

  t.diagnostic(
    `${comparisons} ESM reference-result comparisons plus all ${Object.keys(cases).length} entry fixtures and advanced consumer checks`
  );
});

for (const mode of ['commonjs', 'module']) {
  for (const setup of ['delete Intl.Segmenter', 'globalThis.Intl = undefined']) {
    test(`capabilities: ${mode} imports and ordinary operations without segmentation (${setup})`, () => {
      child(
        `${setup}; ${importer(mode)}
                const assert=${mode === 'module' ? "(await import('node:assert/strict')).default" : "require('node:assert/strict')"};
                assert.equal(S.append('a','b'),'ab'); assert.equal(S.count('aba','a'),2);
                assert.equal(S.countGraphemes(''),0); assert.equal(S.truncate('abc',3,{unit:'grapheme'}),'abc');
                assert.throws(()=>S.countGraphemes('a'),{name:'TypeError',message:/Intl.Segmenter/});
                assert.throws(()=>S.truncate('abc',2,{unit:'grapheme'}),{name:'TypeError',message:/Intl.Segmenter/});`,
        mode
      );
    });
  }

  test(`capabilities: ${mode} optional flag descriptors may be absent at import`, () => {
    child(
      `delete RegExp.prototype.hasIndices; delete RegExp.prototype.unicodeSets; ${importer(mode)}
            if(S.replaceMany('ab',[{target:/a/i,replacement:'A'}])!=='Ab')throw Error('ordinary regex');`,
      mode
    );
  });

  test(`capabilities: ${mode} native escape dispatch normalizes boxes without installing a polyfill`, () => {
    child(
      `let calls=0; RegExp.escape=value=>{if(typeof value!=='string')throw Error('not normalized');calls++;return 'native:'+value;};
            const native=RegExp.escape; ${importer(mode)}
            if(S.escapeRegExp(new String('a'))!=='native:a'||calls!==1||RegExp.escape!==native)throw Error('dispatch');`,
      mode
    );
  });

  test(`capabilities: ${mode} escape fallback works for absent and non-callable native values`, () => {
    for (const value of ['undefined', 'null', '1']) {
      child(
        `RegExp.escape=${value}; ${importer(mode)}
                if(S.escapeRegExp('a')!=='\\\\x61')throw Error('fallback');
                if(RegExp.escape!==${value})throw Error('global mutation');`,
        mode
      );
    }
  });

  test(`termination: ${mode} empty literal and zero-width regex operations finish in an isolated process`, () => {
    child(
      `${importer(mode)}
            const text='😀ab';
            const patterns=['',/(?:)/,/(?:)/u,/(?:)/v,/(?=a)/,/$/,/a*?/];
            for(const target of patterns){
                S.count(text,target); S.searchAll(text,target); S.replaceAll(text,target,'-');
                S.removeAll(text,target); S.splitLast(text,target);
                S.replaceMany(text,[{target,replacement:'-'}]); S.truncate(text,2,{separator:target});
            }`,
      mode
    );
  });
}

test('capabilities: segmentation is lazy, shared between consumers and cached after the first use', () => {
  child(`const Native=Intl.Segmenter; let constructions=0,iterations=0;
        Intl.Segmenter=class { constructor(...args){constructions++;this.real=new Native(...args);}
            segment(str){iterations++;return this.real.segment(str);} };
        ${importer('commonjs')}
        if(constructions!==0)throw Error('eager initialization');
        S.contains('abc','b'); S.truncate('abc',2); if(constructions!==0)throw Error('ordinary calls initialize');
        if(S.countGraphemes('👩🏽‍💻')!==1)throw Error('count');
        if(S.truncate('👩🏽‍💻xy',1,{unit:'grapheme'})!=='👩🏽‍💻')throw Error('truncate');
        if(constructions!==1||iterations<2)throw Error('cache not shared');`);
});
