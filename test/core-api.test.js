'use strict';

// Applicable original tests, ported to native assertions. Unrelated historical APIs are intentionally not restored.
const assert = require('node:assert/strict');
const { describe: suite, it: test } = require('node:test');
const Strings = require('..');
const assertEquals = (actual, expected) => assert.deepEqual(actual, expected);

function assertError(fn, ...args) {
  assert.equal(typeof fn, 'function', 'the tested export must exist');
  assert.throws(() => fn(...args), TypeError);
}

const fn = function () {};

suite('#contains', function () {
  var contains = Strings.contains;

  test('normal', function () {
    assertEquals(contains('', 'a'), false);
    assertEquals(contains('a', 'a'), true);
    assertEquals(contains('-abcabc-', 'cab'), true);
    assertEquals(contains('-abcabc-', 'cab', 3), true);
    assertEquals(contains('-abcabc-', 'cab', 4), false);
    assertEquals(contains('-abcabc-', 'cap'), false);
  });

  test('exception', function () {
    assertError(contains, null, '1');
    assertError(contains, [], '1');
    assertError(contains, '123', 1);
  });
});

suite('#indexOf', function () {
  var indexOf = Strings.indexOf;

  test('normal', function () {
    assertEquals(indexOf('', 'a'), -1);
    assertEquals(indexOf('a', 'a'), 0);
    assertEquals(indexOf('-abcabc-', 'abc'), 1);
    assertEquals(indexOf('-abcabc-', 'abc', 1), 1);
    assertEquals(indexOf('-abcabc-', 'abc', 2), 4);
    assertEquals(indexOf('-abcabc-', 'abc', 5), -1);
    assertEquals(indexOf('-abcabc-', 'cap'), -1);
  });

  test('exception', function () {
    assertError(indexOf, null, '1');
    assertError(indexOf, '', null);
    assertError(indexOf, [], '1');
    assertError(indexOf, '123', 1);
  });
});

suite('#lastIndexOf', function () {
  var lastIndexOf = Strings.lastIndexOf;

  test('normal', function () {
    assertEquals(lastIndexOf('', 'a'), -1);
    assertEquals(lastIndexOf('a', 'a'), 0);
    assertEquals(lastIndexOf('-abcabc-', 'abc'), 4);
    assertEquals(lastIndexOf('-abcabc-', 'abc', 4), 4);
    assertEquals(lastIndexOf('-abcabc-', 'abc', 3), 1);
    assertEquals(lastIndexOf('-abcabc-', 'abc', 1), 1);
    assertEquals(lastIndexOf('-abcabc-', 'abc', 0), -1);
    assertEquals(lastIndexOf('-abcabc-', 'cap'), -1);
  });

  test('exception', function () {
    assertError(lastIndexOf, null, '1');
    assertError(lastIndexOf, '', null);
    assertError(lastIndexOf, [], '1');
    assertError(lastIndexOf, '123', 1);
  });
});

suite('#findIndex', function () {
  var findIndex = Strings.findIndex;

  test('normal', function () {
    assertEquals(findIndex('', 'a'), -1);
    assertEquals(findIndex('a', 'a'), 0);
    assertEquals(findIndex('-abcabc-', 'abc'), 1);
    assertEquals(findIndex('-abcabc-', 'abc', 1), 1);
    assertEquals(findIndex('-abcabc-', 'abc', 2), 4);
    assertEquals(findIndex('-abcabc-', 'abc', 4), 4);
    assertEquals(findIndex('-abcabc-', 'abc', 5), -1);
    assertEquals(findIndex('-abcabc-', 'cap'), -1);

    assertEquals(findIndex('', /a/), -1);
    assertEquals(findIndex('a', /a/), 0);
    assertEquals(findIndex('-abcabc-', /abc/), 1);
    assertEquals(findIndex('-abcabc-', /abc/, 1), 1);
    assertEquals(findIndex('-abcabc-', /abc/, 2), 4);
    assertEquals(findIndex('-abcabc-', /abc/, 4), 4);
    assertEquals(findIndex('-abcabc-', /abc/, 5), -1);
    assertEquals(findIndex('-abcabc-', /cap/), -1);
  });

  test('exception', function () {
    assertError(findIndex, null, '');
    assertError(findIndex, '', null);
    assertError(findIndex, [], '1');
    assertError(findIndex, '123', 1);
  });
});

