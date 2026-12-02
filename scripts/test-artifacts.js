'use strict';

const assert = require('node:assert/strict');

assert.equal(process.argv.length, 2, 'Usage: node scripts/test-artifacts.js');
console.log(JSON.stringify(require('./build.js').build(true), null, 2));
