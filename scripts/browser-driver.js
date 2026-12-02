'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

/** Minimal local DevTools transport; uses Node's native WebSocket and no driver dependency. */
async function launch(browser, directory) {
  const args = [
    '--headless',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-background-networking',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${directory}`,
    'about:blank'
  ];

  if (process.env.CHROMIUM_NO_SANDBOX === '1') args.unshift('--no-sandbox');
  const child = spawn(browser, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '',
    failure,
    socket,
    rejectConnection,
    closing,
    childClosed = false,
    id = 0;
  const pending = new Map();
  const closed = new Promise((resolve) => {
    child.once('close', () => {
      childClosed = true;
      resolve();
    });
  });

  function fail(error) {
    failure ||= error;
    rejectConnection?.(failure);
    for (const waiter of pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(failure);
    }

    pending.clear();
  }

  child.stderr.on('data', (data) => {
    // Diagnostics must not grow without bound while a browser test is running.
    stderr = (stderr + data).slice(-65536);
  });
  child.on('error', fail);
  child.on('exit', (code, signal) => fail(Error(`Chromium exited (${signal || code}): ${stderr}`)));

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      if (failure || socket?.readyState !== 1) {
        reject(failure || Error('DevTools connection is closed'));

        return;
      }

      const number = ++id;
      const timer = setTimeout(() => {
        pending.delete(number);
        reject(Error('DevTools timeout: ' + method));
      }, 15000);

      pending.set(number, { resolve, reject, timer });
      try {
        socket.send(JSON.stringify({ id: number, method, params, sessionId }));
      } catch (error) {
        pending.delete(number);
        clearTimeout(timer);
        reject(error);
      }
    });

  async function waitForChild() {
    let timer;

    try {
      await Promise.race([
        closed,
        new Promise((resolve) => {
          timer = setTimeout(resolve, 2000);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  function close(graceful = true) {
    if (closing) {
      return closing;
    }

    closing = (async () => {
      let requestedClose = false;

      if (graceful && !failure && socket?.readyState === 1) {
        try {
          await send('Browser.close');
          requestedClose = true;
        } catch {
          // A disconnected browser still needs process cleanup below.
        }
      }

      socket?.close();
      if (!childClosed) {
        if (requestedClose) await waitForChild();
        if (!childClosed) {
          child.kill('SIGKILL');
          await waitForChild();
        }

        if (!childClosed) throw Error('Chromium did not close after forced termination');
      }
    })();

    return closing;
  }

  try {
    const portFile = path.join(directory, 'DevToolsActivePort');
    const deadline = Date.now() + 15000;
    let endpoint;

    while (endpoint === undefined) {
      if (failure) throw failure;
      if (Date.now() > deadline) throw Error('Chromium DevTools startup timed out: ' + stderr);
      try {
        const [port, route] = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/);

        if (/^\d+$/.test(port) && route?.startsWith('/')) {
          endpoint = `ws://127.0.0.1:${port}${route}`;
          break;
        }
      } catch (error) {
        // Chromium can hold the new file open exclusively while it writes it.
        if (error?.code !== 'ENOENT' && error?.code !== 'EBUSY') throw error;
      }

      await delay(40);
    }

    socket = new WebSocket(endpoint);
    socket.addEventListener('error', () => fail(Error('DevTools WebSocket failed')));
    socket.addEventListener('close', () => fail(Error('DevTools connection closed')));
    let timer;

    try {
      await new Promise((resolve, reject) => {
        rejectConnection = reject;
        timer = setTimeout(() => fail(Error('DevTools WebSocket connection timed out')), 15000);
        socket.addEventListener('open', resolve, { once: true });
      });
    } finally {
      clearTimeout(timer);
      rejectConnection = undefined;
    }

    if (failure) throw failure;
    socket.addEventListener('message', (event) => {
      let result;

      try {
        result = JSON.parse(event.data);
      } catch {
        fail(Error('Invalid DevTools response'));

        return;
      }

      const waiter = pending.get(result?.id);

      if (!waiter) {
        return;
      }

      pending.delete(result.id);
      clearTimeout(waiter.timer);
      result.error ? waiter.reject(Error(JSON.stringify(result.error))) : waiter.resolve(result.result);
    });

    return {
      send,
      async evaluate(expression) {
        const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
        let failed = false,
          evaluationError,
          value;

        try {
          const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
          const { result, exceptionDetails } = await send(
            'Runtime.evaluate',
            { expression, awaitPromise: true, returnByValue: true },
            sessionId
          );

          if (exceptionDetails) throw Error(JSON.stringify(exceptionDetails));
          value = result.value;
        } catch (error) {
          failed = true;
          evaluationError = error;
        }

        try {
          await send('Target.closeTarget', { targetId });
        } catch (error) {
          if (!failed) throw error;
        }

        if (failed) throw evaluationError;

        return value;
      },
      close
    };
  } catch (error) {
    let cleanupFailed = false,
      cleanupFailure;

    try {
      await close(false);
    } catch (cleanupError) {
      cleanupFailed = true;
      cleanupFailure = cleanupError;
    }

    if (cleanupFailed) throw new AggregateError([error, cleanupFailure], error.message, { cause: error });
    throw error;
  }
}

module.exports = launch;
