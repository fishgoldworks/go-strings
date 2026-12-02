import strings from 'go-strings';
import count = require('go-strings/count');
import legacy = require('go-strings/src/count.js');
const options: strings.TruncateOptions = { suffix: '…' };

if (
  count !== legacy ||
  strings.count !== count ||
  count('aba', 'a') !== 2 ||
  strings.truncate('abcdef', 3, options) !== 'ab…'
)
  throw Error('Compiled CommonJS consumer failed');
console.log('compiled CommonJS consumer passed');
