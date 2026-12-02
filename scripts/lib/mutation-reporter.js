'use strict';

// Structured runner events keep printed assertion-like text out of mutation verdicts.
module.exports = async function* mutationReporter(source) {
  const tests = [];
  let summary;

  for await (const { type, data } of source) {
    if (type === 'test:pass' || type === 'test:fail') {
      const error = data.details.error;

      tests.push({
        type,
        name: data.name,
        skip: Boolean(data.skip),
        todo: Boolean(data.todo),
        failureType: error?.failureType,
        causeCode: error?.cause?.code,
        message: error?.message
      });
    }

    if (type === 'test:summary' && data.file === undefined) summary = data;
  }

  yield JSON.stringify({ tests, summary }) + '\n';
};
