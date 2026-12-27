import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { applyPick, changePick, validPick, wantedDrops, makeFilter, saveFilter, filterName, download, newest, followed, paint, STYLES, COLORS, LEVEL_FILES } from '../app/core/filter.mjs';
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
const rules = (n, color, version, level = '3-STRICT') => `#====\n# NeverSink's\n# VERSION:  ${version}\n# TYPE:     ${level}\n# STYLE:    DEFAULT\n\n` + Array.from({ length: n }, (_, i) => `Show # %D7 $type->a $tier->t${i} !x\n\tClass == "Rings"\n\tSetTextColor ${color} 0 0 255\n\tContinue\n\n`).join('');
test('a style changes the look of each rule and nothing else', () => {
  const r = paint(rules(62, 1, '1.0.0'), rules(60, 9, '1.0.0').replaceAll('\tContinue\n', '\tPlayEffect Red\n\tContinue\n').replaceAll('"Rings"', '"Belts"')); assert.equal((r.match(/SetTextColor 9 /g) ?? []).length, 60); assert.equal((r.match(/SetTextColor 1 /g) ?? []).length, 2); assert.equal((r.match(/PlayEffect Red\n\tContinue/g) ?? []).length, 60); assert.ok(!r.includes('Belts'));
  assert.throws(() => paint(r, '<html>'), /FILTER_BAD/);
});
test('the copy the game keeps is used when it is the right one and not older', async () => {
  const f = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2filter')), o = path.join(f, 'OnlineFilters'), put = (n, t, name = 'NeverSink-3strict-PoE2') => fs.writeFileSync(path.join(o, n), `#Online Item Filter\r\n#name:${name}\r\n` + t.replace(/\n/g, '\r\n')), site = v => async () => ({ ok: true, text: async () => rules(60, 5, v) }), off = async () => { throw new Error('x'); };
  assert.equal(followed(f, 3), null); fs.mkdirSync(o); put('a', rules(60, 1, '1.0.3b.2026.360.21')); put('b', rules(60, 2, '1.0.3b.2026.359.2')); put('c', rules(60, 3, '9.9.9.2026.1.1'), 'My own'); put('d', rules(60, 4, '9.9.9.2026.1.1', '2-SEMI-STRICT')); put('e', 'x');
  assert.match(followed(f, 3), /^#====[^]*SetTextColor 1 /); assert.ok(!followed(f, 3).includes('#name')); assert.equal(followed(f, 5), null);
  assert.match(await newest(f, 3, 'default', site('1.0.3b')), /TextColor 1 /); assert.match(await newest(f, 3, 'default', site('1.0.3')), /TextColor 1 /); assert.match(await newest(f, 3, 'default', site('1.0.10')), /TextColor 5 /); assert.match(await newest(f, 3, 'default', off), /TextColor 1 /); await assert.rejects(newest(f, 5, 'default', off), /OFFLINE/);
  const asked = []; const r = await newest(f, 3, 'aura', async u => { asked.push(decodeURIComponent(u)); return site('1.0.3b')(); }); assert.match(asked[1], /\(STYLE\) AURA\/NeverSink's filter 2 - 3-STRICT \(aura\) \.filter$/); assert.match(r, /TextColor 5 /); assert.match(r, /360\.21/); fs.rmSync(f, { recursive: true });
});
test('the guide items get the chosen color, and an unknown one falls back', () => {
  const d = { uniques: [{ name: 'H', base: 'Heavy Belt' }], rares: [{ base: 'Vile Robe' }] }, t = makeFilter(SOURCE, d, { unique: 'Green', base: 'nope' }).text; assert.match(t, /PlayEffect Green\n\tMinimapIcon 0 Green Star/); assert.match(t, /MinimapIcon 1 Purple Diamond/); assert.match(t, /SetBackgroundColor 20 125 45 255/);
  for (const c of Object.values(COLORS)) for (const x of [...c.unique, ...c.base]) assert.match(x, /^\d+ \d+ \d+$/); for (const s of Object.values(STYLES)) for (const [k, l] of Object.entries(s)) { assert.match(l[0], /^\d+ \d+ \d+$/); assert.ok(l.slice(1).every(x => x === null || /^\d+ \d+ \d+$/.test(x)), k); }
});
test('the legend explains every color, in both languages and in every style', async () => {
  const { TEXTS } = await import('../app/core/texts.mjs'), find = o => o && typeof o === 'object' ? o.legend ? [o] : Object.values(o).flatMap(find) : [];
  for (const l of Object.keys(TEXTS)) { const [u] = find(TEXTS[l]), keys = u.legend.flatMap(g => Object.keys(g.items)); for (const s of Object.values(STYLES)) { assert.deepEqual([...keys].sort(), Object.keys(s).sort()); for (const k of Object.keys(u.filterSamples)) assert.ok(s[k], k); } }
});
test('the guide items are the default, and the player adds others or turns some off', () => {
  const guide = { uniques: [{ name: 'Headhunter', base: 'Heavy Belt' }], rares: [{ base: 'Vile Robe' }, { base: 'Plate Belt' }] }, plate = { base: 'Plate Belt', guide: true }, ring = { base: 'Ruby Ring' }, off = changePick(undefined, plate), both = changePick(changePick(off, ring), { name: 'Mageblood', base: 'Utility Belt' });
  assert.deepEqual(applyPick(guide), guide); assert.deepEqual(applyPick(guide, off).rares, [{ base: 'Vile Robe' }]); assert.deepEqual(applyPick(guide, both), { uniques: [...guide.uniques, { name: 'Mageblood', base: 'Utility Belt' }], rares: [{ base: 'Vile Robe' }, ring] });
  assert.deepEqual(changePick(off, plate), { off: [], add: [] }); assert.deepEqual(changePick(changePick(undefined, ring), ring), { off: [], add: [] }); assert.deepEqual(applyPick(guide, changePick(undefined, { base: 'Vile Robe' })).rares, guide.rares);
  assert.ok(validPick(both)); for (const bad of [null, {}, { off: [], add: [{ base: 'a"b' }] }, { off: [5], add: [] }, { off: [], add: [{}] }]) assert.ok(!validPick(bad));
});
