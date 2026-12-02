'use strict';

const path = require('node:path');
const fs = require('node:fs');
const docs = require('./docs.js');
const examples = require('./test-examples.js');
const root = path.resolve(__dirname, '..');

// Fast structural inventory for the runtime suite. Executable examples remain in test:docs
// and installed-package verification, each with their own child-process boundaries.
function validateDocumentation(directory = root) {
  docs.validateLinks(directory);
  const api = require(path.join(directory, 'index.js'));

  docs.summary(fs.readFileSync(path.join(directory, 'docs/API.md'), 'utf8'), api);
  const collected = examples.collect(directory);
  const marked = collected.map((example) => examples.instrument(example.code));

  return {
    functions: Object.values(api).filter((value) => typeof value === 'function').length,
    constants: Object.values(api).filter((value) => typeof value !== 'function').length,
    blocks: collected.length,
    examples: marked.reduce((n, example) => n + example.assertions, 0),
    errorExamples: marked.reduce((n, example) => n + example.errorAssertions, 0)
  };
}

function checkDocumentation(directory = root, consumerDirectory = directory) {
  const inventory = validateDocumentation(directory);

  return {
    functions: inventory.functions,
    constants: inventory.constants,
    ...examples.runAll(directory, consumerDirectory)
  };
}

if (require.main === module) {
  console.log(JSON.stringify(checkDocumentation(), null, 2));
  examples.checkTypes();
}

module.exports = checkDocumentation;

module.exports.validateDocumentation = validateDocumentation;
