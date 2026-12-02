'use strict';

// Exercise the transport against a deterministic DevTools peer; actual Chromium is
// covered by test:browser. Timers are controlled, not judged against machine speed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');

function peer(options = {}) {
  const timers = new Map();
  const requests = [];
  const child = new EventEmitter();

  child.stderr = new EventEmitter();
  child.exitCode = null;
  child.signalCode = null;
  child.pid = 123;
  let closed = false;
  let socket;
  let number = 0;
  const setTimer = (callback, ms) => {
    const id = ++number;

    timers.set(id, { callback, ms });

    return id;
  };

  function finish() {
    if (closed) {
      return;
    }

    closed = true;
    child.exitCode = 0;
    child.emit('exit', 0, null);
    child.emit('close', 0, null);
  }

  child.kill = () => {
    if (!options.holdExit) queueMicrotask(finish);

    return true;
  };

  class Socket extends EventTarget {
    constructor(url) {
      super();
      socket = this;
      this.url = url;
      this.readyState = 0;
      if (!options.holdOpen)
        queueMicrotask(() => {
          this.readyState = 1;
          this.dispatchEvent(new Event('open'));
        });
    }
    send(text) {
      if (options.sendThrows) throw new Error('write failed');
      const request = JSON.parse(text);

      requests.push(request);
      if (Object.hasOwn(options.throwValues || {}, request.method)) throw options.throwValues[request.method];
      if (options.holdRequests?.includes(request.method)) {
        return;
      }

      let result;

      if (request.method === 'Target.createTarget') result = { targetId: 'target-1' };
      else if (request.method === 'Target.attachToTarget') result = { sessionId: 'session-1' };
      else if (request.method === 'Runtime.evaluate') result = { result: { value: 42 } };
      else result = {};
      const failure = options.fail?.[request.method];
      const data = JSON.stringify(
        failure ? { id: request.id, error: { message: failure } } : { id: request.id, result }
      );

      queueMicrotask(() => {
        this.dispatchEvent(new MessageEvent('message', { data }));
        if (request.method === 'Browser.close' && !options.holdExit) queueMicrotask(finish);
      });
    }
    close() {
      this.readyState = 3;
      this.dispatchEvent(new Event('close'));
    }
  }
  const module = { exports: {} };
  const imports = {
    'node:child_process': { spawn: () => child },
    'node:fs': { existsSync: () => true, readFileSync: options.readPort || (() => '9000\n/devtools/browser/test\n') },
    'node:path': path,
    'node:timers/promises': { setTimeout: (ms) => new Promise((resolve) => setTimer(resolve, ms)) }
  };

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'browser-driver.js'), 'utf8'), {
    module,
    require: (name) => {
      assert.ok(imports[name], name);

      return imports[name];
    },
    process: { env: {} },
    WebSocket: Socket,
    setTimeout: setTimer,
    clearTimeout: (id) => timers.delete(id),
    URL,
    Error
  });

  return {
    launch: () => module.exports('test-browser', '/test-profile'),
    requests,
    timers,
    child,
    finish,
    get socket() {
      return socket;
    },
    get closed() {
      return closed;
    },
    expire(ms) {
      const entry = [...timers].find(([, timer]) => timer.ms === ms);

      assert.ok(entry, `No ${ms}ms deadline is scheduled`);
      timers.delete(entry[0]);
      entry[1].callback();
    }
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test('successful evaluation releases its target and close releases process and timers', async () => {
  const h = peer();
  const driver = await h.launch();

  assert.equal(await driver.evaluate('40 + 2'), 42);
  assert.ok(h.requests.some((r) => r.method === 'Target.closeTarget' && r.params.targetId === 'target-1'));
  await driver.close();
  assert.equal(h.closed, true);
  assert.equal(h.socket.readyState, 3);
  assert.equal(h.timers.size, 0);
});

test('failed attachment still closes the created target', async () => {
  const h = peer({ fail: { 'Target.attachToTarget': 'attach failed' } });
  const driver = await h.launch();

  try {
    await assert.rejects(driver.evaluate('42'), /attach failed/);
    assert.ok(
      h.requests.some((r) => r.method === 'Target.closeTarget'),
      'created target leaked on attachment failure'
    );
  } finally {
    await driver.close();
  }
});

test('a cleanup failure does not replace the original evaluation failure', async () => {
  const h = peer({ fail: { 'Runtime.evaluate': 'evaluation failed', 'Target.closeTarget': 'cleanup failed' } });
  const driver = await h.launch();

  try {
    await assert.rejects(driver.evaluate('42'), /evaluation failed/);
  } finally {
    await driver.close();
  }
});

test('a stalled WebSocket connection has a deadline and reaps its child', async () => {
  const h = peer({ holdOpen: true });
  const launch = h.launch();
  const rejected = assert.rejects(launch, /WebSocket.*timed out/);

  h.expire(15000);
  await rejected;
  assert.equal(h.closed, true);
  assert.equal(h.socket.readyState, 3);
  assert.equal(h.timers.size, 0);
});

test('closed transport promptly rejects pending work rather than waiting for its timeout', async () => {
  const h = peer({ holdRequests: ['Runtime.evaluate'] });
  const driver = await h.launch();
  const request = driver.send('Runtime.evaluate');
  const rejected = assert.rejects(request, /closed|exited|disconnect/i);

  h.socket.close();
  await flush();
  assert.equal(h.timers.size, 0, 'request timeout retained after transport closure');
  await rejected;
  await driver.close();
});

test('synchronous send failures release the pending request timer', async () => {
  const h = peer({ sendThrows: true });
  const driver = await h.launch();

  await assert.rejects(driver.send('Browser.getVersion'), /write failed/);
  assert.equal(h.timers.size, 0);
  await driver.close();
});

test('close waits for child closure even after forced termination and is idempotent', async () => {
  const h = peer({ holdExit: true });
  const driver = await h.launch();
  let resolved = false;
  const closing = driver.close().then(() => {
    resolved = true;
  });

  await flush();
  h.expire(2000);
  await flush();
  assert.equal(resolved, false, 'profile could be removed while child is still running');
  h.finish();
  await closing;
  await driver.close();
  assert.equal(h.requests.filter((r) => r.method === 'Browser.close').length, 1);
  assert.equal(h.timers.size, 0);
});

test('startup waits for a readable, complete DevTools port file before opening the socket', async () => {
  const reads = [
    Object.assign(new Error('port file still locked'), { code: 'EBUSY' }),
    Object.assign(new Error('port file missing'), { code: 'ENOENT' }),
    '9000\n',
    '9000\r\n/devtools/browser/test\r\n'
  ];
  const h = peer({
    readPort() {
      const value = reads.shift();

      assert.notEqual(value, undefined, 'port file read after it was ready');
      if (typeof value !== 'string') throw value;

      return value;
    }
  });
  let failure;
  const pending = h.launch();

  pending.catch((error) => {
    failure = error;
  });
  for (let retry = 0; retry < 3; retry++) {
    await flush();
    assert.ifError(failure);
    assert.equal(h.socket, undefined);
    h.expire(40);
  }

  const driver = await pending;

  assert.equal(h.socket.url, 'ws://127.0.0.1:9000/devtools/browser/test');
  await driver.close();
  assert.equal(h.closed, true);
  assert.equal(h.timers.size, 0);
});

test('startup propagates other port file read failures and closes the child', async () => {
  const failure = Object.assign(new Error('cannot read port file'), { code: 'EACCES' });
  const h = peer({
    readPort() {
      throw failure;
    }
  });

  await assert.rejects(h.launch(), (error) => error === failure);
  assert.equal(h.closed, true);
  assert.equal(h.timers.size, 0);
});

test('connection errors reject startup and close the child and socket', async () => {
  const h = peer({ holdOpen: true });
  const launch = h.launch();
  const rejected = assert.rejects(launch, /WebSocket failed/);

  h.socket.dispatchEvent(new Event('error'));
  await rejected;
  assert.equal(h.closed, true);
  assert.equal(h.socket.readyState, 3);
  assert.equal(h.timers.size, 0);
});

test('browser exit during connection rejects startup without waiting for the deadline', async () => {
  const h = peer({ holdOpen: true });
  const launch = h.launch();
  const rejected = assert.rejects(launch, /Chromium exited/);

  h.finish();
  await rejected;
  assert.equal(h.socket.readyState, 3);
  assert.equal(h.timers.size, 0);
});

test('malformed transport messages reject pending work without throwing from the event handler', async () => {
  const h = peer({ holdRequests: ['Runtime.evaluate'] });
  const driver = await h.launch();
  const request = driver.send('Runtime.evaluate');
  const rejected = assert.rejects(request, /Invalid DevTools response/);

  h.socket.dispatchEvent(new MessageEvent('message', { data: '{' }));
  await rejected;
  assert.equal(h.timers.size, 0);
  await driver.close();
});

test('a request deadline rejects that request while a healthy transport remains usable', async () => {
  const h = peer({ holdRequests: ['Runtime.evaluate'] });
  const driver = await h.launch();
  const request = driver.send('Runtime.evaluate');
  const rejected = assert.rejects(request, /DevTools timeout: Runtime.evaluate/);

  h.expire(15000);
  await rejected;
  assert.deepEqual(JSON.parse(JSON.stringify(await driver.send('Browser.getVersion'))), {});
  await driver.close();
  await assert.rejects(driver.send('Browser.getVersion'), /closed|exited/i);
  assert.equal(h.timers.size, 0);
});

test('a target cleanup failure still fails an otherwise successful evaluation', async () => {
  const h = peer({ fail: { 'Target.closeTarget': 'cleanup failed' } });
  const driver = await h.launch();

  try {
    await assert.rejects(driver.evaluate('42'), /cleanup failed/);
  } finally {
    await driver.close();
  }
});

test('falsy evaluation failures survive a simultaneous target cleanup failure', async () => {
  for (const value of [undefined, null, false, 0, '']) {
    const h = peer({ throwValues: { 'Runtime.evaluate': value }, fail: { 'Target.closeTarget': 'cleanup failed' } });
    const driver = await h.launch();

    try {
      await assert.rejects(driver.evaluate('42'), (error) => {
        assert.equal(error, value);

        return true;
      });
      assert.ok(h.requests.some((r) => r.method === 'Target.closeTarget'));
    } finally {
      await driver.close();
    }
  }
});

test('startup and cleanup failures retain the startup error as their cause', async () => {
  const h = peer({ holdOpen: true, holdExit: true });
  const pending = h.launch();
  const rejected = assert.rejects(pending, (error) => {
    assert.equal(error.name, 'AggregateError');
    assert.equal(error.errors.length, 2);
    assert.equal(error.cause, error.errors[0]);
    assert.match(error.cause.message, /WebSocket.*timed out/);
    assert.match(error.errors[1].message, /did not close after forced termination/);

    return true;
  });

  h.expire(15000);
  await flush();
  h.expire(2000);
  try {
    await rejected;
  } finally {
    h.finish();
  }

  assert.equal(h.timers.size, 0);
});

test('unreapable children fail explicitly rather than pretending cleanup succeeded', async () => {
  const h = peer({ holdExit: true });
  const driver = await h.launch();
  const closing = driver.close();
  const rejected = assert.rejects(closing, /did not close after forced termination/);

  await flush();
  h.expire(2000);
  await flush();
  h.expire(2000);
  await rejected;
  h.finish();
  assert.equal(h.timers.size, 0);
});

test('a missing real browser executable rejects with the spawn error', async () => {
  const os = require('node:os');
  const launch = require('./browser-driver.js');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-strings-no-browser-'));

  try {
    await assert.rejects(launch(path.join(directory, 'missing-executable'), directory), { code: 'ENOENT' });
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
