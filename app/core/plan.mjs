// The guide's skills and passive points beside the character's: what is done and what comes next.
const TIERS = ['', 'Two', 'Three', 'Four', 'Five'], tierOf = id => { const m = id.match(/(Two|Three|Four|Five)$/); return m ? [id.slice(0, -m[0].length), TIERS.indexOf(m[0]) + 1] : [id, 1]; };

// Each skill and support of a guide has its own range of levels, and the ranges overlap. The stages are what lies between two changes, one after the other, each with everything used in it.
const LAST = 100;
export function stagesOf(skills, level) {
  const all = skills.flatMap(s => [s, ...s.supports]), starts = new Set(all.map(x => x.from)), end = x => x.to < LAST && x.to > x.from && starts.has(x.to) ? x.to - 1 : x.to; // "1 to 15" and "15 to 30": the new one takes level 15
  const cuts = new Set(); for (const s of skills) for (const x of [s, ...s.supports]) { const from = Math.max(x.from, s.from), to = Math.min(end(x), end(s)); if (from <= to) cuts.add(from).add(to + 1); }
  const at = [...cuts].sort((a, b) => a - b), used = (x, l) => x.from <= l && end(x) >= l;
  const stages = at.slice(0, -1).map((from, i) => ({ from, to: at[i + 1] - 1, skills: skills.filter(s => used(s, from)).map(s => ({ ...s, supports: s.supports.filter(x => used(x, from)) })) })).filter(s => s.skills.length);
  return { stages, now: Math.max(0, stages.findLastIndex(s => s.from <= level)) };
}
// The slot of each support: the ones already in the gem keep the first slots, in the guide's order, and a missing one first takes the place of one the guide doesn't use, then waits for the next slot
export function slotsOf(supports, extra) {
  const have = supports.filter(x => x.state !== 'missing'), missing = supports.filter(x => x.state === 'missing');
  return [...have.map((x, i) => ({ id: x.id, slot: i + 1, instead: null })), ...missing.map((x, i) => ({ id: x.id, slot: have.length + i + 1, instead: extra[i]?.name ?? null }))];
}
export function planSkills(skills, mine, nameOf, unlockOf = () => null, uncutOf = () => null) { // unlocks: the character level the skill asks for
  const cut = (id, own) => { const x = uncutOf(id); return !x || own?.granted ? null : !own ? x : own.level < 20 ? { kind: x.kind, level: own.level + 1, up: true } : null; }; // the uncut gem that makes the skill, or raises the one the character has; a skill an item gives has none
  const asked = new Set(skills.flatMap(s => s.supports.map(x => x.id))), whole = new Set(skills.map(s => s.id)); // a skill inside another one (a curse in Blasphemy) is a slot of it in a .build file, and a skill of its own in a code
  const free = [...mine, ...mine.flatMap(m => (m.within ?? []).filter(x => !asked.has(x.id)))], owns = new Map(), low = x => x?.trim().toLowerCase();
  for (const exact of [true, false]) for (const s of skills) { // a Spectre of the same monster first, whatever its supports are
    if (owns.has(s) || (exact && !s.monster)) continue;
    const score = m => s.supports.filter(x => m.supports.some(y => tierOf(y.id)[0] === tierOf(x.id)[0])).length;
    const own = free.filter(m => m.id === s.id && (!exact || low(m.monster) === low(s.monster))).sort((a, b) => score(b) - score(a))[0]; if (own) { free.splice(free.indexOf(own), 1); owns.set(s, own); }
  }
  return skills.map(s => {
    const wants = s.supports, own = owns.get(s), worn = [...own?.supports ?? [], ...own?.within ?? []], other = own?.monster && s.monster && low(own.monster) !== low(s.monster) ? own.monster : null;
    const supports = wants.map(x => { const [base, tier] = tierOf(x.id), y = worn.find(z => tierOf(z.id)[0] === base); return { id: x.id, has: y?.id, name: nameOf(x.id), unlocks: unlockOf(x.id) || null, uncut: cut(x.id, y), gem: y?.asks ? { level: y.level, asks: y.asks } : null, state: !y ? 'missing' : tierOf(y.id)[1] < tier ? 'lower' : 'have' }; });
    const extra = own ? worn.filter(y => !whole.has(y.id) && !wants.some(x => tierOf(x.id)[0] === tierOf(y.id)[0])).map(y => ({ id: y.id, name: y.name })) : [];
    return { id: s.id, unlocks: unlockOf(s.id) || null, uncut: cut(s.id, own), gem: own?.asks ? { level: own.level, asks: own.asks } : null, // the gem the character has: a higher gem level asks for more
       group: own?.group, worn: worn.length, name: s.monster ? `${nameOf(s.id)}: ${s.monster}` : nameOf(s.id), unnamed: !s.monster && /Spectre/.test(s.id), other, from: s.from, to: s.to, state: !own ? 'missing' : !other && supports.every(x => x.state === 'have') ? 'have' : 'partial', supports, extra, slots: slotsOf(supports, extra) };
  });
}

const START = /Start$/;
export function planTree(passives, nodes, level) {
  const byKey = new Map(), byId = new Map(); for (const n of nodes) { byId.set(n.id, n); byKey.set(String(n.id), n); if (n.key) byKey.set(n.key, n); }
  const near = new Map(nodes.map(n => [n.id, []])); for (const n of nodes) for (const l of n.links) if (near.has(l)) { near.get(n.id).push(l); near.get(l).push(n.id); }
  const counts = n => n && !n.quest && !START.test(n.type), goal = new Map(); let unknown = 0;
  for (const p of passives) { const n = byKey.get(p.id); if (!n) { unknown++; continue; } if (counts(n) && p.to >= level) goal.set(n.id, p); } // points the guide drops before this level are left out
  const own = new Set(nodes.filter(n => n.own).map(n => n.id)), have = [...goal.keys()].filter(id => own.has(id)), extra = [...own].filter(id => counts(byId.get(id)) && !goal.has(id));
  // The order to take them: the guide's, but always one that touches what is already taken
  const left = [...goal].filter(([id]) => !own.has(id)).sort((a, b) => a[1].order - b[1].order), taken = new Set(own), next = [];
  while (left.length) { let i = left.findIndex(([id]) => near.get(id).some(x => taken.has(x))); if (i < 0) i = 0; const [[id]] = left.splice(i, 1); taken.add(id); next.push(id); }
  return { goal: [...goal.keys()], have, next, extra, unknown };
}
