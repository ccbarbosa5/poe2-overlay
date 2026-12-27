// Compare tab: measures each guide build item, one at a time, in place of what the user wears today.
import { evaluate } from './evaluate.mjs';

const title = n => String(n ?? '').split(',')[0].trim();
const base = i => i.base ?? i.name.split(', ').slice(1).join(', ');
const fits = (slot, i) => /^Weapon/.test(i.place) ? slot === i.place : slot === i.place || slot === i.slot || slot.replace(/ \d$/, '') === i.slot;
export const stateOf = v => { const a = v.damage ?? 0, b = v.survival ?? 0; return v.same ? 'same' : v.color === 'good' && Math.min(a, b) > -1 ? 'up' : ['good', 'mixed'].includes(v.color) && Math.max(a, b) > 0 ? 'depends' : 'stays'; }; // losing more than 1% on one side: the user decides
const sum = v => (v.damage ?? 0) + (v.survival ?? 0);
export const guideText = i => i.raw ?? `Rarity: RARE\n${title(i.name)}\n${base(i)}\n--------\nItem Level: 80\n--------\n${i.lines.join('\n')}`;

// request(op, data) talks to the engine. onProgress(done, total) returns false to stop midway (the build or the guide changed).
export async function compare(request, guide, language, onProgress = () => true) {
  const { items: worn } = await request('wornItems'), settled = [], measured = [];
  for (const [n, i] of guide.items.entries()) {
    if (onProgress(n, guide.items.length) === false) return null;
    const same = i.unique && worn.find(m => m.unique && fits(m.slot, i) && title(m.name) === title(i.name) && !settled.some(p => p.slot === m.slot));
    if (same) { settled.push({ i, slot: same.slot, state: 'same' }); continue; }
    try {
      const text = i.unique && !i.raw ? (await request('unique', { name: title(i.name) })).text : guideText(i);
      if (!text || (!i.unique && !i.raw && !i.lines.length)) { measured.push({ i }); continue; }
      const r = await request('item', { text, slot: / (Swap|Set \d)$/.test(i.place) ? i.place : undefined }), only = r.results.filter(x => x.slot === i.place);
      if (/^Weapon/.test(i.place) && only.length) r.results = only;
      measured.push({ i, text, r, v: await evaluate({ request: async () => r }, text, language) });
    } catch (e) { if (/^ENGINE/.test(e.message)) throw e; measured.push({ i }); }
  }
  // Two guide rings can't go on the same finger: the best one picks first
  const used = new Set(settled.map(p => p.slot));
  measured.sort((a, b) => (b.v?.score ?? -1) - (a.v?.score ?? -1) || sum(b.v ?? {}) - sum(a.v ?? {}));
  for (const m of measured) {
    const freeSlots = m.r?.results.filter(x => !used.has(x.slot)) ?? [];
    if (!freeSlots.length && /^Weapon/.test(m.i.place)) { if (!used.has(m.i.place)) { used.add(m.i.place); settled.push({ i: m.i, slot: m.i.place, state: 'none' }); } continue; }
    if (!freeSlots.length) { const slot = [m.i.place, `${m.i.slot} 1`, `${m.i.slot} 2`, m.i.slot].find(s => !used.has(s)) ?? m.i.place; used.add(slot); settled.push({ i: m.i, slot, state: 'none' }); continue; }
    const v = freeSlots.length === m.r.results.length ? m.v : await evaluate({ request: async () => ({ ...m.r, results: freeSlots }) }, m.text, language);
    used.add(v.slot); settled.push({ i: m.i, slot: v.slot, v, state: stateOf(v) });
  }
  const places = settled.map(({ i, slot, v, state }) => ({ slot, state, at: guide.items.indexOf(i), name: title(i.name), base: base(i) || null, piece: v?.piece ?? i.piece ?? null, unique: i.unique, lines: i.lines, title: v?.title ?? null, damage: v?.damage ?? null, survival: v?.survival ?? null, warnings: v?.warnings ?? [], averaged: !!(i.unique && !i.raw && v), mine: worn.find(m => m.slot === slot) ?? null }));
  for (const m of worn) if (!places.some(l => l.slot === m.slot)) places.push({ slot: m.slot, state: 'leftOut', name: null, lines: [], warnings: [], mine: m });
  const order = { up: 0, depends: 1 };
  return { places, improve: places.filter(l => l.state in order).sort((a, b) => order[a.state] - order[b.state] || sum(b) - sum(a)).map(l => l.slot) };
}
