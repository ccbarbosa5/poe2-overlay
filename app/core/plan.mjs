// The guide's skills and passive points beside the character's: what is done and what comes next.
const TIERS = ['', 'Two', 'Three', 'Four', 'Five'], tierOf = id => { const m = id.match(/(Two|Three|Four|Five)$/); return m ? [id.slice(0, -m[0].length), TIERS.indexOf(m[0]) + 1] : [id, 1]; };
const overlaps = (x, s) => x.from <= s.to && x.to >= s.from;

// Guides split by level ("1 to 9", "10 to 14") become stages; the one for the character's level comes first
export function stagesOf(skills, level) {
  const l = [...new Map(skills.map(s => [`${s.from}-${s.to}`, { from: s.from, to: s.to }])).values()].sort((a, b) => a.from - b.from || a.to - b.to);
  let now = l.findLastIndex(s => s.from <= level && s.to >= level); if (now < 0) now = Math.max(0, l.findLastIndex(s => s.from <= level));
  return { stages: l, now };
}
// The slot of each support: the ones already in the gem keep the first slots, in the guide's order, and a missing one first takes the place of one the guide doesn't use, then waits for the next slot
export function slotsOf(supports, extra) {
  const have = supports.filter(x => x.state !== 'missing'), missing = supports.filter(x => x.state === 'missing');
  return [...have.map((x, i) => ({ id: x.id, slot: i + 1, instead: null })), ...missing.map((x, i) => ({ id: x.id, slot: have.length + i + 1, instead: extra[i]?.name ?? null }))];
}
export function planSkills(skills, mine, nameOf) {
  const free = [...mine], owns = new Map(), low = x => x?.trim().toLowerCase(), wanted = s => s.supports.filter(x => overlaps(x, s));
  for (const exact of [true, false]) for (const s of skills) { // a Spectre of the same monster first, whatever its supports are
    if (owns.has(s) || (exact && !s.monster)) continue;
    const score = m => wanted(s).filter(x => m.supports.some(y => tierOf(y.id)[0] === tierOf(x.id)[0])).length;
    const own = free.filter(m => m.id === s.id && (!exact || low(m.monster) === low(s.monster))).sort((a, b) => score(b) - score(a))[0]; if (own) { free.splice(free.indexOf(own), 1); owns.set(s, own); }
  }
  return skills.map(s => {
    const wants = wanted(s), own = owns.get(s), other = own?.monster && s.monster && low(own.monster) !== low(s.monster) ? own.monster : null;
    const supports = wants.map(x => { const [base, tier] = tierOf(x.id), y = own?.supports.find(z => tierOf(z.id)[0] === base); return { id: x.id, has: y?.id, name: nameOf(x.id), state: !y ? 'missing' : tierOf(y.id)[1] < tier ? 'lower' : 'have' }; });
    const extra = own ? own.supports.filter(y => !wants.some(x => tierOf(x.id)[0] === tierOf(y.id)[0])).map(y => ({ id: y.id, name: y.name })) : [];
    return { id: s.id, group: own?.group, worn: own?.supports.length ?? 0, name: s.monster ? `${nameOf(s.id)}: ${s.monster}` : nameOf(s.id), unnamed: !s.monster && /Spectre/.test(s.id), other, from: s.from, to: s.to, state: !own ? 'missing' : !other && supports.every(x => x.state === 'have') ? 'have' : 'partial', supports, extra, slots: slotsOf(supports, extra) };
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
