'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { before, after, test } = require('node:test');
const { chromium, firefox, webkit } = require('playwright');
const contract = require('./browser-contract.cjs');
const hostContracts = require('./browser-host-contracts.js');
const { browserExample } = require('./docs.js');
const directory = process.env.GO_BROWSER_PACKAGE || path.resolve(__dirname, '../package');
const filenames = ['go-strings.js', 'go-strings.min.js'];
let server;
let address;

before(async () => {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const example = browserExample(fs.readFileSync(path.join(directory, 'README.md'), 'utf8'), metadata);
  // Map this version's CDN URL to the package under test, including before publication.
  const html = example.html.replaceAll(example.prefix, './');
  const scripts = new Map(
    filenames.map((name) => ['/dist/' + name, fs.readFileSync(path.join(directory, 'dist', name))])
  );

  server = http.createServer((request, response) => {
    if (scripts.has(request.url)) {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(scripts.get(request.url));
    } else if (request.url === '/' || request.url.startsWith('/example/')) {
      response.setHeader('Content-Type', 'text/html');
      response.end(
        '<!doctype html><html><head><base href="/"></head><body>' +
          (request.url.startsWith('/example/')
            ? html.replace('./dist/go-strings.min.js', './dist/' + request.url.split('/').pop())
            : '') +
          '</body></html>'
      );
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});
async function localPage(browser) {
  const page = await browser.newPage();

  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === address ? route.continue() : route.abort()
  );

  return page;
}

for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  test(name + ': standalone bundles and documented script-tag example', async (t) => {
    const browser = await engine.launch();

    t.diagnostic(name + ' ' + browser.version());
    try {
      for (const filename of filenames)
        await t.test(filename, async () => {
          const page = await localPage(browser);

          try {
            const errors = [];

            page.on('pageerror', (error) => errors.push(error.message));
            await page.goto(address);
            await page.evaluate(() => {
              globalThis.module = null;
            });
            await page.addScriptTag({ url: address + '/dist/' + filename });
            assert.equal(await page.evaluate('(' + contract.toString() + ')(goStrings)'), true);
            await page.evaluate(
              '(' +
                hostContracts.toString() +
                ')(goStrings, document, (actual, expected) => {if (JSON.stringify(actual) !== JSON.stringify(expected)) throw Error(JSON.stringify({actual, expected}));})'
            );
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        });
      for (const filename of filenames)
        await t.test('README example: ' + filename, async () => {
          const page = await localPage(browser);

          try {
            const errors = [];

            page.on('pageerror', (error) => errors.push(error.message));
            await page.goto(address + '/example/' + filename);
            assert.deepEqual(errors, []);
            assert.deepEqual(await page.evaluate('result'), contract.example);
          } finally {
            await page.close();
          }
        });
    } finally {
      await browser.close();
    }
  });
}
