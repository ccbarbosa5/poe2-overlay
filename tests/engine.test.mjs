import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { createRequire } from 'node:module';
import { Engine } from '../app/core/engine.mjs'; import { evaluate, judge } from '../app/core/evaluate.mjs'; import { TEXTS } from '../app/core/texts.mjs'; import { explain } from '../app/core/why.mjs'; import { BUILDS, RING } from './builds.mjs';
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
test('an item that breaks the calculation does not stay on', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'poe2eng')); fs.cpSync(path.join(R, 'app/engine'), folder, { recursive: true }); const f = path.join(folder, 'engine.lua'), t = fs.readFileSync(f, 'utf8'), at = 'local function settle(s, d)'; assert.ok(t.includes(at)); fs.writeFileSync(f, t.replace(at, at + ' if s == "Helmet" then error("it broke") end'));
  const e = new Engine({ pob: path.join(R, 'resources/pob'), folder, koffi: createRequire(import.meta.url).resolve('koffi') });
  try { await e.request('load', { xml: BUILDS[0].xml }); await assert.rejects(e.request('item', { text: 'Rarity: Rare\nBad Hat\nRusted Greathelm\n--------\nItem Level: 40\n--------\n+90 to maximum Life' }), /it broke/); const c = await e.request('verify'); assert.deepEqual(c.now, c.before); } finally { e.close(); }
});
test('a skill granted by an amulet keeps its supports after another amulet is measured', async () => {
  const gem = (n, id, k = 1) => `<Gem enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" level="${k}" quality="0" nameSpec="${n}" gemId="${id}"/>`;
  const xml = BUILDS.find(x => x.skill === 'Fireball').xml.replace(/<Skill enabled[\s\S]*?<\/Skill>/, `<Skill enabled="true" label="" mainActiveSkill="1" slot="Amulet" source="Item:9:Wise Loop, Crimson Amulet" set1="true" set2="true" set3="true">${gem('Fireball', 'Metadata/Items/Gem/SkillGemFireball', 3)}${gem('Controlled Destruction', 'Metadata/Items/Gems/SkillGemControlledDestructionSupport')}</Skill>`).replace('<ItemSet id="1">', '<Item id="9">Rarity: RARE\nWise Loop\nCrimson Amulet\nItem Level: 40\nImplicits: 0\nGrants Skill: Level 10 Fireball\n</Item><ItemSet id="1"><Slot name="Amulet" itemId="9"/>');
  const x = await m.request('load', { xml }); assert.equal(x.skills[0].supports, 1); await m.request('item', { text: 'Rarity: Rare\nPlain Loop\nCrimson Amulet\n--------\nItem Level: 40\n--------\n+50 to maximum Life' }); const c = await m.request('verify'); assert.deepEqual(c.now, c.before);
});
test('the whole character: each skill with a support counts the same, and a single skill is measured alone', async () => {
  const gem = (n, id, k = 10) => `<Gem enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" level="${k}" quality="0" nameSpec="${n}" gemId="${id}"/>`, group = (...g) => `<Skill enabled="true" mainActiveSkill="1" set1="true" set2="true">${g.join('')}</Skill>`, G = 'Metadata/Items/Gem/SkillGem', S = gem('Controlled Destruction', 'Metadata/Items/Gems/SkillGemControlledDestructionSupport', 1);
  const one = BUILDS.find(x => x.skill === 'Fireball').xml, build = (...l) => one.replace(/<Skill enabled[\s\S]*?<\/Skill>/, l.join('')), fire = gem('Fireball', G + 'Fireball'), ice = gem('Ice Nova', 'Metadata/Items/Gems/SkillGemIceNova'), spark = gem('Spark', 'Metadata/Items/Gem/SkillGemSpark');
  const x = await m.request('load', { xml: build(group(fire, S), group(ice, S), group(spark)), mainSkill: 'overall' });
  assert.equal(x.mainSkill, 'overall'); assert.equal(x.compared, 2, JSON.stringify(x.skills.map(h => [h.name, h.supports]))); assert.ok(x.skills.some(h => h.name === 'Spark')); // no support: left out
  const ring = 'Rarity: Rare\nCold Loop\nRuby Ring\n--------\nItem Level: 40\n--------\n50% increased Cold Damage', r = await evaluate(m, ring, 'en'), by = Object.fromEntries(r.parts.map(p => [p.name, p.change]));
  assert.equal(by.Fireball, 0); assert.ok(by['Ice Nova'] > 5); assert.ok(Math.abs(r.damage - by['Ice Nova'] / 2) <= .1, `${r.damage} ${by['Ice Nova']}`); assert.equal(r.skill, 'Whole character'); assert.equal(r.amounts.damage, null);
  const why = await explain((o, d) => m.request(o, d), r, 'en'); assert.match(why[0], /^Damage goes up: 50% increased Cold Damage/); const c = await m.request('verify'); assert.deepEqual(c.now, c.before);
  const base = { parts: [{ key: 'a', name: 'Arc', dps: 100 }, { key: 'b', name: 'Spark', dps: 50 }], dps: 10000, stats: { TotalEHP: 100 } }, v = judge({ slot: 'Ring 1', current: 'X', dps: 7500, stats: { TotalEHP: 150 }, parts: [{ key: 'a', name: 'Arc', dps: 150 }, { key: 'b', name: 'Spark', dps: 0 }] }, base, { requiredLevel: 1, level: 1 }, TEXTS.en, false);
  assert.equal(v.damage, -25); assert.ok(v.warnings.some(w => /Spark doesn’t work/.test(w)), v.warnings.join());
  const alone = await m.request('load', { xml: build(group(fire, S), group(spark)), mainSkill: 'overall' }); assert.match(alone.mainSkill, /^Fireball/); assert.ok(!alone.skills.some(h => h.key === 'overall')); assert.equal(alone.compared, undefined);
});
test('an engine restarted while it opens tells who was waiting, and the next request works', async () => {
  const e = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') });
  try { const waiting = e.request('version'); setTimeout(() => e.restart(), 200); await assert.rejects(waiting, /ENGINE_STOPPED/); assert.ok((await e.request('version')).version); } finally { e.close(); }
  const slow = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine'), limitMs: 50 }); await assert.rejects(slow.request('version'), /ENGINE_/); slow.close();
});
test('text that is not an item gives a known error', async () => { await assert.rejects(m.request('item', { text: 'Rarity: Rare\nNothing\nFake Base' }), /UNKNOWN_ITEM/); });
test('an engine that stops comes back with its build, and without one after it is forgotten', async () => {
  const e = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }), stop = () => { const p = e.p; return new Promise(r => { p.on('exit', () => setTimeout(r, 50)); p.kill(); }); };
  try {
    const { dps } = await e.request('load', { xml: BUILDS[0].xml }); await stop(); assert.equal((await e.request('verify')).now.dps, dps);
    await stop(); e.forget(); await assert.rejects(e.request('equip', { slot: 'Ring 1', text: RING }), /NO_BUILD/);
  } finally { e.close(); }
});
