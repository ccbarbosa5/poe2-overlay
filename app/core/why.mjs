// Why damage or survival changes: the lines that weigh the most, measured by the engine one at a time.
import { TEXTS } from './texts.mjs';
const big = x => Math.abs(x ?? 0) >= .5;
export const hasReason = r => !!r.slot && !r.same && !r.stops && (big(r.damage) || big(r.survival) || !!r.short);
const template = t => t.replace(/[\d.,]+/g, '#').toLowerCase();

// lines: [{ text, old, dps, ehp }], what each line gives on the item it is on. total: the whole change
export function reason(lines, key, total, T, base = false) {
  const by = new Map();
  for (const l of lines) { const k = template(l.text), g = by.get(k) ?? { net: 0 }; g.net += (l.old ? -1 : 1) * l[key]; if (l.old) g.old = l.text; else g.fresh = l.text; by.set(k, g); }
  const up = total > 0, all = [...by.values()], rest = total - all.reduce((s, g) => s + g.net, 0);
  const l = all.map(g => ({ size: up ? g.net : -g.net, text: g.fresh && g.old ? T.why.instead(g.fresh, g.old) : g.fresh ?? T.why.without(g.old) }));
  if (base) l.push({ size: up ? rest : -rest, text: T.why.base }); // only weapons and armour have values of their own
  l.sort((a, b) => b.size - a.size);
  if (!(l[0]?.size > 0)) return null;
  return T.why[key][up ? 'up' : 'down'](l.filter((x, i) => i === 0 || (i === 1 && x.size >= l[0].size * .4)).map(x => x.text).join(T.why.and));
}
export async function explain(request, r, language) {
  const T = TEXTS[language], first = [];
  if (!hasReason(r)) return [];
  if (r.short) { const w = await request('worst', { slot: r.slot, text: r.text }), v = Math.round((w.worst / w.before - 1) * 1000) / 10; if (w.before > 0 && w.worst < w.dps * .995) first.push(T.worst(v)); }
  if (!big(r.damage) && !big(r.survival)) return first;
  const begin = () => request('why', { first: true, slot: r.slot, text: r.text }); let w = await begin(), again = 0;
  for (let i = 0; w.more && i < 60; i++) try { w = await request('why', {}); } catch (e) { if (!/^NO_WHY/.test(e.message) || again++ > 2) throw e; w = await begin(); } // something else was measured in between: starts again
  if (w.more) return first;
  return [...first, big(r.damage) && (w.stops != null ? T.why.stops(w.stops || T.ui.minions) : reason(w.lines, 'dps', w.dps, T, w.base)), big(r.survival) && reason(w.lines, 'ehp', w.ehp, T, w.base)].filter(Boolean);
}
