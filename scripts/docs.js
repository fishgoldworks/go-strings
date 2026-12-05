'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { consumerEngines } = require('./package-layout');
const documents = ['README.md', 'docs/API.md'];
const slug = (title) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');

function headings(text) {
  let fence;
  const counts = new Map();

  return text.split('\n').flatMap((line) => {
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);

    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim())
        fence = undefined;

      return [];
    }

    if (marker) {
      fence = marker[1];

      return [];
    }

    const namedAnchor = /^ {0,3}(?:\|\s*)?<a name="([a-z0-9_-]+)"><\/a>/.exec(line);

    if (namedAnchor) {
      return [{ level: 0, title: '', anchor: namedAnchor[1] }];
    }

    const match = /^(#{1,6}) (.+)$/.exec(line);

    if (!match) {
      return [];
    }

    const base = slug(match[2]),
      count = counts.get(base) || 0;

    counts.set(base, count + 1);

    return [{ level: match[1].length, title: match[2], anchor: base + (count ? '-' + count : '') }];
  });
}

function entries(reference) {
  let category = '';

  return [...reference.matchAll(/^(#{2,3}) (.+)\n([\s\S]*?)(?=^#{2,3} |$(?![\s\S]))/gm)].flatMap((match) => {
    if (match[1] === '##') {
      category = match[2];

      return [];
    }

    if (!/^\x60[^\x60]+\x60$/.test(match[2])) {
      return [];
    }

    return [
      {
        title: match[2].replace(/\x60/g, ''),
        body: match[3],
        purpose: match[3].trim().split('\n\n')[0].replace(/\n/g, ' '),
        category
      }
    ];
  });
}

function summary(reference, api) {
  const all = entries(reference)
    .map((entry) => ({ ...entry, name: entry.title.split('(')[0] }))
    .filter(({ name }) => Object.hasOwn(api, name));
  const callableCategories = new Set(
    all.filter(({ name }) => typeof api[name] === 'function').map(({ category }) => category)
  );
  const links = headings(reference),
    table = [],
    memberRows = [],
    q = String.fromCharCode(96);
  const used = new Set();
  let category;

  function appendMemberTable() {
    if (memberRows.length) {
      table.push('', '**Members**', '', '| Member | Description | Example |', '| --- | --- | --- |', ...memberRows);
      memberRows.length = 0;
    }
  }

  for (const entry of all) {
    const { name } = entry;
    const hasReturns = callableCategories.has(entry.category);

    assert.ok(!used.has(name), 'Duplicate public API: ' + name);
    used.add(name);
    if (entry.category !== category) {
      appendMemberTable();
      category = entry.category;
      table.push(
        (table.length ? '\n' : '') + '### ' + category,
        '',
        hasReturns ? '| API | Description | Returns |' : '| API | Description |',
        hasReturns ? '| --- | --- | --- |' : '| --- | --- |'
      );
    }

    const escape = (text) => text.replace(/(?<!\\)\|/g, '\\|');
    let result = '—';

    if (typeof api[name] === 'function') {
      assert.match(entry.body, /\*\*Parameters\*\*/, 'Document parameters: ' + name);
      assert.match(entry.body, /\*\*Examples\*\*[\s\S]*\x60\x60\x60javascript/, 'Document examples: ' + name);
      const returns = /\*\*Returns:\*\* \x60([^\x60]+)\x60 — ([^\n]+)/.exec(entry.body);

      assert.ok(returns, 'Document return contract: ' + name);
      result = '**' + q + escape(returns[1]) + q + '**<br><br>' + escape(returns[2]);
    } else {
      assert.match(entry.body, /\*\*Value:\*\*/, 'Document constant value: ' + name);
      const rows = new Map();

      const memberRow = /^\|\s*(?:<a name="([a-z0-9_-]+)"><\/a>\s*)?`([^`]+)`\s*\|\s*`([^`]+)`\s*\|([^\n]*)$/gm;

      for (const [, anchor, member, literal, details] of entry.body.matchAll(memberRow)) {
        if (!member.startsWith(name + '.')) continue;
        assert.ok(!rows.has(member), 'Duplicate constant member: ' + member);
        assert.ok(anchor, 'Document constant member anchor: ' + member);
        const cells = details.split(/(?<!\\)\|/).map((cell) => cell.trim());
        const [description, example] = cells;

        assert.ok(description, 'Document constant member description: ' + member);
        assert.ok(example && cells.length === 3 && cells[2] === '', 'Document constant member example: ' + member);
        rows.set(member, literal);
        memberRows.push(
          '| [' + q + member + q + '](docs/API.md#' + anchor + ') | ' + description + ' | ' + example + ' |'
        );
      }

      for (const [key, value] of Object.entries(api[name])) {
        const member = name + '.' + key;

        assert.ok(rows.has(member), 'Document constant member: ' + member);
        const literals = [JSON.stringify(value)];

        if (typeof value === 'string') literals.push("'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'");
        assert.ok(literals.includes(rows.get(member)), 'Document constant value: ' + member);
      }

      assert.equal(rows.size, Object.keys(api[name]).length, 'Document only public constant members: ' + name);
    }

    const programs = [...entry.body.matchAll(/^```javascript\n([\s\S]*?)^```/gm)];

    assert.ok(
      programs.some(([, code]) => /\/\/ => /.test(code)),
      'Document checked example: ' + name
    );
    const anchor = links.find((h) => h.title.replace(/\x60/g, '') === entry.title).anchor;

    const row = '| [' + q + entry.title + q + '](docs/API.md#' + anchor + ') | ' + escape(entry.purpose) + ' |';

    table.push(hasReturns ? row + ' ' + result + ' |' : row);
  }

  for (const name of Object.keys(api)) assert.ok(used.has(name), 'Document public API: ' + name);
  appendMemberTable();

  return table.join('\n');
}

function render(template, metadata, api, reference) {
  const apiSummary = reference ? summary(reference, api) : '';
  const fields = {
    VERSION: metadata.version,
    NAME: metadata.name,
    LICENSE: metadata.license,
    NODE_ENGINE: consumerEngines.node,
    NODE_MIN_VERSION: /^>=(\d+(?:\.\d+){0,2})$/
      .exec(consumerEngines.node)?.[1]
      .split('.')
      .concat(['0', '0'])
      .slice(0, 3)
      .join('.'),
    API_COUNT: String(Object.keys(api).length),
    TYPESCRIPT_VERSION: metadata.devDependencies.typescript,
    CALLABLE_COUNT: String(Object.values(api).filter((value) => typeof value === 'function').length),
    CONSTANT_COUNT: String(Object.values(api).filter((value) => typeof value !== 'function').length),
    API_SUMMARY: apiSummary,
    API_GROUPS: headings(apiSummary)
      .filter((heading) => heading.level === 3)
      .map((heading) => '[' + heading.title + '](#' + heading.anchor + ')')
      .join(' · '),
    TOC: '{{TOC}}'
  };
  const source = template.replace(/\r\n/g, '\n').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    assert.equal(typeof fields[name], 'string', 'Unknown documentation field: ' + name);

    return fields[name];
  });

  assert.equal(source.split('{{TOC}}').length, 2, 'Expected one navigation placeholder');
  const links = headings(source)
    .filter((h) => h.level === 2 && h.title !== 'Contents')
    .map((h) => '- [' + h.title + '](#' + h.anchor + ')');

  return source.replace('{{TOC}}', links.join('\n'));
}

