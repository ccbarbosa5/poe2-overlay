import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import zlib from 'node:zlib';
import { Engine } from '../app/core/engine.mjs'; import { importBuild, rawLink } from '../app/core/import.mjs'; import { evaluate, judge, isItem } from '../app/core/evaluate.mjs'; import { explain } from '../app/core/why.mjs'; import { pageOf, jumpPage, originOf, checksAlone, canCheck, changedPlaces, isDue, DAY } from '../app/core/follow.mjs'; import { stored, put, remove, shortNames } from '../app/core/guides.mjs'; import { reason } from '../app/core/why.mjs'; import { TEXTS } from '../app/core/texts.mjs';
import { readGuide, guideTip } from '../app/core/guide.mjs'; import { LEVELS, OPTIONS, GROUPS, levelOf } from '../app/core/details.mjs';
import { BUILDS, RING, RING_PT } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }), xml = BUILDS[0].xml;
const code = zlib.deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
after(() => m.close());
test('code and link become the build', async () => {
  assert.equal(await importBuild(code), xml);
  let url; assert.equal(await importBuild('https://pobb.in/abc-1', async u => { url = u; return new Response(code); }), xml); assert.equal(url, 'https://pobb.in/pob/abc-1');
  assert.equal(rawLink('https://poe.ninja/poe2/pob/1a2b'), 'https://poe.ninja/poe2/pob/raw/1a2b'); assert.equal(rawLink('https://pobb.in.scam.com/x'), null);
});
test('import errors have their own code', async () => {
  const f = (t, c, b) => assert.rejects(importBuild(t, b), { code: c });
  await f('', 'EMPTY'); await f('banana', 'INVALID_CODE'); await f('https://example.com/x', 'UNKNOWN_LINK'); await f(zlib.deflateSync('<PathOfBuilding><Build /></PathOfBuilding>').toString('base64'), 'POE1');
  await f('https://pobb.in/x', 'LINK_NOT_FOUND', async () => new Response('', { status: 404 })); await f('https://pobb.in/x', 'OFFLINE', async () => { throw new Error('x'); });
});
test('recognises an item and ignores plain text', () => {
  assert.ok(isItem(RING) && isItem(RING_PT)); assert.ok(!isItem('hi, how are you?'));
});
test('Portuguese and English give the same result for the same stats', async () => {
  await m.request('load', { xml });
  const en = RING.replace(/Adds.*\n.*Lightning Damage\n/, ''), a = await evaluate(m, en, 'en'), b = await evaluate(m, RING_PT, 'pt');
  assert.deepEqual(b.leftOut, []); assert.equal(a.survival, b.survival); assert.equal(b.color, 'good'); assert.equal(b.title, TEXTS.pt.free); assert.equal(a.title, TEXTS.en.free);
});
test('what was not calculated shows as a warning and removes the green', async () => {
  const x = await evaluate(m, RING + '\nStat that does not exist 5', 'pt'); assert.equal(x.color, 'mixed'); assert.ok(x.warnings.includes(TEXTS.pt.incomplete));
});
test('verdict rules', () => {
  const st = o => ({ TotalEHP: 1000, FireResist: 75, ColdResist: 75, LightningResist: 75, Str: 50, Dex: 50, Int: 50, ReqStr: 0, ReqDex: 0, ReqInt: 0, SpiritUnreserved: 0, Life: 100, EnergyShield: 0, ...o });
  const j = (dps, o = {}, r = {}) => judge({ slot: 'Helmet', current: 'Old', dps, stats: st(o) }, { dps: 100, stats: st() }, { requiredLevel: 1, level: 10, ...r }, TEXTS.pt, false);
  assert.equal(j(120).color, 'good'); assert.equal(j(120).title, 'Troque o capacete'); assert.equal(j(80).color, 'bad'); assert.equal(j(100).color, 'neutral');
  assert.equal(j(120, { FireResist: 40 }).title, TEXTS.pt.fixFirst);  { const r = j(120, {}, { requiredLevel: 20 }); assert.equal(r.title, TEXTS.pt.notYet); assert.deepEqual(r.reasons, [TEXTS.pt.level(20, 10)]); assert.deepEqual(j(120).reasons, []); }
  assert.equal(j(110, { TotalEHP: 920 }).title, TEXTS.pt.onlyDamage); assert.equal(j(110, { TotalEHP: 700 }).color, 'bad');
});
test('details: only what changes, with the engine\'s numbers', async () => {
  const before = await m.request('load', { xml }), x = await evaluate(m, RING, 'en');
  const life = x.details.life.find(l => l.name === 'Life'); assert.equal(life.from, Math.round(before.stats.Life)); assert.ok(life.to >= life.from + 80);
  assert.deepEqual(x.details.resist.map(l => [l.name, l.to - l.from]), [['Fire', 25], ['Cold', 30]]); assert.ok(x.details.hits.length && x.details.offence.some(l => l.name === 'Damage per hit')); assert.ok(!x.details.attributes);
  assert.equal(Math.round((x.amounts.survival[1] / x.amounts.survival[0] - 1) * 1000) / 10, x.survival);
  for (const T of Object.values(TEXTS)) { assert.deepEqual(Object.keys(T.group).sort(), [...OPTIONS].sort()); for (const [k] of Object.values(GROUPS).flat()) assert.ok(T.stat[k], k); }
  for (const n of Object.keys(LEVELS)) assert.equal(levelOf([...LEVELS[n]].reverse()), n); assert.equal(levelOf(['damage']), null);
});
test('guide build from a .build file and from a code', async () => {
  const T = TEXTS.en, g = await readGuide(JSON.stringify({ name: 'Mine', passives: [], inventory_slots: [{ inventory_id: 'Ring1', additional_text: '<m>{<b>{Dusk Band, Ruby Ring}\n+99 to maximum Life\n+12% to Cold Resistance}' }, { inventory_id: 'Boots1', unique_name: 'Bones of Ullr' }, { inventory_id: 'Weapon2', additional_text: 'Swap, Wooden Club\n1. +9 to Strength' }, { inventory_id: 'Flask1', unique_name: 'X' }] }));
  assert.deepEqual(g.items.map(i => i.place), ['Ring 1', 'Boots', 'Weapon 1 Swap']); await m.request('load', { xml });
  assert.equal((await evaluate(m, RING, 'en', g)).guide, T.guideStats('maximum Life, Cold Resistance')); assert.equal((await evaluate(m, RING, 'en')).guide, null);
  assert.equal(guideTip(g, { name: 'Bones of Ullr, Lattice Sandals', rarity: 'UNIQUE', slot: 'Boots', text: '' }, T), T.guideHasItem); assert.equal(guideTip(g, { name: 'Y', rarity: 'RARE', slot: 'Boots', text: '+5 to x' }, T), T.guideOther('Bones of Ullr'));
  const h = await readGuide(code); assert.equal(h.name, 'Ranger'); assert.deepEqual(h.items.map(i => [i.slot, i.name]), [['Weapon', 'Test']]);
  await assert.rejects(readGuide('{"a":1}'), { code: 'INVALID_GUIDE' }); await assert.rejects(readGuide('{bad'), { code: 'INVALID_GUIDE' });
});
test('the reason names the lines that weigh the most, and pairs the same stat on both items', () => {
  const T = TEXTS.en, l = [{ text: '159% increased Physical Damage', dps: 60, ehp: 0 }, { text: '63% increased Physical Damage', old: true, dps: 25, ehp: 0 }, { text: '+10 to Dexterity', dps: 5, ehp: 0 }, { text: '+80 to maximum Life', old: true, dps: 0, ehp: 90 }];
  assert.equal(reason(l, 'dps', 40, T), 'Damage goes up: 159% increased Physical Damage instead of 63% increased Physical Damage');
  assert.equal(reason(l, 'ehp', -90, T), 'Survival goes down: without +80 to maximum Life');
  assert.equal(reason([], 'dps', 40, T, true), 'Damage goes up: the item’s base values'); assert.equal(reason([], 'dps', 40, T), null);
});
test('attributes lost in the swap name the skills and gear that stop', () => {
  const T = TEXTS.en, st = o => ({ TotalEHP: 1000, FireResist: 75, ColdResist: 75, LightningResist: 75, Str: 50, Dex: 50, Int: 60, ReqStr: 0, ReqDex: 0, ReqInt: 60, SpiritUnreserved: 0, Life: 100, EnergyShield: 0, ...o });
  const old = { id: 'IntOld', attr: 'Int', name: 'Old Gem', n: 1 }, j = (lacking, before = [], o = {}) => judge({ slot: 'Weapon 2', current: 'Old', dps: 50, stats: st({ Int: 49 }), attrs: { Str: 50, Dex: 50, Int: 49 }, lacking, ...o }, { dps: 100, stats: st(), lacking: before }, { requiredLevel: 1, level: 10 }, T, false);
  let r = j([{ id: 'a', attr: 'Int', name: 'Spark', n: 11 }, { id: 'b', attr: 'Int', slot: 'Helmet', name: 'Dusk Crown', n: 4 }]); assert.deepEqual(r.warnings, ['You lose 11 Intelligence and can’t use Spark and Dusk Crown']); assert.equal(r.stops, true);
  assert.deepEqual(j([old], [old]).warnings, []);
  assert.deepEqual(j([{ id: 'Int', attr: 'Int', supports: true, n: 5 }]).warnings, ['You lose 11 Intelligence: your support gems need 5 more']);
});
test('the guide is followed by where it came from, and says which pieces changed', () => {
  assert.deepEqual(originOf(' https://poe.ninja/poe2/pob/1a2b '), { type: 'link', url: 'https://poe.ninja/poe2/pob/1a2b' }); assert.deepEqual(originOf('eNabc'), { type: 'code' }); assert.deepEqual(originOf('{"skills":[]}'), { type: 'code' });
  assert.equal(checksAlone({ type: 'file' }), true); assert.equal(checksAlone({ type: 'code' }), false); assert.equal(checksAlone(undefined), false);
  const link = url => ({ type: 'link', url }); assert.equal(checksAlone(link('https://maxroll.gg/poe2/pob/abc')), true); for (const u of ['https://pobb.in/abc', 'https://pastebin.com/abc']) { assert.equal(checksAlone(link(u)), false); assert.equal(canCheck(link(u)), true); }
  const g = { source: link('https://poe.ninja/poe2/pob/1a'), checked: 0 }; assert.equal(isDue(g, DAY), true); assert.equal(isDue(g, DAY - 1), false); assert.equal(isDue({ ...g, source: link('https://pobb.in/a') }, DAY), false);
  const i = (place, name, lines = []) => ({ slot: place.replace(/ \d$/, ''), place, name, base: null, lines }), a = [i('Ring 1', 'A'), i('Ring 2', 'B', ['+1 Life']), i('Belt', 'C')];
  assert.deepEqual(changedPlaces(a, a.map(x => ({ ...x, piece: 'Ring', unique: false }))), []); assert.deepEqual(changedPlaces(a, [i('Ring 1', 'A'), i('Ring 2', 'B', ['+2 Life']), i('Boots', 'D')]), ['Ring 2', 'Boots', 'Belt']);
});
test('several guides: added, replaced where they are, removed, and the one from 0.9.0 is kept', () => {
  const g = (name, file) => ({ name, items: [], source: file ? { type: 'file', file } : { type: 'code' } }); let s = stored([], g('Old')); assert.equal(s.guide.id, '1'); assert.equal(s.guides[0], s.guide);
  s = put(s.guides, g('A', 'a')); s = put(s.guides, g('B', 'b')); assert.deepEqual(s.guides.map(x => x.name), ['Old', 'A', 'B']); assert.equal(s.guide.name, 'B');
  s = put(s.guides, g('A2', 'a')); assert.deepEqual(s.guides.map(x => x.name), ['Old', 'A2', 'B']); s = put(s.guides, g('New'), '1'); assert.deepEqual(s.guides.map(x => x.name + x.id), ['New1', 'A22', 'B3']);
  assert.equal(stored(s.guides, s.guides[1]).guide.name, 'A2'); assert.deepEqual(stored('broken', null), { guides: [], guide: null });
  s = put(put(s.guides, g('C')).guides, g('D')); assert.equal(put(s.guides, g('E')), null); assert.ok(put(s.guides, g('B2', 'b')));
  s = remove(s.guides, '5'); assert.equal(s.guide.name, 'C'); s = remove(s.guides, '1'); assert.equal(s.guide.name, 'A2'); assert.equal(remove([s.guide], s.guide.id).guide, null);
  assert.deepEqual(shortNames(['Army - Campaign', 'Army - Early - Maps']), ['Campaign', 'Early - Maps']); assert.deepEqual(shortNames(['Army - Campaign', 'Other']), ['Army - Campaign', 'Other']); assert.deepEqual(shortNames(['Lich', 'Lich']), ['Lich', 'Lich (2)']); assert.deepEqual(shortNames(['A - B']), ['A - B']);
});
test('both languages have the same texts', () => { const k = (o, p = '') => Object.entries(o).flatMap(([a, v]) => typeof v === 'object' ? k(v, p + a + '.') : [p + a]); assert.deepEqual(k(TEXTS.en).sort(), k(TEXTS.pt).sort()); });

