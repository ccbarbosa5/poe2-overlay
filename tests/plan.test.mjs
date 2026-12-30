import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { Engine } from '../app/core/engine.mjs'; import { TEXTS } from '../app/core/texts.mjs'; import { effects } from '../app/core/effects.mjs'; import { advise, wanted } from '../app/core/advice.mjs'; import { evaluate } from '../app/core/evaluate.mjs';
import { stagesOf, planSkills, planTree, slotsOf } from '../app/core/plan.mjs'; import { readGuide } from '../app/core/guide.mjs'; import { gemOrder, gemSteps } from '../app/core/gems.mjs'; import { cleanSettings, cleanRecent } from '../app/core/settings.mjs'; import { sameness } from '../app/core/import.mjs'; import { BUILDS, RING } from './builds.mjs';
const R = path.resolve(import.meta.dirname, '..'), m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }), T = TEXTS.en; after(() => m.close());
const stats = o => ({ SpiritUnreserved: 10, ManaUnreserved: 100, LifeUnreserved: 900, PowerChargesMax: 3, FrenzyChargesMax: 3, EnduranceChargesMax: 3, EnemyCurseLimit: 1, MovementSpeedMod: 1.3, StunThreshold: 1000, ...o });
const side = (o = {}, skill = {}, more = {}) => ({ stats: stats(o), skill: { key: 'a', name: 'Arc', dps: 100, manaCost: 50, lifeCost: 0, projectiles: 5, radius: 2, ...skill }, minions: [], spectres: [], spirit: [], ...more });

test('a swap says which minions are lost or gained', () => {
  const s = n => ({ spectres: [{ name: 'Plague Harvester', count: n, cost: 80 }] });
  assert.deepEqual(effects(side({}, {}, s(4)), side({}, {}, s(2)), T), { stops: [], lost: ['You lose 2 Plague Harvester'], won: [] });
  assert.deepEqual(effects(side({}, {}, s(4)), side({}, {}, s(5)), T).won, ['You gain 1 Plague Harvester']);
});
test('Spirit that no longer covers what is on says how much is missing and what would go', () => {
  const spirit = [{ name: 'Herald of Ice', cost: 30 }, { name: 'Trinity', cost: 100 }, { name: 'Blink', cost: 10 }];
  assert.deepEqual(effects(side(), side({ SpiritUnreserved: -20 }, {}, { spirit }), T).stops, ['20 Spirit short: you would have to turn off Herald of Ice or Trinity']);
  assert.deepEqual(effects(side({ SpiritUnreserved: -60 }), side({ SpiritUnreserved: -80 }, {}, { spirit }), T).stops, [], 'already short before: the stored build is incomplete');
});
test('other effects: cost, charges, curses, projectiles, area, speed and stun', () => {
  const r = effects(side(), side({ ManaUnreserved: 40, FrenzyChargesMax: 2, EnemyCurseLimit: 2, MovementSpeedMod: 1, StunThreshold: 600 }, { projectiles: 3, radius: 2.6 }), T);
  assert.deepEqual(r.stops, ['Your Mana can’t pay for Arc any more']); assert.deepEqual(r.lost, ['Your maximum Frenzy Charges goes down by 1', 'Your skill fires 2 fewer projectiles', 'You move 23% slower', 'Your stun threshold drops by 40%']); assert.deepEqual(r.won, ['You can apply 1 more curse', 'Your skill’s area is 30% larger']);
  assert.deepEqual(effects(side(), side(), T), { stops: [], lost: [], won: [] });
  assert.deepEqual(effects(side(), side({}, { dps: 0, radius: 0, projectiles: 0 }), T).lost, [], 'a skill that stopped has its own warning');
});

test('what to improve first: ranked, and the build goes back to what it was', async () => {
  const b = await m.request('load', { xml: BUILDS.find(x => x.skill === 'Fireball').xml }), a = await advise((o, d) => m.request(o, d), b);
  assert.ok(a.damage.length >= 3); assert.ok(a.damage.every((x, i, l) => !i || l[i - 1].damage >= x.damage)); assert.ok(a.damage.some(x => /Spell|Fire|Elemental/.test(x.line)), JSON.stringify(a.damage)); assert.ok(!a.damage.some(x => /Minion|to Attacks|Melee/.test(x.line)));
  assert.ok(a.survival.length >= 2); assert.ok(a.fix.resists.length > 0); assert.match(a.fix.resists[0].line, /^\+\d+% to (Fire|Cold|Lightning) Resistance$/);
  const c = await m.request('verify'); assert.deepEqual(c.now, c.before);
  assert.equal(await advise((o, d) => m.request(o, d), b, () => false), null, 'stops when told to');
  const list = { ...a, survival: [{ line: '+100 to maximum Life', survival: 5 }] }; assert.ok(wanted(list, RING).length > 0); assert.deepEqual(wanted({ ...list, fix: { resists: [] }, damage: [] }, RING).map(x => x.replace(/\d+/, '#')), ['+# to maximum Life']); assert.deepEqual(wanted(null, RING), []); assert.deepEqual(wanted({ done: 1, total: 10 }, RING), [], 'still being measured');
  const r = await evaluate(m, RING, 'en', null, false, list); assert.match(r.gains[0], /^On your list of what to improve: /); assert.ok(!(await evaluate(m, RING, 'en')).gains.some(x => /On your list/.test(x)));
});