function browserExample(text, metadata) {
  const prefix = 'https://cdn.jsdelivr.net/npm/' + metadata.name + '@' + metadata.version + '/';

  for (const [label, suffix] of [
    ['Minified bundle', '.min.js'],
    ['Readable bundle', '.js']
  ]) {
    const target = prefix + 'dist/' + metadata.name + suffix;

    assert.ok(text.includes('[' + label + '](' + target + ')'), 'Browser CDN link must select this bundle: ' + target);
  }

  const example = /<!-- browser-example -->\s*`{3}html\r?\n([\s\S]*?)`{3}/.exec(text);

  assert.ok(example, 'README must contain the executable browser script example');
  const sources = [...example[1].matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/g)].map((match) => match[1]);

  assert.deepEqual(sources, [prefix + 'dist/' + metadata.name + '.min.js'], 'Browser script must use this candidate');

  return { html: example[1], prefix };
}

function validateLinks(directory, outputs = {}) {
  const files = fs.existsSync(path.join(directory, 'CHANGELOG.md')) ? [...documents, 'CHANGELOG.md'] : documents;

  for (const file of files) {
    const text = outputs[file] ?? fs.readFileSync(path.join(directory, file), 'utf8');

    if (file === 'README.md' && text.includes('<!-- browser-example -->'))
      browserExample(text, JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8')));
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:https?:|mailto:)/.test(target)) continue;
      const [relative, fragment] = target.split('#');
      const full = path.resolve(directory, path.dirname(file), relative || path.basename(file));
      const resolved = path.relative(directory, full).replace(/\\/g, '/');
      const generated = outputs[resolved];

      assert.ok(
        generated !== undefined || fs.existsSync(full),
        'Missing documentation link: ' + file + ' -> ' + target
      );
      if (fragment) {
        const destination = generated ?? fs.readFileSync(full, 'utf8');

        assert.equal(
          headings(destination).filter((h) => h.anchor === fragment).length,
          1,
          'Missing or ambiguous documentation anchor: ' + target
        );
      }
    }

    const contents = /^## Contents\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text);

    if (contents)
      for (const [, target] of contents[1].matchAll(/\]\(([^)]+)\)/g))
        assert.ok(target.startsWith('#'), 'Contents must link to local sections: ' + target);
  }
}

function generate(directory = path.resolve(__dirname, '..'), check = false) {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const api = require(path.join(directory, 'index.js'));
  const template = (name) => fs.readFileSync(path.join(directory, 'scripts', name), 'utf8');
  const reference = render(template('API.template.md'), metadata, api);
  const outputs = {
    'docs/API.md': reference,
    'README.md': render(template('README.template.md'), metadata, api, reference)
  };

  validateLinks(directory, outputs);
  for (const file of documents) {
    const destination = path.join(directory, file);

    if (check)
      assert.equal(
        fs.readFileSync(destination, 'utf8').replace(/\r\n/g, '\n'),
        outputs[file],
        file + ' is stale; run npm run docs.'
      );
    else {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, outputs[file]);
    }
  }

  return outputs;
}

module.exports = Object.assign(render, {
  render,
  generate,
  summary,
  headings,
  entries,
  validateLinks,
  browserExample,
  documents
});
if (require.main === module) {
  const flags = process.argv.slice(2);

  assert.ok(
    flags.length === 0 || (flags.length === 1 && flags[0] === '--check'),
    'Usage: node scripts/docs.js [--check]'
  );
  generate(undefined, flags.length > 0);
  console.log(
    flags.length ? 'README and full API documentation are current.' : 'Generated README and full API documentation.'
  );
}
