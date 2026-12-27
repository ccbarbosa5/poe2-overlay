import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { Engine } from '../app/core/engine.mjs'; import { readStats, portugueseStats, portugueseNames, measureLines, searchList } from '../app/core/market.mjs'; import { TEXTS } from '../app/core/texts.mjs'; import { cleanSettings } from '../app/core/settings.mjs';
import { BUILDS } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }), asks = (o, d) => m.request(o, d); after(() => m.close());
const stats = readStats(path.join(R, 'resources/pob/Data/TradeSiteStats.lua')), data = JSON.parse(fs.readFileSync(path.join(R, 'app/translation/pt.json'), 'utf8')), pt = portugueseStats(data.stats);
const list = (lines, o, i = { slot: 'Ring' }) => searchList(i, lines.map(l => typeof l === 'string' ? { text: l, score: null } : l), stats, o).lines, by = (l, n) => l.find(x => x.name === n);

test('names come from the trade list, with a minimum a little under the guide', () => {
  const l = list(['+103 to maximum Life', '+6 to Level of all Minion Skills', '+12% to Chaos Resistance', 'Flasks gain 0.38 charges per Second', 'Adds 10 to 20 Physical Damage to Attacks']);
  assert.equal(by(l, '# to maximum Life').value, 82); assert.equal(by(l, '# to maximum Life').copy, 'to maximum Life'); assert.equal(by(l, '# to Level of all Minion Skills').value, 6); assert.equal(by(l, '#% to Chaos Resistance').value, 9); assert.equal(by(l, 'Flasks gain # charges per Second').value, .3);
  const a = l.find(x => /^Adds/.test(x.name)); assert.equal(a.value, 12); assert.equal(a.average, true); assert.equal(l[0].name, '# to Level of all Minion Skills'); assert.equal(l.filter(x => x.first).length, 3);
});
test('same as the guide: exact values, every line, nothing joined', () => {
  const l = list(['+103 to maximum Life', '+30% to Fire Resistance', '+20% to Cold Resistance'], { equal: true }); assert.deepEqual(l.map(x => x.value), [103, 30, 20]); assert.ok(l.every(x => x.first && !x.total));
});
test('elemental resistances become one total, only where its name is known', () => {
  const lines = ['+30% to Fire Resistance', '+50 to maximum Life', '+10% to all Elemental Resistances'], l = list(lines); assert.equal(by(l, '+#% total Elemental Resistance').value, 48); assert.equal(by(l, '+#% total Elemental Resistance').copy, 'total Elemental Resistance'); assert.equal(l.length, 2);
  const p = list(lines, { pt }); assert.equal(p.length, 3); assert.ok(p.every(x => !x.english && !x.total)); assert.ok(p.some(x => x.name === '# de vida máxima'));
});
test('what is not searched: base lines, anointments, stats the Market does not have', () => {
  const r = searchList({ slot: 'Ring' }, [{ text: '+20% to Fire Resistance', own: true, score: 5 }, { text: 'Allocates Mass Hysteria', score: 1 }, { text: '+3 to Something Invented', score: 1 }], stats); assert.deepEqual(r.lines, []); assert.deepEqual(r.unknown, ['+3 to Something Invented']);
});
test('stats of the piece itself use the local name; a rune beside the same line does not add up', () => {
  assert.equal(list(['+24 to maximum Energy Shield'], {}, { slot: 'Body Armour' })[0].name, '# to maximum Energy Shield (Local)'); assert.equal(list(['+24 to maximum Energy Shield'], {}, { slot: 'Body Armour' })[0].copy, 'to maximum Energy Shield'); assert.equal(list(['+24 to maximum Energy Shield'])[0].name, '# to maximum Energy Shield');
  const l = list(['20% increased Energy Shield', '80% increased Energy Shield'], {}, { slot: 'Helmet' }); assert.equal(l.length, 1); assert.equal(l[0].value, 64);
});
test('a line the Market has only the other way around becomes a maximum', () => {
  const only = [...stats.keys()].find(k => /^#% increased /.test(k) && !stats.has(k.replace('increased', 'reduced'))), l = list([only.replace('#', '20').replace('increased', 'reduced')]); assert.equal(l[0].limit, 'max'); assert.equal(l[0].value, -16);
});
test('order: what the character loses the most without', () => {
  const l = list([{ text: '+50 to maximum Mana', score: 0 }, { text: '+10 to Strength', score: 1 }, { text: '+90 to maximum Life', score: 9 }, { text: '+30 to Spirit', score: 0 }]);
  assert.deepEqual(l.map(x => x.name), ['# to Spirit', '# to maximum Life', '# to Strength', '# to maximum Mana']); assert.deepEqual(l.map(x => x.first), [true, true, true, false]); assert.equal(l[3].none, true);
});
test('measured by the engine: the base line is known, and the character stays as it was', async () => {
  const before = await m.request('load', { xml: BUILDS[1].xml }), item = { slot: 'Ring', place: 'Ring 1', name: 'Dusk Band, Ruby Ring', base: 'Ruby Ring', unique: false, lines: ['+25% to Fire Resistance', '+90 to maximum Life', '+200 to Accuracy Rating'] }, l = await measureLines(asks, item);
  assert.equal(l.find(x => /Fire/.test(x.text)).own, true); assert.ok(l.find(x => /Life/.test(x.text)).score > 0); assert.ok(!l.find(x => /Life/.test(x.text)).own); assert.deepEqual((await m.request('verify')).now.stats, before.stats);
  const first = await m.request('why', { first: true, slot: 'Ring 1', text: 'Rarity: RARE\nA\nRuby Ring\n--------\n+90 to maximum Life', alone: true, tag: 'a' }); if (first.more) await assert.rejects(m.request('why', {}), /NO_WHY/); assert.deepEqual((await m.request('verify')).now.stats, before.stats);
  assert.deepEqual(await measureLines(asks, { ...item, unique: true }), []); assert.equal((await measureLines(asks, { ...item, base: 'Not A Base' }))[0].score, null);
});
test('a measurement that keeps being cut starts again, and still ends with the scores', async () => {
  await m.request('load', { xml: BUILDS[1].xml }); let cuts = 0; const item = { slot: 'Ring', place: 'Ring 1', name: 'Dusk Band, Ruby Ring', base: 'Ruby Ring', unique: false, lines: ['+90 to maximum Life', '+200 to Accuracy Rating'] };
  const l = await measureLines(async (o, d) => { if (o === 'why' && !d.first && cuts < 6) { cuts++; await m.request('wornItems'); } return m.request(o, d); }, item); assert.ok(l.some(x => x.score > 0));
});
test('a guide weapon that stops the main skill still gives its lines', async () => {
  await m.request('load', { xml: BUILDS[0].xml }); const l = await measureLines(asks, { slot: 'Weapon 1', place: 'Weapon 1', name: 'Plague Gnarl, Rattling Sceptre', base: 'Rattling Sceptre', unique: false, lines: ['+3 to Level of all Minion Skills'] }); assert.deepEqual(l, [{ text: '+3 to Level of all Minion Skills', score: null }]);
});
test('Portuguese names of bases and uniques, both languages of the screen and damaged settings', () => {
  const n = portugueseNames(data.items); assert.equal(n.get('Absent Amulet'), 'Amuleto da ausência'); assert.ok(n.get("u:Adonia's Ego"));
  assert.deepEqual(Object.keys(TEXTS.pt.ui).sort(), Object.keys(TEXTS.en.ui).sort()); const d = { marketEqual: false, marketLanguage: null, searchPos: null }; assert.deepEqual(cleanSettings({ marketEqual: 3, marketLanguage: 'xx', searchPos: { x: 'a' } }, d), d);
});
