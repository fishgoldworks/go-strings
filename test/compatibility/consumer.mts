import strings, { count, type TruncateOptions } from 'go-strings';
import direct, { count as namedDirect } from 'go-strings/count.js';
import legacy from 'go-strings/src/count';
const options: TruncateOptions = { suffix: '…' };

if (
  direct !== count ||
  namedDirect !== count ||
  legacy !== count ||
  strings.count !== count ||
  count('aba', 'a') !== 2 ||
  namedDirect('aba', 'a') !== 2 ||
  strings.truncate('abcdef', 3, options) !== 'ab…'
)
  throw Error('Compiled ESM consumer failed');
console.log('compiled ESM consumer passed');
