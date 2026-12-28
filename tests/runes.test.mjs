import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Engine } from '../app/core/engine.mjs'; import { runeTexts, planRunes } from '../app/core/runes.mjs'; import { BUILDS } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }); after(() => m.close());

test('runes are read from a code and from what the author writes', () => {
  assert.deepEqual(runeTexts({ raw: 'Rarity: RARE\nX\nStaff\nSockets: S S S\nRune: Storm Rune\nRune: None\nRune: Iron Rune\nImplicits: 0', lines: [] }).said, ['Storm Rune', 'Iron Rune']);
  const said = l => runeTexts({ lines: [l] }).said;
  assert.deepEqual(said('Runas: Hedgewitch Assandra\'s Rune of Wisdom e Perfect Vision Rune'), ["Hedgewitch Assandra's Rune of Wisdom", 'Perfect Vision Rune']); assert.deepEqual(said('Runes: 2x Iron Rune, Storm Rune and Body Rune'), ['Iron Rune', 'Iron Rune', 'Storm Rune', 'Body Rune']);
  assert.deepEqual(said('Runa: Perfect Storm Rune'), ['Perfect Storm Rune']); assert.deepEqual(said('Sockets: S S'), []); assert.deepEqual(said('Sockets: 2'), []); assert.deepEqual(said('+50 to maximum Life'), []);
  assert.deepEqual(runeTexts({ lines: ['+50 to maximum Life', '20% increased Spell Damage', 'Storm Rune', 'Cannot be Frozen'] }).maybe, ['Storm Rune', 'Cannot be Frozen']); assert.deepEqual(runeTexts({ unique: true }), { said: [], maybe: [] });
});
test('each rune: in place, a weaker one, or missing, and none counts twice', () => {
  const known = Object.fromEntries(['Iron Rune', 'Greater Iron Rune', 'Perfect Storm Rune'].map(name => [name.toLowerCase(), { name, effect: 'x' }])), plan = (said, runes, maybe = []) => planRunes({ said, maybe }, known, runes && { runes, sockets: 2 }).map(r => [r.name, r.state, r.has]);
  assert.deepEqual(plan(['iron rune', 'Iron Rune'], ['Iron Rune']), [['Iron Rune', 'have', 'Iron Rune'], ['Iron Rune', 'missing', null]]);
  assert.deepEqual(plan(['Perfect Storm Rune', 'Iron Rune'], ['Greater Iron Rune', 'Lesser Storm Rune']), [['Perfect Storm Rune', 'lower', 'Lesser Storm Rune'], ['Iron Rune', 'have', 'Greater Iron Rune']]);
  assert.deepEqual(plan(['Iron Rune', 'Greater Iron Rune'], ['Greater Iron Rune']), [['Iron Rune', 'missing', null], ['Greater Iron Rune', 'have', 'Greater Iron Rune']], 'the exact one goes to its own place');
  assert.deepEqual(plan(['Unheard Rune'], null, ['Cannot be Frozen', 'Iron Rune']), [['Unheard Rune', 'missing', null], ['Iron Rune', 'missing', null]], 'only a line with the name of a real rune counts');
});
test('the game data gives what a rune does in each base, and the runes worn', async () => {
  const item = `<Item id="900">Rarity: RARE\nTest Husk\nRusted Cuirass\nItem Level: 60\nSockets: S S\nRune: Iron Rune\nRune: None\nImplicits: 0\n+20 to maximum Life\n</Item>`;
  const base = BUILDS[0].xml, xml = base.replace(/(<Items\b[^>]*>)/, (_, a) => a + item).replace(/<Slot\b[^>]*name="Body Armour"[^>]*\/>/g, '').replace(/(<ItemSet\b[^>]*[^/]>)/g, (_, a) => a + '<Slot name="Body Armour" itemId="900"/>'); await m.request('load', { xml });
  const texts = ['perfect storm rune', 'Cannot be Frozen'], { items: [body, staff, none] } = await m.request('runes', { items: [{ slot: 'Body Armour', name: 'X', base: 'Rusted Cuirass', texts }, { slot: 'Weapon 1', name: 'X', base: 'Gelid Staff', texts: ['Perfect Vision Rune'] }, { slot: 'Nowhere', name: 'X', texts }] });
  assert.deepEqual(body.known, [{ text: 'perfect storm rune', name: 'Perfect Storm Rune', effect: body.known[0].effect }]); assert.match(body.known[0].effect, /^\+\d+% to Lightning Resistance$/); assert.deepEqual([body.worn.sockets, body.worn.runes], [2, ['Iron Rune']]);
  assert.match(staff.known[0].effect, /Critical/); assert.equal(none.worn, false); assert.equal(none.known[0].effect, ''); const v = await m.request('verify'); assert.deepEqual(v.now, v.before);
});