suite('#findLastIndex', function () {
  var findLastIndex = Strings.findLastIndex;

  test('normal', function () {
    assertEquals(findLastIndex('', 'a'), -1);
    assertEquals(findLastIndex('a', 'a'), 0);
    assertEquals(findLastIndex('-abcabc-', 'abc'), 4);
    assertEquals(findLastIndex('-abcabc-', 'abc', 4), 4);
    assertEquals(findLastIndex('-abcabc-', 'abc', 3), 1);
    assertEquals(findLastIndex('-abcabc-', 'abc', 1), 1);
    assertEquals(findLastIndex('-abcabc-', 'abc', 0), -1);
    assertEquals(findLastIndex('-abcabc-', 'cap'), -1);

    assertEquals(findLastIndex('', /a/), -1);
    assertEquals(findLastIndex('a', /a/), 0);
    assertEquals(findLastIndex('-abcabc-', /abc/), 4);
    assertEquals(findLastIndex('-abcabc-', /abc/, 4), 4);
    assertEquals(findLastIndex('-abcabc-', /abc/, 3), 1);
    assertEquals(findLastIndex('-abcabc-', /abc/, 1), 1);
    assertEquals(findLastIndex('-abcabc-', /abc/, 0), -1);
    assertEquals(findLastIndex('-abcabc-', /cap/), -1);
  });

  test('exception', function () {
    assertError(findLastIndex, null, '');
    assertError(findLastIndex, '', null);
    assertError(findLastIndex, [], '1');
    assertError(findLastIndex, '123', 1);
  });
});

suite('#find', function () {
  var find = Strings.find;

  test('normal', function () {
    assertEquals(find('', 'a'), undefined);
    assertEquals(find('a', 'a'), 'a');
    assertEquals(find('-abcabc-', 'abc'), 'abc');
    assertEquals(find('-abcabc-', 'abc', 1), 'abc');
    assertEquals(find('-abcabc-', 'abc', 2), 'abc');
    assertEquals(find('-abcabc-', 'abc', 4), 'abc');
    assertEquals(find('-abcabc-', 'abc', 5), undefined);
    assertEquals(find('-abcabc-', 'cap'), undefined);

    assertEquals(find('', /a/), undefined);
    assertEquals(find('a', /a/), 'a');
    assertEquals(find('-abcabc-', /abc/), 'abc');
    assertEquals(find('-abcabc-', /abc/, 1), 'abc');
    assertEquals(find('-abcabc-', /abc/, 2), 'abc');
    assertEquals(find('-abcabc-', /abc/, 4), 'abc');
    assertEquals(find('-abcabc-', /abc/, 5), undefined);
    assertEquals(find('-abcabc-', /cap/), undefined);
  });

  test('exception', function () {
    assertError(find, null, '');
    assertError(find, '', null);
    assertError(find, [], '1');
    assertError(find, '123', 1);
  });
});

suite('#findLast', function () {
  var findLast = Strings.findLast;

  test('normal', function () {
    assertEquals(findLast('', 'a'), undefined);
    assertEquals(findLast('a', 'a'), 'a');
    assertEquals(findLast('-abcabc-', 'abc'), 'abc');
    assertEquals(findLast('-abcabc-', 'abc', 4), 'abc');
    assertEquals(findLast('-abcabc-', 'abc', 3), 'abc');
    assertEquals(findLast('-abcabc-', 'abc', 1), 'abc');
    assertEquals(findLast('-abcabc-', 'abc', 0), undefined);
    assertEquals(findLast('-abcabc-', 'cap'), undefined);

    assertEquals(findLast('', /a/), undefined);
    assertEquals(findLast('a', /a/), 'a');
    assertEquals(findLast('-abcabc-', /abc/), 'abc');
    assertEquals(findLast('-abcabc-', /abc/, 4), 'abc');
    assertEquals(findLast('-abcabc-', /abc/, 3), 'abc');
    assertEquals(findLast('-abcabc-', /abc/, 1), 'abc');
    assertEquals(findLast('-abcabc-', /abc/, 0), undefined);
    assertEquals(findLast('-abcabc-', /cap/), undefined);
  });

  test('exception', function () {
    assertError(findLast, null, '');
    assertError(findLast, '', null);
    assertError(findLast, [], '1');
    assertError(findLast, '123', 1);
  });
});

