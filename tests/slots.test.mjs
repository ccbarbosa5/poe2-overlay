import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Engine } from '../app/core/engine.mjs'; import { evaluate } from '../app/core/evaluate.mjs'; import { TEXTS } from '../app/core/texts.mjs'; import { BUILDS } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }); after(() => m.close());
const SCEPTRE = 'Loath Blow\nRattling Sceptre', LINES = '+30 to maximum Mana\nAllies in your Presence deal 75% increased Damage';
const itemXml = (id, t, l) => `<Item id="${id}">Rarity: RARE\n${t}\nItem Level: 80\nImplicits: 0\n${l}\n</Item>`;
const RARE_ITEM = l => 'Rarity: Rare\n' + l + '\n--------\nItem Level: 80\n--------\n';
const xml = BUILDS[5].xml.replace(/<Item id="1">[\s\S]*<\/Items>/, itemXml(1, SCEPTRE, LINES) + itemXml(2, 'Good Wall\nCrescent Targe', '+50 to maximum Life\nPhrase the math does not know') + itemXml(3, 'Loop\nRuby Ring', '+20 to maximum Life') + itemXml(4, 'Spare\nRattling Sceptre', '+44 to maximum Mana')
  + '<ItemSet id="1"><Slot name="Weapon 1" itemId="1"/><Slot name="Weapon 2" itemId="2"/><Slot name="Ring 2" itemId="3"/><Slot name="Weapon 1 Swap" itemId="4"/></ItemSet></Items>');
const check = (t, o) => evaluate(m, t, 'en', null, o), same = r => { assert.equal(r.title, TEXTS.en.equipped); assert.ok(!r.damage && !r.survival); assert.deepEqual(r.others, []); };
test('a sceptre does not take the shield\'s place', async () => {
  await m.request('load', { xml });
  const r = await m.request('item', { text: RARE_ITEM('Other\nRattling Sceptre') + '+60 to maximum Mana' }); assert.deepEqual(r.results.map(s => s.slot), ['Weapon 1']);
  const v = await check(RARE_ITEM('Other\nRattling Sceptre') + '+60 to maximum Mana', true); assert.equal(v.slot, 'Weapon 1'); assert.equal(v.others.length, 1); assert.match(v.others[0].where, /shield/i);
});
test('a worn item is recognised anywhere, even with an unknown line', async () => {
  same(await check(RARE_ITEM(SCEPTRE) + LINES)); same(await check(RARE_ITEM(SCEPTRE) + LINES, true));
  same(await check(RARE_ITEM(SCEPTRE) + '40% increased Damage (rune)\n--------\n' + LINES)); // the rune comes in its own block
  same(await check(RARE_ITEM('Good Wall\nCrescent Targe') + '+50 to maximum Life\nPhrase the math does not know'));
  const a = await check(RARE_ITEM('Loop\nRuby Ring') + '+20 to maximum Life'); same(a); assert.equal(a.slot, 'Ring 2');
  same(await check(RARE_ITEM('Spare\nRattling Sceptre') + '+44 to maximum Mana')); // second weapon set
});
test('same name with better stats is compared with itself', async () => {
  const r = await m.request('item', { text: RARE_ITEM('Loop\nRuby Ring') + '+90 to maximum Life' }); assert.deepEqual(r.results.map(s => s.slot), ['Ring 2']); assert.ok(!r.results[0].same && r.results[0].stats.Life > r.before.stats.Life);
});
test('piece type for the picture', async () => { assert.deepEqual((await m.request('types', { bases: ['Rattling Sceptre', 'Ashen Staff', 'Wrapped Quarterstaff', 'Crescent Targe', 'Nada'] })).types, ['Sceptre', 'Staff', 'Quarterstaff', 'Shield', false]); });
test('nothing stays in the build after measuring', async () => { const c = await m.request('verify'); assert.deepEqual(c.now, c.before); });
test('a build from an old version opens, and a broken one does not spoil the next', async () => {
  const { BUILDS } = await import('./builds.mjs'), goodXml = BUILDS[0].xml, before = await m.request('load', { xml: goodXml });
  for (const v of ['0_1', '0_4', '0_5']) assert.ok((await m.request('load', { xml: goodXml.replace('treeVersion="1_0"', `treeVersion="${v}"`) })).stats.Life > 0);
  await assert.rejects(m.request('load', { xml: goodXml.replace(/<Tree [\s\S]*<\/Tree>/, '<Tree activeSpec="1"><Spec classId="99" treeVersion="1_0" nodes=""/></Tree>') }));
  assert.deepEqual((await m.request('load', { xml: goodXml })).stats, before.stats);
});
test('second weapon set: its skill counts and the weapon is compared there', async () => {
  const { BUILDS } = await import('./builds.mjs'), b = BUILDS[0].xml, r = await m.request('load', { xml: b });
  const xml = b.replace('<Slot name="Weapon 1" itemId="1"/>', '<Slot name="Weapon 1" itemId="2"/><Slot name="Weapon 1 Swap" itemId="1"/>').replace('<ItemSet id="1">', '<Item id="2">Rarity: RARE\nOther\nWithered Wand\nItem Level: 40\nImplicits: 0\n</Item><ItemSet id="1">').replace('<Skill enabled="true"', '<Skill enabled="true" slot="Weapon 1 Swap"');
  const s = await m.request('load', { xml }); assert.equal(s.mainSkill, r.mainSkill); assert.ok(s.dps > 0);
  const q = await m.request('item', { text: 'Rarity: RARE\nGood Bow\nCrude Bow\nItem Level: 40\nImplicits: 0\nAdds 30 to 60 Physical Damage' }), n = q.results.find(x => x.slot === 'Weapon 1 Swap');
  assert.ok(n.dps > s.dps * 1.5, `${s.dps} ${n.dps}`); assert.equal(q.results[0].slot, 'Weapon 1 Swap');
});
test('an item that fits in two places gets a full column for each', async () => {
  const two = xml.replace('<Slot name="Ring 2" itemId="3"/>', '<Slot name="Ring 1" itemId="5"/><Slot name="Ring 2" itemId="3"/>').replace('<ItemSet', itemXml(5, 'Band\nRuby Ring', '+90 to maximum Life') + '<ItemSet'); await m.request('load', { xml: two });
  const good = await check(RARE_ITEM('New\nRuby Ring') + '+60 to maximum Life'); assert.equal(good.slot, 'Ring 2'); assert.equal(good.title, TEXTS.en.swap('ring 2'));
  assert.deepEqual(good.sides.map(s => [s.label, s.current, s.best]), [['Ring 1', 'Band, Ruby Ring', false], ['Ring 2', 'Loop, Ruby Ring', true]]);
  const [a, b] = good.sides.map(s => s.details.life[0]); assert.equal(a.from, b.from); assert.ok(a.to < a.from && b.to > b.from); assert.ok(good.sides[0].survival < 0 && good.sides[1].survival > 0);
  const bad = await check(RARE_ITEM('Poor\nRuby Ring') + '+1 to maximum Life'); assert.equal(bad.title, TEXTS.en.keepAll);
  const belt = await check(RARE_ITEM('Strap\nPlate Belt') + '+60 to maximum Life'); assert.equal(belt.sides, undefined);
});
