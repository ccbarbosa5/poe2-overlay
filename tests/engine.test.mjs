import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Engine } from '../app/core/engine.mjs'; import { evaluate } from '../app/core/evaluate.mjs'; import { explain } from '../app/core/why.mjs'; import { BUILDS, RING } from './builds.mjs';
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
test('a swap that leaves the main skill without Intelligence turns it off, says why, and everything goes back', async () => {
  const b = BUILDS.find(x => x.skill === 'Fireball'), ring = 'Rarity: RARE\nWise Loop\nRuby Ring\nItem Level: 40\nImplicits: 0\n+200 to Intelligence\n';
  const xml = b.xml.replace('<ItemSet id="1">', `<Item id="2">${ring}</Item><ItemSet id="1"><Slot name="Ring 1" itemId="2"/>`), x = await m.request('load', { xml });
  assert.deepEqual(x.lacking ?? [], []);
  const r = await evaluate(m, RING, 'en'), one = r.sides?.find(s => s.slot === 'Ring 1') ?? r; assert.equal(one.damage, -100); assert.ok(r.warnings.some(w => /You lose 200 Intelligence and can’t use Fireball/.test(w)), r.warnings.join());
  const f = await evaluate(m, RING.replace('30% increased Lightning Damage', '50% increased Fire Damage').replace('Good', 'Hot'), 'en', null); const w = await explain((o, d) => m.request(o, d), { ...f, slot: 'Ring 2', damage: 20, survival: 0, stops: false }, 'en');
  assert.match(w[0], /^Damage goes up: 50% increased Fire Damage/);
  const c = await m.request('verify'); assert.deepEqual(c.now, c.before);
});
test('another item cuts in while the reason is being measured, and nothing is left behind', async () => {
  await m.request('load', { xml: BUILDS[0].xml }); const w = await m.request('why', { first: true, slot: 'Ring 1', text: RING }); assert.ok(w.more || w.lines);
  const c = await m.request('verify'); assert.deepEqual(c.now, c.before);
});
test('text that is not an item gives a known error', async () => { await assert.rejects(m.request('item', { text: 'Rarity: Rare\nNothing\nFake Base' }), /UNKNOWN_ITEM/); });
test('an engine that stops comes back with its build, and without one after it is forgotten', async () => {
  const e = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }), stop = () => { const p = e.p; return new Promise(r => { p.on('exit', () => setTimeout(r, 50)); p.kill(); }); };
  try {
    const { dps } = await e.request('load', { xml: BUILDS[0].xml }); await stop(); assert.equal((await e.request('verify')).now.dps, dps);
    await stop(); e.forget(); await assert.rejects(e.request('equip', { slot: 'Ring 1', text: RING }), /NO_BUILD/);
  } finally { e.close(); }
});