suite('#findAll', function () {
  var findAll = Strings.findAll;

  test('normal', function () {
    assertEquals(findAll('', 'a').length, 0);
    assertEquals(findAll('a', 'a'), ['a']);
    assertEquals(findAll('-abcabc-', 'abc'), ['abc', 'abc']);
    assertEquals(findAll('-abcabc-', 'abc', 1), ['abc', 'abc']);
    assertEquals(findAll('-abcabc-', 'abc', 2), ['abc']);
    assertEquals(findAll('-abcabc-', 'abc', 4), ['abc']);
    assertEquals(findAll('-abcabc-', 'abc', 5), []);
    assertEquals(findAll('-abcabc-', 'cap'), []);

    assertEquals(findAll('', /a/).length, 0);
    assertEquals(findAll('a', /a/), ['a']);
    assertEquals(findAll('-abcabc-', /abc/), ['abc', 'abc']);
    assertEquals(findAll('-abcabc-', /abc/, 1), ['abc', 'abc']);
    assertEquals(findAll('-abcabc-', /abc/, 2), ['abc']);
    assertEquals(findAll('-abcabc-', /abc/, 4), ['abc']);
    assertEquals(findAll('-abcabc-', /abc/, 5), []);
    assertEquals(findAll('-abcabc-', /cap/), []);
  });

  test('exception', function () {
    assertError(findAll, null, '');
    assertError(findAll, '', null);
    assertError(findAll, [], '1');
    assertError(findAll, '123', 1);
  });
});

suite('#search', function () {
  var search = Strings.search;

  test('normal', function () {
    assertEquals(search('', 'a'), undefined);
    assertEquals(search('a', 'a'), { index: 0, value: 'a' });
    assertEquals(search('-abcabc-', 'abc'), { index: 1, value: 'abc' });
    assertEquals(search('-abcabc-', 'abc', 1), { index: 1, value: 'abc' });
    assertEquals(search('-abcabc-', 'abc', 2), { index: 4, value: 'abc' });
    assertEquals(search('-abcabc-', 'abc', 4), { index: 4, value: 'abc' });
    assertEquals(search('-abcabc-', 'abc', 5), undefined);
    assertEquals(search('-abcabc-', 'cap'), undefined);

    assertEquals(search('', /a/), undefined);
    assertEquals(search('a', /a/), { index: 0, value: 'a' });
    assertEquals(search('-abcabc-', /abc/), { index: 1, value: 'abc' });
    assertEquals(search('-abcabc-', /abc/, 1), { index: 1, value: 'abc' });
    assertEquals(search('-abcabc-', /abc/, 2), { index: 4, value: 'abc' });
    assertEquals(search('-abcabc-', /abc/, 4), { index: 4, value: 'abc' });
    assertEquals(search('-abcabc-', /abc/, 5), undefined);
    assertEquals(search('-abcabc-', /cap/), undefined);
  });

  test('exception', function () {
    assertError(search, null, '');
    assertError(search, '', null);
    assertError(search, [], '1');
    assertError(search, '123', 1);
  });
});

