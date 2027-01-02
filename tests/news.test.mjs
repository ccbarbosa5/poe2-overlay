import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { newsBetween, newsOf, newer } from '../app/core/news.mjs'; import { TEXTS } from '../app/core/texts.mjs';
const NEWS = JSON.parse(fs.readFileSync(new URL('../app/core/news.json', import.meta.url)));
test('this version has its news, in every language', () => {
  const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))); assert.ok(NEWS[version], `write what is new in ${version} in app/core/news.json`);
  for (const [v, n] of Object.entries(NEWS)) { assert.deepEqual(Object.keys(n).sort(), Object.keys(TEXTS).sort(), v); for (const l of Object.values(n)) { assert.equal(l.length, n.en.length, v); assert.ok(l.every(t => t.length <= 400)); } assert.ok(!newer(v, version), v); }
});
test('shows only the versions after the one installed, the newest first', () => {
  const all = { '0.9.0': { en: ['nine'] }, '0.10.0': { en: ['ten'], pt: ['dez'] }, '0.11.0': { en: ['eleven', '', 7, 'x'.repeat(500)] }, bad: { en: ['no'] } }, v = (...a) => newsBetween(all, ...a).map(x => x.version);
  assert.deepEqual(v('0.9.0', '0.11.0', 'en'), ['0.11.0', '0.10.0']); assert.deepEqual(v('0.9.0', '0.10.0', 'en'), ['0.10.0']); assert.deepEqual(v('0.11.0', '0.11.0', 'en'), []); assert.deepEqual(v('0.11.0', '0.10.0', 'en'), []);
  assert.deepEqual(newsBetween(all, '0.9.0', '0.10.0', 'pt')[0].lines, ['dez']); assert.deepEqual(newsBetween(all, '0.10.0', '0.11.0', 'pt')[0].lines, ['eleven']);
  for (const x of [null, 'text', { '1.0.0': null }, { '1.0.0': { en: 'text' } }]) assert.deepEqual(newsBetween(x, '0.1.0', '1.0.0', 'en'), []);
});
test('the news of a version to come: read from its tag, and nothing when that fails', async () => {
  let asked; const ok = t => async a => { asked = a; return { ok: true, text: async () => t }; };
  assert.deepEqual(await newsOf('9.0.0', ok('{"9.0.0":{"en":["a"]}}')), { '9.0.0': { en: ['a'] } }); assert.match(asked, /\/v9\.0\.0\/app\/core\/news\.json$/);
  assert.equal(await newsOf('9.0.0', ok('<html>')), null); assert.equal(await newsOf('9.0.0', async () => ({ ok: false })), null); assert.equal(await newsOf('9.0.0', async () => { throw new Error('offline'); }), null); asked = null; assert.equal(await newsOf('../x', ok('{}')), null); assert.equal(asked, null);
});
