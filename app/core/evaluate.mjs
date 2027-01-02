// From the engine's answer to the verdict the user reads. Fixed rules; nothing is estimated here.
import { isPortuguese, translate } from '../translation/pt.mjs';
import { TEXTS } from './texts.mjs';
import { buildDetails } from './details.mjs';
import { guideTip } from './guide.mjs';
import { effects } from './effects.mjs';
import { wanted } from './advice.mjs';

// Items from the game in other languages count too: the answer says which languages work, instead of nothing happening
const RARITY = /^(Rarity|Raridade|Seltenheit|Rareté|Rareza|Редкость|ความหายาก|아이템 희귀도|レアリティ|稀有度)\s?[:：]/m;
export const isItem = t => RARITY.test(t) && /^-{4,}$/m.test(t.replace(/\r/g, ''));
// The whole character: what the swap does to each skill, each one counting the same
const eachSkill = (before, s, T) => before.parts && s.parts ? before.parts.map((x, i) => ({ name: x.key === 'minions' ? T.ui.minions : x.name, from: x.dps, to: s.parts[i].dps, change: pct(s.parts[i].dps, x.dps) ?? 0 })) : null;
const pct = (d, a) => a > 0 ? Math.round((d / a - 1) * 1000) / 10 : null;

export function judge(s, before, r, T, incomplete) {
  const where = T.slotNames[s.jewel ? 'jewel' : s.slot] ?? s.slot;
  if (s.error) return { score: -1, color: 'bad', title: T.none, warnings: [] };
  const damage = pct(s.dps, before.dps), survival = pct(s.stats.TotalEHP, before.stats.TotalEHP), d = damage ?? 0, e = survival ?? 0, a = before.stats, b = s.stats;
  // Attributes the swap leaves short: for the new item itself, or for something already worn that loses what the old item gave
  const own = [], broken = [], had = new Set((before.lacking ?? []).map(x => x.id)); let stops = false, short = false;
  for (const k of ['Str', 'Dex', 'Int']) {
    if (!before.lacking && a['Req' + k] > a[k]) continue; // already short today: the imported build is incomplete, not the swap's fault
    const l = [...(s.lacking ?? [])].filter(x => x.attr === k && !(x.id && had.has(x.id))).sort((x, y) => y.n - x.n), mine = l.find(x => x.slot === s.slot), others = l.filter(x => x !== mine && x.name), supports = l.find(x => x !== mine && !x.name);
    const lost = Math.round(a[k] - (s.attrs ?? b)[k]), names = [...new Set(others.map(x => x.name))].sort((x, y) => (y === before.skill?.name) - (x === before.skill?.name)); // the main skill first
    if (mine) own.push(T.missing(mine.n, T.attr[k]));
    if (names.length) { stops = true; broken.push(lost > 0 ? T.loses(lost, T.attr[k], names) : T.breaks(T.list(names), others[0].n, T.attr[k], names.length)); }
    if (supports) { short = true; broken.push(lost > 0 && !names.length ? T.losesSupports(lost, supports.n, T.attr[k]) : T.breaksSupports(supports.n, T.attr[k])); }
  }
  const missing = [...own, ...broken], parts = eachSkill(before, s, T);
  const fx = effects(before, s, T); fx.stops.push(...(parts ?? []).filter(x => x.from > 0 && !x.to).map(x => T.why.stops(x.name))); missing.push(...fx.stops);
  if (r.requiredLevel > r.level) { own.unshift(T.level(r.requiredLevel, r.level)); missing.unshift(own[0]); }
  const drops = ['FireResist', 'ColdResist', 'LightningResist'].filter(k => b[k] < 75 && b[k] < a[k]);
  const risk = drops.filter(k => a[k] - b[k] >= 15 || b[k] < 0);
  let v, reasons = []; // what the title talks about, shown right under it
  if (Math.abs(d) < 1 && Math.abs(e) < 1) v = [1, 'neutral', T.noDifference];
  else if (d < 1 && e < 1) v = [0, 'bad', T.keepYours(where)];
  else if (d > -1 && e > -1) v = [4, 'good', s.current ? T.swap(where) : T.free];
  else if (d > 0 && d >= -2 * e) v = [3, 'good', T.forDamage(where)];
  else if (e > 0 && e >= -2 * d) v = [3, 'good', T.forSurvival(where)];
  else if (Math.min(d, e) <= -2 * Math.max(d, e)) v = [0, 'bad', T.keepYours(where)];
  else v = [2, 'mixed', d > 0 ? T.onlyDamage : T.onlySurvival];
  if (v[0] >= 3 && risk.length) v = [2, 'mixed', T.fixFirst];
  if (v[0] >= 2 && missing.length) [v, reasons] = own.length ? [[1.5, 'mixed', T.notYet], own] : broken.length ? [[1.5, 'mixed', T.breaksOther], broken] : [[1.5, 'mixed', T.losesSkill], fx.stops];
  if (incomplete && v[1] === 'good') v[1] = 'mixed';
  return { stops, short, score: v[0], color: v[1], title: v[2], reasons, damage, survival, gains: fx.won, warnings: [...missing, ...fx.lost, ...drops.map(k => T.resDrops(T.res[k], b[k]))],
    otherSkill: before.skill?.key !== s.skill?.key, parts, amounts: { damage: parts ? null : [before.dps, s.dps], survival: [a.TotalEHP, b.TotalEHP] }, details: buildDetails(before, s, T) };
}

