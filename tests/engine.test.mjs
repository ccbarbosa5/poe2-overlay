import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Engine } from '../app/core/engine.mjs'; import { BUILDS, RING } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') });
after(() => m.close());
for (const b of BUILDS) test(`${b.className}: ${b.skill} has damage, the ring changes the numbers and everything goes back`, async () => {
  const x = await m.request('load', { xml: b.xml });
  assert.equal(x.className, b.className); assert.ok(x.dps > 0, 'no damage: ' + JSON.stringify(x.skills)); assert.match(x.mainSkill, new RegExp('^' + b.skill));
  const r = await m.request('item', { text: RING });
  assert.deepEqual(r.results.map(s => s.slot), ['Ring 1', 'Ring 2']);
  assert.ok(r.results[0].stats.TotalEHP > x.stats.TotalEHP); assert.equal(r.results[0].stats.FireResist - x.stats.FireResist, 25);
  if (/Arrow|Bone|Flurry|Spear/.test(b.skill)) assert.ok(r.results[0].dps > x.dps);
  const c = await m.request('verify'); assert.deepEqual(c.now, c.before);
});
test('text that is not an item gives a known error', async () => { await assert.rejects(m.request('item', { text: 'Rarity: Rare\nNothing\nFake Base' }), /UNKNOWN_ITEM/); });