suite('#searchLast', function () {
  var searchLast = Strings.searchLast;

  test('normal', function () {
    assertEquals(searchLast('', 'a'), undefined);
    assertEquals(searchLast('a', 'a'), { index: 0, value: 'a' });
    assertEquals(searchLast('-abcabc-', 'abc'), { index: 4, value: 'abc' });
    assertEquals(searchLast('-abcabc-', 'abc', 4), { index: 4, value: 'abc' });
    assertEquals(searchLast('-abcabc-', 'abc', 3), { index: 1, value: 'abc' });
    assertEquals(searchLast('-abcabc-', 'abc', 1), { index: 1, value: 'abc' });
    assertEquals(searchLast('-abcabc-', 'abc', 0), undefined);
    assertEquals(searchLast('-abcabc-', 'cap'), undefined);

    assertEquals(searchLast('', /a/), undefined);
    assertEquals(searchLast('a', /a/), { index: 0, value: 'a' });
    assertEquals(searchLast('-abcabc-', /abc/), { index: 4, value: 'abc' });
    assertEquals(searchLast('-abcabc-', /abc/, 4), { index: 4, value: 'abc' });
    assertEquals(searchLast('-abcabc-', /abc/, 3), { index: 1, value: 'abc' });
    assertEquals(searchLast('-abcabc-', /abc/, 1), { index: 1, value: 'abc' });
    assertEquals(searchLast('-abcabc-', /abc/, 0), undefined);
    assertEquals(searchLast('-abcabc-', /cap/), undefined);
  });

  test('exception', function () {
    assertError(searchLast, null, '');
    assertError(searchLast, '', null);
    assertError(searchLast, [], '1');
    assertError(searchLast, '123', 1);
  });
});

suite('#searchAll', function () {
  var searchAll = Strings.searchAll;

  test('normal', function () {
    assertEquals(searchAll('', 'a').length, 0);
    assertEquals(searchAll('a', 'a'), [{ index: 0, value: 'a' }]);
    assertEquals(searchAll('-abcabc-', 'abc'), [
      { index: 1, value: 'abc' },
      { index: 4, value: 'abc' }
    ]);
    assertEquals(searchAll('-abcabc-', 'abc', 1), [
      { index: 1, value: 'abc' },
      { index: 4, value: 'abc' }
    ]);
    assertEquals(searchAll('-abcabc-', 'abc', 2), [{ index: 4, value: 'abc' }]);
    assertEquals(searchAll('-abcabc-', 'abc', 4), [{ index: 4, value: 'abc' }]);
    assertEquals(searchAll('-abcabc-', 'abc', 5), []);
    assertEquals(searchAll('-abcabc-', 'cap'), []);

    assertEquals(searchAll('', /a/).length, 0);
    assertEquals(searchAll('a', /a/), [{ index: 0, value: 'a' }]);
    assertEquals(searchAll('-abcabc-', /abc/), [
      { index: 1, value: 'abc' },
      { index: 4, value: 'abc' }
    ]);
    assertEquals(searchAll('-abcabc-', /abc/, 1), [
      { index: 1, value: 'abc' },
      { index: 4, value: 'abc' }
    ]);
    assertEquals(searchAll('-abcabc-', /abc/, 2), [{ index: 4, value: 'abc' }]);
    assertEquals(searchAll('-abcabc-', /abc/, 4), [{ index: 4, value: 'abc' }]);
    assertEquals(searchAll('-abcabc-', /abc/, 5), []);
    assertEquals(searchAll('-abcabc-', /cap/), []);
  });

  test('exception', function () {
    assertError(searchAll, null, '');
    assertError(searchAll, '', null);
    assertError(searchAll, [], '1');
    assertError(searchAll, '123', 1);
  });
});

suite('#count', function () {
  var count = Strings.count;

  test('normal', function () {
    assertEquals(count('', 'a'), 0);
    assertEquals(count('a', 'a'), 1);
    assertEquals(count('aaa', 'aa'), 1);
    assertEquals(count('aaaa', 'aa'), 2);
    assertEquals(count('1-3', /[0-9]/), 2);
    assertEquals(count('1-3', /[0-9]/g), 2);
  });

  test('exception', function () {
    assertError(count, null, '');
    assertError(count, '', null);
    assertError(count, [], '1');
    assertError(count, '123', 1);
  });
});

suite('#append', function () {
  var append = Strings.append;

  test('normal', function () {
    assertEquals(append('', ''), '');
    assertEquals(append('', 'a'), 'a');
    assertEquals(append('Hello ', 'Abc'), 'Hello Abc');
    assertEquals(append('Hello ', 123), 'Hello 123');
    assertEquals(append('Hello ', 'Abc', 123), 'Hello Abc123');
  });

  test('exception', function () {
    assertError(append, null);
    assertError(append, [], 'abc');
  });
});