export async function evaluate(engine, original, language = 'en', guide = null, withOthers = false, advice = null) {
  const T = TEXTS[language], text = original.replace(/\r/g, '').replace(/^((?:Rarity|Raridade): .*\n)[^\n]*\w\.(?: [^\n]*)?\n-{4,}\n/m, '$1'); // "You cannot use this item. Its stats will be ignored" comes before the name
  if (!/^(Rarity|Raridade): /m.test(text)) throw new Error('LANGUAGE');
  let en = text, leftOut = [], name;
  if (isPortuguese(text)) { try { ({ text: en, warnings: leftOut, name } = translate(text)); } catch { throw new Error('UNKNOWN_ITEM'); } }
  const hidden = /^(Unidentified|Não Identificado)$/m.test(text);
  const r = await engine.request('item', { text: en, others: withOthers });
  leftOut = [...leftOut, ...r.notCalculated];
  const base = { type: 'item', skill: r.skill === 'minions' ? T.ui.minions : r.skill === 'overall' ? T.ui.overall : r.skill, text: en, piece: r.type, name: name ?? r.name, rarity: r.rarity, base: r.base === r.name ? null : r.base };
  if (!r.results.length) return { ...base, color: 'neutral', title: T.notGear, sub: T.notGearSub, warnings: [], others: [] };
  const l = r.results.map(s => ({ slot: s.slot, current: s.current ?? null, same: !!s.same, displaces: !!s.displaces, where: s.displaces ? T.insteadOfShield : T.slotNames[s.jewel ? 'jewel' : s.slot] ?? s.slot, ...judge(s, r.before, r, T, leftOut.length > 0 || hidden) }));
  const sum = x => (x.damage ?? 0) + (x.survival ?? 0);
  l.sort((a, b) => a.displaces - b.displaces || b.score - a.score || sum(b) - sum(a));
  base.guide = guideTip(guide, { name: r.name, rarity: r.rarity, text: en, slot: l[0].slot, jewel: !!r.results[0].jewel }, T);
  const [m, ...others] = l, same = !hidden && l.find(x => x.same || (!leftOut.length && x.current === r.name && !x.damage && !x.survival && !x.warnings.length));
  if (same) return { ...base, ...same, color: 'neutral', title: T.equipped, warnings: [], others: [] };
  // It fits in more than one place: each one gets its own column, in the order of the inventory
  const label = x => x.where.replace(/^(o|a|os|as|um|uma|your) /, '').replace(/^./, c => c.toUpperCase());
  const order = x => r.results.findIndex(y => y.slot === x.slot), sides = l.filter(x => x.score >= 0).slice(0, 3).sort((a, b) => order(a) - order(b));
  if (sides.length > 1) {
    if (m.score <= 1 && sides.some(x => x.score === 0)) m.title = T.keepAll;
    const all = [...new Set(sides.flatMap(x => x.warnings))];
    m.warnings = all.map(w => { const who = sides.filter(x => x.warnings.includes(w)); return who.length === sides.length ? w : `${who.map(label).join(', ')}: ${w}`; });
    m.gains = [...new Set(sides.flatMap(x => x.gains))].map(w => { const who = sides.filter(x => x.gains.includes(w)); return who.length === sides.length ? w : `${who.map(label).join(', ')}: ${w}`; });
    base.sides = sides.map(x => ({ slot: x.slot, label: label(x), current: x.current, best: x === m && x.score >= 2, damage: x.damage, survival: x.survival, amounts: x.amounts, parts: x.parts, details: x.details, otherSkill: x.otherSkill }));
  }
  const onList = r.results[0].jewel ? [] : wanted(advice, en);
  const about = [...(hidden ? [T.hidden] : leftOut.length ? [T.incomplete] : []), ...(r.before.dps > 0 ? [] : [T.noDamage])]; // about the measurement itself: always shown
  return { ...base, ...m, about, gains: [...(onList.length ? [T.wanted(onList.join(', '))] : []), ...(m.gains ?? [])], warnings: [...m.warnings, ...about], leftOut, others: others.slice(0, 2).map(({ where, current, damage, survival, color }) => ({ where, current, damage, survival, color })) };
}
