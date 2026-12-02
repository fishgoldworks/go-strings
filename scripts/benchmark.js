'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { performance } = require('node:perf_hooks');
const { spawnSync } = require('node:child_process');
const workloads = require('../benchmarks/workloads.js');
const args = process.argv.slice(2);
const argument = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
let sink = 0;

// Observe content as well as length so deferred string concatenations cannot
// make an implementation appear faster simply by leaving work to its consumer.
function consume(value) {
  if (typeof value === 'string') {
    return value.length + (value.charCodeAt(value.length >>> 1) || 0);
  }

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'boolean') {
    return +value;
  }

  if (Array.isArray(value)) {
    return value.length + (value.length ? consume(value[value.length - 1]) : 0);
  }

  return value === undefined ? 0 : value.index + consume(value.value);
}

function batch(fn, iterations) {
  let result = 0;
  const start = performance.now();

  for (let i = 0; i < iterations; i++) result = (result + consume(fn())) | 0;
  const elapsed = performance.now() - start;

  sink ^= result;

  return elapsed;
}

function median(values) {
  const a = [...values].sort((x, y) => x - y);
  const middle = a.length >>> 1;

  return a.length % 2 ? a[middle] : (a[middle - 1] + a[middle]) / 2;
}

if (args.includes('--worker')) {
  const S = require(path.resolve(argument('--library')));
  const fn = workloads(S).get(argument('--case'));

  assert.equal(typeof fn, 'function', 'Unknown benchmark case');
  const sampleMs = Number(argument('--sample-ms', 20));
  const samples = Number(argument('--samples', 7));
  let iterations = 1;

  while (batch(fn, iterations) < 8 && iterations < 1000000) iterations *= 2;
  const warm = performance.now();

  while (performance.now() - warm < 30) batch(fn, iterations);
  iterations = Math.min(
    2000000,
    Math.max(1, Math.ceil((iterations * sampleMs) / Math.max(batch(fn, iterations), 0.01)))
  );
  const times = [];

  for (let i = 0; i < samples; i++) times.push((batch(fn, iterations) * 1e6) / iterations);
  console.log(JSON.stringify({ nsPerOp: median(times), samplesNs: times, iterations, sink }));
} else {
  const baseline = path.resolve(argument('--baseline', path.resolve(__dirname, '..')));
  const candidate = path.resolve(argument('--candidate', path.resolve(__dirname, '..')));
  const filter = argument('--filter', '');
  const rounds = Number(argument('--rounds', 1));
  const samples = Number(argument('--samples', 7));
  const sampleMs = Number(argument('--sample-ms', 20));

  for (const n of [rounds, samples, sampleMs])
    assert.ok(Number.isSafeInteger(n) && n > 0 && n <= 100, 'Invalid measurement settings');
  const before = workloads(require(baseline));
  const after = workloads(require(candidate));
  const results = [];
  const offset = Number(argument('--offset', 0));
  const limit = Number(argument('--limit', Number.MAX_SAFE_INTEGER));

  assert.ok(
    Number.isSafeInteger(offset) && offset >= 0 && Number.isSafeInteger(limit) && limit > 0,
    'Invalid scenario range'
  );
  const worker = (library, name) => {
    const child = spawnSync(
      process.execPath,
      [
        __filename,
        '--worker',
        '--library',
        library,
        '--case',
        name,
        '--samples',
        String(samples),
        '--sample-ms',
        String(sampleMs)
      ],
      { encoding: 'utf8', timeout: 45000, maxBuffer: 4 * 1024 * 1024 }
    );

    if (child.error) throw child.error;
    assert.equal(child.status, 0, child.stderr);

    return JSON.parse(child.stdout);
  };

  const selected = [...before].filter(([name]) => name.includes(filter)).slice(offset, offset + limit);

  assert.ok(selected.length > 0, 'No benchmark workloads selected; check --filter, --offset and --limit.');
  for (const [name, fn] of selected) {
    assert.deepEqual(after.get(name)(), fn(), `Output mismatch: ${name}`);
    const runs = { before: [], after: [] };

    for (let round = 0; round < rounds; round++) {
      for (const version of (round + results.length) % 2 ? ['after', 'before'] : ['before', 'after']) {
        runs[version].push(worker(version === 'before' ? baseline : candidate, name));
      }
    }

    const beforeNs = median(runs.before.map((x) => x.nsPerOp));
    const afterNs = median(runs.after.map((x) => x.nsPerOp));

    results.push({ name, beforeNs, afterNs, speedup: beforeNs / afterNs, runs });
    console.error(
      `${name.padEnd(30)} ${(beforeNs / 1000).toFixed(3).padStart(10)} → ${(afterNs / 1000).toFixed(3).padStart(10)} µs  ${(beforeNs / afterNs).toFixed(2)}x`
    );
  }

  const output = {
    libraries: { baseline, candidate, sameModule: require(baseline) === require(candidate) },
    environment: {
      node: process.version,
      v8: process.versions.v8,
      platform: process.platform,
      arch: process.arch,
      cpu: os.cpus()[0]?.model
    },
    methodology: {
      rounds,
      samples,
      sampleMs,
      units: 'ns/op',
      timing:
        'Fresh worker per version/case/round; warmup; alternating version order; median of round medians; output equality checked before timing; string length and midpoint consumed; arrays sample their last element; module/workload setup excluded, per-call construction included; no retained-memory measurement.'
    },
    results
  };
  const file = argument('--output');

  if (file) fs.writeFileSync(path.resolve(file), JSON.stringify(output, null, 2) + '\n');
  else console.log(JSON.stringify(output, null, 2));
}
