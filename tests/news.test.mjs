import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { newsBetween, newsOf, newer, readLine } from '../app/core/news.mjs'; import { TEXTS } from '../app/core/texts.mjs';
const NEWS = JSON.parse(fs.readFileSync(new URL('../app/core/news.json', import.meta.url)));
test('this version has its news, in every language', () => {
  const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))); assert.ok(NEWS[version], `write what is new in ${version} in app/core/news.json`);
  for (const [v, n] of Object.entries(NEWS)) { const { art, ...texts } = n; assert.deepEqual(Object.keys(texts).sort(), Object.keys(TEXTS).sort(), v); for (const l of Object.values(texts)) { assert.equal(l.length, n.en.length, v); assert.ok(l.every(t => t.length <= 400)); assert.deepEqual(l.map(t => readLine(t).kind), n.en.map(t => readLine(t).kind), v); assert.ok(l.every(t => readLine(t).kind !== 'other' && readLine(t).text), `each line of ${v} is "New: Title. Text.", or Changed, or Fixed`); } assert.ok(!newer(v, version), v); }
});
test('shows only the versions after the one installed, the newest first', () => {
  const all = { '0.9.0': { en: ['nine'] }, '0.10.0': { en: ['ten'], pt: ['dez'] }, '0.11.0': { en: ['eleven', '', 7, 'x'.repeat(500)] }, bad: { en: ['no'] } }, v = (...a) => newsBetween(all, ...a).map(x => x.version);
  assert.deepEqual(v('0.9.0', '0.11.0', 'en'), ['0.11.0', '0.10.0']); assert.deepEqual(v('0.9.0', '0.10.0', 'en'), ['0.10.0']); assert.deepEqual(v('0.11.0', '0.11.0', 'en'), []); assert.deepEqual(v('0.11.0', '0.10.0', 'en'), []);
  assert.deepEqual(newsBetween(all, '0.9.0', '0.10.0', 'pt')[0].lines.map(l => l.title), ['dez']); assert.deepEqual(newsBetween(all, '0.10.0', '0.11.0', 'pt')[0].lines.map(l => l.title), ['eleven']);
  for (const x of [null, 'text', { '1.0.0': null }, { '1.0.0': { en: 'text' } }]) assert.deepEqual(newsBetween(x, '0.1.0', '1.0.0', 'en'), []);
});
test('each line says what it is, and the new things come first', () => {
  assert.deepEqual(readLine('New: A tab. It shows 1.5 things. And more.'), { kind: 'new', title: 'A tab', text: 'It shows 1.5 things. And more.' }); assert.deepEqual(readLine('Corrigido: só o título.'), { kind: 'fixed', title: 'só o título.', text: null }); assert.deepEqual(readLine('an old line'), { kind: 'other', title: 'an old line', text: null });
  assert.deepEqual(newsBetween({ '1.0.0': { en: ['x', 'Fixed: a. b', 'Changed: a. b', 'New: a. b'] } }, '0.1.0', '1.0.0', 'en')[0].lines.map(l => l.kind), ['new', 'changed', 'fixed', 'other']);
});
test('the pictures go to the new things, and each one exists', () => {
  const of = art => newsBetween({ '1.0.0': { en: ['Fixed: a. b', 'New: c. d', 'New: e. f'], art } }, '0.1.0', '1.0.0', 'en')[0].lines.map(l => l.art);
  assert.deepEqual(of(['ring', 'portrait']), ['ring', 'portrait', undefined]); assert.deepEqual(of(['../x', 7]), [undefined, undefined, undefined]); assert.deepEqual(of('ring'), [undefined, undefined, undefined]);
  for (const [v, n] of Object.entries(NEWS)) { assert.equal(n.art?.length ?? 0, n.en.filter(t => readLine(t).kind === 'new').length, `${v}: one picture for each new thing`); for (const a of n.art ?? []) assert.ok(a === 'portrait' || fs.existsSync(new URL(`../app/ui/art/pieces/${a}.webp`, import.meta.url)), a); }
});
test('the news of a version to come: read from its tag, and nothing when that fails', async () => {
  let asked; const ok = t => async a => { asked = a; return { ok: true, text: async () => t }; };
  assert.deepEqual(await newsOf('9.0.0', ok('{"9.0.0":{"en":["a"]}}')), { '9.0.0': { en: ['a'] } }); assert.match(asked, /\/v9\.0\.0\/app\/core\/news\.json$/);
  assert.equal(await newsOf('9.0.0', ok('<html>')), null); assert.equal(await newsOf('9.0.0', async () => ({ ok: false })), null); assert.equal(await newsOf('9.0.0', async () => { throw new Error('offline'); }), null); asked = null; assert.equal(await newsOf('../x', ok('{}')), null); assert.equal(asked, null);
});