suite('#insert', function () {
  var insert = Strings.insert;

  test('normal', function () {
    assertEquals(insert('', 0, ''), '');
    assertEquals(insert('', 0, 'a'), 'a');
    assertEquals(insert('Hello', 4, 'Abc'), 'HellAbco');
    assertEquals(insert('Hello', 5, 'Abc'), 'HelloAbc');
    assertEquals(insert('Hello', 5, 'Abc', 'Def'), 'HelloAbcDef');
    assertEquals(insert('Hello', 5, 123, null), 'Hello123null');
  });

  test('exception', function () {
    assertError(insert, [], 'a');
    assertError(insert, fn, 'a');
    assertError(insert, null, 'a');
  });
});

suite('#removeRange', function () {
  var removeRange = Strings.removeRange;

  test('normal', function () {
    assertEquals(removeRange('', 0), '');
    assertEquals(removeRange('Hello', 0, 1), 'ello');
    assertEquals(removeRange('Hello', 1, 4), 'Ho');
    assertEquals(removeRange('Hello', 1, 5), 'H');
    assertEquals(removeRange('Hello', 0, 5), '');
  });

  test('exception', function () {
    assertError(removeRange, null);
    assertError(removeRange, 'abc', '1');
    assertError(removeRange, 'abc', 1, '2');
  });
});

suite('#remove', function () {
  var remove = Strings.remove;

  test('normal', function () {
    assertEquals(remove('', 'a'), '');
    assertEquals(remove('Abc-Abc', 'Abc'), '-Abc');
    assertEquals(remove('Abc-Abc', 'Abc', 0), '-Abc');
    assertEquals(remove('Abc-Abc', 'Abc', 1), 'Abc-');
    assertEquals(remove('Abc-Abc', 'Abc', 4), 'Abc-');
    assertEquals(remove('Abc-Abc', 'Abc', 5), 'Abc-Abc');
    assertEquals(remove('Abc-Abc', 'Abc-Abc'), '');
    assertEquals(remove('Abc-Abc', 'abc'), 'Abc-Abc');
  });

  test('exception', function () {
    assertError(remove, null);
    assertError(remove, 'abc', 1);
    assertError(remove, 'abc', 'a', '1');
  });
});

suite('#removeLast', function () {
  var removeLast = Strings.removeLast;

  test('normal', function () {
    assertEquals(removeLast('', 'a'), '');
    assertEquals(removeLast('Abc-Abc', 'Abc'), 'Abc-');
    assertEquals(removeLast('Abc-Abc', 'Abc', 6), 'Abc-');
    assertEquals(removeLast('Abc-Abc', 'Abc', 4), 'Abc-');
    assertEquals(removeLast('Abc-Abc', 'Abc', 3), '-Abc');
    assertEquals(removeLast('Abc-Abc', 'Abc', 0), '-Abc');
    assertEquals(removeLast('Abc-Abc', 'Abc-Abc'), '');
    assertEquals(removeLast('Abc-Abc', 'abc'), 'Abc-Abc');
  });

  test('exception', function () {
    assertError(removeLast, null);
    assertError(removeLast, 'abc', 1);
    assertError(removeLast, 'abc', 'a', '1');
  });
});

suite('#removeAll', function () {
  var removeAll = Strings.removeAll;

  test('normal', function () {
    assertEquals(removeAll('', 'a'), '');
    assertEquals(removeAll('Abc-Abc', 'Abc'), '-');
    assertEquals(removeAll('Abc-Abc', 'Abc', 0), '-');
    assertEquals(removeAll('Abc-Abc', 'Abc', 1), 'Abc-');
    assertEquals(removeAll('Abc-Abc', 'Abc', 3), 'Abc-');
    assertEquals(removeAll('Abc-Abc', 'Abc', 4), 'Abc-');
    assertEquals(removeAll('Abc-Abc', 'Abc', 5), 'Abc-Abc');
    assertEquals(removeAll('Abc-Abc', 'Abc-Abc'), '');
    assertEquals(removeAll('Abc-Abc', 'abc'), 'Abc-Abc');
  });

  test('exception', function () {
    assertError(removeAll, null);
    assertError(removeAll, 'abc', 1);
    assertError(removeAll, 'abc', 'a', '1');
  });
});

