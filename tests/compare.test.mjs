import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { Engine } from '../app/core/engine.mjs'; import { compare, stateOf } from '../app/core/compare.mjs'; import { evaluate } from '../app/core/evaluate.mjs'; import { readGuide } from '../app/core/guide.mjs'; import { createNotifyKey } from '../app/core/shortcut.mjs'; import { BUILDS, RING } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }), asks = (o, d) => m.request(o, d); after(() => m.close());
const guide = await readGuide(JSON.stringify({ name: 'G', skills: [], inventory_slots: [{ inventory_id: 'Ring1', additional_text: 'Weak Hoop, Ruby Ring\n+10 to maximum Life' }, { inventory_id: 'Ring2', additional_text: 'Strong Hoop, Ruby Ring\n+90 to maximum Life' }, { inventory_id: 'Boots1', unique_name: "Atziri's Step" }, { inventory_id: 'Helm1', unique_name: 'Does Not Exist' }, { inventory_id: 'Weapon1', additional_text: 'Fine Club, Wooden Club\nAdds 40 to 80 Physical Damage' }] }));

test('equip: the new build gives what the verdict promised, and goes back', async () => {
  const xml = BUILDS[1].xml, before = await m.request('load', { xml }), v = await evaluate(m, RING, 'en');
  const { xml: next } = await m.request('equip', { text: v.text, slot: v.slot }), afterBuild = await m.request('load', { xml: next });
  assert.equal(afterBuild.stats.TotalEHP, v.amounts.survival[1]); assert.equal(afterBuild.dps, v.amounts.damage[1]); assert.equal(afterBuild.mainSkill, before.mainSkill);
  assert.equal((await evaluate(m, RING, 'en')).same, true);
  assert.deepEqual((await m.request('load', { xml })).stats, before.stats);
});
test('compare with the guide: rings on different fingers, unique by name, order of what to improve', async () => {
  const before = await m.request('load', { xml: BUILDS[1].xml }), steps = [], c = await compare(asks, guide, 'en', (a, b) => { steps.push(`${a}/${b}`); }), from = n => c.places.find(l => l.name === n);
  assert.deepEqual(new Set([from('Strong Hoop').slot, from('Weak Hoop').slot]), new Set(['Ring 1', 'Ring 2'])); assert.equal(from("Atziri's Step").averaged, true); assert.ok(from("Atziri's Step").survival > 0);
  assert.equal(from('Does Not Exist').state, 'none'); assert.equal(from('Fine Club').slot, 'Weapon 1'); assert.equal(from('Fine Club').mine.lines.length, 0); assert.ok(c.improve.includes('Weapon 1')); assert.equal(steps.length, 5);
  assert.deepEqual((await m.request('verify')).now.stats, before.stats);
});
test('a guide unique already worn is the same, without measuring', async () => {
  const xml = BUILDS[1].xml, { text } = await m.request('unique', { name: "Atziri's Step" }); await m.request('load', { xml }); await m.request('load', { xml: (await m.request('equip', { text, slot: 'Boots' })).xml });
  const c = await compare(asks, guide, 'pt'); assert.equal(c.places.find(l => l.slot === 'Boots').state, 'same'); assert.ok(!c.improve.includes('Boots'));
});
test('changed midway: stops', async () => { assert.equal(await compare(asks, guide, 'en', n => n < 1), null); });
test('Equipped shortcut: one notice per press, only with the game in front', () => {
  let game = false, n = 0; const reg = {}, a = createNotifyKey({ shortcuts: { register: (k, f) => (reg[k] = f, true), unregister: k => { delete reg[k]; } }, gameInFront: () => game, action: () => n++ });
  a.use('Alt+E'); a.watch(true); assert.equal(reg['Alt+E'], undefined); game = true; a.watch(true); reg['Alt+E'](); reg['Alt+E'](); assert.equal(n, 1); a.watch(false); assert.equal(reg['Alt+E'], undefined);
});
test('losing on one side to win on the other "depends"', () => { const e = (color, damage, survival) => stateOf({ color, damage, survival }); assert.equal(e('good', 5, 0), 'up'); assert.equal(e('good', -5, 36), 'depends'); assert.equal(e('mixed', 0, 3), 'depends'); assert.equal(e('bad', -5, 1), 'stays'); });

test('off-hand and second weapon set: from the file, from the description and from a code', async () => {
  const slots = [['Weapon1', 'Fine Club, Wooden Club\nAdds 4 to 8 Physical Damage'], ['Weapon2', 'Big Club, Wooden Club\nAdds 40 to 80 Physical Damage'], ['Offhand2', 'Wall, Crescent Targe\n1. +50 to maximum Life']].map(([inventory_id, additional_text]) => ({ inventory_id, additional_text }));
  const g = await readGuide(JSON.stringify({ name: 'S', skills: [], description: 'Other gear:\nWeapon Set 1 Weapon 2: Prism Guardian\nWeapon Set 2 Weapon 1: Ignored, Wooden Club', inventory_slots: slots }));
  assert.deepEqual(g.items.map(i => [i.place, i.name.split(',')[0], i.unique]), [['Weapon 1', 'Fine Club', false], ['Weapon 1 Swap', 'Big Club', false], ['Weapon 2 Swap', 'Wall', false], ['Weapon 2', 'Prism Guardian', true]]);
  assert.deepEqual((await m.request('types', { bases: ['Prism Guardian', 'Wooden Club'] })), { types: ['Shield', 'One Hand Mace'], isBase: [false, true] });
  await m.request('load', { xml: BUILDS[1].xml }); const before = await m.request('verify'), c = await compare((o, d) => m.request(o, d), g, 'en');
  for (const s of ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap']) { const l = c.places.filter(p => p.slot === s); assert.equal(l.length, 1, s); assert.notEqual(l[0].state, 'none', s); }
  assert.equal(c.places.find(p => p.slot === 'Weapon 2').name, 'Prism Guardian'); assert.deepEqual((await m.request('verify')).now, before.now);
});