test('guide skills: stages by level, supports by tier, and what only the player uses', () => {
  const g = [{ id: 'SkillGemArc', from: 1, to: 14, supports: [] }, { id: 'SkillGemArc', from: 15, to: 100, supports: [{ id: 'SupportGemRageTwo', from: 15, to: 100 }, { id: 'SupportGemHeft', from: 1, to: 100 }, { id: 'SupportGemOld', from: 1, to: 9 }] }, { id: 'SkillGemOrb', from: 15, to: 100, supports: [] }];
  const brief = l => l.map(s => [s.from, s.to, s.skills.map(k => [k.id.slice(8), ...k.supports.map(x => x.id.slice(10))].join(' ')).join(', ')]);
  assert.deepEqual(brief(stagesOf(g, 80).stages), [[1, 14, 'Arc'], [15, 100, 'Arc RageTwo Heft, Orb']]); assert.equal(stagesOf(g, 80).now, 1); assert.equal(stagesOf(g, 3).now, 0); assert.equal(stagesOf([], 3).now, 0); assert.equal(stagesOf([{ from: 60, to: 100, supports: [] }], 20).now, 0);
  const mine = [{ id: 'SkillGemArc', name: 'Arc', supports: [] }, { id: 'SkillGemArc', name: 'Arc', supports: [{ id: 'SupportGemRage', name: 'Rage I' }, { id: 'SupportGemMuster', name: 'Muster' }] }];
  const [arc, orb] = planSkills(stagesOf(g, 80).stages[1].skills, mine, k => k.replace(/^.*Gem/, ''));
  assert.deepEqual(arc.supports.map(({ name, state }) => ({ name, state })), [{ name: 'RageTwo', state: 'lower' }, { name: 'Heft', state: 'missing' }]); assert.deepEqual(arc.extra.map(x => x.name), ['Muster']); assert.equal(arc.state, 'partial'); assert.equal(orb.state, 'missing');
});
test('guide stages: overlapping levels become stages in a row, each with everything used in it', () => {
  const s = (id, from, to, ...supports) => ({ id, from, to, supports: supports.map(([id, from, to]) => ({ id, from, to })) }), brief = (l, level = 1) => { const r = stagesOf(l, level); return [r.now, ...r.stages.map(x => `${x.from}-${x.to} ${x.skills.map(k => k.id + k.supports.map(y => '+' + y.id).join('')).join(' ')}`)]; };
  const g = [s('A', 1, 27), s('B', 1, 39, ['x', 1, 14], ['y', 15, 39]), s('C', 1, 100, ['z', 1, 100]), s('D', 15, 100, ['w', 1, 100]), s('E', 28, 100)];
  assert.deepEqual(brief(g, 2), [0, '1-14 A B+x C+z', '15-27 A B+y C+z D+w', '28-39 B+y C+z D+w E', '40-100 C+z D+w E']); assert.deepEqual([14, 15, 27, 28, 39, 40, 100].map(l => stagesOf(g, l).now), [0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual(brief([s('A', 1, 15), s('B', 15, 30), s('C', 30, 100)]), [0, '1-14 A', '15-29 B', '30-100 C'], 'a level shared by two ranges is not a stage of its own');
  assert.deepEqual(brief([s('A', 1, 10), s('B', 20, 100)], 15), [0, '1-10 A', '20-100 B'], 'levels the guide says nothing about');
  assert.deepEqual(brief([s('A', 1, 100), s('B', 100, 100)], 100), [1, '1-99 A', '100-100 A B']); assert.deepEqual(brief([s('A', 1, 100, ['x', 1, 100])]), [0, '1-100 A+x']);
});
test('each skill has the uncut gem that makes it, or raises the one you have', async () => {
  await m.request('load', { xml: BUILDS[0].xml }); const { uncuts } = await m.request('gems', { ids: ['SkillGemManaRemnants', 'SkillGemBlasphemy', 'SkillGemOrbOfStorms', 'SkillGemRaiseZombie', 'SupportGemRageTwo', 'nothing'] });
  assert.deepEqual(uncuts, [{ kind: 'spirit', level: 4 }, { kind: 'spirit', level: 8 }, { kind: 'skill', level: 5 }, { kind: 'skill', level: 5 }, false, false]);
  const { names, uncuts: all } = await m.request('gems', { ids: [...fs.readFileSync(path.join(R, 'resources/pob/Data/Gems.lua'), 'utf8').matchAll(/gameId = "[^"]*\/([^"/]+)"/g)].map(x => x[1]) }), by = n => all.filter((x, i) => names[i] === n && x);
  assert.equal(new Set(names.filter((n, i) => all[i]?.kind === 'spirit')).size, 60); for (const n of ['Skeletal Sniper', 'Skeletal Brute', 'Tame Beast']) assert.ok(by(n).length && by(n).every(x => x.kind === 'skill'), n); // persistent minions are not Spirit Gems
  assert.ok(all.some(x => x && x.from === 'Bind Spectre' && x.level === 7));
  const one = mine => planSkills([{ id: 'A', from: 1, to: 100, supports: [] }], mine, k => k, () => 10, () => ({ kind: 'spirit', level: 4 }))[0].uncut, own = { id: 'A', level: 5, supports: [] };
  assert.deepEqual([one([]), one([own]), one([{ ...own, level: 20 }]), one([{ ...own, granted: true }])], [{ kind: 'spirit', level: 4 }, { kind: 'spirit', level: 6, up: true }, null, null]);
});
test('a skill inside another one counts as there', async () => {
  const xml = BUILDS[0].xml.replace(/<\/SkillSet>/, '<Skill enabled="true" mainActiveSkill="1"><Gem enabled="true" level="12" quality="0" gemId="Metadata/Items/Gems/SkillGemBlasphemy" skillId="BlasphemyPlayer" nameSpec="Blasphemy"/><Gem enabled="true" level="11" quality="0" gemId="Metadata/Items/Gems/SkillGemTemporalChains" skillId="TemporalChainsPlayer" nameSpec="Temporal Chains"/><Gem enabled="true" level="1" quality="0" gemId="Metadata/Items/Gem/SupportGemRitualisticCurse" skillId="SupportRitualisticCursePlayer" nameSpec="Ritualistic Curse"/></Skill></SkillSet>');
  assert.notEqual(xml, BUILDS[0].xml); await m.request('load', { xml }); const { mine } = await m.request('gems', { ids: [] }), b = mine.find(x => x.id === 'SkillGemBlasphemy'); assert.deepEqual([b.level, b.within.map(x => [x.id, x.level]), b.supports.map(x => x.id)], [12, [['SkillGemTemporalChains', 11]], ['SupportGemRitualisticCurse']]);
  const all = { from: 1, to: 100 }, plan = l => planSkills(l.map(([id, ...s]) => ({ id, ...all, supports: s.map(x => ({ id: x, ...all })) })), mine, k => k, () => 22, k => /^Skill/.test(k) && { kind: 'skill', level: 7 }), T = 'SkillGemTemporalChains', R = 'SupportGemRitualisticCurse';
  const [slot] = plan([[b.id, R, T]]); assert.deepEqual([slot.state, slot.worn, slot.extra, slot.supports[1].state, slot.supports[1].gem.level, slot.supports[1].uncut], ['have', 2, [], 'have', 11, { kind: 'skill', level: 12, up: true }]); // a .build file
  assert.deepEqual(plan([[b.id, R], [T, R]]).map(s => [s.state, s.extra.length]), [['have', 0], ['have', 0]]); // a code
  assert.deepEqual(plan([[b.id, R, T], [T]]).map(s => s.state), ['have', 'missing']); // the same gem doesn't count twice
  assert.deepEqual(plan([[b.id, R]])[0].extra.map(x => x.id), [T]);
});
test('each skill has the level it unlocks at, and a locked one is not the first to get', async () => {
  await m.request('load', { xml: BUILDS[0].xml }); const ids = ['SkillGemEmberFusillade', 'SkillGemOrbOfStorms', 'SkillGemManaRemnants', 'SkillGemContagion', 'SkillGemBlasphemy', 'SupportGemRageTwo', 'nothing'], { unlocks } = await m.request('gems', { ids });
  assert.deepEqual(unlocks.slice(0, 4), [14, 14, 10, 1]); assert.ok(unlocks[4] > 1); assert.deepEqual(unlocks.slice(5), [false, false]);
  const skills = planSkills(['A', 'B'].map(id => ({ id, from: 1, to: 100, supports: [] })), [], k => k, k => ({ A: 14, B: 1 })[k]); assert.deepEqual(skills.map(s => s.unlocks), [14, 1]);
  const [own] = planSkills([{ id: 'A', from: 1, to: 100, supports: [{ id: 'B' }] }], [{ id: 'A', level: 5, asks: 14, supports: [] }], k => k, k => ({ A: 10, B: 26 })[k]); assert.deepEqual([own.gem, own.unlocks, own.supports[0].unlocks], [{ level: 5, asks: 14 }, 10, 26]); // the level of the gem you have, and of a skill inside another
  const { mine } = await m.request('gems', { ids: [] }), asked = mine.filter(x => x.asks); assert.ok(asked.length); const CURVE = [1, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90]; for (const x of asked) if (x.level <= 20) assert.equal(x.asks, CURVE[x.level - 1], x.name);
  const stats = { SpiritUnreserved: 0, TotalEHP: 100 }, order = level => gemOrder(async (op, d) => ({ dps: d.skill === 'A' ? 200 : 110, stats, lacking: [] }), { level, dps: 100, stats, lacking: [] }, skills);
  const low = await order(13), high = await order(14); assert.deepEqual([low[1].order, low[0].order, low[0].needs], [1, 2, [{ n: 14, attr: 'Level' }]]); assert.deepEqual([high[0].order, high[0].needs], [1, []]);
});
test('guide passives: done, next in an order that can be taken, and what is not in the guide', () => {
  const n = (id, links, o = {}) => ({ id, key: 'k' + id, links, type: 'Normal', x: 0, y: 0, name: 'n' + id, lines: [], ...o }), nodes = [n(1, [2], { type: 'ClassStart', own: true }), n(2, [3, 6], { own: true }), n(3, [4]), n(4, [5]), n(5, []), n(6, [], { own: true }), n(7, [], { quest: true, own: true })];
  const p = planTree([['k2', 1], ['k5', 2], ['k4', 3], ['3', 4], ['k7', 5], ['gone', 6]].map(([id, order]) => ({ id, from: 1, to: 100, order })), nodes, 50);
  assert.deepEqual(p, { goal: [2, 5, 4, 3], have: [2], next: [3, 4, 5], extra: [6], unknown: 1 });
  assert.deepEqual(planTree([{ id: 'k3', from: 1, to: 40, order: 1 }], nodes, 50).goal, [], 'dropped by the guide before this level');
});
test('skills and passives are read from a .build file and from a code, and match the real tree', async () => {
  const f = await readGuide(JSON.stringify({ name: 'G', passives: [{ id: 'spells18', level_interval: [45, 100], additional_text: '<b>{<m>{Allocation Step #7}}' }, 'spells15'], skills: [{ id: 'Metadata/Items/Gems/SkillGemFlameWall', level_interval: [1, 9], support_skills: ['Metadata/Items/Gems/SupportGemArcaneSurge'] }] }));
  assert.deepEqual(f.passives, [{ id: 'spells18', from: 45, to: 100, order: 7 }, { id: 'spells15', from: 1, to: 100, order: 1001 }]); assert.deepEqual(f.skills, [{ id: 'SkillGemFlameWall', from: 1, to: 9, supports: [{ id: 'SupportGemArcaneSurge', from: 1, to: 100 }] }]);
  const b = BUILDS.find(x => x.skill === 'Fireball'); await m.request('load', { xml: b.xml }); const { nodes } = await m.request('tree'); assert.ok(nodes.length > 4000); assert.equal(planTree(f.passives, nodes, 50).unknown, 0); assert.ok(nodes.some(n => n.own));
  assert.deepEqual((await m.request('gems', { ids: ['SkillGemFlameWall', 'SupportGemArcaneSurge', 'nothing'] })).names.map(Boolean), [true, true, false]);
  const c = await readGuide(zlib.deflateSync(b.xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_')); assert.ok(Array.isArray(c.skills) && Array.isArray(c.passives));
  const broken = await readGuide(JSON.stringify({ passives: [null, 5, { x: 1 }], skills: [{ id: null }, 'a/b'] })); assert.equal(broken.skills.length, 1); assert.ok(broken.passives.length <= 1);
});
test('two copies of the same character are recognised, and any change is noticed', () => {
  const x = BUILDS[0].xml, more = x.replace(/(<Build\b[^>]*?\blevel=")(\d+)/, (_, a, l) => a + (+l + 1)); assert.notEqual(more, x);
  assert.equal(sameness(x), sameness(x.replace('<PathOfBuilding2>', '<PathOfBuilding2>\n<Notes>hi</Notes>'))); assert.notEqual(sameness(x), sameness(more));
  const spec = n => `<Build level="5"/><Spec nodes="${n}"/>`; assert.equal(sameness(spec('1,2')), sameness(spec('2,1'))); assert.notEqual(sameness(spec('1,2')), sameness(spec('1,2,3')));
});
test('missing gems are ordered by what they give, usable ones first, and the small ones get no number', async () => {
  const skills = [{ id: 'A', group: 1, worn: 2, state: 'partial', extra: [], supports: [{ id: 'S1', state: 'missing' }, { id: 'S2', state: 'have' }, { id: 'S3', state: 'missing' }, { id: 'S5', state: 'missing' }] }, { id: 'B', group: 2, worn: 5, state: 'partial', extra: [{ id: 'X' }, { id: 'Y' }], supports: [{ id: 'S4', state: 'missing' }, { id: 'S6Two', has: 'S6', state: 'lower' }] }, { id: 'C', state: 'missing', extra: [], supports: [{ id: 'Z', state: 'missing' }] }];
  assert.deepEqual(gemSteps(skills).map(s => s.key), ['0.0', '0.2', '0.3', '1.0', '1.1', '2']);
  const dps = { S1: 110, S3: 100.2, S5: 150, S4X: 90, S4Y: 120, S6TwoS6: 105 }, asked = [], stats = { TotalEHP: 1000, SpiritUnreserved: 10 };
  const r = await gemOrder(async (op, d) => { const k = (d.add ?? d.skill) + (d.out ?? ''); if (Array.isArray(d.add)) return { dps: 101, stats }; asked.push(k); return k === 'C' ? { failed: true } : { dps: dps[k], stats, lacking: k === 'S5' ? [{ id: 'Int|', supports: true, attr: 'Int', n: 12 }] : [] }; }, { dps: 100, stats, lacking: [] }, skills);
  assert.deepEqual(asked, ['S1', 'S3', 'S5', 'S4X', 'S4Y', 'S6TwoS6', 'C']); assert.deepEqual(Object.entries(r).map(([k, x]) => [k, x.order]).sort(), [['0.0', 2], ['0.2', undefined], ['0.3', 4], ['1.0', 1], ['1.1', 3], ['2', undefined]]);
  assert.equal(r['1.0'].instead, 'Y'); assert.equal(r['1.1'].instead, null); assert.deepEqual(r['0.3'].needs, [{ n: 12, attr: 'Int' }]);
  assert.equal(await gemOrder(async () => ({ failed: true }), { dps: 1, stats }, skills, () => false), null);
});
test('a gem is measured on the real character and taken out again', async () => {
  const b = BUILDS.find(x => x.skill === 'Fireball'); await m.request('load', { xml: b.xml }); const { mine } = await m.request('gems', { ids: [] }), f = mine.find(x => x.name === 'Fireball'); assert.ok(f.group);
  const x = await m.request('tryGem', { group: f.group, add: 'SupportGemElementalFocus' }), w = await m.request('tryGem', { skill: 'SkillGemFlameWall', supports: ['SupportGemArcaneSurge'] }), v = await m.request('verify');
  assert.ok(x.dps > v.before.dps, `${x.dps} ${v.before.dps}`); assert.ok(w.stats); assert.deepEqual(v.now, v.before); assert.equal((await m.request('tryGem', { group: f.group, add: 'nothing' })).failed, true); assert.deepEqual((await m.request('gems', { ids: [] })).mine, mine);
});
test('a belt with fewer charm slots gives the charms back after it is measured', async () => {
  const b = BUILDS[0]; await m.request('load', { xml: b.xml });
  await m.request('item', { text: 'Rarity: Rare\nOld Belt\nHeavy Belt\n--------\nItem Level: 80\n--------\n+50 to maximum Life' }); const v = await m.request('verify'); assert.deepEqual(v.now, v.before);
});
test('only bases the game has go to the filter', async () => {
  assert.deepEqual((await m.request('bases', { items: [{ name: 'Dire Crown', base: 'Twilight Tiara' }, { name: 'Headhunter', unique: true }, { name: 'Nope', unique: true }, { name: 'X', base: 'Made Up' }, { name: 'Y' }] })).bases, ['Twilight Tiara', 'Heavy Belt', false, false, false]);
});
test('problems keep their code, so the app can explain them, and a newer game version is refused', async () => {
  const b = BUILDS[0]; await m.request('load', { xml: b.xml }); const code = p => p.then(() => null, e => e.message.match(/^[A-Z_]+/)?.[0]);
  assert.equal(await code(m.request('item', { text: 'Rarity: Currency\nExalted Orb\n--------\nStack Size: 3/20' })), 'UNKNOWN_ITEM');
  assert.equal(await code(m.request('load', { xml: b.xml.replace(/treeVersion="[^"]*"/, 'treeVersion="9_9"') })), 'NEWER_VERSION'); assert.equal((await m.request('load', { xml: b.xml })).className, b.xml.match(/className="([^"]*)"/)[1]);
  for (const k of ['UNKNOWN_ITEM', 'NEWER_VERSION', 'NO_BUILD']) assert.ok(TEXTS.pt.errors[k] && TEXTS.en.errors[k]);
});
test('damaged settings and history go back to what works, and good ones are kept', () => {
  const d = { language: 'en', seconds: 10, when: null, equipShortcut: 'Alt+E', closeShortcut: null, source: null, name: '', pos: null }, good = { language: 'pt', seconds: 0, when: 5, equipShortcut: 'F4', closeShortcut: 'Alt+Q', source: { type: 'file', file: 'a' }, name: 'A', pos: { x: 1, y: 2 } };
  assert.deepEqual(cleanSettings(good, d), good); for (const x of [null, [], 'a', 5]) assert.deepEqual(cleanSettings(x, d), d);
  assert.deepEqual(cleanSettings({ seconds: 'x', when: 'yesterday', equipShortcut: {}, closeShortcut: 5, source: 'x', name: 7, pos: 'left' }, d), d);
  const r = { name: 'Ring', title: 'Keep' }; assert.deepEqual(cleanRecent([null, 5, { name: 3 }, r]), [r]); assert.deepEqual(cleanRecent({}), []);
});
test('a gem that brings a skill of its own is taken out whole after being measured', async () => {
  await m.request('load', { xml: BUILDS[0].xml }); const x = await m.request('tryGem', { skill: 'SkillGemScavengedPlating', supports: [] }); assert.ok(x.stats);
  const v = await m.request('verify'); assert.deepEqual(v.now, v.before);
});
test('a skill measured with only some supports comes back as it was', async () => {
  const b = BUILDS.find(x => x.skill === 'Fireball'); await m.request('load', { xml: b.xml }); const { mine } = await m.request('gems', { ids: [] }), f = mine.find(x => x.name === 'Fireball');
  const none = await m.request('tryGem', { only: true, group: f.group, add: [] }), one = await m.request('tryGem', { only: true, group: f.group, add: ['SupportGemElementalFocus'] }), v = await m.request('verify');
  assert.ok(none.own > 0 && one.own > none.own, `${none.own} ${one.own}`); assert.deepEqual(v.now, v.before); assert.deepEqual((await m.request('gems', { ids: [] })).mine, mine); assert.equal((await m.request('tryGem', { only: true, group: f.group, add: ['nothing'] })).failed, true);
});
test('the supports in use keep the first slots, and the missing ones wait for the next slot', () => {
  const s = (...l) => l.map(([id, state]) => ({ id, state })), show = l => l.map(x => `${x.slot}${x.id}${x.instead ?? ''}`).join(' ');
  assert.equal(show(slotsOf(s(['A', 'have'], ['B', 'have'], ['C', 'missing'], ['D', 'lower'], ['E', 'have']), [])), '1A 2B 3D 4E 5C');
  assert.equal(show(slotsOf(s(['A', 'have'], ['B', 'missing'], ['C', 'have'], ['D', 'missing']), [{ name: 'X' }])), '1A 2C 3BX 4D'); assert.equal(show(slotsOf(s(['A', 'missing'], ['B', 'missing']), [])), '1A 2B');
});
test('each Spectre gem has its own monster and count', async () => {
  const H = 'Metadata/Monsters/PlagueBringer/PlagueBringer', G = 'Metadata/Monsters/VaalMonsters/Living/VaalGuardMortarLiving', group = (id, name) => `<Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label=""><Gem gemId="Metadata/Items/Gems/SkillGemSummonSpectre" skillId="SummonSpectrePlayer" variantId="SummonSpectre" nameSpec="Spectre: ${name}" level="10" quality="0" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" skillMinion="${id}" skillMinionCalcs="${id}"/></Skill>`;
  const xml = BUILDS[0].xml.replace(/<\/SkillSet>/, x => group(H, 'Plague Harvester') + group(G, 'Vaal Guard') + x).replace('</PathOfBuilding2>', '').replace(/(<Build\b[^>]*?)\/>|(<Build\b[^>]*>)/, (a, b, c) => b ? `${b}><Spectre id="${H}"/><Spectre id="${G}"/></Build>` : `${c}<Spectre id="${H}"/><Spectre id="${G}"/>`) + '</PathOfBuilding2>';
  const load = async spectres => (await m.request('load', { xml, spectres })).spectre.gems.map(g => [g.name, g.fixed ? g.count : 'estimate']);
  assert.deepEqual(await load([]), [['Plague Harvester', 'estimate'], ['Vaal Guard', 'estimate']]); assert.deepEqual(await load([{ was: H, count: 2 }, { was: G, count: 3 }]), [['Plague Harvester', 2], ['Vaal Guard', 3]]);
  assert.deepEqual(await load([{}, { was: G, id: H, count: 1 }]), [['Plague Harvester', 'estimate'], ['Plague Harvester', 1]]); assert.deepEqual(await load([{ was: G, id: G, count: 4 }]), [['Plague Harvester', 'estimate'], ['Vaal Guard', 'estimate']]); const v = await m.request('verify'); assert.deepEqual(v.now, v.before);
});
test('planned Spectres count in the damage, never go to the saved build, and leave when the build has them', async () => {
  const H = 'Metadata/Monsters/PlagueBringer/PlagueBringer', G = 'Metadata/Monsters/VaalMonsters/Living/VaalGuardMortarLiving', group = `<Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label=""><Gem gemId="Metadata/Items/Gems/SkillGemSummonSpectre" skillId="SummonSpectrePlayer" variantId="SummonSpectre" nameSpec="Spectre: Plague Harvester" level="10" quality="0" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" skillMinion="${H}" skillMinionCalcs="${H}"/></Skill>`;
  const xml = BUILDS[0].xml.replace(/<\/SkillSet>/, x => group + x).replace(/(<Build\b[^>]*?)\/>|(<Build\b[^>]*>)/, (a, b, c) => b ? `${b}><Spectre id="${H}"/></Build>` : `${c}<Spectre id="${H}"/>`);
  const load = (planned, x = xml, spectres = []) => m.request('load', { xml: x, planned, spectres, mainSkill: 'minions' }), brief = b => b.spectre.gems.map(g => [g.name, g.fixed ? g.count : 'estimate', !!g.planned]), alone = await load([], xml, [{ was: H, count: 1 }]);
  const two = await load([{ id: G, count: 2 }], xml, [{ was: H, count: 1 }]); assert.deepEqual(brief(two), [['Plague Harvester', 1, false], ['Vaal Guard', 2, true]]); assert.ok(two.dps > alone.dps, `${two.dps} ${alone.dps}`);
  assert.deepEqual((await m.request('gems', { ids: [] })).mine.filter(x => /Spectre/.test(x.name)).map(x => x.monster), ['Plague Harvester']); const v = await m.request('verify'); assert.deepEqual(v.now, v.before);
  await load([], xml, [{ was: H, id: G, count: 3 }]); assert.ok(!/skillMinion="[^"]*VaalGuard/.test((await m.request('equip', { slot: 'Ring 1', text: 'Rarity: Rare\nTest Ring\nRuby Ring\n--------\n+50 to maximum Life' })).xml)); // the build is saved as it came, without the choices
  await load([{ id: G }], xml, [{ was: H, count: 3 }]); const saved = (await m.request('equip', { slot: 'Ring 1', text: 'Rarity: Rare\nTest Ring\nRuby Ring\n--------\n+50 to maximum Life' })).xml; assert.equal(saved.match(/SkillGemSummonSpectre/g).length, 1); assert.ok(!/skillMinion="[^"]*VaalGuard/.test(saved)); assert.deepEqual(brief(await load([], saved, [{ was: H, count: 3 }])), [['Plague Harvester', 3, false]]);
  assert.deepEqual(brief(await load([{ id: H }, { id: 'nothing' }, { id: G }, { id: G }])), [['Plague Harvester', 'estimate', false], ['Vaal Guard', 'estimate', true]]);
  const { cleanSettings } = await import('../app/core/settings.mjs'); assert.deepEqual(cleanSettings({ planned: [{ id: G, count: 2 }] }, {}), { planned: [{ id: G, count: 2 }] }); assert.deepEqual(cleanSettings({ planned: [{ count: 2 }] }, { planned: [] }), { planned: [] });
});
test('monsters that share a name are told apart, and each Spectre skill has the name of its own monster', async () => {
  const l = await m.request('spectres'), guards = l.filter(x => x.name === 'Vaal Guard'), look = x => [x.name, x.detail?.spirit, x.detail?.skills, x.detail?.place].join('|'); assert.equal(guards.length, 3); assert.ok(guards.some(x => /Grenade/.test(x.detail.skills))); assert.equal(new Set(l.map(look)).size, l.length); assert.equal(l.find(x => x.name === 'Plague Harvester').detail, undefined);
  const gem = (id, name) => `<Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" label=""><Gem gemId="Metadata/Items/Gems/SkillGemSummonSpectre" skillId="SummonSpectrePlayer" variantId="SummonSpectre" nameSpec="Spectre: ${name}" level="10" quality="0" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" skillMinion="${id}" skillMinionCalcs="${id}"/></Skill>`, H = 'Metadata/Monsters/PlagueBringer/PlagueBringer', ids = [H, ...guards.map(x => x.id), H];
  const spectres = ids.map(id => `<Spectre id="${id}"/>`).join(''), xml = BUILDS[0].xml.replace(/<\/SkillSet>/, x => ids.map((id, i) => gem(id, 'X' + i)).join('') + x).replace(/(<Build\b[^>]*?)\/>|(<Build\b[^>]*>)/, (a, b, c) => b ? `${b}>${spectres}</Build>` : c + spectres);
  const b = await m.request('load', { xml, mainSkill: 'minions' }), mine = b.skills.filter(h => /Spectre/.test(h.key)); assert.deepEqual(b.spectre.gems.map(g => g.kind), ids); assert.deepEqual(mine.map(h => h.name).sort(), ['Spectre 1: Plague Harvester', 'Spectre 2: Vaal Guard', 'Spectre 3: Vaal Guard', 'Spectre 4: Vaal Guard', 'Spectre 5: Plague Harvester']); assert.ok(mine.every(h => h.dps > 0)); assert.ok(b.dps >= mine.reduce((n, h) => n + h.dps, 0) * 0.999);
});
test('the monster chosen before 0.17.0 is kept, and two gems of the same monster add up', async () => {
  const { cleanSettings } = await import('../app/core/settings.mjs'), { effects } = await import('../app/core/effects.mjs'), { TEXTS } = await import('../app/core/texts.mjs'), d = { spectres: [] };
  assert.deepEqual(cleanSettings({ spectre: 'M' }, d), { spectres: [{ id: 'M' }] }); assert.deepEqual(cleanSettings({ spectre: null }, d), d); assert.deepEqual(cleanSettings({ spectres: [{ count: 99 }] }, d), d); assert.deepEqual(cleanSettings({ spectres: [{ was: 'M', count: 2 }, {}] }, d), { spectres: [{ was: 'M', count: 2 }, {}] });
  const s = (...n) => ({ stats: {}, minions: n.map(count => ({ name: 'M', count })), spectres: n.map(count => ({ name: 'M', count })) }); assert.deepEqual(effects(s(2, 1), s(2, 2), TEXTS.en).won, [TEXTS.en.fx.more(1, 'M')]);
});
test('the list of items for the loot filter has real bases only', async () => {
  const { bases, uniques } = await m.request('dropList'), names = bases.map(x => x.base); assert.ok(bases.length > 500 && uniques.length > 300, `${bases.length} ${uniques.length}`);
  for (const b of ['Vile Robe', 'Plate Belt', 'Ruby Ring']) assert.ok(names.includes(b), b); assert.ok(!names.some(b => /^Runeforged|Flask|["(\n]/.test(b))); assert.ok(uniques.some(x => x.name === 'Headhunter')); assert.ok(uniques.some(x => x.name === 'Beetlebite')); assert.ok(uniques.every(x => x.base && !/[{"(\n]/.test(x.name + x.base)));
});
test('the monster of each Spectre comes from the guide, and matches the one the player has', async () => {
  const { brotliCompressSync } = await import('node:zlib'), S = 'Metadata/Items/Gems/SkillGemSummonSpectre', slot = (name, ...s) => [{ id: S, name }, ...s.map(x => 'Metadata/Items/Gems/' + x)], arc = ['Metadata/Items/Gems/SkillGemArc'];
  const link = vs => 'https://www.poe-vault.com/poe2/tools/build-planner?hash=' + encodeURIComponent(brotliCompressSync(JSON.stringify({ v: 1, vs })).toString('base64')), file = l => JSON.stringify({ name: 'G', link: l, skills: [{ id: S, support_skills: ['Metadata/Items/Gems/SupportGemHeft'] }, { id: arc[0] }, { id: S, support_skills: ['Metadata/Items/Gems/SupportGemRageThree'] }] });
  const other = { n: 'Other', s: [{ slots: [slot('Wrong'), arc] }] }, right = { n: 'G', s: [{ slots: [slot('Vaal Guard', 'SupportGemHeft'), arc, slot('Plague Harvester', 'SupportGemRageThree')] }] }, monsters = async l => (await readGuide(file(l))).skills.map(s => s.monster);
  assert.deepEqual(await monsters(link([other, right])), ['Vaal Guard', undefined, 'Plague Harvester']); for (const bad of [undefined, 'https://www.poe-vault.com/x?hash=abc', link([other]), link([{}]), link([right]).replace('poe-vault', 'elsewhere')]) assert.deepEqual(await monsters(bad), [undefined, undefined, undefined]);
  const xml = `<PathOfBuilding2><Build level="80" className="Witch"/><Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true"><Gem gemId="${S}" nameSpec="Spectre: Vaal Guard" enabled="true"/></Skill></SkillSet></Skills><Items></Items></PathOfBuilding2>`; assert.equal((await readGuide(xml)).skills[0].monster, 'Vaal Guard');
  const { skills } = await readGuide(file(link([right]))), mine = monster => [{ id: 'SkillGemSummonSpectre', monster, group: 1, supports: [{ id: 'SupportGemHeft', name: 'Heft' }] }], plan = m => planSkills(skills, mine(m), k => k).filter(k => /Spectre/.test(k.id)).map(k => [k.name.split(': ')[1], k.state, k.other]);
  assert.deepEqual(plan('Plague Harvester'), [['Vaal Guard', 'missing', null], ['Plague Harvester', 'partial', null]]); assert.deepEqual(plan('Wasp'), [['Vaal Guard', 'partial', 'Wasp'], ['Plague Harvester', 'missing', null]]);
});
