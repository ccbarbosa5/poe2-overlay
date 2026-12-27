import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { wantedDrops, makeFilter, saveFilter, filterName, download, LEVEL_FILES } from '../app/core/filter.mjs';
const SOURCE = `# NeverSink's Indepth Loot Filter\r\n# VERSION:  1.0.3b\r\n\r\n${'Show\r\n\tClass == "Rings"\r\n\r\n'.repeat(60)}Hide\r\n\tRarity Normal\r\n`;
test('highlights only what the guide has and the player lacks', () => {
  const items = [{ name: 'Headhunter', unique: true, place: 'Belt' }, { name: 'Bones of Ullr', unique: true, place: 'Boots' }, { name: 'Dusk Band, Ruby Ring', place: 'Ring 1' }, { name: 'Dire Crown, Twilight Tiara', place: 'Helmet' }, { name: 'Pain Shell, Vile Robe', place: 'Body Armour' }, { name: 'Odd', place: 'Gloves' }];
  const worn = [{ slot: 'Boots', name: 'Bones of Ullr, Iron Shoes', unique: true }, { slot: 'Ring 1', name: 'X', base: 'Ruby Ring' }, { slot: 'Helmet', name: 'Y', base: 'Iron Hat' }];
  assert.deepEqual(wantedDrops(items, worn, ['Heavy Belt', 'Iron Shoes', 'Ruby Ring', 'Twilight Tiara', 'Vile "Robe', false]), { uniques: [{ name: 'Headhunter', base: 'Heavy Belt' }], rares: [{ base: 'Twilight Tiara' }] });
});
test('the original filter is kept whole, with the highlights before its first rule', () => {
  const { text, version } = makeFilter(SOURCE, { uniques: [{ name: 'Headhunter', base: 'Heavy Belt' }], rares: [{ base: 'Twilight Tiara' }, { base: 'Vile Robe' }] }), original = SOURCE.replace(/\r\n/g, '\n');
  assert.equal(version, '1.0.3b'); assert.ok(text.indexOf('BaseType == "Heavy Belt"') < text.indexOf('Class == "Rings"')); assert.match(text, /Rarity Rare\n\tBaseType == "Twilight Tiara" "Vile Robe"\n/); assert.ok(text.endsWith(original.slice(original.indexOf('Show')))); assert.match(text, /MIT License/); assert.ok(text.includes(original.slice(0, original.indexOf('Show'))));
  assert.equal((makeFilter(SOURCE, { uniques: [], rares: [] }).text.match(/^Show/gm) ?? []).length, 60);
  for (const bad of ['', '<html>', 'Show\n']) assert.throws(() => makeFilter(bad, { uniques: [], rares: [] }), /FILTER_BAD/);
});
test('a filter the player made is never replaced', () => {
  const f = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2filter')), { text } = makeFilter(SOURCE, { uniques: [], rares: [] }); assert.equal(saveFilter(f, text, 'Infernalist 3'), 'Infernalist 3'); assert.equal(saveFilter(f, text, 'Infernalist 3'), 'Infernalist 3');
  fs.writeFileSync(path.join(f, 'Infernalist 3.filter'), 'mine'); assert.equal(saveFilter(f, text, 'Infernalist 3'), 'Infernalist 3 (2)'); assert.equal(fs.readFileSync(path.join(f, 'Infernalist 3.filter'), 'utf8'), 'mine'); assert.deepEqual(fs.readdirSync(f).sort(), ['Infernalist 3 (2).filter', 'Infernalist 3.filter']);
  assert.throws(() => saveFilter(path.join(f, 'nowhere'), text), /FILTER_FOLDER/); fs.rmSync(f, { recursive: true });
});
test('download asks for the chosen level and explains problems', async () => {
  let url; assert.equal(await download(3, async u => { url = u; return { ok: true, text: async () => 'x' }; }), 'x'); assert.ok(decodeURIComponent(url).endsWith(`- ${LEVEL_FILES[3]}.filter`));
  await assert.rejects(download(0, async () => ({ ok: false })), /SITE_REFUSED/); await assert.rejects(download(0, async () => { throw new Error('x'); }), /OFFLINE/);
});
test('a stored guide without a name still opens', async () => {
  const { stored, shortNames } = await import('../app/core/guides.mjs'), r = stored([{ id: '1', items: [] }, null, { id: '2', name: 'A', items: [] }], { items: [] }); assert.deepEqual(r.guides.map(g => g.name), ['Build', 'Build', 'A']); assert.equal(shortNames(r.guides.map(g => g.name)).length, 3);
});
test('an item copied with the game in another language is noticed and explained', async () => {
  const { isItem, evaluate } = await import('../app/core/evaluate.mjs'); for (const w of ['Rarity: Rare', 'Raridade: Raro', 'Seltenheit: Selten', 'Rareté: Rare', 'Редкость: Редкий', '稀有度: 稀有']) assert.ok(isItem(`${w}\r\nX\r\nY\r\n--------\r\nZ`), w);
  assert.ok(!isItem('Rarity: Rare')); assert.ok(!isItem('hello\n--------\n')); await assert.rejects(evaluate({}, 'Seltenheit: Selten\nX\n--------\nZ', 'en'), /LANGUAGE/);
});
test('life leech in Portuguese is understood on rings and on weapons', async () => {
  const { translate } = await import('../app/translation/pt.mjs'), item = (c, b) => translate(`Classe do Item: ${c}\nRaridade: Raro\nX\n${b}\n--------\nNível do Item: 80\n--------\n6,77% do dano de ataques físicos é roubado como vida`);
  const ring = item('Anéis', 'Anel de Rubi'), bow = item('Arcos', 'Arco Rústico'); assert.match(ring.text, /Leech 6\.77% of Physical Attack Damage as Life/); assert.deepEqual(ring.warnings, []); assert.match(bow.text, /Leeches 6\.77% of Physical Damage as Life/); assert.deepEqual(bow.warnings, []);
});
test('the filter is named after the build and how much it hides', () => {
  assert.equal(filterName({ ascendancy: 'Infernalist', className: 'Witch' }, 3), 'Infernalist 3'); assert.equal(filterName({ ascendancy: 'None', className: 'Monk' }, 0), 'Monk 0'); assert.equal(filterName({ className: 'a/b:c' }, 1), 'abc 1'); assert.equal(filterName(null, 2), 'PoE2 Overlay 2');
});