suite('#replace', function () {
  var replace = Strings.replace;

  test('normal', function () {
    assertEquals(replace('', 'a', 'b'), '');
    assertEquals(replace('', '', 1), '1');
    assertEquals(replace('Abc-Abc', 'Abc', 'Xyz'), 'Xyz-Abc');
    assertEquals(replace('Abc-Abc', 'Abc', 'Xyz', 0), 'Xyz-Abc');
    assertEquals(replace('Abc-Abc', 'Abc', 'Xyz', 1), 'Abc-Xyz');
    assertEquals(replace('Abc-Abc', 'Abc', 'Xyz', 4), 'Abc-Xyz');
    assertEquals(replace('Abc-Abc', 'Abc', 'Xyz', 5), 'Abc-Abc');
    assertEquals(replace('Abc-Abc', 'Abc-Abc', 'Xyz'), 'Xyz');
    assertEquals(replace('Abc-Abc', 'abc', 'Xyz'), 'Abc-Abc');
  });

  test('exception', function () {
    assertError(replace, null);
    assertError(replace, 'abc', 1);
    assertError(replace, 'abc', 'a', 'b', '1');
  });
});

suite('#replaceLast', function () {
  var replaceLast = Strings.replaceLast;

  test('normal', function () {
    assertEquals(replaceLast('', 'a', 'b'), '');
    assertEquals(replaceLast('', '', 1), '1');
    assertEquals(replaceLast('Abc-Abc', 'Abc', 'Xyz'), 'Abc-Xyz');
    assertEquals(replaceLast('Abc-Abc', 'Abc', 'Xyz', 6), 'Abc-Xyz');
    assertEquals(replaceLast('Abc-Abc', 'Abc', 'Xyz', 4), 'Abc-Xyz');
    assertEquals(replaceLast('Abc-Abc', 'Abc', 'Xyz', 3), 'Xyz-Abc');
    assertEquals(replaceLast('Abc-Abc', 'Abc', 'Xyz', 0), 'Xyz-Abc');
    assertEquals(replaceLast('Abc-Abc', 'Abc-Abc', 'Xyz'), 'Xyz');
    assertEquals(replaceLast('Abc-Abc', 'abc', 'Xyz'), 'Abc-Abc');
  });

  test('exception', function () {
    assertError(replaceLast, null);
    assertError(replaceLast, 'abc', 1);
    assertError(replaceLast, 'abc', 'a', 'b', '1');
  });
});

suite('#replaceAll', function () {
  var replaceAll = Strings.replaceAll;

  test('normal', function () {
    assertEquals(replaceAll('', 'a'), '');
    assertEquals(replaceAll('Abc-Abc', 'Abc', 'Xyz'), 'Xyz-Xyz');
    assertEquals(replaceAll('Abc-Abc', 'Abc', 'Xyz', 0), 'Xyz-Xyz');
    assertEquals(replaceAll('Abc-Abc', 'Abc', 'Xyz', 1), 'Abc-Xyz');
    assertEquals(replaceAll('Abc-Abc', 'Abc', 'Xyz', 3), 'Abc-Xyz');
    assertEquals(replaceAll('Abc-Abc', 'Abc', 'Xyz', 4), 'Abc-Xyz');
    assertEquals(replaceAll('Abc-Abc', 'Abc', 'Xyz', 5), 'Abc-Abc');
    assertEquals(replaceAll('Abc-Abc', 'Abc-Abc', 'Xyz'), 'Xyz');
    assertEquals(replaceAll('Abc-Abc', 'abc', 'Xyz'), 'Abc-Abc');
  });

  test('exception', function () {
    assertError(replaceAll, null);
    assertError(replaceAll, 'abc', 1);
    assertError(replaceAll, 'abc', 'a', 'b', '1');
  });
});

suite('#truncate', function () {
  var truncate = Strings.truncate;

  test('normal', function () {
    assertEquals(truncate('', 0), '');
    assertEquals(truncate('abc', 3), 'abc');
    assertEquals(truncate('Hello, World', 8), 'Hello, W');
    assertEquals(truncate('Hello, World', 8, true), 'Hello,');
  });

  test('exception', function () {
    assertError(truncate, 'abc');
    assertError(truncate, 'abc', '1');
    assertError(truncate, 'abc', 2, 'true');
  });
});
