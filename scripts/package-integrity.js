'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

/** Check actual installed bytes against the already-verified publication inventory. */
function checkPackageIntegrity(source, installed, files) {
  for (const name of files) {
    const file = path.join(installed, name);

    assert.ok(fs.lstatSync(file).isFile(), `Installed path must be a regular file: ${name}`);
    const expected = fs.readFileSync(path.join(source, name));

    assert.ok(expected.equals(fs.readFileSync(file)), `Installed file differs from reviewed source: ${name}`);
  }

  return files.length;
}

module.exports = checkPackageIntegrity;
