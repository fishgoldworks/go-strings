import assert from 'assert';
import S, * as named from 'go-strings';
import contracts from './contracts.js';
(async function () {
  const names = Object.keys(S);

  assert.deepStrictEqual(
    Object.keys(named)
      .filter((name) => name !== 'default')
      .sort(),
    names.sort()
  );
  for (const name of names) {
    assert.strictEqual(named[name], S[name]);
    for (const alias of [name, name + '.js', 'src/' + name, 'src/' + name + '.js']) {
      const subpath = await import('go-strings/' + alias);

      assert.strictEqual(subpath.default, S[name], alias + ' default export');
      assert.strictEqual(subpath[name], S[name], alias + ' named export');
    }
  }

  for (const alias of ['index', 'index.js', 'src/Strings', 'src/Strings.js']) {
    assert.strictEqual((await import('go-strings/' + alias)).default, S);
  }

  await contracts(S);
  console.log(process.version + ': native default/named ESM consumer contracts passed');
})().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