test('missing attributes say who needs them: the new item or something already worn', () => {
  const st = o => ({ TotalEHP: 1000, FireResist: 75, ColdResist: 75, LightningResist: 75, Str: 50, Dex: 50, Int: 50, ReqStr: 0, ReqDex: 0, ReqInt: 0, SpiritUnreserved: 0, Life: 100, EnergyShield: 0, ...o }), T = TEXTS.en;
  const j = (o, lacking, before = {}) => judge({ slot: 'Body Armour', current: 'Old', dps: 120, stats: st(o), lacking }, { dps: 100, stats: st(before) }, { requiredLevel: 1, level: 10 }, T, false);
  const sword = { attr: 'Str', slot: 'Weapon 1', name: 'Sword', n: 27 }, own = { attr: 'Int', slot: 'Body Armour', name: 'New', n: 15 };
  let r = j({ ReqStr: 77 }, [sword]); assert.equal(r.title, T.breaksOther); assert.deepEqual(r.warnings, ['Sword stops working: it needs 27 more Strength']);
  assert.deepEqual(r.reasons, r.warnings); r = j({ ReqStr: 77, ReqInt: 65 }, [sword, own]); assert.deepEqual(r.reasons, r.warnings.slice(0, 1)); assert.equal(r.title, T.notYet); assert.deepEqual(r.warnings, ['To use this item, you need 15 more Intelligence', 'Sword stops working: it needs 27 more Strength']);
  r = j({ ReqStr: 56 }, [{ attr: 'Str', n: 6 }]); assert.deepEqual(r.warnings, ['Your support gems need 6 more Strength']);
  r = j({ ReqStr: 77 }, [sword], { ReqStr: 60 }); assert.equal(r.title, T.swap(T.slotNames['Body Armour'])); assert.deepEqual(r.warnings, []);
});
test('a white or magic item in a guide from PoB2 has no line of numbers as its base', async () => {
  const item = (id, s) => `<Item id="${id}">\n${s}\n</Item>`, xml = `<PathOfBuilding2><Build level="9" className="Warrior" ascendClassName="None"></Build><Tree activeSpec="1"><Spec nodes="1"></Spec></Tree><Items activeItemSet="1">${item(1, 'Rarity: NORMAL\nStone Cuirass\nArmour: 426\nImplicits: 0')}${item(2, 'Rarity: MAGIC\nSombre Gloves of Combat\nEnergy Shield: 16\nImplicits: 0\n+5 to Strength')}${item(3, 'Rarity: RARE\nDusk Band\nRuby Ring\nImplicits: 0\n+9 to Strength')}<ItemSet id="1"><Slot name="Body Armour" itemId="1"/><Slot name="Gloves" itemId="2"/><Slot name="Ring 1" itemId="3"/></ItemSet></Items></PathOfBuilding2>`;
  assert.deepEqual((await readGuide(xml)).items.map(i => [i.name, i.base]), [['Stone Cuirass', null], ['Sombre Gloves of Combat', null], ['Dusk Band', 'Ruby Ring']]);
});
test('the reason starts again when something else is measured in the middle', async () => {
  const asked = []; let cut = true, l = await explain(async (op, d) => { asked.push(!!d.first); if (d.first) return { more: true }; if (cut) { cut = false; throw new Error('NO_WHY'); } return { lines: [{ text: '+50 to maximum Life', dps: 0, ehp: 100 }], dps: 0, ehp: 100 }; }, { slot: 'Ring 1', text: '', damage: 0, survival: 5 }, 'en');
  assert.deepEqual(asked, [true, false, true, false]); assert.match(l[0], /maximum Life/);
  await assert.rejects(explain(async (op, d) => { if (d.first) return { more: true }; throw new Error('NO_WHY'); }, { slot: 'Ring 1', text: '', damage: 0, survival: 5 }, 'en'), /NO_WHY/);
});
test('the notice the game puts above an item that cannot be used yet is not its name', async () => {
  const cannot = (t, notice) => t.replace(/^((?:Rarity|Raridade): .*\n)/m, `$1${notice}\n--------\n`);
  await m.request('load', { xml: BUILDS[0].xml });
  for (const [t, notice, l] of [[RING, 'You cannot use this item. Its stats will be ignored', 'en'], [RING_PT, 'Este item não pode ser usado. Seus atributos serão ignorados', 'pt']]) { const a = await evaluate(m, t, l), b = await evaluate(m, cannot(t, notice), l); assert.equal(b.name, a.name); assert.deepEqual([b.damage, b.survival, b.warnings], [a.damage, a.survival, a.warnings]); }
});
test('a build cut short, like a file still being saved, is refused before it reaches the engine', async () => {
  const xml = BUILDS[0].xml; assert.equal(await importBuild(xml + '\n'), (xml + '\n').trim()); await assert.rejects(importBuild(xml.slice(0, -40)), { code: 'INVALID_CODE' });
});

