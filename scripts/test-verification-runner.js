'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const crypto = require('node:crypto');

// Execute the real orchestration with isolated filesystem state and child-command
// boundaries intercepted. Actual installed consumers run in test:package.
function run(options = {}) {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-verify-test-'));
  const root = path.join(workspace, 'project');

  fs.mkdirSync(root);
  const selected = path.join(workspace, options.directory ? 'project' : 'candidate.tgz');
  let packed = selected;

  if (!options.directory && !options.missing) fs.writeFileSync(selected, 'test candidate bytes');
  const commands = [];
  const temporary = [];
  const failure = new Error('injected child failure');
  const imports = {
    'node:fs': {
      ...fs,
      mkdtempSync: (prefix) => {
        const directory = fs.mkdtempSync(prefix);

        temporary.push(directory);

        return directory;
      }
    },
    'node:path': path,
    'node:os': os,
    'node:assert/strict': assert,
    'node:crypto': crypto,
    'node:child_process': {
      execFileSync: (executable, args, config) => {
        assert.equal(executable, process.execPath);
        const command = args.slice(1);

        commands.push({ args: command, cwd: config.cwd, env: config.env });
        if (command[0] === 'run' && command[1] === options.failStep) throw failure;
        if (command[0] === 'run' && command[1] === 'pack:package') {
          packed = path.join(command.at(-1), 'go-strings-0.0.1.tgz');
          fs.writeFileSync(packed, 'test candidate bytes');
        }

        const step = command[0] === 'run' ? command[1] : command[0];

        if (step === options.replaceAfter) fs.writeFileSync(packed, 'Test candidate bytes');

        return '';
      }
    },
    './package-layout': { root },
    '../package.json': { name: 'go-strings', version: '0.0.1' }
  };
  let error;

  try {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'verify.js'), 'utf8'), {
      require: (name) => {
        assert.ok(imports[name], name);

        return imports[name];
      },
      process: {
        argv: ['node', 'verify.js', ...(options.args || []), ...(options.cli ? ['--tarball', selected] : [])],
        execPath: process.execPath,
        env: {
          npm_execpath: 'test-npm-cli',
          ...(options.supplied ? { GO_STRINGS_TARBALL: options.selection ?? selected } : {})
        }
      }
    });
  } catch (caught) {
    error = caught;
  }

  try {
    for (const directory of temporary) assert.equal(fs.existsSync(directory), false, 'temporary consumer leaked');

    return { error, failure, commands, selected, temporary };
  } finally {
    for (const directory of temporary) fs.rmSync(directory, { recursive: true, force: true });
    fs.rmSync(workspace, { recursive: true, force: true });
  }
}

for (const supplied of [false, true]) {
  for (const all of [false, true]) {
    const label = `verification preserves one ${supplied ? 'supplied' : 'built'} candidate (${all ? 'all' : 'standard'})`;

    test(label, () => {
      const result = run({ supplied, args: all ? ['--all'] : [] });

      assert.ifError(result.error);
      const commands = result.commands;

      for (const required of ['test:tooling', 'test:release', 'test:docs', 'coverage'])
        assert.ok(
          commands.some((command) => command.args[1] === required),
          `${required} must remain required`
        );
      assert.ok(
        commands.findIndex((command) => command.args[1] === 'test:docs') <
          commands.findIndex((command) => command.args[1] === 'coverage'),
        'Executable examples run independently before runtime coverage'
      );
      assert.equal(commands.filter((c) => c.args[1] === 'pack:package').length, supplied ? 0 : 1);
      const candidate = commands.find((c) => c.args[1] === 'test:package').args.at(-1);

      if (supplied) assert.equal(candidate, result.selected);
      const install = commands.find((c) => c.args[0] === 'install');

      assert.equal(install.args.at(-1), candidate);
      assert.ok(install.args.includes('--offline'));
      assert.ok(install.args.includes('--ignore-scripts'));
      const installed = path.join(install.cwd, 'node_modules/go-strings');

      assert.equal(commands.find((c) => c.args[1] === 'test:tree-shaking').args.at(-1), installed);
      const browser = commands.find((c) => c.args[1] === 'test:browser');

      assert.equal(Boolean(browser), all);
      if (browser) assert.equal(browser.args.at(-1), installed);
    });
  }
}

