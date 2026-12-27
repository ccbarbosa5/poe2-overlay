// What to improve first: one good line of each kind is added to the character, by itself, and measured. Works for any build: what doesn't help measures zero.
// In groups: a group that changes nothing together is left out at once, so a minion build doesn't measure attack lines one by one.
export const DAMAGE = [
  ['+1 to Level of all Minion Skills', 'Minions deal 30% increased Damage', 'Minions have 15% increased Attack and Cast Speed', 'Minions have 30% increased Critical Hit Chance', 'Minions have 30% increased Critical Damage Bonus'],
  ['+1 to Level of all Spell Skills', '+1 to Level of all Melee Skills', '+1 to Level of all Projectile Skills'],
  ['Adds 10 to 20 Physical Damage to Attacks', 'Adds 15 to 30 Fire Damage to Attacks', 'Adds 15 to 30 Cold Damage to Attacks', 'Adds 1 to 45 Lightning Damage to Attacks', '10% increased Attack Speed', '30% increased Elemental Damage with Attacks'],
  ['30% increased Physical Damage', '30% increased Melee Damage', '30% increased Projectile Damage', '30% increased Chaos Damage'],
  ['30% increased Spell Damage', '10% increased Cast Speed', '30% increased Fire Damage', '30% increased Cold Damage', '30% increased Lightning Damage', '30% increased Elemental Damage'],
  ['Gain 10% of Damage as Extra Fire Damage', 'Gain 10% of Damage as Extra Cold Damage', 'Gain 10% of Damage as Extra Lightning Damage', 'Gain 10% of Damage as Extra Chaos Damage'],
  ['30% increased Critical Hit Chance', '30% increased Critical Damage Bonus', '+200 to Accuracy Rating'],
  ['Damage Penetrates 10% Fire Resistance', 'Damage Penetrates 10% Cold Resistance', 'Damage Penetrates 10% Lightning Resistance', '30% increased Magnitude of Ailments you inflict'],
  ['+30 to Strength', '+30 to Dexterity', '+30 to Intelligence', '+100 to maximum Mana'],
];
export const SURVIVAL = ['+100 to maximum Life', '+60 to maximum Energy Shield', '+300 to Armour', '+300 to Evasion Rating', '8% increased maximum Life', '30% increased Global Armour, Evasion and Energy Shield', '+20% to Chaos Resistance', '+1% to all Maximum Elemental Resistances', '10% increased Block chance'];
const RESISTS = ['Fire', 'Cold', 'Lightning'];
const template = t => t.replace(/[\d.,]+/g, '#').toLowerCase().trim();
const tenth = v => Math.round(v * 10) / 10;

// request: talks to the engine. build: what 'load' answered. onProgress false: stops.
export async function advise(request, build, onProgress = () => true) {
  const { dps, stats: s } = build, goals = [], fix = { resists: [], lacking: build.lacking ?? [] };
  for (const k of RESISTS) if (s[k + 'Resist'] < 75) fix.resists.push({ name: k, have: Math.floor(s[k + 'Resist']), need: Math.ceil(75 - s[k + 'Resist']), line: `+${Math.ceil(75 - s[k + 'Resist'])}% to ${k} Resistance` });
  if (s.SpiritUnreserved >= 0) for (const [at, x] of (build.spectres ?? []).entries()) if (x.cost > 0 && !x.fixed) goals.push({ at, name: x.name, count: x.count, line: `+${Math.max(1, Math.ceil(x.cost - s.SpiritUnreserved))} to Spirit` }); // exactly what is missing for one more
  const got = new Map(), all = DAMAGE.length + 1; let step = 0;
  const measure = async lines => { for (let i = 0; i < lines.length; i++) { if (onProgress(step, all) === false) return false; const part = [lines[i]], { results } = await request('try', { lines: part }); part.forEach((l, n) => { const x = results[n]; if (x?.ehp != null) got.set(l, { line: l, damage: dps > 0 ? tenth((x.dps / dps - 1) * 100) : 0, survival: tenth((x.ehp / s.TotalEHP - 1) * 100), more: (x.spectres ?? []).map(y => y.count) }); }); } return true; };
  if (!await measure([...goals.map(g => g.line), ...fix.resists.map(r => r.line), ...SURVIVAL])) return null;
  for (const g of dps > 0 ? DAMAGE : []) {
    step++; const { results: [x] } = await request('try', { lines: [g.join('\n')] });
    if (x?.dps != null && Math.abs(x.dps / dps - 1) < .005) { if (onProgress(step, all) === false) return null; continue; }
    if (!await measure(g)) return null;
  }
  const goal = goals.map((g, i) => ({ ...g, ...got.get(g.line) })).filter(g => (g.more?.[g.at] ?? 0) > g.count && g.damage > 0), rest = [...got.values()].filter(x => !goals.some(g => g.line === x.line));
  const best = (k, n) => rest.filter(x => x[k] >= .5).sort((a, b) => b[k] - a[k]).filter((x, i, l) => l.findIndex(y => template(y.line) === template(x.line)) === i).slice(0, n).map(({ line, damage, survival }) => ({ line, damage, survival }));
  for (const r of fix.resists) r.survival = got.get(r.line)?.survival ?? 0;
  return { fix, goals: goal.map(({ name, line, damage }) => ({ name, line, damage })), damage: best('damage', 6), survival: best('survival', 5) };
}
// The lines of an item that are on the list, the most useful first
export function wanted(advice, text) {
  if (!advice?.fix) return []; // still being measured, or failed
  const have = text.split('\n').map(l => l.replace(/\s*\((implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)\s*$/i, '').trim()), top = [...advice.fix.resists.map(r => r.line), ...advice.goals.map(g => g.line), ...advice.damage.slice(0, 4).map(x => x.line), ...advice.survival.slice(0, 2).map(x => x.line)];
  return [...new Set(top.map(t => have.find(l => template(l) === template(t))).filter(Boolean))].slice(0, 3);
}