test('the original page of a guide opens only when it is a plain https address', async () => {
  const read = async link => pageOf(await readGuide(JSON.stringify({ name: 'G', passives: [], link })));
  assert.deepEqual(await read('https://www.mobalytics.gg/poe-2/builds/x'), { url: 'https://www.mobalytics.gg/poe-2/builds/x', site: 'mobalytics.gg' });
  assert.equal((await read('http://maxroll.gg/poe2/planner/a')).url, 'https://maxroll.gg/poe2/planner/a');
  for (const bad of [undefined, null, 5, '', 'maxroll', 'file:///C:/Windows/x.exe', 'javascript:alert(1)', 'ms-settings:x', 'https://user:pw@site.com/', 'https://localhost/', '\\\\host\\x', 'https://a.com/' + 'x'.repeat(3e4)]) assert.equal(await read(bad), null, String(bad).slice(0, 40));
  assert.equal(pageOf({ link: null, source: { type: 'link', url: 'https://pobb.in/abc' } }).site, 'pobb.in'); assert.equal(pageOf({ source: { type: 'code' } }), null); assert.equal(pageOf(null), null);
  const page = jumpPage(pageOf({ link: 'https://a.com/?q="><script>x</script>&b=1' }).url); assert.ok(!page.includes('<script') && page.includes('&amp;b=1'));
});
test('an item copied in the Market is measured, and its price is not taken for a line', async () => {
  const staff = 'Item Class: Staves\nRarity: Rare\nEagle Call\nGelid Staff\n--------\nRequires: Level 64\n--------\nItem Level: 82\n--------\nGrants Skill: Level 18 Freezing Shards\n--------\nGain 57% of Damage as Extra Fire Damage\n+177 to maximum Mana\n35% reduced Attribute Requirements\n+3 to Level of all Spell Skills\n--------\nNote: ~b/o 1 exalted\n';
  assert.ok(isItem(staff)); await m.request('load', { xml }); const r = await evaluate(m, staff, 'en', null, true), bare = await evaluate(m, staff.replace(/-+\nNote.*\n/, ''), 'en', null, true); assert.equal(r.name, 'Eagle Call, Gelid Staff'); assert.match(r.slot, /^Weapon/); assert.ok(!JSON.stringify(r.leftOut ?? []).includes('b/o')); assert.deepEqual([r.damage, r.survival, r.leftOut], [bare.damage, bare.survival, bare.leftOut]); console.log('left out', r.leftOut);
});