test('the shared --tarball option routes both verification modes to the exact supplied archive', () => {
  for (const args of [[], ['--all']]) {
    for (const supplied of [false, true]) {
      const result = run({ args, cli: true, supplied });

      assert.ifError(result.error);
      assert.equal(
        result.commands.some(({ args }) => args[1] === 'pack:package'),
        false
      );
      assert.equal(result.commands.find(({ args }) => args[1] === 'test:package').args.at(-1), result.selected);
      assert.equal(result.commands.find(({ args }) => args[0] === 'install').args.at(-1), result.selected);
      assert.equal(
        result.commands.some(({ args }) => args[1] === 'test:browser'),
        args.includes('--all')
      );
    }
  }
});

test('the environment selector stays in the verifier and the exact archive is passed explicitly', () => {
  const result = run({ supplied: true, args: ['--all'] });

  assert.ifError(result.error);
  for (const command of result.commands) {
    assert.equal(Object.hasOwn(command.env, 'GO_STRINGS_TARBALL'), false, command.args.join(' '));
    assert.equal(command.env.npm_execpath, 'test-npm-cli');
  }

  assert.equal(result.commands.find(({ args }) => args[1] === 'test:package').args.at(-1), result.selected);
  assert.equal(result.commands.find(({ args }) => args[0] === 'install').args.at(-1), result.selected);
});

test('ambiguous or malformed --tarball selections fail before verification', () => {
  for (const options of [
    { cli: true, supplied: true, selection: 'other-candidate.tgz' },
    { args: ['--tarball'] },
    { args: ['--all', '--tarball', ''] },
    { args: ['--tarball', '--all'] }
  ]) {
    const result = run(options);

    assert.match(result.error.message, /tarball/i);
    assert.equal(result.commands.length, 0);
    assert.equal(result.temporary.length, 0);
  }
});

for (const changedAfter of ['test:artifacts', 'test:package', 'test:mutations', 'install', 'test:browser']) {
  test(`verification detects same-size archive replacement after ${changedAfter}`, () => {
    for (const supplied of [false, true]) {
      const result = run({ supplied, args: ['--all'], replaceAfter: changedAfter });

      assert.ok(result.error, 'an altered archive must fail the gate');
      assert.match(result.error.message, /tarball changed during verification/i);
      const command = result.commands.at(-1).args;

      assert.equal(command[0] === 'run' ? command[1] : command[0], changedAfter);
    }
  });
}

for (const failStep of ['test:artifacts', 'test:package', 'test:tree-shaking', 'test:browser']) {
  test(`verification stops and cleans up when ${failStep} fails`, () => {
    const result = run({ supplied: true, args: ['--all'], failStep });

    assert.equal(result.error, result.failure);
    assert.equal(result.commands.at(-1).args[1], failStep);
  });
}

test('missing and directory candidates fail before any child commands or temporary setup', () => {
  for (const options of [{ missing: true }, { directory: true }]) {
    const result = run({ supplied: true, ...options });

    assert.ok(result.error);
    assert.equal(result.commands.length, 0);
    assert.equal(result.temporary.length, 0);
  }
});

test('invalid verification arguments fail before building or installing', () => {
  const result = run({ args: ['--unknown'] });

  assert.match(result.error.message, /Usage/);
  assert.equal(result.commands.length, 0);
});

test('an explicitly blank candidate fails before building a substitute archive', () => {
  for (const selection of ['', ' \t']) {
    const result = run({ supplied: true, selection });

    assert.match(result.error?.message ?? '', /Selected tarball requires a value/);
    assert.equal(result.commands.length, 0);
    assert.equal(result.temporary.length, 0);
  }
});
