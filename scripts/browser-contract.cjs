'use strict';

// Shared behavior contract runs inside each loader/browser realm.
function checkBrowserContract(api) {
  function check(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      throw Error('Unexpected result: ' + JSON.stringify({ actual, expected }));
  }

  check(api.camelCase(api.removePrefix('APP_USER_PROFILE', 'APP_')), 'userProfile');
  check(api.kebabCase('ÉclairHTTPStatus'), 'éclair-http-status');
  check(api.convertCase('HTTPStatus', api.CASES.UPPER_SNAKE), 'HTTP_STATUS');
  check(Object.isFrozen(api.CASES), true);
  check(api.replaceAll('red red', 'red', 'blue'), 'blue blue');
  check(
    api.replaceMany('a b', [
      { target: 'a', replacement: 'b' },
      { target: 'b', replacement: 'c' }
    ]),
    'b c'
  );
  check(
    api.replaceAll('aba', ['a'], (match) => match.toUpperCase()),
    'AbA'
  );
  check(api.contains('abc', /b/), true);
  check(api.truncate('abcdef', 3), 'abc');
  const escaped = api.escapeRegExp('a-z');

  if (!new RegExp('^' + escaped + '$').test('a-z')) throw Error('regexp escaping');
  let error;

  try {
    api.replaceAll('a', 'a', () => Promise.resolve('b'));
  } catch (caught) {
    error = caught;
  }

  if (!error || error.name !== 'TypeError') throw Error('async callbacks must be rejected');

  return true;
}

checkBrowserContract.example = 'blue blue';
module.exports = checkBrowserContract;
