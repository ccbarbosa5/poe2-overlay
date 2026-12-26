import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import zlib from 'node:zlib';
import { Engine } from '../app/core/engine.mjs'; import { TEXTS } from '../app/core/texts.mjs'; import { effects } from '../app/core/effects.mjs'; import { advise, wanted } from '../app/core/advice.mjs'; import { evaluate } from '../app/core/evaluate.mjs';
import { stagesOf, planSkills, planTree } from '../app/core/plan.mjs'; import { readGuide } from '../app/core/guide.mjs'; import { sameness } from '../app/core/import.mjs'; import { BUILDS, RING } from './builds.mjs';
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
  assert.deepEqual(stagesOf(g, 80), { stages: [{ from: 1, to: 14 }, { from: 15, to: 100 }], now: 1 }); assert.equal(stagesOf(g, 3).now, 0); assert.equal(stagesOf([], 3).now, 0); assert.equal(stagesOf([{ from: 60, to: 100 }], 20).now, 0);
  const mine = [{ id: 'SkillGemArc', name: 'Arc', supports: [] }, { id: 'SkillGemArc', name: 'Arc', supports: [{ id: 'SupportGemRage', name: 'Rage I' }, { id: 'SupportGemMuster', name: 'Muster' }] }];
  const [arc, orb] = planSkills(g.slice(1), mine, k => k.replace(/^.*Gem/, ''));
  assert.deepEqual(arc.supports, [{ name: 'RageTwo', state: 'lower' }, { name: 'Heft', state: 'missing' }]); assert.deepEqual(arc.extra, ['Muster']); assert.equal(arc.state, 'partial'); assert.equal(orb.state, 'missing');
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
