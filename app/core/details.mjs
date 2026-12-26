// What the verdict can show. The default is the simplest; the user turns on the rest in the options.
const N = 'n', P = 'p'; // integer, percentage
const R = k => [k, s => s.stats[k + 'ResistTotal'], P], S = (k, f = N, m = v => v) => [k, s => m(s.stats[k]), f], H = (k, f, m = v => v) => [k, s => s.skill && m(s.skill[k]), f];
export const GROUPS = {
  life: [S('Life'), S('EnergyShield'), S('Mana'), S('Spirit')],
  resist: [R('Fire'), R('Cold'), R('Lightning'), R('Chaos')],
  defences: [S('Armour'), S('Evasion'), S('PhysicalDamageReduction', P), S('EvadeChance', P), S('EffectiveBlockChance', P), S('DeflectChance', P), S('Ward'), S('StunThreshold')],
  hits: ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'].map(k => S(k + 'MaximumHitTaken')),
  offence: [H('hit', N), H('speed', 'd'), H('crit', P), H('mult', P, v => (v - 1) * 100), H('chance', P), H('projectiles', 'd'), H('radius', 'd')],
  recovery: [S('LifeRegenRecovery', 'd'), S('ManaRegenRecovery', 'd'), S('EnergyShieldRecharge', 'd'), S('LifeLeechGainRate', 'd')],
  attributes: [S('Str'), S('Dex'), S('Int'), S('MovementSpeedMod', P, v => (v - 1) * 100), S('EffectiveLootRarityMod', P, v => (v - 1) * 100)],
};
export const BASIC = ['damage', 'survival', 'warnings', 'guide'];
export const OPTIONS = [...BASIC, 'amounts', ...Object.keys(GROUPS), 'others'];
export const LEVELS = { simple: BASIC, detailed: [...BASIC, 'amounts', 'life', 'resist'], everything: OPTIONS };
export const levelOf = l => Object.keys(LEVELS).find(n => LEVELS[n].length === l.length && LEVELS[n].every(x => l.includes(x))) ?? null;

const decimals = { n: 0, p: 1, d: 1 };
// Only lines the item changes are included
export function buildDetails(before, after, T) {
  const r = {};
  for (const [g, lines] of Object.entries(GROUPS)) {
    if (g === 'offence' && before.skill?.key !== after.skill?.key) continue; // another skill: can't be compared
    const l = lines.map(([k, read, f]) => { const c = 10 ** decimals[f], [a, b] = [before, after].map(s => Math.round((read(s) ?? 0) * c) / c); return { name: T.stat[k], from: a, to: b, f }; }).filter(x => x.from !== x.to);
    if (l.length) r[g] = l;
  }
  return r;
}
