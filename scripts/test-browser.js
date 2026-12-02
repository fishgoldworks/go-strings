'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const launch = require('./browser-driver.js');
const args = process.argv.slice(2);

assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--package'),
  'Usage: node scripts/test-browser.js [--package PATH]'
);
const root = args.length ? path.resolve(args[1]) : path.resolve(__dirname, '../package');
const pkg = require(path.join(root, 'package.json'));
const cases = require('../test/fixtures/all-cases');
const imports = {};

for (const [key, entry] of Object.entries(pkg.exports)) {
  if (typeof entry === 'object')
    imports[key === '.' ? 'go-strings' : 'go-strings/' + key.slice(2)] = '/' + entry[0].import.default.slice(2);
}

function page(compat) {
  const programs = require('./test-examples.js').browserPrograms(root);
  const docsCode = programs
    .map(
      (program) =>
        '{ __checks.clear(); ' +
        program.code +
        '\ncheck(__checks.size, ' +
        program.assertions +
        '); documentationAssertions += __checks.size; }'
    )
    .join('\n');
  const body = compat
    ? `
        delete RegExp.prototype.unicodeSets;
        delete RegExp.prototype.hasIndices;
        delete Intl.Segmenter;
        delete RegExp.escape;
        const S=await import('go-strings');
        check(S.contains('abc', /b/),true);
        check(S.truncate('abcdef',3),'abc');
        check(S.countGraphemes(''),0);
        check(S.escapeRegExp('a-z'),'\\\\x61\\\\x2dz');
        let error;try {S.countGraphemes('x');}catch(e){error=e;}
        if(!error || !/Intl.Segmenter/.test(error.message))throw Error('Missing capability did not give focused error');
        return {mode:'capability-probe',optionalRegexGettersAbsent:true,segmenterAbsent:true,nativeEscapeAbsent:true};
    `
    : `
        let documentationAssertions = 0;
        const __checks = new Set();
        const __equal = (actual, expected, id) => { check(actual, expected); __checks.add(id); return actual; };
        const __throws = (fn, name, id) => { let caught; try { fn(); } catch (e) { caught = e; } if (caught?.name !== name) throw Error('Wrong documented error'); __checks.add(id); };
        const __log = (fn, expected, id) => {
            const original = console.log, calls = []; console.log = (...args) => calls.push(args);
            try { fn(); } finally { console.log = original; }
            check(calls.length, 1); check(calls[0].length, 1); __equal(calls[0][0], expected, id);
        };
        ${docsCode}
        check(documentationAssertions, ${programs.reduce((n, program) => n + program.assertions, 0)});
        const S=await import('go-strings');
        const cases=${JSON.stringify(cases)};
        const hostContracts=await (${require('./browser-host-contracts.js').toString()})(S,document,check);
        check(Object.keys(S).filter(x=>x!=='default').sort(),Object.keys(cases).concat('CASES').sort());
        let importChecks=0;
        for(const [name,[args,expected]] of Object.entries(cases)) {
            check(S[name](...args),expected);
            for(const alias of [name,name+'.js','src/'+name,'src/'+name+'.js']) {
                const fn=(await import('go-strings/'+alias)).default;
                if(fn!==S[name])throw Error('Wrong function identity: '+alias);
                check(fn(...args),expected);importChecks++;
            }
        }
        check(S.replaceAll('a=1 b=2',/(\\w)=(\\d)/,(m,i,s,c)=>c.captures.join(':'),{includeCaptures:true}),'a:1 b:2');
        check(S.replaceMany('a b',[{target:'a',replacement:'b'},{target:'b',replacement:'c'}]),'b c');
        const guarded = new Proxy(function(m,i,input) { 'use strict'; if(this!==input || arguments.length!==3)throw Error('callback contract');return m.toUpperCase(); },
            {get(){throw Error('callback property accessed');}});
        check(S.replaceAll('aba',['a'],guarded),'AbA');
        check(S.replaceRange('aba',0,1,guarded),'Aba');
        check(S.replaceMany('aba',[{target:'a',replacement:guarded}]),'AbA');
        check(S.count('aba',['a']),2); check(S.removeAll('aba',['a']),'b');
        for(const length of ['2',undefined,null,0.5,-1,0x100000000]) {
            const invalid=new Proxy([],{get(t,key){if(key!=='length')throw Error('entry read before validating length');return length;}});
            for(const run of [()=>S.count('a',invalid),()=>S.replaceAll('a',invalid,()=>{throw Error('callback');}),()=>S.replaceMany('a',invalid)]) {
                let error;try{run();}catch(e){error=e;}
                if(!error || error.name!==(typeof length==='number'?'RangeError':'TypeError') || !error.message.includes('.length'))throw Error('invalid array length accepted');
            }
        }


        // the synchronous rejection observer must not re-assimilate an
        // already-fulfilled payload or create a second process-level rejection.
        const observationEvents=[];
        const onRejection=event=>{event.preventDefault();observationEvents.push('unhandled');};
        addEventListener('unhandledrejection',onRejection);
        try {
            for(const invoke of [
                cb=>S.replace('aa',/a/,cb),
                cb=>S.replaceAll('aa',/a/,cb,{includeCaptures:true}),
                cb=>S.replaceLast('aa',/a/,cb),
                cb=>S.replaceMany('aa',[{target:/a/,replacement:cb}]),
                cb=>S.replaceRange('aa',0,1,cb)
            ]) {
                const payload={}, promise=Promise.resolve(payload);
                let calls=0, caught;
                try {invoke(()=>{calls++;return promise;});}catch(error){caught=error;}
                if(!(caught instanceof TypeError) || !/synchronous/.test(caught.message))throw Error('Missing synchronous rejection');
                check(calls,1);
                Object.defineProperty(payload,'then',{get(){observationEvents.push('payload-read');throw Error('Do not re-assimilate fulfillment');}});
                try {invoke(()=>Promise.reject('original rejection'));}catch(error){
                    if(!(error instanceof TypeError))throw error;
                }
            }
            await new Promise(resolve=>setTimeout(resolve,0));
            await new Promise(resolve=>setTimeout(resolve,0));
            check(observationEvents,[]);
        } finally {removeEventListener('unhandledrejection',onRejection);}

        check(S.truncate('cat, dog, mouse',12,{suffix:'…',separator:', '}),'cat, dog…');
        check(S.countGraphemes('👩🏽‍💻'),'👩🏽‍💻'.length===7?1:0);
        const fallback=(await import('/esm/src/internal/escape-regexp.mjs')).default;
        if(typeof RegExp.escape!=='function')throw Error('Native RegExp.escape required for exact-oracle comparison');
        let comparisons=0;
        for(let i=0;i<=0xffff;i++) {const v=String.fromCharCode(i);check(fallback(v),RegExp.escape(v));comparisons++;}
        let seed=0x881124;
        const rand=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
        for(let i=0;i<5000;i++) {
            const value=Array.from({length:rand(20)},()=>String.fromCodePoint(rand(0x110000))).join('');
            check(fallback(value),RegExp.escape(value));comparisons++;
        }
        return {mode:'native-module',documentationAssertions,publicFunctions:Object.keys(cases).length,importChecks,exactEscapeComparisons:comparisons,promiseObservation:'passed',hostContracts};
    `;
  // Offline modules use the real generated source. Only relative import specifiers
  // are resolved to blob URLs; no bundling, transpilation or algorithm rewrites occur.
  const sources = {};

  for (const file of fs.readdirSync(path.join(root, 'esm'), { recursive: true, withFileTypes: true })) {
    if (file.isFile() && file.name.endsWith('.mjs')) {
      const absolute = path.join(file.parentPath, file.name);

      sources['/' + path.relative(root, absolute).split(path.sep).join('/')] = fs.readFileSync(absolute, 'utf8');
    }
  }

  return `(async()=>{
        const sources=${JSON.stringify(sources)}, aliases=${JSON.stringify(imports)}, urls=new Map();
        function urlFor(file) {
            if(urls.has(file))return urls.get(file);
            if(!Object.hasOwn(sources,file))throw Error('Missing module: '+file);
            const code=sources[file].replace(/(from\\s+['"])(\\.{1,2}\\/[^'"]+)(['"])/g,(all,prefix,relative,suffix)=>{
                const next=new URL(relative,'https://offline.invalid'+file).pathname;
                return prefix+urlFor(next)+suffix;
            });
            const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));urls.set(file,url);return url;
        }
        const load=specifier=>import(urlFor(aliases[specifier]||specifier));
        function check(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Mismatch: '+JSON.stringify({actual:a,expected:b}));}
        async function run(){${body.replaceAll('import(', 'load(')}}
        try {return await run();} finally {for(const url of urls.values())URL.revokeObjectURL(url);}
    })()`;
}

async function main() {
  const browser = process.env.CHROMIUM_PATH || 'chromium';
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-browser-'));

  try {
    const driver = await launch(browser, directory);
    let version, results;

    try {
      version = (await driver.send('Browser.getVersion')).product;
      results = [];
      for (const mode of ['main', 'compat']) {
        results.push(await driver.evaluate(page(mode === 'compat')));
      }
    } finally {
      await driver.close();
    }

    console.log(
      JSON.stringify(
        { browser: version, transport: 'offline native ESM blobs; import specifiers remapped only', results },
        null,
        2
      )
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
